'use strict';
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { q, withTx, migrate, pool } = require('./db');
const A = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;
// Anyone may create an account unless ALLOW_SIGNUP=false; the super administrator can change it in Settings.
const SIGNUP_DEFAULT = String(process.env.ALLOW_SIGNUP || 'true').toLowerCase() === 'true';
const QUESTIONS = [
  'What was the name of your first pet?', 'In what city were you born?', 'What was the name of your first school?',
  'What is your mother\'s maiden name?', 'What was the make of your first car?', 'What is the name of the street you grew up on?',
  'What was your childhood nickname?',
];
const MIN_PASS = 8;

app.set('trust proxy', 1); // Railway terminates TLS in front of the app
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'"],
    },
  },
}));
app.use(compression());
app.use(express.json({ limit: '8mb' }));

app.get('/healthz', async (req, res) => {
  try { await q('SELECT 1'); res.json({ ok: true }); } catch (e) { res.status(503).json({ ok: false }); }
});

// Every state-changing API call must come from our own page: custom header plus same-origin check.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  if (req.get('X-Requested-With') !== 'quincena') return res.status(403).json({ error: 'Request refused.' });
  const origin = req.get('Origin');
  if (origin) {
    try { if (new URL(origin).host !== req.get('host')) return res.status(403).json({ error: 'Request refused.' }); }
    catch (e) { return res.status(403).json({ error: 'Request refused.' }); }
  }
  next();
});
app.use('/api', A.loadUser);

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Wait a few minutes and try again.' } });
const userCount = async () => +(await q('SELECT count(*)::int AS n FROM users')).rows[0].n;
const bump = (c, uid) => c.query('UPDATE user_state SET rev=rev+1 WHERE user_id=$1 RETURNING rev', [uid]).then(r => +r.rows[0].rev);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const validId = id => typeof id === 'string' && /^[\w-]{1,48}$/.test(id);
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

async function signupOpen() {
  const r = await q("SELECT v FROM app_settings WHERE k='signup'");
  return r.rowCount ? r.rows[0].v === '1' : SIGNUP_DEFAULT;
}
function checkQA(question, answer) {
  const qq = String(question || '').trim();
  if (qq.length < 5 || qq.length > 140) return { error: 'Choose a secret question.' };
  if (A.normAnswer(answer).length < 2) return { error: 'Write an answer to your secret question.' };
  return { q: qq };
}
// a little memory of wrong answers per account, on top of the per-address rate limit
const qaFails = new Map();
function qaGate(email) { const f = qaFails.get(email); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; }
function qaFailed(email) { const f = qaFails.get(email) || { n: 0, until: 0 }; f.n += 1; if (f.n >= 5) f.until = Date.now() + Math.min(15 * 60 * 1000, 30 * 1000 * 2 ** (f.n - 5)); qaFails.set(email, f); }

async function createUser(c, { email, name, password, role, mustChange, question, answer }) {
  const hash = await A.hashPassword(password);
  const r = await c.query('INSERT INTO users(email,name,pass_hash,role,must_change,secret_q,secret_hash) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [email, String(name || '').trim().slice(0, 80), hash, role, !!mustChange, question || '', answer ? await A.hashAnswer(answer) : null]);
  await c.query('INSERT INTO user_state(user_id) VALUES($1)', [r.rows[0].id]);
  return r.rows[0];
}

/* ---------- session ---------- */
app.get('/api/me', wrap(async (req, res) => {
  if (req.user) return res.json({ user: A.publicUser(req.user) });
  const n = await userCount();
  res.status(401).json({ error: 'Not signed in.', firstUser: n === 0, signup: n === 0 || await signupOpen() });
}));

app.post('/api/auth/register', authLimiter, wrap(async (req, res) => {
  const email = A.normEmail(req.body.email), password = String(req.body.password || '');
  if (!A.validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < MIN_PASS) return res.status(400).json({ error: `Use a password of at least ${MIN_PASS} characters.` });
  const qa = checkQA(req.body.question, req.body.answer);
  if (qa.error) return res.status(400).json({ error: qa.error });
  const open = await signupOpen();
  const user = await withTx(async c => {
    await c.query('LOCK TABLE users IN EXCLUSIVE MODE');
    const n = +(await c.query('SELECT count(*)::int AS n FROM users')).rows[0].n;
    if (n > 0 && !open) return { refused: true };
    if ((await c.query('SELECT 1 FROM users WHERE email=$1', [email])).rowCount) return { taken: true };
    // the very first account runs the place
    return createUser(c, { email, name: req.body.name, password, role: n === 0 ? 'super' : 'user', question: qa.q, answer: req.body.answer });
  });
  if (user.refused) return res.status(403).json({ error: 'New accounts are closed. Ask the administrator to create one for you.' });
  if (user.taken) return res.status(409).json({ error: 'That email already has an account. Sign in instead.' });
  await A.startSession(req, res, user.id, !!req.body.remember);
  res.json({ user: A.publicUser(user) });
}));

app.post('/api/auth/login', authLimiter, wrap(async (req, res) => {
  const email = A.normEmail(req.body.email);
  const u = (await q('SELECT * FROM users WHERE email=$1', [email])).rows[0];
  const ok = await A.checkPassword(req.body.password, u && u.pass_hash);
  if (!u || !ok) return res.status(401).json({ error: 'That email and password do not match.' });
  if (u.disabled) return res.status(403).json({ error: 'This account is disabled. Ask an administrator.' });
  await A.startSession(req, res, u.id, !!req.body.remember);
  res.json({ user: A.publicUser(u) });
}));

app.post('/api/auth/logout', wrap(async (req, res) => { await A.endSession(req, res); res.json({ ok: true }); }));

app.post('/api/auth/logout-all', A.requireUser, wrap(async (req, res) => {
  await q('DELETE FROM sessions WHERE user_id=$1', [req.user.id]);
  await A.endSession(req, res);
  res.json({ ok: true });
}));

app.post('/api/auth/password', A.requireUser, authLimiter, wrap(async (req, res) => {
  const next = String(req.body.next || ''), u = req.user;
  if (!(await A.checkPassword(req.body.current, u.pass_hash))) return res.status(400).json({ error: u.must_change ? 'The temporary password is not right.' : 'Your current password is not right.' });
  if (next.length < MIN_PASS) return res.status(400).json({ error: `Use a new password of at least ${MIN_PASS} characters.` });
  if (u.must_change && next === String(req.body.current)) return res.status(400).json({ error: 'Choose a password different from the temporary one.' });
  let qa = null;
  if (req.body.question || req.body.answer || !u.secret_hash) { qa = checkQA(req.body.question, req.body.answer); if (qa.error) return res.status(400).json({ error: qa.error }); }
  const r = qa
    ? await q('UPDATE users SET pass_hash=$2, must_change=FALSE, secret_q=$3, secret_hash=$4 WHERE id=$1 RETURNING *', [u.id, await A.hashPassword(next), qa.q, await A.hashAnswer(req.body.answer)])
    : await q('UPDATE users SET pass_hash=$2, must_change=FALSE WHERE id=$1 RETURNING *', [u.id, await A.hashPassword(next)]);
  await q('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [u.id, req.sessionHash]); // other devices must sign in again
  res.json({ user: A.publicUser(r.rows[0]) });
}));

app.post('/api/auth/secret', A.requireUser, authLimiter, wrap(async (req, res) => {
  if (!(await A.checkPassword(req.body.current, req.user.pass_hash))) return res.status(400).json({ error: 'Your password is not right.' });
  const qa = checkQA(req.body.question, req.body.answer);
  if (qa.error) return res.status(400).json({ error: qa.error });
  const r = await q('UPDATE users SET secret_q=$2, secret_hash=$3 WHERE id=$1 RETURNING *', [req.user.id, qa.q, await A.hashAnswer(req.body.answer)]);
  res.json({ user: A.publicUser(r.rows[0]) });
}));

// Forgot password, step 1: show the question. Unknown emails get a believable question (always the
// same one for the same email) so this does not reveal who has an account.
app.post('/api/auth/forgot', authLimiter, wrap(async (req, res) => {
  const email = A.normEmail(req.body.email);
  if (!email) return res.status(400).json({ error: 'Enter your email.' });
  const u = (await q('SELECT secret_q, secret_hash FROM users WHERE email=$1', [email])).rows[0];
  if (u && u.secret_hash) return res.json({ question: u.secret_q });
  const salt = process.env.DECOY_SALT || process.env.DATABASE_URL || 'moneta';
  const i = parseInt(require('crypto').createHash('sha256').update('decoy:' + salt + ':' + email).digest('hex').slice(0, 8), 16) % QUESTIONS.length;
  res.json({ question: QUESTIONS[i] });
}));

// Forgot password, step 2: the right answer sets a new password and signs in. Their data is untouched.
app.post('/api/auth/reset', authLimiter, wrap(async (req, res) => {
  const email = A.normEmail(req.body.email), password = String(req.body.password || '');
  const wait = qaGate(email);
  if (wait) return res.status(429).json({ error: `Too many tries. Wait ${wait} seconds and try again.` });
  const u = (await q('SELECT * FROM users WHERE email=$1', [email])).rows[0];
  const ok = await A.checkAnswer(req.body.answer, u && u.secret_hash);
  if (!u || !u.secret_hash || !ok) { qaFailed(email); return res.status(401).json({ error: 'That answer does not match. Check the spelling and try again.' }); }
  if (u.disabled) return res.status(403).json({ error: 'This account is disabled. Ask an administrator.' });
  if (password.length < MIN_PASS) return res.status(400).json({ error: `Use a new password of at least ${MIN_PASS} characters.` });
  qaFails.delete(email);
  const r = await q('UPDATE users SET pass_hash=$2, must_change=FALSE WHERE id=$1 RETURNING *', [u.id, await A.hashPassword(password)]);
  await q('DELETE FROM sessions WHERE user_id=$1', [u.id]);
  await A.startSession(req, res, u.id, !!req.body.remember);
  res.json({ user: A.publicUser(r.rows[0]) });
}));

app.patch('/api/me', A.requireUser, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  const r = await q('UPDATE users SET name=$2 WHERE id=$1 RETURNING *', [req.user.id, name]);
  res.json({ user: A.publicUser(r.rows[0]) });
}));

/* ---------- a user's own data ---------- */
app.get('/api/state', A.requireUser, wrap(async (req, res) => {
  const s = (await q('SELECT config,drafts,rev FROM user_state WHERE user_id=$1', [req.user.id])).rows[0];
  const t = await q('SELECT id,data FROM tx WHERE user_id=$1', [req.user.id]);
  res.json({ config: s.config, drafts: s.drafts, rev: +s.rev, tx: t.rows.map(r => Object.assign({}, r.data, { id: r.id })) });
}));

app.get('/api/rev', A.requireUser, wrap(async (req, res) => {
  res.json({ rev: +(await q('SELECT rev FROM user_state WHERE user_id=$1', [req.user.id])).rows[0].rev });
}));

app.put('/api/config', A.requireUser, wrap(async (req, res) => {
  if (!isObj(req.body)) return res.status(400).json({ error: 'Bad settings.' });
  const rev = await withTx(async c => { await c.query('UPDATE user_state SET config=$2 WHERE user_id=$1', [req.user.id, JSON.stringify(req.body)]); return bump(c, req.user.id); });
  res.json({ rev });
}));

app.put('/api/drafts', A.requireUser, wrap(async (req, res) => {
  if (!isObj(req.body)) return res.status(400).json({ error: 'Bad drafts.' });
  const rev = await withTx(async c => { await c.query('UPDATE user_state SET drafts=$2 WHERE user_id=$1', [req.user.id, JSON.stringify(req.body)]); return bump(c, req.user.id); });
  res.json({ rev });
}));

const UPSERT = 'INSERT INTO tx(user_id,id,d,data) VALUES($1,$2,$3,$4) ON CONFLICT (user_id,id) DO UPDATE SET d=EXCLUDED.d, data=EXCLUDED.data, updated_at=now()';
const cleanTx = body => { const b = Object.assign({}, body); delete b.id; return b; };

app.put('/api/tx/:id', A.requireUser, wrap(async (req, res) => {
  if (!validId(req.params.id) || !isObj(req.body) || !validDate(req.body.d)) return res.status(400).json({ error: 'That movement is not valid.' });
  const rev = await withTx(async c => { await c.query(UPSERT, [req.user.id, req.params.id, req.body.d, JSON.stringify(cleanTx(req.body))]); return bump(c, req.user.id); });
  res.json({ rev });
}));

app.delete('/api/tx/:id', A.requireUser, wrap(async (req, res) => {
  const rev = await withTx(async c => { await c.query('DELETE FROM tx WHERE user_id=$1 AND id=$2', [req.user.id, req.params.id]); return bump(c, req.user.id); });
  res.json({ rev });
}));

async function writeMany(c, uid, put, del) {
  for (const id of del) await c.query('DELETE FROM tx WHERE user_id=$1 AND id=$2', [uid, id]);
  for (const x of put) await c.query(UPSERT, [uid, x.id, x.d, JSON.stringify(cleanTx(x))]);
}
const badList = put => !Array.isArray(put) || put.length > 20000 || put.some(x => !isObj(x) || !validId(x.id) || !validDate(x.d));

app.post('/api/tx/bulk', A.requireUser, wrap(async (req, res) => {
  const put = req.body.put || [], del = req.body.del || [];
  if (badList(put) || !Array.isArray(del) || del.some(id => !validId(id))) return res.status(400).json({ error: 'Some movements in that batch are not valid.' });
  const rev = await withTx(async c => { await writeMany(c, req.user.id, put, del); return bump(c, req.user.id); });
  res.json({ rev });
}));

// Replace everything with a backup file (the same shape "Download a backup" produces).
app.post('/api/restore', A.requireUser, wrap(async (req, res) => {
  const { config, drafts, movements } = req.body || {};
  if (!isObj(config) || badList(movements || [])) return res.status(400).json({ error: 'That file is not a Quincena backup.' });
  const rev = await withTx(async c => {
    await c.query('DELETE FROM tx WHERE user_id=$1', [req.user.id]);
    await c.query('UPDATE user_state SET config=$2, drafts=$3 WHERE user_id=$1', [req.user.id, JSON.stringify(config), JSON.stringify(isObj(drafts) ? drafts : { cards: {} })]);
    await writeMany(c, req.user.id, movements || [], []);
    return bump(c, req.user.id);
  });
  res.json({ rev });
}));

/* ---------- reference exchange rate (Costa Rica, BCCR via Ministerio de Hacienda) ---------- */
let fxCache = null;
app.get('/api/fx', A.requireUser, wrap(async (req, res) => {
  if (fxCache && Date.now() - fxCache.at < 3 * 60 * 60 * 1000) return res.json(fxCache.data);
  try {
    const r = await fetch('https://api.hacienda.go.cr/indicadores/tc', { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await r.json();
    const data = { venta: +j.dolar.venta.valor, compra: +j.dolar.compra.valor, date: String(j.dolar.venta.fecha).slice(0, 10), source: 'BCCR reference rate (Ministerio de Hacienda)' };
    if (!(data.venta > 0)) throw new Error('no rate');
    fxCache = { at: Date.now(), data };
    res.json(data);
  } catch (e) {
    res.status(502).json({ error: 'The reference rate could not be fetched right now.' });
  }
}));

/* ---------- user management (administrators) ---------- */
// The super administrator manages everyone; administrators manage members. Nobody changes an
// account at or above their own level, and nobody can demote, disable or delete the super administrator.
const canManage = (me, u) => me.id !== u.id && (A.RANK[me.role] || 0) > (A.RANK[u.role] || 0);
async function peopleFor(me) {
  const rows = (await q('SELECT id,email,name,role,disabled,must_change,created_at,last_login,(secret_hash IS NOT NULL) AS has_question FROM users ORDER BY id')).rows;
  return { users: rows.map(u => Object.assign(u, { manage: canManage(me, u) })), signup: await signupOpen(), canSignup: me.role === 'super', canAdmin: me.role === 'super' };
}

app.get('/api/users', A.requireAdmin, wrap(async (req, res) => res.json(await peopleFor(req.user))));

app.post('/api/users', A.requireAdmin, wrap(async (req, res) => {
  const email = A.normEmail(req.body.email), password = String(req.body.password || '');
  const role = req.body.role === 'admin' ? 'admin' : 'user';
  if (role === 'admin' && req.user.role !== 'super') return res.status(403).json({ error: 'Only the super administrator can create administrators.' });
  if (!A.validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < MIN_PASS) return res.status(400).json({ error: `Give them a temporary password of at least ${MIN_PASS} characters.` });
  if ((await q('SELECT 1 FROM users WHERE email=$1', [email])).rowCount) return res.status(409).json({ error: 'That email already has an account.' });
  await withTx(c => createUser(c, { email, name: req.body.name, password, role, mustChange: true }));
  res.json(await peopleFor(req.user));
}));

app.patch('/api/users/:id', A.requireAdmin, wrap(async (req, res) => {
  const id = +req.params.id, b = req.body || {}, me = req.user;
  const u = (await q('SELECT * FROM users WHERE id=$1', [id])).rows[0];
  if (!u) return res.status(404).json({ error: 'That account no longer exists.' });
  if (!canManage(me, u)) return res.status(403).json({ error: u.id === me.id ? 'Change your own account under Your account.' : 'You cannot change an account at or above your own level.' });
  if (b.role != null) {
    if (b.role !== 'admin' && b.role !== 'user') return res.status(400).json({ error: 'That role does not exist.' });
    if (b.role === 'admin' && me.role !== 'super') return res.status(403).json({ error: 'Only the super administrator can make administrators.' });
  }
  if (b.password != null && String(b.password).length < MIN_PASS) return res.status(400).json({ error: `Use a temporary password of at least ${MIN_PASS} characters.` });
  if (b.role != null) await q('UPDATE users SET role=$2 WHERE id=$1', [id, b.role]);
  if (typeof b.disabled === 'boolean') {
    await q('UPDATE users SET disabled=$2 WHERE id=$1', [id, b.disabled]);
    if (b.disabled) await q('DELETE FROM sessions WHERE user_id=$1', [id]);
  }
  if (typeof b.name === 'string') await q('UPDATE users SET name=$2 WHERE id=$1', [id, b.name.trim().slice(0, 80)]);
  if (b.password != null) {
    await q('UPDATE users SET pass_hash=$2, must_change=TRUE WHERE id=$1', [id, await A.hashPassword(String(b.password))]);
    await q('DELETE FROM sessions WHERE user_id=$1', [id]);
  }
  res.json(await peopleFor(me));
}));

app.delete('/api/users/:id', A.requireAdmin, wrap(async (req, res) => {
  const id = +req.params.id, me = req.user;
  const u = (await q('SELECT * FROM users WHERE id=$1', [id])).rows[0];
  if (!u) return res.status(404).json({ error: 'That account no longer exists.' });
  if (!canManage(me, u)) return res.status(403).json({ error: u.id === me.id ? 'You cannot delete your own account here.' : 'You cannot delete an account at or above your own level.' });
  await q('DELETE FROM users WHERE id=$1', [id]); // their data goes with them (ON DELETE CASCADE)
  res.json(await peopleFor(me));
}));

app.put('/api/signup', A.requireUser, wrap(async (req, res) => {
  if (req.user.role !== 'super') return res.status(403).json({ error: 'Only the super administrator can change this.' });
  await q("INSERT INTO app_settings(k,v) VALUES('signup',$1) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v", [req.body && req.body.on ? '1' : '0']);
  res.json(await peopleFor(req.user));
}));

/* ---------- static app ---------- */
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '5m', index: 'index.html' }));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'That is too much data for one request.' });
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request could not be read.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

migrate().then(() => {
  setInterval(A.purgeExpired, 6 * 60 * 60 * 1000).unref();
  app.listen(PORT, () => console.log(`Quincena listening on :${PORT}`));
}).catch(e => { console.error('Could not prepare the database:', e.message); process.exit(1); });

process.on('SIGTERM', () => pool.end().finally(() => process.exit(0)));
