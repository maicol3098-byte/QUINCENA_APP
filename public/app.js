const APPNAME=(window.BRAND&&window.BRAND.name)||'Quincena';
const LOCAL=!!(window.BRAND&&window.BRAND.local),IDL=LOCAL?'Username':'Email';
const QUESTIONS=['What was the name of your first pet?','In what city were you born?','What was the name of your first school?','What is your mother\'s maiden name?','What was the make of your first car?','What is the name of the street you grew up on?','What was your childhood nickname?'];
const ROLE_NAME={super:'Super administrator',admin:'Administrator',user:'Member'};
/* ---------- state ---------- */
let C=norm({}), D={cards:{}}, T=[], loaded=false, stale=false;
const ui={view:'home',mode:'period',off:0,desk:false,qa:blank(),edit:null,filter:{q:'',a:'',c:'',from:'',to:''},bank:{},pay:{},paste:{},pasteOpen:'',sel:{kind:'',acc:'',keys:[]},selAnchor:null,clip:null,undo:null,freshSet:null,flash:null,openAcc:'',openAt:0,dd:'',plan:{},sv:{from:'',to:''},busy:false,auth:{mode:'in',email:'',name:'',pass:'',pass2:'',tmp:'',q:QUESTIONS[0],qOwn:'',ans:'',question:'',remember:true,canRemember:true,err:'',first:false,signup:false,busy:false},sq:{q:QUESTIONS[0],qOwn:'',ans:'',cur:''},pw:{cur:'',next:''},nu:{email:'',name:'',pass:'',role:'user'},users:null,signupOpen:false,reset:{},restoreText:'',confirm:'',recent:[],fresh:null,toast:''};
function blank(){return{t:'expense',amt:'',a:'',to:'',toAmt:'',c:'',f:'',ff:'',d:'',n:''}}
function norm(c){c=c||{};c.settings=Object.assign({base:'CRC',fx:500,paydays:[15,30],noSpend:0},c.settings||{});
  ['accounts','cats','funds','plans'].forEach(k=>{if(!Array.isArray(c[k]))c[k]=[]});
  c.funds.forEach(f=>{if(f.loan==null&&/^\s*pr[eé]stamo/i.test(f.name||'')){f.loan=true;c._loanMig=(c._loanMig||0)+1}});return c}
const clone=o=>JSON.parse(JSON.stringify(o));
/* ---------- preferences: what the app shows and how it tracks ----------
   Everything optional is a feature switch, so the same app can be a plain spending tracker
   or a full payday system. Presets set the switches in one go. */
const FEATURES=[
  ['payday','Check-in','Whenever you like (most people do it on payday): match every account and card with the bank using drafts, pay cards and move savings.'],
  ['funds','Savings funds','Split savings into goals (car, travel, gifts). Funds always add up to your savings accounts.'],
  ['loans','Loans','Money you lent to people and what they paid back. Needs savings funds.'],
  ['monthly','Monthly payments','Bills, subscriptions and installments with due days and progress.'],
  ['currencies','Several currencies','Accounts in dollars or other currencies, with a daily exchange rate.'],
  ['interest','Interest earned','Record and chart the interest your accounts pay you.'],
  ['advice','Plan and advice','A plan for each pay period, tips and summaries on Home.'],
  ['widget','Accounts widget','A floating panel comparing each account with the bank. Needs the payday check.'],
  ['pace','Spending chart','A chart of spending against budget on Home.'],
  ['nospend','No-spend days','A monthly goal of days without spending.'],
  ['autopay','Funds pay card charges','When a card charge has a fund, posting it also records the payment from savings.'],
  ['bankshift','Keep bank balances in step','Payments and transfers you record also move the bank balances typed on payday.'],
  ['notes','Notes','A scratch pad for ideas and quick math, one click away on every page (Alt+N).']];
const PRESETS={simple:{payday:0,funds:0,loans:0,monthly:0,currencies:0,interest:0,advice:1,widget:0,pace:0,nospend:0,autopay:0,bankshift:1,notes:1},
  standard:{payday:1,funds:1,loans:0,monthly:1,currencies:0,interest:0,advice:1,widget:0,pace:1,nospend:0,autopay:1,bankshift:1,notes:1},
  full:Object.fromEntries(FEATURES.map(f=>[f[0],1]))};
const PRESET_INFO={simple:['Simple','Log what you spend and earn, set budgets, see where the money goes.'],standard:['Standard','Adds the payday check, savings funds and monthly payments.'],full:['Everything','Every tool: loans, currencies, interest, the accounts widget and more.']};
function feat(k){const f=C.settings.features;if(!f)return true;if(k==='loans'&&!feat('funds'))return false;if(k==='widget'&&!feat('payday'))return false;if(k==='autopay'&&!feat('funds'))return false;return f[k]!=null?!!f[k]:!!PRESETS.standard[k]}
function presetOf(){const f=C.settings.features;if(!f)return'full';return Object.keys(PRESETS).find(k=>FEATURES.every(([id])=>!!PRESETS[k][id]===!!f[id]))||'custom'}
/* pay schedule: monthly, twice a month (days of the month), every two weeks or weekly (from a first payday) */
const paySched=()=>C.settings.paySched||((C.settings.paydays||[]).length===1?'monthly':'twice');
function payFactor(){const k=paySched();return k==='monthly'?1:k==='biweekly'?12/26:k==='weekly'?12/52:1/Math.max(1,paydays().length||1)}
const periodWord=()=>C.settings.periodWord||(paySched()==='twice'&&C.settings.base==='CRC'?'quincena':paySched()==='monthly'?'month':'pay period');
const PW=()=>periodWord(),PWc=()=>{const w=PW();return w[0].toUpperCase()+w.slice(1)};
const ACCENTS={olive:['#5c7a2c','#b1cc79','#33461f','#25331a'],forest:['#2f6b45','#86c79c','#1f4a31','#183424'],ocean:['#25628f','#86bde3','#1d4466','#16314a'],plum:['#7a3f73','#d3a1cc','#552b50','#3b1e38'],clay:['#a2522f','#eaa47f','#6e3820','#4a2717'],graphite:['#4a5560','#b3bdc7','#2f3740','#22282e']};
function applyLook(){const r=document.documentElement,S=C.settings,th=S.theme||'auto';if(th==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',th);
  r.setAttribute('data-density',S.density||'comfortable');r.setAttribute('data-cats',S.cats==='still'?'still':'anim');const a=ACCENTS[S.accent]||null;const st=document.getElementById('accent-css')||Object.assign(document.createElement('style'),{id:'accent-css'});if(!st.parentNode)document.head.appendChild(st);
  st.textContent=a&&S.accent!=='olive'?`:root{--accent:${a[0]};--hero:${a[2]};--accent-soft:color-mix(in srgb,${a[0]} 14%,white)}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--accent:${a[1]};--hero:${a[3]};--accent-soft:color-mix(in srgb,${a[1]} 16%,#11150e)}}:root[data-theme="dark"]{--accent:${a[1]};--hero:${a[3]};--accent-soft:color-mix(in srgb,${a[1]} 16%,#11150e)}`:''}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
function calc(v){let t=String(v==null?'':v).replace(/[,\s₡$]/g,'').replace(/[x×X]/g,'*').replace(/÷/g,'/').replace(/^=/,'');let i=0;
  if(!t||!/^[-+*/().\d]+$/.test(t))return NaN;t+=')'.repeat(Math.max(0,(t.match(/\(/g)||[]).length-(t.match(/\)/g)||[]).length));
  const peek=()=>t[i],num_=()=>{const m=/^\d*\.?\d+/.exec(t.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0])},
    fac=()=>{if(peek()==='+'){i++;return fac()}if(peek()==='-'){i++;return -fac()}if(peek()==='('){i++;const v=add();if(peek()!==')')throw 0;i++;return v}return num_()},
    mul=()=>{let v=fac();while(peek()==='*'||peek()==='/'){const o=t[i++],w=fac();if(o==='/'&&w===0)throw 0;v=o==='*'?v*w:v/w}return v},
    add=()=>{let v=mul();while(peek()==='+'||peek()==='-'){const o=t[i++];v=o==='+'?v+mul():v-mul()}return v};
  try{const v=add();return i===t.length&&isFinite(v)?v:NaN}catch(e){return NaN}}
const isExpr=v=>/\d\s*[-+*/x×÷]\s*[₡$]?\s*[-+(\d.]|^\s*=|\(/.test(String(v==null?'':v));
const num=v=>{const s0=String(v==null?'':v);let n=isExpr(s0)?calc(s0.replace(/[-+*/x×÷(]+\s*$/,'')):parseFloat(s0.replace(/[,\s₡$]/g,''));return isFinite(n)?n:0};
const r2=n=>Math.round(n*100)/100;
const $=id=>document.getElementById(id);

/* ---------- dates ---------- */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>iso(new Date());
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const dayDiff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const nice=s=>pd(s).toLocaleDateString('en-US',{month:'short',day:'numeric'});
function monthOf(s){const d=pd(s);return{start:iso(new Date(d.getFullYear(),d.getMonth(),1)),end:iso(new Date(d.getFullYear(),d.getMonth()+1,0))}}
function paydays(){return(C.settings.paydays||[]).map(Number).filter(x=>x>=1&&x<=31)}
/* a payday can move: 'exact' keeps the day, 'weekend' moves a Saturday/Sunday back to Friday,
   'friday' uses the last Friday on or before the day */
function payDate(y,m,p){const dim=new Date(y,m+1,0).getDate(),d=new Date(y,m,Math.min(p,dim)),r=((C.settings.payRules||{})[p])||'exact',w=d.getDay();
  if(r==='weekend'&&(w===6||w===0))d.setDate(d.getDate()-(w===6?1:2));else if(r==='friday')d.setDate(d.getDate()-((w-5+7)%7));return iso(d)}
function periodOf(s){const k=paySched();if((k==='biweekly'||k==='weekly')&&C.settings.payAnchor){const st=k==='weekly'?7:14,n=Math.floor(dayDiff(C.settings.payAnchor,s)/st),a=addDays(C.settings.payAnchor,n*st);return{start:a,end:addDays(a,st-1),next:addDays(a,st)}}
  const P=paydays();if(!P.length){const m=monthOf(s);return{start:m.start,end:m.end,next:addDays(m.end,1)}}
  const d=pd(s),st=[];for(let k=-1;k<=1;k++){const y=d.getFullYear(),m=d.getMonth()+k,dim=new Date(y,m+1,0).getDate();P.forEach(p=>st.push(payDate(y,m,p)))}
  const u=[...new Set(st)].sort();let i=0;for(let j=0;j<u.length;j++)if(u[j]<=s)i=j;
  return{start:u[i],end:addDays(u[i+1],-1),next:u[i+1]}}
function nextDay(dom,from){dom=+dom;if(!dom)return null;const d=pd(from);for(let k=0;k<2;k++){const y=d.getFullYear(),m=d.getMonth()+k,dim=new Date(y,m+1,0).getDate(),c=iso(new Date(y,m,Math.min(dom,dim)));if(c>=from)return c}return null}
function range(off){off=off||0;const t=today();if(ui.mode==='month'){const d=pd(t);return monthOf(iso(new Date(d.getFullYear(),d.getMonth()+off,1)))}let p=periodOf(t);for(let i=0;i<-off;i++)p=periodOf(addDays(p.start,-1));return p}
function startDate(){let d=C.settings.start||today();T.forEach(x=>{if(x.d<d)d=x.d});return d>today()?today():d}
function minOff(){return offFor(startDate(),true)}
function offFor(date,raw){const t=today();if(!raw){const st=startDate();if(date<st)date=st}if(date>=t)return 0;if(ui.mode==='month'){const a=pd(t),b=pd(date);return Math.min(0,(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth())}let p=periodOf(t),n=0;while(p.start>date&&n<600){p=periodOf(addDays(p.start,-1));n++}return -n}

/* ---------- money ---------- */
const SYM={CRC:'₡',USD:'$',EUR:'€',MXN:'MX$',COP:'COL$',GBP:'£',GTQ:'Q',PEN:'S/',CLP:'CLP$',ARS:'AR$',BRL:'R$',CAD:'CA$'};
const symOf=cur=>SYM[cur]||cur+' ';
function fmtN(n,cur){n=Math.abs(r2(n||0));const cm=C.settings.cents||'auto',dec=cm==='never'&&cur!=='USD'?0:cm==='always'||cur==='USD'||Math.abs(n-Math.round(n))>0.004?2:0;if(dec===0)n=Math.round(n);return n.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})}
function fmt(n,cur){cur=cur||C.settings.base;return(r2(n||0)<0?'−':'')+symOf(cur)+fmtN(n,cur)}
const N=(k,v,cur)=>{cur=cur||C.settings.base;if(cur!=='USD')v=Math.round(v);return`${r2(v)<0?'−':''}<span class="cur">${symOf(cur)}</span><span data-k="${k}" data-num="${Math.abs(r2(v))}" data-cur="${cur}">${fmtN(v,cur)}</span>`};
const fxOf=cur=>cur===C.settings.base?1:(+C.settings.fx||1);
const acc=id=>C.accounts.find(a=>a.id===id);
/* hidden accounts keep their history and still count in totals; they just leave lists and pickers
   (they come back on their own if they get draft lines) */
const vis=a=>!!a&&(!a.hidden||((D.cards[a.id]||{}).lines||[]).some(l=>num(l.amt)>0));
const visAccs=()=>C.accounts.filter(vis);
const cat=id=>C.cats.find(a=>a.id===id);
const fund=id=>C.funds.find(a=>a.id===id);
const isLoan=f=>!!(f&&f.loan),loanList=()=>C.funds.filter(isLoan),goalFunds=()=>C.funds.filter(f=>!isLoan(f));
const loanName=f=>String(f.name||'').replace(/^\s*pr[eé]stamos?\s*[-–:]?\s*/i,'')||f.name;
const curOf=id=>(acc(id)||{}).cur||C.settings.base;
const toBase=(amt,id)=>r2(amt*fxOf(curOf(id)));
const isCard=a=>a&&a.kind==='card';

/* ---------- derived ---------- */
function balances(upTo){const b={};C.accounts.forEach(a=>b[a.id]=isCard(a)?-(+a.open||0):(+a.open||0));
  T.forEach(x=>{if(upTo&&x.d>upTo)return;if(x.t==='expense'&&x.a in b)b[x.a]-=x.amt;else if((x.t==='income'||x.t==='adjust')&&x.a in b)b[x.a]+=x.amt;
    else if(x.t==='transfer'){if(x.a in b)b[x.a]-=x.amt;if(x.to in b)b[x.to]+=(x.toAmt!=null?x.toAmt:x.amt)}});
  for(const k in b)b[k]=r2(b[k]);return b}
function fundBals(upTo){const b={};C.funds.forEach(f=>b[f.id]=+f.open||0);
  T.forEach(x=>{if(upTo&&x.d>upTo)return;if(x.t==='fund'){if(x.f in b)b[x.f]+=x.amt;if(x.ff in b)b[x.ff]-=x.amt}
    else if(x.f&&x.f in b)b[x.f]+=fundDelta(x)});
  for(const k in b)b[k]=r2(b[k]);return b}
const isSav=id=>{if(!feat('funds'))return false;const a=acc(id);return !!(a&&!isCard(a)&&a.savings)};
function fundDelta(x){if(x.fd!=null)return x.fd;if(x.t==='expense')return isSav(x.a)?-x.base:0;if(x.t==='income')return isSav(x.a)?x.base:0;
  if(x.t==='transfer'){const o=isSav(x.a),i=isSav(x.to);return i&&!o?r2((x.toAmt!=null?x.toAmt:x.amt)*fxOf(curOf(x.to))):o&&!i?-x.base:0}return 0}
function fundRole(o){if(!feat('funds'))return'';if(o.t==='expense')return isSav(o.a)?'out':'tag';if(o.t==='income')return isSav(o.a)?'in':'';if(o.t==='transfer'){const f=isSav(o.a),t=isSav(o.to);return t&&!f?'in':f&&!t?'out':''}return''}
function savePlan(s){const P=Math.max(1,Math.round(1/payFactor())),planned=C.funds.filter(f=>+f.monthly>0),srcs=visAccs().filter(a=>!isCard(a)&&!a.savings),dsts=visAccs().filter(a=>!isCard(a)&&a.savings);
  const from=acc(ui.sv.from)||srcs.find(a=>s.bal[a.id]>0)||srcs[0],to=acc(ui.sv.to)||dsts[0],done={};
  T.forEach(x=>{if(x.t==='transfer'&&x.f&&inR(x,s.p)){const d=fundDelta(x);if(d>0)done[x.f]=(done[x.f]||0)+d}});
  const val=f=>ui.plan[f.id]!=null?ui.plan[f.id]:Math.max(0,r2(f.monthly/P-(done[f.id]||0)));
  const tot=planned.reduce((t,f)=>t+num(val(f)),0);
  return{P,planned,srcs,dsts,from,to,done,val,tot,after:from?r2(s.bal[from.id]-tot/fxOf(from.cur)):0}}
const inR=(x,r)=>x.d>=r.start&&x.d<=r.end;
function spent(r){const m={};let fromFunds=0;T.forEach(x=>{if(x.t==='expense'&&inR(x,r)){if(x.f){if(!(fund(x.f)&&isLoan(fund(x.f))))fromFunds+=x.base}else if(!x.plan)m[x.c||'']=(m[x.c||'']||0)+x.base}});return{m,fromFunds}}
function budgetOf(c){const b=+c.budget||0;return ui.mode==='month'?b:r2(b*payFactor())}
function draftSum(id){return -effSum(id)}
function stats(off){off=off||0;const r=range(off),past=off<0,t=past?r.end:today(),bal=balances(past?r.end:null),fb=fundBals(past?r.end:null),sp=spent(r);
  const exp=C.cats.filter(c=>c.kind==='expense');
  let budget=0,used=0;exp.forEach(c=>{budget+=budgetOf(c);used+=sp.m[c.id]||0});used+=sp.m['']||0;
  const len=dayDiff(r.start,r.end)+1,done=Math.min(len,Math.max(0,dayDiff(r.start,t)+1)),elapsed=done/len;
  let avail=0,saved=0,owed=0,drafted=0;
  C.accounts.forEach(a=>{const v=bal[a.id]*fxOf(a.cur);if(isCard(a)){owed+=-v;drafted+=past?0:draftSum(a.id)*fxOf(a.cur)}else if(a.savings)saved+=v;else avail+=v});
  const funds=Object.values(fb).reduce((s,v)=>s+v,0),lentOut=r2(loanList().reduce((t,f)=>t-(fb[f.id]||0),0)),fundsReal=r2(funds+lentOut);
  return{t,r,bal,fb,sp,budget,used,left:budget-used,len,done,elapsed,avail,saved,owed,drafted,funds,fundsReal,lentOut,drift:r2(funds-saved),p:periodOf(today()),past}}

function flags(s){const F=[],t=s.t;const add=(lv,tag,html,go)=>F.push({lv,tag,html,go});
  C.cats.filter(c=>c.kind==='expense'&&+c.budget>0).forEach(c=>{const b=budgetOf(c),u=s.sp.m[c.id]||0;
    if(u>b+0.5)add('bad','Over',`<b>${esc(c.name)}</b> is ${fmt(u-b)} over its ${ui.mode==='month'?'monthly':esc(PW())} budget`);
    else if(u/b>s.elapsed+0.2&&u/b>0.5)add('warn','Fast',`<b>${esc(c.name)}</b> is running ahead: ${Math.round(u/b*100)}% used with ${Math.round(s.elapsed*100)}% of the ${ui.mode==='month'?'month':'period'} gone`)});
  if(s.left<0)add('bad','Over',`You have spent <b>${fmt(-s.left)}</b> more than this ${ui.mode==='month'?'month':'period'}'s total budget`);
  if(s.past)return F;
  visAccs().forEach(a=>{const v=s.bal[a.id];
    if(!isCard(a)&&v<-0.5)add('bad','Negative',`<b>${esc(a.name)}</b> shows a balance of ${fmt(v,a.cur)}`,'payday');
    const df=feat('payday')?draftDiff(a.id,s.bal):null;if(df!=null&&Math.abs(df)>=1)add('warn','Draft',`<b>${esc(a.name)}</b> is ${fmt(Math.abs(df),a.cur)} away from the bank balance`,'drafts:'+a.id);
    if(isCard(a)){
      const pay=nextDay(a.pay,t),cut=nextDay(a.cut,t);
      if(pay&&-v>0.5&&dayDiff(t,pay)<=5)add(dayDiff(t,pay)<=1?'bad':'warn','Due',`<b>${esc(a.name)}</b> payment is due ${when(pay)}: ${fmt(-v,a.cur)} owed`,'payday');
      if(cut&&dayDiff(t,cut)<=3)add('','Closing',`<b>${esc(a.name)}</b> statement closes ${when(cut)}`)}});
  const m=monthOf(t),paid=new Set(T.filter(x=>x.t==='expense'&&inR(x,m)).map(x=>x.c));
  C.cats.filter(c=>c.kind==='bill'&&!planCat(c)&&+c.due&&!paid.has(c.id)).forEach(c=>{const dim=pd(m.end).getDate(),due=iso(new Date(pd(t).getFullYear(),pd(t).getMonth(),Math.min(+c.due,dim))),n=dayDiff(t,due);
    if(n<0)add('bad','Late',`<b>${esc(c.name)}</b> was due ${nice(due)} and is not recorded as paid`);else if(n<=4)add('warn','Due',`<b>${esc(c.name)}</b> is due ${when(due)} (${fmt(+c.budget||0)})`)});
  if(feat('funds')&&C.funds.length&&Math.abs(s.drift)>=1)add('warn','Drift',s.drift>0?`Funds add up to <b>${fmt(s.drift)}</b> more than your savings accounts${loanList().length?' plus what you are owed':''} hold`:`Savings accounts hold <b>${fmt(-s.drift)}</b> that is not assigned to any fund`,'funds');
  if(feat('monthly'))planFlags(t).forEach(f=>add(f.lv,f.tag,f.html,'plans'));
  const old=!feat('payday')?[]:visAccs().filter(a=>!isCard(a)&&a.checked&&dayDiff(a.checked,t)>20&&Math.abs(s.bal[a.id])>0.5);
  if(old.length)add('','Check',`${old.length} account${old.length>1?'s':''} not checked against the bank in over 20 days: ${old.map(a=>esc(a.name)).join(', ')}`,'payday');
  const n=dayDiff(t,s.p.next);if(n<=2)add('ok','Payday',`Payday ${when(s.p.next)}. Your review is ready.`,'payday');
  const o={bad:0,warn:1,'':2,ok:3};return F.sort((a,b)=>o[a.lv]-o[b.lv])}
function when(d){const n=dayDiff(today(),d);return n===0?'today':n===1?'tomorrow':n<0?Math.abs(n)+' days ago':'in '+n+' days ('+nice(d)+')'}

/* ---------- server storage ---------- */
let me=null,rev=0,needSync=false,dirtyC=0,dirtyD=0,tC,tD;
async function api(method,url,body){let r;
  try{r=await fetch(url,{method,credentials:'same-origin',headers:{'Content-Type':'application/json','X-Requested-With':'quincena'},body:body===undefined?undefined:JSON.stringify(body)})}
  catch(e){if(!stale){stale=true;render()}throw{status:0,message:'You seem to be offline.'}}
  let j=null;try{j=await r.json()}catch(e){}
  if(stale){stale=false;render()}
  if(r.status===401&&me){me=null;loaded=false;ui.auth.mode='in';ui.auth.err='Your session ended. Sign in again.';render();throw{status:401,message:'Signed out'}}
  if(!r.ok)throw{status:r.status,message:(j&&j.error)||'The request failed.',body:j};
  if(method!=='GET'&&j&&j.rev){if(j.rev>rev+1)needSync=true;rev=Math.max(rev,j.rev)}
  return j}
function fail(e){if(e&&e.status===401)return;toast(e&&e.status===0?'You are offline. That change was not saved.':(e&&e.message)||'Could not save. Try again.')}
function saveCfg(){dirtyC++;clearTimeout(tC);tC=setTimeout(async()=>{const n=dirtyC;try{await api('PUT','/api/config',C);if(dirtyC===n)dirtyC=0}catch(e){fail(e)}},500)}
async function flushSaves(){if(dirtyC){clearTimeout(tC);dirtyC=0;try{await api('PUT','/api/config',C)}catch(e){}}if(dirtyD){clearTimeout(tD);dirtyD=0;try{await api('PUT','/api/drafts',D)}catch(e){}}}
function saveDr(){dirtyD++;clearTimeout(tD);tD=setTimeout(async()=>{const n=dirtyD;try{await api('PUT','/api/drafts',D);if(dirtyD===n)dirtyD=0}catch(e){fail(e)}},500)}
async function putTx(x){const id=x.id||uid(),body=clone(x);delete body.id;body.ts=Date.now();
  try{await api('PUT','/api/tx/'+encodeURIComponent(id),body)}catch(e){fail(e);return null}
  touchAcc(x.a);touchAcc(x.to);const row=Object.assign({id},body),i=T.findIndex(y=>y.id===id);if(i>=0)T[i]=row;else T.push(row);sortT();render();return id}
async function delTx(id){try{await api('DELETE','/api/tx/'+encodeURIComponent(id))}catch(e){return fail(e)}T=T.filter(x=>x.id!==id);render()}
function sortT(){T.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(b.ts||0)-(a.ts||0))}
async function loadState(){const s=await api('GET','/api/state');C=norm(s.config||{});if(!C.settings.features&&!C.accounts.length&&!C.cats.length){C.settings.features=Object.assign({},PRESETS.simple);C.settings.fresh=1}if(C._loanMig){delete C._loanMig;saveCfg()}if(C.settings.payDefault==null){const since=addDays(today(),-90),n={};(s.tx||[]).forEach(x=>{if(x.d>=since&&x.a&&C.accounts.some(a=>a.id===x.a&&!a.savings&&a.kind!=='card'))n[x.a]=(n[x.a]||0)+1});const best=Object.keys(n).sort((p,q)=>n[q]-n[p])[0];if(best){C.settings.payDefault=best;saveCfg()}}D=s.drafts&&s.drafts.cards?s.drafts:{cards:{}};T=s.tx||[];sortT();rev=s.rev;needSync=false;loaded=true;initUi();refreshTabs();render();
  if(C.settings.fxAuto&&C.settings.fxDate!==today())acts.fxFetch({quiet:'1'})}
async function sync(){if(!me||!loaded||dirtyC||dirtyD||imp.state==='writing'||ui.edit||document.hidden)return;
  try{const r=await api('GET','/api/rev');if(r.rev!==rev||needSync)await loadState()}catch(e){}}
async function boot(){document.title=APPNAME;try{const v=localStorage.getItem('quincena-desk');ui.desk=v!=null?v==='1':!!(window.matchMedia&&matchMedia('(min-width:901px)').matches)}catch(e){}
  window.addEventListener('hashchange',route);window.addEventListener('resize',moveInd);window.addEventListener('focus',sync);document.addEventListener('visibilitychange',sync);setInterval(sync,20000);
  try{const r=await api('GET','/api/me');await enter(r.user)}
  catch(e){const b=e.body||{};ui.auth.first=!!b.firstUser;ui.auth.signup=!!b.signup;ui.auth.canRemember=b.canRemember!==false;ui.auth.mode=b.firstUser?'up':'in';if(e.status===0)ui.auth.err='The server cannot be reached. Check your connection.';render()}}
async function enter(user){me=user;const a=ui.auth;a.err='';a.busy=false;
  if(me.mustChange){a.mode='change';a.tmp=a.pass;a.pass='';a.pass2='';return render()}
  a.pass='';a.pass2='';a.tmp='';a.ans='';a.question='';ui.users=null;shell();route();try{await loadState()}catch(e){fail(e)}}
function initUi(){if(!ui._modeSet){ui._modeSet=1;ui.mode=C.settings.viewMode==='month'?'month':'period'}const lu=C.settings.dateDefault==='today'?today():lastUsedDate();if(!ui.qa.d)ui.qa.d=lu;if(!ui.dd)ui.dd=lu;const first=acc(C.settings.payDefault)||visAccs().find(a=>!isCard(a)&&!a.savings)||C.accounts[0];if(first&&!ui.qa.a)ui.qa.a=first.id}

/* ---------- sign-in screen ---------- */
const qText=a=>a.q==='own'?String(a.qOwn||'').trim():a.q;
const qFields=(p,a)=>`<label class="f">Secret question<select id="${p}-q" data-b="${p}.q">${QUESTIONS.map(q=>opt(q,q,a.q)).join('')}${opt('own','Write my own question…',a.q)}</select></label>
  ${a.q==='own'?`<label class="f">Your question<input id="${p}-qown" type="text" maxlength="140" data-b="${p}.qOwn" value="${esc(a.qOwn)}" autocomplete="off"></label>`:''}
  <label class="f">Answer<input id="${p}-ans" type="text" data-b="${p}.ans" value="${esc(a.ans)}" autocomplete="off" spellcheck="false"><span class="hint">Used to reset a forgotten password. Capitals, accents and extra spaces don’t matter.</span></label>`;
function paintAuth(){const a=ui.auth,ae=document.activeElement,fid=ae&&ae.id,ss=ae&&ae.selectionStart,m=a.mode,up=m==='up';document.body.classList.remove('desk-open');
  const idIn=`<label class="f">${IDL}<input id="auth-email" type="${LOCAL?'text':'email'}" autocomplete="username" autocapitalize="none" spellcheck="false" data-b="auth.email" value="${esc(a.email)}"></label>`;
  const pw=(id,b,label,auto,hint)=>`<label class="f">${label}<input id="${id}" type="password" autocomplete="${auto}" data-b="${b}" value="${esc(setPathGet(b))}">${hint?`<span class="hint">${hint}</span>`:''}</label>`;
  const rem=a.canRemember===false||m==='change'?'':`<label class="check"><input id="auth-rem" type="checkbox" data-b="auth.remember" ${a.remember?'checked':''}><span>${LOCAL?'Stay signed in on this computer':'Keep me signed in on this device'}<small>${a.remember?(LOCAL?'Opens straight to your money until you sign out.':'Stays signed in for 30 days.'):(LOCAL?'Asks for your password each time '+esc(APPNAME)+' opens.':'Signs out when you close the browser.')}</small></span></label>`;
  const link=(v,t)=>`<button type="button" class="link" data-act="authMode" data-v="${v}">${t}</button>`;
  let title,sub,body,btn,foot='';
  if(m==='up'){title=a.first?'Set up the first account':'Create your account';sub=a.first?'This account will be the super administrator and can manage everyone else.':'Your budget, accounts and funds are private to you.';
    body=`<label class="f">Your name<input id="auth-name" type="text" autocomplete="name" data-b="auth.name" value="${esc(a.name)}"></label>${idIn}<div class="g2">${pw('auth-pass','auth.pass','Password','new-password')}${pw('auth-pass2','auth.pass2','Repeat it','new-password')}</div><span class="hint" style="margin-top:-10px">At least 8 characters.</span>${qFields('auth',a)}`;
    btn='Create account';foot=a.first?'':'Already have an account? '+link('in','Sign in')}
  else if(m==='forgot'){title='Reset your password';
    if(!a.question){sub='Answer your secret question to choose a new password. Your data stays exactly as it is.';body=idIn;btn='Continue'}
    else{sub=`For <b>${esc(a.email.trim())}</b>`;body=`<div class="qbox"><span class="muted small">Your secret question</span><b>${esc(a.question)}</b></div><label class="f">Answer<input id="auth-ans" type="text" autocomplete="off" spellcheck="false" data-b="auth.ans" value="${esc(a.ans)}"></label><div class="g2">${pw('auth-pass','auth.pass','New password','new-password')}${pw('auth-pass2','auth.pass2','Repeat it','new-password')}</div><span class="hint" style="margin-top:-10px">At least 8 characters.</span>`;btn='Reset password'}
    foot=link('in','Back to sign in')}
  else if(m==='change'){title='Choose your own password';sub=me&&me.needQuestion?'You signed in with a temporary password. Pick your own password and a secret question, so you can reset it yourself if you ever forget it.':'You signed in with a temporary password. Pick your own to continue.';
    body=`${a.tmp?'':pw('auth-tmp','auth.tmp','Temporary password','current-password')}<div class="g2">${pw('auth-pass','auth.pass','New password','new-password')}${pw('auth-pass2','auth.pass2','Repeat it','new-password')}</div><span class="hint" style="margin-top:-10px">At least 8 characters.</span>${me&&me.needQuestion?qFields('auth',a):''}`;
    btn='Save and continue';foot='<button type="button" class="link" data-act="logout">Sign out</button>'}
  else{title='Welcome back';sub='Sign in to pick up where you left off.';body=`${idIn}${pw('auth-pass','auth.pass','Password','current-password')}`;btn='Sign in';
    foot=`${link('forgot','Forgot your password?')}${a.signup?' · New here? '+link('up','Create an account'):''}`}
  $('app').innerHTML=`<div class="authwrap"><form class="authcard" id="authForm" novalidate>
  <div class="brand"><img class="logo" src="icons/icon-64.png" alt=""><b>${esc(APPNAME)}</b></div><h1>${title}</h1><p class="muted">${sub}</p>${body}${rem}
  ${a.err?`<div class="autherr" role="alert">${esc(a.err)}</div>`:''}
  <button class="btn pri" type="submit" ${a.busy?'disabled':''}>${a.busy?'One moment…':btn}</button>
  ${foot?`<p class="muted small" style="text-align:center;margin:0">${foot}</p>`:''}
  ${!a.signup&&m==='in'?'<p class="muted small" style="text-align:center;margin:0">New accounts are created by an administrator.</p>':''}
  </form></div>`;
  if(fid){const n=$(fid);if(n){n.focus();try{if(ss!=null)n.setSelectionRange(ss,ss)}catch(e){}}}}
function setPathGet(path){return path.split('.').reduce((o,k)=>o==null?'':o[k],ui)||''}
async function authSubmit(){const a=ui.auth;if(a.busy)return;const m=a.mode,idl=IDL.toLowerCase();
  const bad=(m==='in'&&(!a.email.trim()||!a.pass)&&`Enter your ${idl} and password.`)
    ||(m==='up'&&((!a.email.trim()&&`Choose a ${idl}.`)||(a.pass.length<8&&'Use a password of at least 8 characters.')||(a.pass!==a.pass2&&'The two passwords do not match.')||(!qText(a)&&'Choose a secret question.')||(!a.ans.trim()&&'Write an answer to your secret question.')))
    ||(m==='forgot'&&!a.question&&!a.email.trim()&&`Enter your ${idl}.`)
    ||(m==='forgot'&&a.question&&((!a.ans.trim()&&'Write your answer.')||(a.pass.length<8&&'Use a new password of at least 8 characters.')||(a.pass!==a.pass2&&'The two passwords do not match.')))
    ||(m==='change'&&((!a.tmp&&'Enter the temporary password you signed in with.')||(a.pass.length<8&&'Use a new password of at least 8 characters.')||(a.pass!==a.pass2&&'The two passwords do not match.')||(me.needQuestion&&!qText(a)&&'Choose a secret question.')||(me.needQuestion&&!a.ans.trim()&&'Write an answer to your secret question.')));
  if(bad){a.err=bad;return render()}
  a.busy=true;a.err='';render();
  try{let r;
    if(m==='in')r=await api('POST','/api/auth/login',{email:a.email,password:a.pass,remember:!!a.remember});
    else if(m==='up')r=await api('POST','/api/auth/register',{email:a.email,name:a.name,password:a.pass,question:qText(a),answer:a.ans,remember:!!a.remember});
    else if(m==='forgot'&&!a.question){const q=await api('POST','/api/auth/forgot',{email:a.email});a.question=q.question;a.busy=false;a.pass='';a.pass2='';a.ans='';return render()}
    else if(m==='forgot')r=await api('POST','/api/auth/reset',{email:a.email,answer:a.ans,password:a.pass,remember:!!a.remember});
    else{const nq=me.needQuestion;r=await api('POST','/api/auth/password',{current:a.tmp,next:a.pass,question:nq?qText(a):undefined,answer:nq?a.ans:undefined});if(!r||!r.user)r={user:Object.assign({},me,{mustChange:false,needQuestion:false})}}
    a.busy=false;const wasReset=m==='forgot';await enter(r.user);if(wasReset)toast('Password changed. You are signed in.')}
  catch(e){a.busy=false;a.err=e.message||'That did not work. Try again.';render()}}

/* ---------- account, users, backup ---------- */
function accountSec(){const p=ui.pw,q=ui.sq;
  return sec('Your account',`<span class="aside">${esc(me.email)} · ${ROLE_NAME[me.role]||me.role}</span>`,`<div class="form">
  <label class="f">Name<input id="acc-name" type="text" value="${esc(me.name||'')}" data-me="name"></label>
  ${LOCAL&&me.canRemember?`<label class="check"><input id="acc-rem" type="checkbox" ${me.remember?'checked':''}><span>Stay signed in on this computer<small>Opens straight to your money until you sign out. Anyone who uses this Windows account could open it, so turn it off on a shared login.</small></span></label>`:''}
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="logout">Sign out</button>${LOCAL?'':'<button class="btn danger" data-act="logoutAll">Sign out on every device</button>'}</div></div>`)
  +sec('Password','',`<div class="form"><div class="g2"><label class="f">Current password<input id="pw-cur" type="password" autocomplete="current-password" data-b="pw.cur" value="${esc(p.cur)}"></label>
  <label class="f">New password<input id="pw-next" type="password" autocomplete="new-password" data-b="pw.next" value="${esc(p.next)}"></label></div>
  <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><button class="btn" data-act="changePass">Change password</button><span class="muted small">At least 8 characters.</span></div>${LOCAL?'':'<p class="muted small" style="margin:0">Changing your password signs out your other devices.</p>'}</div>`)
  +sec('Secret question',me.needQuestion?'<span class="tag warn">not set</span>':'',`<div class="form">
  ${me.needQuestion?'<p class="muted small" style="margin:0">Add one so you can reset a forgotten password yourself, without losing anything.</p>':`<div class="qbox"><span class="muted small">Your question now</span><b>${esc(me.question||'')}</b></div>`}
  ${qFields('sq',q)}<label class="f">Your password<input id="sq-cur" type="password" autocomplete="current-password" data-b="sq.cur" value="${esc(q.cur)}"><span class="hint">Needed to change the question.</span></label>
  <div><button class="btn" data-act="saveSecret">${me.needQuestion?'Save secret question':'Change secret question'}</button></div></div>`)}
function whereSec(){return''}
function gotUsers(r){ui.users=r.users||[];ui.signupOpen=!!r.signup;ui.canSignup=!!r.canSignup;ui.canAdmin=!!r.canAdmin;ui.legacy=+r.legacy||0}
async function loadUsers(){try{gotUsers(await api('GET','/api/users'));render()}catch(e){ui.users=[];fail(e)}}
const isAdmin=()=>!!me&&(me.role==='super'||me.role==='admin');
function usersSec(){if(!isAdmin())return'';if(ui.users===null){ui.users=[];loadUsers()}const n=ui.nu,ago=d=>d?new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'never';
  const roleCell=u=>u.manage&&ui.canAdmin?`<select id="ur-${u.id}" data-urole="${u.id}">${opt('user','Member',u.role)}${opt('admin','Administrator',u.role)}</select>`:`<span class="tag${u.role==='super'?' ok':''}">${ROLE_NAME[u.role]||u.role}</span>`;
  return (ui.canSignup?sec('Sign-up','',`<label class="check"><input id="signup-open" type="checkbox" ${ui.signupOpen?'checked':''}><span>Let people create their own accounts<small>${ui.signupOpen?'Anyone who opens '+esc(APPNAME)+(LOCAL?' on this computer':'')+' can make an account. Each person only ever sees their own money.':'Only administrators can add people.'}</small></span></label>`):'')
  +sec('People',`<span class="aside">${ui.users.length} account${ui.users.length===1?'':'s'}</span>`,`<div class="plist">${ui.users.map(u=>`<div class="prow">
  <div class="pmain"><div><b>${esc(u.name||u.email)}</b>${u.id===me.id?' <span class="tag">you</span>':''}${u.disabled?' <span class="tag warn">disabled</span>':''}${u.must_change?' <span class="tag">temporary password</span>':''}${!u.has_question&&!u.must_change?' <span class="tag warn">no secret question</span>':''}</div>
  <div class="m">${esc(u.email)} · last sign-in ${ago(u.last_login)}</div></div>
  <div class="pctl">${roleCell(u)}${u.manage?`<input id="rp-${u.id}" type="text" data-b="reset.${u.id}" value="${esc(ui.reset[u.id]||'')}" placeholder="New temporary password" autocomplete="off"><button class="btn sm" data-act="userReset" data-id="${u.id}">Reset</button>
  <button class="btn sm" data-act="userToggle" data-id="${u.id}" data-on="${u.disabled?'1':''}">${u.disabled?'Enable':'Disable'}</button><button class="btn sm danger" data-act="userDel" data-id="${u.id}">${ui.confirm==='user'+u.id?'Confirm delete':'Delete'}</button>`:''}</div></div>`).join('')}</div>
  <p class="muted small">Resetting a password keeps that person’s data; they choose their own password the next time they sign in. ${LOCAL?'Each person’s data is encrypted with their own key, so nobody can read someone else’s data.':'Each person only ever sees their own money.'}</p>`)
  +sec('Add someone','',`<div class="g2" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end"><label class="f">${IDL}<input id="nu-email" type="text" data-b="nu.email" value="${esc(n.email)}" autocomplete="off" autocapitalize="none"></label><label class="f">Name<input id="nu-name" type="text" data-b="nu.name" value="${esc(n.name)}" autocomplete="off"></label>
  <label class="f">Temporary password<input id="nu-pass" type="text" data-b="nu.pass" value="${esc(n.pass)}" autocomplete="off"></label>${ui.canAdmin?`<label class="f">Role<select id="nu-role" data-b="nu.role">${opt('user','Member',n.role)}${opt('admin','Administrator',n.role)}</select></label>`:''}
  <button class="btn pri" data-act="userAdd">Create account</button></div>
  <p class="muted small">Give them the temporary password yourself. The first time they sign in they choose their own password and a secret question.</p>`)
  +(ui.legacy?sec('Unencrypted copies from before sign-in','',`<div class="form"><p class="muted small" style="margin:0">Your data from before accounts existed was moved into your account and encrypted. The original unencrypted files (${ui.legacy}) are still in the data folder, in “legacy-plain”. Delete them once you have checked everything looks right.</p>
  <div><button class="btn danger" data-act="legacyDel">${ui.confirm==='legacy'?'Confirm: delete the unencrypted copies':'Delete unencrypted copies'}</button></div></div>`):'')}
function backupSec(){return sec('Backup and restore','',`<div class="form"><div><button class="btn" data-act="backup">Download a backup</button> <span class="muted small">Everything of yours in one file: settings, drafts and every movement.</span></div>
  <label class="f">Restore from a backup file<input id="restoreFile" type="file" accept=".json,application/json"></label>
  <label class="f">Or paste backup text<textarea id="restoreText" rows="3" data-b="restoreText" placeholder="Paste what “Copy a backup” gave you in the earlier version of Quincena">${esc(ui.restoreText)}</textarea></label>
  <div><button class="btn danger" data-act="restoreText" ${ui.restoreText.trim()?'':'disabled'}>${ui.confirm==='restore'?'Confirm: replace everything':'Restore from the pasted text'}</button> <span class="muted small">Restoring replaces all of your current data.</span></div></div>`)}
async function doRestore(text){let j;try{j=JSON.parse(text)}catch(e){return toast('That is not a backup file.')}
  const body={config:j.config||j.C,drafts:j.drafts||j.D,movements:j.movements||j.tx||j.T||[]};if(!body.config||!Array.isArray(body.movements))return toast('That is not a backup from this app.');
  try{await api('POST','/api/restore',body);ui.restoreText='';ui.off=0;await loadState();toast(body.movements.length+' movements restored')}catch(e){fail(e)}}

/* ---------- rendering ---------- */
/* tabs follow the features that are switched on */
function views(){return[['home','Home'],feat('payday')&&['drafts','Check-in'],['movements','Movements'],feat('funds')&&['funds',feat('loans')?'Savings':'Funds'],feat('monthly')&&['plans','Monthly'],['setup','Settings']].filter(Boolean)}
const VIEW_ALIAS={payday:'drafts',checkin:'drafts','check-in':'drafts',loans:'funds',accounts:'setup'};
function shell(){$('app').innerHTML=`<header class="top"><div class="brand"><img class="logo" src="icons/icon-64.png" alt=""><b>${esc(APPNAME)}</b><small id="sub"></small></div>
  <nav class="tabs" id="tabs" aria-label="Sections">${tabsHtml()}</nav>
  <button class="add" id="addBtn" data-act="toggleDesk" aria-expanded="false"><span class="plus" aria-hidden="true">+</span><span id="addLb">Add</span></button>
  <button class="who" data-act="goAccount" title="${esc(me?(me.name||me.email)+' · '+(ROLE_NAME[me.role]||''):'')}" aria-label="Your account">${esc(((me&&(me.name||me.email))||'?').trim()[0].toUpperCase())}</button></header>
  <div class="shell" id="shell"><main id="main"></main><aside id="desk" aria-label="Add a movement"><div class="deskcol" id="deskCol"><div class="slip" id="deskIn"></div></div></aside></div>
  <div class="scrim" id="scrim" data-act="toggleDesk"></div>
  <div class="modal" id="modal" data-act="closeEdit"><div class="sheet" id="modalIn" data-stop="1"></div></div><div class="toast" id="toast" role="status"></div>`}
function tabsHtml(){return views().map(v=>`<button data-act="go" data-v="${v[0]}">${v[1]}</button>`).join('')+'<i class="ind" id="ind"></i>'}
function refreshTabs(){const t=$('tabs');if(t){t.innerHTML=tabsHtml()}if(!views().some(v=>v[0]===ui.view)){ui.view='home';location.hash='home'}}
function route(){let h=location.hash.replace('#','');if(h==='payday')ui.openAcc='__check';if(h==='loans')ui.scrollTo='loans';h=VIEW_ALIAS[h]||h;ui.view=views().some(v=>v[0]===h)?h:'home';render()}
function moveInd(){const b=document.querySelector('#tabs button.on'),i=$('ind');if(b&&i){i.style.width=b.offsetWidth+'px';i.style.top=b.offsetTop+'px';i.style.height=b.offsetHeight+'px';i.style.transform='translateX('+b.offsetLeft+'px)'}}
let raf=0,lastView='',enterAt=-1e9,entering=false;const seen=new Set();
function render(){if(drag&&drag.on){drag.pend=true;return}if(imp.state==='writing'){if(!impT)impT=setTimeout(()=>{impT=0;paint()},700);return}if(raf)return;raf=requestAnimationFrame(()=>{raf=0;paint()})}
function paint(){if(!me||me.mustChange)return paintAuth();catKeep=new Map([...document.querySelectorAll('.cat[data-ck]')].map(n=>[n.dataset.ck,n]));const ae=document.activeElement,fid=ae&&ae.id,ss=ae&&ae.selectionStart,raw=ae&&ae.value,isTxt=ae&&((ae.tagName==='INPUT'&&ae.type==='text')||ae.tagName==='TEXTAREA');
  if(loaded)ui.off=Math.max(minOff(),Math.min(0,ui.off));const sNow=stats(0),s=ui.view==='home'&&ui.off?stats(ui.off):sNow,main=$('main');
  $('sub').textContent=nice(today())+(paySched()==='monthly'&&!paydays().length?'':' · payday '+when(s.p.next));applyLook();
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===ui.view));moveInd();
  entering=loaded&&ui.view!==lastView;
  const body=!loaded?'<p class="muted">Loading…</p>':({home,drafts,movements,funds:s=>funds(s)+(feat('loans')?`<div id="loans-sec">${loans(s)}</div>`:''),plans,setup})[ui.view](s);
  main.innerHTML=(stale?'<div class="note">You are offline. Changes will not be saved until the connection is back.</div>':'')+body;
  if(entering){lastView=ui.view;enterAt=performance.now();main.classList.remove('enter');void main.offsetWidth;main.classList.add('enter')}
  const el=performance.now()-enterAt;if(el<1600)main.style.setProperty('--el',(-el)+'ms');else main.classList.remove('enter');
  const dk=deskOpen();$('shell').classList.toggle('open',dk);document.body.classList.toggle('desk-open',dk);$('addBtn').setAttribute('aria-expanded',dk);$('addLb').textContent=dk?'Close':'Add';$('addBtn').hidden=!DESK_VIEWS.includes(ui.view);
  $('deskIn').innerHTML=loaded?deskHtml(sNow):'';
  if(ui.edit)$('modalIn').innerHTML=editModal();$('modal').classList.toggle('on',!!ui.edit);
  if(ui.toast)$('toast').innerHTML=esc(ui.toast)+(ui.toastUndo&&ui.undo?'<button data-act="undo">Undo</button>':'');$('toast').classList.toggle('on',!!ui.toast);$('toast').classList.toggle('act',!!(ui.toast&&ui.toastUndo&&ui.undo));
  if(fid){const n=$(fid);if(n){n.focus();if(isTxt){n.value=raw;try{n.setSelectionRange(ss,ss)}catch(e){}}}}
  markFormulas();animate()}
const prev={},reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function animate(){keepCats();document.querySelectorAll('[data-k]').forEach(el=>{const k=el.dataset.k;
  if(el.dataset.l!=null){const l=el.dataset.l+'%',from=prev[k]!=null?prev[k]:'0%';prev[k]=l;if(from!==l&&!reduce){el.style.left=from;el.classList.add('moving');requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.left=l}));clearTimeout(el._mv);el._mv=setTimeout(()=>el.classList.remove('moving'),1400)}else el.style.left=l;return}
  if(el.dataset.w!=null){const w=el.dataset.w+'%';el.style.width=prev[k]!=null?prev[k]:'0%';prev[k]=w;requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.width=w}))}
  else if(el.dataset.num!=null){const to=+el.dataset.num,from=prev[k]!=null?prev[k]:to;prev[k]=to;if(from!==to&&!reduce){const t0=performance.now(),cur=el.dataset.cur,whole=cur!=='USD';
    (function step(now){const p=Math.min(1,(now-t0)/650),e=1-Math.pow(1-p,3);if(!el.isConnected)return;const v=from+(to-from)*e;el.textContent=p<1?fmtN(whole?Math.round(v):v,cur):fmtN(to,cur);if(p<1)requestAnimationFrame(step)})(t0)}}})}
function toast(m,u){ui.toast=m;ui.toastUndo=!!u;render();clearTimeout(toast.t);toast.t=setTimeout(()=>{ui.toast='';ui.toastUndo=false;render()},u?7000:3600)}
const opt=(v,l,sel)=>`<option value="${esc(v)}"${String(v)===String(sel||'')?' selected':''}>${esc(l)}</option>`;
const accOpts=(sel,f)=>C.accounts.filter(x=>(f?f(x):true)&&(vis(x)||x.id===sel)).map(a=>opt(a.id,a.name+(a.cur!==C.settings.base?' ('+a.cur+')':''),sel)).join('');
const fundOpts=(sel,none)=>opt('',none,sel)+goalFunds().map(f=>opt(f.id,f.name,sel)).join('')+'<option value="__newfund">+ New fund…</option>'+(feat('loans')?`<optgroup label="Loans">${loanList().map(f=>opt(f.id,f.name,sel)).join('')}<option value="__newloan">+ New loan…</option></optgroup>`:'');
function catOpts(sel,kinds){return opt('','Choose…',sel)+kinds.map(k=>{const L=C.cats.filter(c=>c.kind===k);return L.length?`<optgroup label="${k==='bill'?'Bills':k==='income'?'Income':'Spending'}">${L.map(c=>opt(c.id,c.name,sel)).join('')}</optgroup>`:''}).join('')}
const sec=(title,aside,body,cls)=>`<section class="sec ${cls||''}"><header class="sh"><h2>${title}</h2>${aside||''}</header>${body}</section>`;

function barRow(k,name,u,b,pace){const pct=b>0?Math.min(100,u/b*100):(u>0?100:0),cls=u>b+0.5?'bad':(b>0&&pace!=null&&u/b>pace+0.2&&u/b>0.5?'warn':'');
  return`<div class="brow ${cls}"><span class="n">${esc(name)}</span><div class="bar"><i data-k="${k}" data-w="${pct.toFixed(1)}"></i>${pace!=null&&b>0?`<em style="left:${(pace*100).toFixed(1)}%" title="Where an even pace would put you today"></em>`:''}</div><span class="a"><b>${fmt(u)}</b> / ${fmt(b)}${cls==='bad'?' · over':cls==='warn'?' · fast':''}</span></div>`}

function home(s){if(!C.accounts.length||C.settings.fresh)return gettingStarted();
  const F=flags(s),pct=s.budget>0?s.used/s.budget:0;
  const lab=ui.mode==='month'?pd(s.t).toLocaleDateString('en-US',s.past?{month:'long',year:'numeric'}:{month:'long'}):nice(s.r.start)+' – '+nice(s.r.end)+(s.r.end.slice(0,4)!==today().slice(0,4)?', '+s.r.end.slice(0,4):'');
  const exp=C.cats.filter(c=>c.kind==='expense');
  const m=monthOf(s.t),paid={};T.forEach(x=>{if(x.t==='expense'&&inR(x,m))paid[x.c]=(paid[x.c]||0)+x.base});
  const bills=C.cats.filter(c=>c.kind==='bill'),billTot=bills.reduce((a,c)=>a+(+c.budget||0),0),billPaid=bills.reduce((a,c)=>a+(paid[c.id]||0),0);
  let nsd='';if(+C.settings.noSpend&&T.some(x=>inR(x,m))){const days=new Set(T.filter(x=>x.t==='expense'&&inR(x,m)&&(cat(x.c)||{}).kind!=='bill').map(x=>x.d));const el=pd(s.t).getDate(),free=el-[...days].filter(d=>d<=s.t).length;
    nsd=`<div class="cell"><div class="l">No-spend days</div><div class="v">${free}${free>=+C.settings.noSpend?cat_('sleep','sm','No-spend goal reached','nsd'):''}</div><div class="s">${free>=+C.settings.noSpend?'Goal of '+(+C.settings.noSpend)+' reached this month':(+C.settings.noSpend-free)+' more to reach '+(+C.settings.noSpend)+' this month'}</div></div>`}
  const ticks=Array.from({length:s.len},(_,i)=>`<span class="${i<s.done-1?'past':i===s.done-1?'now':''}"></span>`).join('');
  const flagRows=F.map(f=>{const key=f.tag+f.html,fresh=!entering&&!seen.has(key);return`<div class="flag ${f.lv}${fresh?' thump':''}"><span class="stamp">${f.tag}</span><span>${f.html}</span>${f.go?(f.go.startsWith('drafts:')?`<button class="link go" data-act="goDraft" data-id="${f.go.slice(7)}">Open</button>`:`<button class="link go" data-act="go" data-v="${f.go}">Open</button>`):''}</div>`}).join('');
  seen.clear();F.forEach(f=>seen.add(f.tag+f.html));
  return`<section class="hero"><div class="hrow"><div class="rg" role="group" aria-label="Range"><button data-act="mode" data-v="period" class="${ui.mode==='period'?'on':''}">By ${esc(PW())}</button><button data-act="mode" data-v="month" class="${ui.mode==='month'?'on':''}">By month</button></div>
    <div class="nav"><button class="nb" data-act="shift" data-v="-1" aria-label="Earlier" ${ui.off<=minOff()?'disabled title="Nothing recorded before '+nice(startDate())+'"':''}>‹</button><input type="date" id="jump" class="jump" aria-label="Jump to a date" min="${startDate()}" max="${today()}" value="${s.past?s.r.start:today()}"><button class="nb" data-act="shift" data-v="1" aria-label="Later" ${ui.off>=0?'disabled':''}>›</button>${ui.off?'<button class="nb txt" data-act="shift" data-v="0">Back to now</button>':''}</div></div>
    ${heroCat(s,pct)}${s.budget>0?`<div class="kick">${s.past?(s.left<0?'Overspent':'Left unspent'):'Left to spend'} · ${lab}</div><div class="big ${s.left<0?'neg':''}">${N('left',s.left)}</div>`:`<div class="kick">Spent · ${lab}</div><div class="big">${N('left',s.used)}</div>`}
    <div class="meter" role="img" aria-label="${Math.round(pct*100)}% of the budget used"><i class="${pct>1?'over':''}" data-k="meter" data-w="${Math.min(100,pct*100).toFixed(1)}"></i></div>
    <div class="days" aria-hidden="true">${ticks}</div>
    <div class="sub">${s.budget>0?`<span><b>${fmt(s.used)}</b> spent of ${fmt(s.budget)}</span><span><b>${Math.round(pct*100)}%</b> of the money, <b>${Math.round(s.elapsed*100)}%</b> of the days</span>`:`<span>No budgets yet · <button class="link hero-link" data-act="setGo" data-v="budgets">set budgets</button> to see what is left</span>`}<span>${s.past?'closed':Math.max(0,s.len-s.done)+' day'+(s.len-s.done===1?'':'s')+' left'}</span>${s.sp.fromFunds?`<span>${fmt(s.sp.fromFunds)} more paid from funds</span>`:''}</div></section>
  <div class="strip">
    <div class="cell"><div class="l">${s.past?'Available at close':'Available now'}</div><div class="v">${N('avail',s.avail)}</div><div class="s">Everyday accounts and cash</div></div>
    ${visAccs().some(isCard)?`<div class="cell"><div class="l">Owed on cards</div><div class="v">${N('owed',s.owed+s.drafted)}</div><div class="s">${s.past?'At the end of '+nice(s.r.end):s.drafted?fmt(s.drafted)+' still in drafts':'Nothing in drafts'}</div></div>
    <div class="cell"><div class="l">After cards</div><div class="v ${s.avail-s.owed-s.drafted<0?'neg':''}">${N('after',s.avail-s.owed-s.drafted)}</div><div class="s">Available minus card debt</div></div>`:''}
    ${!feat('funds')?'':`<div class="cell"><div class="l">In funds</div><div class="v">${N('funds',s.fundsReal)}</div><div class="s">${Math.abs(s.drift)<1?(s.lentOut?'Savings plus '+fmt(s.lentOut)+' owed to you':'Matches savings accounts'):'Off by '+fmt(Math.abs(s.drift))}</div></div>`}${feat('nospend')?nsd:''}
  </div>
  ${ui.off===0&&feat('advice')?homePlan(s,flagRows,F):''}
  ${ui.off===0&&feat('advice')?'':sec('Needs attention',`<span class="aside">${F.filter(f=>f.lv==='bad'||f.lv==='warn').length||'nothing'} to resolve</span>`,flagRows||'<div class="flag ok"><span class="stamp">Clear</span><span>No budget, card or bill needs you right now.</span></div>')}
  ${sec('Budgets','<span class="aside">the mark shows an even pace for today</span>',(exp.map(c=>barRow('b-'+c.id,c.name,s.sp.m[c.id]||0,budgetOf(c),s.elapsed)).join('')||'<p class="muted">Add spending categories in Setup.</p>')+(s.sp.m['']?barRow('b-none','Uncategorized',s.sp.m[''],0,null):''))}
  ${feat('pace')?sec('Spending against budget',`<span class="aside">${lab}</span>`,paceChart(s)):''}
  ${trendsSec(s)}
  <div class="grid2">
  ${feat('monthly')||!bills.length?'':sec('Bills this month',`<span class="aside">${fmt(billPaid)} of ${fmt(billTot)}</span>`,`<div class="bills">${bills.map(c=>`<div class="${paid[c.id]?'done':''}" title="${fmt(+c.budget||0)}${c.due?' · due day '+c.due:''}"><span class="box">${paid[c.id]?'✓':''}</span>${esc(c.name)}</div>`).join('')||'<span class="muted">No bills yet.</span>'}</div>`)}
  ${!visAccs().some(isCard)?'':sec('Cards',feat('payday')?'<button class="link sp" data-act="go" data-v="payday">Check-in</button>':'',visAccs().filter(isCard).map(a=>{const o=-s.bal[a.id],cut=nextDay(a.cut,s.t),pay=nextDay(a.pay,s.t),dr=draftSum(a.id);
    return`<div class="row"><div><div class="t">${esc(a.name)}</div><div class="m">${cut?'closes '+nice(cut):'no cut day'} · ${pay?'pay by '+nice(pay):'no pay day'}</div></div><span class="lead"></span><div class="v">${fmt(o,a.cur)}${dr?`<div class="m">+ ${fmt(dr,a.cur)} drafted</div>`:''}</div></div>`}).join('')||'<p class="muted">No cards yet.</p>')}
  </div>
  ${sec('Accounts','',visAccs().filter(a=>!isCard(a)).map(a=>`<div class="row"><div><span class="t">${esc(a.name)}</span> ${a.savings?'<span class="tag">savings</span>':''}<div class="m">${a.checked?'checked '+nice(a.checked):'not checked yet'}</div></div><span class="lead"></span><div class="v ${s.bal[a.id]<0?'neg':''}">${fmt(s.bal[a.id],a.cur)}</div></div>`).join(''))}`}

function deskHtml(s){if(!C.accounts.length)return'<header class="sh"><h2>Add a movement</h2></header><p class="muted">Set up an account first.</p>';if(!acc(ui.qa.a)){const f=acc(C.settings.payDefault)||visAccs().find(a=>!isCard(a)&&!a.savings)||visAccs()[0];if(f)ui.qa.a=f.id}
  const rec=ui.recent.map(id=>T.find(x=>x.id===id)).filter(Boolean).slice(0,5);
  return`<header class="sh"><h2>Add a movement</h2><button class="link sp" data-act="toggleDesk">Hide</button></header>${txForm(ui.qa,'qa')}${impact(s)}
  <button class="btn pri" data-act="addTx" style="width:100%;margin-top:14px;padding:12px;border-radius:14px">Add</button>
  ${rec.length?`<div style="margin-top:18px"><h2 style="margin-bottom:6px;font-size:14px">Just added</h2>${rec.map(txRow).join('')}</div>`:''}`}

// Spending against budget: three plain numbers, one bar, and what you spent each day against an even daily share.
function paceChart(s){const n=Math.max(1,s.len),by={};
  T.forEach(x=>{if(x.t==='expense'&&inR(x,s.r)&&!x.f&&(cat(x.c)||{}).kind!=='bill')by[x.d]=(by[x.d]||0)+x.base});
  const done=Math.min(s.done,n),days=Array.from({length:n},(_,i)=>{const d=addDays(s.r.start,i);return{d,v:by[d]||0,past:i<done}});
  const spent=days.filter(x=>x.past).reduce((a,x)=>a+x.v,0),daily=Math.round(s.budget/n),paceNow=Math.round(s.budget/n*done),left=s.budget-spent;
  const daysLeft=s.past?0:Math.max(1,n-done+1),perDay=Math.round(s.past?left:left/daysLeft),over=spent>paceNow;
  const top=Math.max(daily*1.6,...days.map(x=>x.v),1),pct=v=>Math.min(100,v/top*100);
  const bars=days.map(x=>`<span class="pd${x.past?'':' fut'}${x.v>daily?' hi':''}${x.d===s.t?' now':''}" title="${nice(x.d)}: ${fmt(x.v)}"><i style="height:${x.past?Math.max(x.v?3:0,pct(x.v)):0}%"></i></span>`).join('');
  return`<div class="pace3"><div><span>Spent so far</span><b>${fmt(spent)}</b><small>of ${fmt(s.budget)}</small></div>
  <div><span>${s.past?'Even pace for the period':'Even pace by today'}</span><b>${fmt(paceNow)}</b><small>${over?`<span class="neg">${fmt(spent-paceNow)} ahead of pace</span>`:`${fmt(paceNow-spent)} under pace`}</small></div>
  <div><span>${s.past?'Left over':'You can spend per day'}</span><b class="${perDay<0?'neg':''}">${fmt(perDay)}</b><small>${s.past?'at the end of the period':`for the next ${daysLeft} day${daysLeft===1?'':'s'}`}</small></div></div>
  <div class="pbar" role="img" aria-label="${fmt(spent)} spent of ${fmt(s.budget)}"><i class="${spent>s.budget?'neg':''}" style="width:${Math.min(100,s.budget?spent/s.budget*100:0)}%"></i>${s.past?'':`<em style="left:${Math.min(100,paceNow/(s.budget||1)*100)}%" title="Even pace by today"></em>`}</div>
  <div class="pdays"><div class="pline" style="bottom:${pct(daily)}%"><span>even share ${fmt(daily)}/day</span></div>${bars}</div>
  <div class="paxis"><span>${nice(s.r.start)}</span><span class="muted">each bar is one day’s spending (bills and fund-covered spends not included)</span><span>${nice(s.r.end)}</span></div>`}

/* ---------- cats: little animated status drawings (Settings → Appearance: animated, still or hidden) ---------- */
const CATS={"sleep":"<svg viewBox=\"0 0 120 92\">\n<g class=\"k-zz\"><path class=\"k-z z1\" d=\"M78 30h8l-8 9h8\"/><path class=\"k-z z2\" d=\"M90 18h7l-7 8h7\"/><path class=\"k-z z3\" d=\"M101 6h6l-6 7h6\"/></g>\n<g class=\"k-breathe\">\n<path class=\"k-d\" d=\"M104 66c10 6 6 20-14 20H44c-6 0-6-6 0-6h44c12 0 18-6 16-14z\"/>\n<ellipse class=\"k-b\" cx=\"70\" cy=\"62\" rx=\"38\" ry=\"22\"/>\n<path class=\"k-d\" d=\"M82 50c10-4 20 2 22 12\" fill=\"none\" stroke-width=\"0\"/>\n<ellipse class=\"k-c\" cx=\"62\" cy=\"74\" rx=\"20\" ry=\"8\" opacity=\".55\"/>\n<g class=\"k-head\"><g class=\"k-ear\"><path class=\"k-b\" d=\"M14 46L12 26 28 38Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M16 42L15 31 24 38Z\"/></g>\n<path class=\"k-b\" d=\"M34 36L44 21 47 41Z\"/><path class=\"k-p\" d=\"M37 37L43 27 44 39Z\"/>\n<circle class=\"k-b\" cx=\"30\" cy=\"56\" r=\"20\"/>\n<ellipse class=\"k-c\" cx=\"29\" cy=\"64\" rx=\"11\" ry=\"8\"/>\n<path class=\"k-l\" d=\"M17 55q4 4 8 0M33 55q4 4 8 0\"/>\n<path class=\"k-p\" d=\"M27 60h4l-2 2.5z\"/><path class=\"k-l thin\" d=\"M29 62.5q-2 2.5-4 1M29 62.5q2 2.5 4 1\"/>\n<path class=\"k-w\" d=\"M18 63l-10-1M18 66l-9 2M40 63l10-1M40 66l9 2\"/></g>\n<ellipse class=\"k-c\" cx=\"46\" cy=\"80\" rx=\"9\" ry=\"5\"/><ellipse class=\"k-c\" cx=\"30\" cy=\"80\" rx=\"8\" ry=\"4.5\"/>\n</g></svg>","peek":"<svg viewBox=\"0 0 120 92\">\n<g class=\"k-bob\">\n<g class=\"k-ear\"><path class=\"k-b\" d=\"M33 46L28 12 54 30Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M36 40L33 21 48 31Z\"/></g>\n<g class=\"k-ear r\"><path class=\"k-b\" d=\"M87 46L92 12 66 30Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M84 40L87 21 72 31Z\"/></g>\n<ellipse class=\"k-b\" cx=\"60\" cy=\"60\" rx=\"34\" ry=\"28\"/>\n<ellipse class=\"k-c\" cx=\"60\" cy=\"70\" rx=\"15\" ry=\"10\"/>\n<g class=\"k-blink\"><ellipse class=\"k-e\" cx=\"46\" cy=\"56\" rx=\"9\" ry=\"10\"/><ellipse class=\"k-e\" cx=\"74\" cy=\"56\" rx=\"9\" ry=\"10\"/>\n<g class=\"k-look\"><circle class=\"k-i\" cx=\"47\" cy=\"57\" r=\"5\"/><circle class=\"k-i\" cx=\"75\" cy=\"57\" r=\"5\"/><circle class=\"k-e\" cx=\"49\" cy=\"55\" r=\"1.6\"/><circle class=\"k-e\" cx=\"77\" cy=\"55\" r=\"1.6\"/></g></g>\n<path class=\"k-p\" d=\"M57 66h6l-3 3.5z\"/><path class=\"k-l thin\" d=\"M60 69.5q-3 3-6 1M60 69.5q3 3 6 1\"/>\n<path class=\"k-w\" d=\"M44 69l-14-2M44 73l-13 3M76 69l14-2M76 73l13 3\"/></g>\n<rect class=\"k-g\" x=\"6\" y=\"78\" width=\"108\" height=\"12\" rx=\"6\"/><rect class=\"k-g3\" x=\"6\" y=\"86\" width=\"108\" height=\"4\" rx=\"2\"/>\n<g class=\"k-bob\"><ellipse class=\"k-c\" cx=\"40\" cy=\"79\" rx=\"10\" ry=\"6\"/><ellipse class=\"k-c\" cx=\"80\" cy=\"79\" rx=\"10\" ry=\"6\"/>\n<path class=\"k-l thin\" d=\"M37 77v4M41 77v4M77 77v4M81 77v4\"/></g></svg>","spook":"<svg viewBox=\"0 0 120 92\">\n<g class=\"k-bang\"><rect class=\"k-g\" x=\"102\" y=\"4\" width=\"7\" height=\"18\" rx=\"3.5\"/><circle class=\"k-g\" cx=\"105.5\" cy=\"28\" r=\"4\"/></g>\n<g class=\"k-shake\">\n<g class=\"k-tail up\"><path class=\"k-d\" d=\"M90 60c4-14 0-30 8-42 2 6 8 4 6 10 6 0 2 8 6 10-6 4-2 10-10 12 2 6-6 8-10 10z\"/></g>\n<path class=\"k-b\" d=\"M26 82V60c0-16 14-36 36-36s34 18 34 34v24h-9V66c-4 6-12 8-25 8S42 72 37 66v16z\"/>\n<g class=\"k-spike\"><path class=\"k-b\" d=\"M40 34l-4-10 10 6zM52 27l-1-11 8 9zM65 25l3-11 4 11zM78 29l7-9-1 11zM88 37l9-6-4 10z\"/></g>\n<ellipse class=\"k-c\" cx=\"62\" cy=\"62\" rx=\"14\" ry=\"8\" opacity=\".5\"/>\n<g class=\"k-head\">\n<path class=\"k-b\" d=\"M8 34L6 14 22 26Z\" stroke-linejoin=\"round\"/><path class=\"k-b\" d=\"M38 26L46 10 46 32Z\" stroke-linejoin=\"round\"/>\n<circle class=\"k-b\" cx=\"26\" cy=\"42\" r=\"18\"/>\n<ellipse class=\"k-c\" cx=\"26\" cy=\"50\" rx=\"10\" ry=\"8\"/>\n<circle class=\"k-e\" cx=\"18\" cy=\"39\" r=\"6\"/><circle class=\"k-e\" cx=\"33\" cy=\"39\" r=\"6\"/>\n<circle class=\"k-i\" cx=\"18\" cy=\"39\" r=\"2.2\"/><circle class=\"k-i\" cx=\"33\" cy=\"39\" r=\"2.2\"/>\n<ellipse class=\"k-i\" cx=\"26\" cy=\"52\" rx=\"3\" ry=\"4\"/>\n<path class=\"k-w\" d=\"M15 48l-12-3M15 52l-12 1M37 48l12-3M37 52l12 1\"/></g></g>\n<path class=\"k-sweat\" d=\"M48 22c3 4 4 6 2 8s-5 0-4-3z\"/></svg>","coins":"<svg viewBox=\"0 0 120 100\">\n<g class=\"k-spark\"><path class=\"s s1\" d=\"M14 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z\"/><path class=\"s s2\" d=\"M100 12l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z\"/><path class=\"s s3\" d=\"M104 54l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z\"/></g>\n<path class=\"k-g3\" d=\"M28 86v6c0 4 14 7 32 7s32-3 32-7v-6z\"/><ellipse class=\"k-g\" cx=\"60\" cy=\"86\" rx=\"32\" ry=\"7\"/>\n<path class=\"k-g3\" d=\"M32 78v6c0 4 12 6 28 6s28-2 28-6v-6z\"/><ellipse class=\"k-g\" cx=\"60\" cy=\"78\" rx=\"28\" ry=\"6\"/>\n<path class=\"k-g3\" d=\"M36 70v6c0 3 11 5 24 5s24-2 24-5v-6z\"/><ellipse class=\"k-g2\" cx=\"60\" cy=\"70\" rx=\"24\" ry=\"5\"/><ellipse class=\"k-g\" cx=\"60\" cy=\"70\" rx=\"17\" ry=\"3\"/>\n<g class=\"k-tail\"><path class=\"k-d\" d=\"M74 68c12 0 18-8 16-18-1-6 4-8 6-4 4 10-2 26-20 26z\"/></g>\n<path class=\"k-b\" d=\"M42 70c-2-14 4-28 18-28s20 14 18 28z\"/>\n<ellipse class=\"k-c\" cx=\"60\" cy=\"60\" rx=\"8\" ry=\"10\"/>\n<ellipse class=\"k-c\" cx=\"52\" cy=\"70\" rx=\"5\" ry=\"3\"/><ellipse class=\"k-c\" cx=\"68\" cy=\"70\" rx=\"5\" ry=\"3\"/>\n<g class=\"k-head\"><g class=\"k-ear\"><path class=\"k-b\" d=\"M44 28L40 6 56 18Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M46 24L43 12 52 19Z\"/></g>\n<g class=\"k-ear r\"><path class=\"k-b\" d=\"M76 28L80 6 64 18Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M74 24L77 12 68 19Z\"/></g>\n<circle class=\"k-b\" cx=\"60\" cy=\"30\" r=\"17\"/><ellipse class=\"k-c\" cx=\"60\" cy=\"37\" rx=\"9\" ry=\"7\"/>\n<path class=\"k-l\" d=\"M48 29q4-5 8 0M64 29q4-5 8 0\"/>\n<path class=\"k-p\" d=\"M58 34h4l-2 2.5z\"/><path class=\"k-l thin\" d=\"M60 36.5q-2 3-5 1.5M60 36.5q2 3 5 1.5\"/>\n<ellipse class=\"k-p\" cx=\"47\" cy=\"36\" rx=\"3.4\" ry=\"2\" opacity=\".55\"/><ellipse class=\"k-p\" cx=\"73\" cy=\"36\" rx=\"3.4\" ry=\"2\" opacity=\".55\"/></g></svg>","check":"<svg viewBox=\"0 0 120 100\">\n<g class=\"k-tail\"><path class=\"k-d\" d=\"M58 92c16 2 24-8 20-18-2-5 3-7 5-3 6 12-4 28-25 25z\"/></g>\n<path class=\"k-b\" d=\"M18 94c-3-20 4-40 22-40s24 20 21 40z\"/>\n<ellipse class=\"k-c\" cx=\"40\" cy=\"78\" rx=\"10\" ry=\"13\"/>\n<ellipse class=\"k-c\" cx=\"30\" cy=\"94\" rx=\"7\" ry=\"4\"/><ellipse class=\"k-c\" cx=\"48\" cy=\"94\" rx=\"7\" ry=\"4\"/>\n<g class=\"k-head\"><path class=\"k-b\" d=\"M24 34L20 10 37 22Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M26 30L23 16 33 23Z\"/>\n<path class=\"k-b\" d=\"M56 34L60 10 43 22Z\" stroke-linejoin=\"round\"/><path class=\"k-p\" d=\"M54 30L57 16 47 23Z\"/>\n<circle class=\"k-b\" cx=\"40\" cy=\"38\" r=\"18\"/><ellipse class=\"k-c\" cx=\"40\" cy=\"46\" rx=\"9\" ry=\"7\"/>\n<g class=\"k-blink\"><circle class=\"k-i\" cx=\"33\" cy=\"37\" r=\"3\"/><circle class=\"k-i\" cx=\"47\" cy=\"37\" r=\"3\"/><circle class=\"k-e\" cx=\"34\" cy=\"36\" r=\"1\"/><circle class=\"k-e\" cx=\"48\" cy=\"36\" r=\"1\"/></g>\n<path class=\"k-p\" d=\"M38 43h4l-2 2.5z\"/><path class=\"k-l thin\" d=\"M40 45.5q-2 3-5 1.5M40 45.5q2 3 5 1.5\"/>\n<path class=\"k-w\" d=\"M29 45l-12-2M29 48l-11 2M51 45l12-2M51 48l11 2\"/></g>\n<g class=\"k-sign\"><rect class=\"k-g3\" x=\"64\" y=\"22\" width=\"2\" height=\"0\"/><rect class=\"k-g\" x=\"66\" y=\"20\" width=\"48\" height=\"38\" rx=\"9\"/><rect class=\"k-g2\" x=\"66\" y=\"20\" width=\"48\" height=\"8\" rx=\"4\" opacity=\".6\"/>\n<path class=\"k-ok\" d=\"M78 40l8 8 16-16\"/><ellipse class=\"k-c\" cx=\"66\" cy=\"46\" rx=\"7\" ry=\"6\"/></g></svg>","walk":"<svg viewBox=\"0 0 100 56\">\n<g class=\"k-walk\">\n<g class=\"k-legB\"><rect class=\"k-d\" x=\"30\" y=\"34\" width=\"7\" height=\"18\" rx=\"3.5\"/><rect class=\"k-d\" x=\"60\" y=\"34\" width=\"7\" height=\"18\" rx=\"3.5\"/></g>\n<g class=\"k-tail side\"><path class=\"k-d\" d=\"M24 30c-12-2-16-12-12-22 1-3 6-2 5 2-2 8 2 14 10 14z\"/></g>\n<ellipse class=\"k-b\" cx=\"46\" cy=\"32\" rx=\"26\" ry=\"13\"/>\n<ellipse class=\"k-c\" cx=\"48\" cy=\"40\" rx=\"16\" ry=\"5\" opacity=\".5\"/>\n<g class=\"k-legA\"><rect class=\"k-b\" x=\"24\" y=\"36\" width=\"7.5\" height=\"17\" rx=\"3.7\"/><rect class=\"k-b\" x=\"64\" y=\"36\" width=\"7.5\" height=\"17\" rx=\"3.7\"/></g>\n<g class=\"k-head\"><path class=\"k-b\" d=\"M68 14L68 0 80 9Z\" stroke-linejoin=\"round\"/><path class=\"k-b\" d=\"M84 12L92 0 92 15Z\" stroke-linejoin=\"round\"/>\n<circle class=\"k-b\" cx=\"80\" cy=\"22\" r=\"13\"/><ellipse class=\"k-c\" cx=\"85\" cy=\"27\" rx=\"7\" ry=\"5\"/>\n<circle class=\"k-i\" cx=\"83\" cy=\"20\" r=\"2.3\"/><path class=\"k-p\" d=\"M89 24h3l-1.5 2z\"/><path class=\"k-w\" d=\"M86 27l12-1M86 29l11 2\"/></g>\n</g></svg>"};

Object.assign(CATS,{"run":"<svg viewBox=\"0 0 100 56\"><g class=\"k-spd\"><path d=\"M2 20h12M0 29h9M4 38h10\"/></g><g class=\"k-runner\">\n<g class=\"k-walk\">\n<g class=\"k-legB\"><rect class=\"k-d\" x=\"30\" y=\"34\" width=\"7\" height=\"18\" rx=\"3.5\"/><rect class=\"k-d\" x=\"60\" y=\"34\" width=\"7\" height=\"18\" rx=\"3.5\"/></g>\n<g class=\"k-tail side\"><path class=\"k-d\" d=\"M22 28c-10 2-18-2-20-8-1-3 3-5 5-2 3 4 8 5 15 4z\"/></g>\n<ellipse class=\"k-b\" cx=\"46\" cy=\"32\" rx=\"26\" ry=\"13\"/>\n<ellipse class=\"k-c\" cx=\"48\" cy=\"40\" rx=\"16\" ry=\"5\" opacity=\".5\"/>\n<g class=\"k-legA\"><rect class=\"k-b\" x=\"24\" y=\"36\" width=\"7.5\" height=\"17\" rx=\"3.7\"/><rect class=\"k-b\" x=\"64\" y=\"36\" width=\"7.5\" height=\"17\" rx=\"3.7\"/></g>\n<g class=\"k-head\"><path class=\"k-b\" d=\"M68 14L68 0 80 9Z\" stroke-linejoin=\"round\"/><path class=\"k-b\" d=\"M84 12L92 0 92 15Z\" stroke-linejoin=\"round\"/>\n<circle class=\"k-b\" cx=\"80\" cy=\"22\" r=\"13\"/><ellipse class=\"k-c\" cx=\"85\" cy=\"27\" rx=\"7\" ry=\"5\"/>\n<circle class=\"k-i\" cx=\"83\" cy=\"20\" r=\"2.3\"/><path class=\"k-p\" d=\"M89 24h3l-1.5 2z\"/><path class=\"k-w\" d=\"M86 27l12-1M86 29l11 2\"/></g>\n</g></g></svg>","chase":"<svg viewBox=\"0 0 100 56\"><g class=\"k-roll\"><circle class=\"k-g\" cx=\"9\" cy=\"46\" r=\"8\"/><circle class=\"k-g3\" cx=\"9\" cy=\"46\" r=\"5\"/><path class=\"k-g2\" d=\"M7 42h4v8h-4z\"/></g><g transform=\"translate(106 0) scale(-1 1)\">\n<g class=\"k-walk\">\n<g class=\"k-legB\"><rect class=\"k-d\" x=\"30\" y=\"34\" width=\"7\" height=\"18\" rx=\"3.5\"/><rect class=\"k-d\" x=\"60\" y=\"34\" width=\"7\" height=\"18\" rx=\"3.5\"/></g>\n<g class=\"k-tail side\"><path class=\"k-d\" d=\"M24 30c-12-2-16-12-12-22 1-3 6-2 5 2-2 8 2 14 10 14z\"/></g>\n<ellipse class=\"k-b\" cx=\"46\" cy=\"32\" rx=\"26\" ry=\"13\"/>\n<ellipse class=\"k-c\" cx=\"48\" cy=\"40\" rx=\"16\" ry=\"5\" opacity=\".5\"/>\n<g class=\"k-legA\"><rect class=\"k-b\" x=\"24\" y=\"36\" width=\"7.5\" height=\"17\" rx=\"3.7\"/><rect class=\"k-b\" x=\"64\" y=\"36\" width=\"7.5\" height=\"17\" rx=\"3.7\"/></g>\n<g class=\"k-head\"><path class=\"k-b\" d=\"M68 14L68 0 80 9Z\" stroke-linejoin=\"round\"/><path class=\"k-b\" d=\"M84 12L92 0 92 15Z\" stroke-linejoin=\"round\"/>\n<circle class=\"k-b\" cx=\"80\" cy=\"22\" r=\"13\"/><ellipse class=\"k-c\" cx=\"85\" cy=\"27\" rx=\"7\" ry=\"5\"/>\n<circle class=\"k-i\" cx=\"83\" cy=\"20\" r=\"2.3\"/><path class=\"k-p\" d=\"M89 24h3l-1.5 2z\"/><path class=\"k-w\" d=\"M86 27l12-1M86 29l11 2\"/></g>\n</g></g></svg>","sit":"<svg viewBox=\"0 -8 100 64\"><g class=\"k-tail\"><path class=\"k-d\" d=\"M42 52c-14 2-22-2-22-8 0-4 5-4 6-1 1 4 7 5 16 4z\"/></g>\n<path class=\"k-b\" d=\"M36 54c-3-14 2-30 18-31 13 0 17 14 15 31z\"/><ellipse class=\"k-c\" cx=\"62\" cy=\"40\" rx=\"5\" ry=\"10\"/>\n<rect class=\"k-b\" x=\"56\" y=\"38\" width=\"8\" height=\"16\" rx=\"4\"/><ellipse class=\"k-c\" cx=\"61\" cy=\"53\" rx=\"5.5\" ry=\"3\"/>\n<g class=\"k-head\"><g class=\"k-ear\"><path class=\"k-b\" d=\"M52 10L50 -4 60 5Z\" stroke-linejoin=\"round\"/></g><g class=\"k-ear r\"><path class=\"k-b\" d=\"M66 5L74 -5 73 10Z\" stroke-linejoin=\"round\"/></g>\n<circle class=\"k-b\" cx=\"62\" cy=\"14\" r=\"12\"/><ellipse class=\"k-c\" cx=\"68\" cy=\"19\" rx=\"6\" ry=\"4.5\"/>\n<g class=\"k-blink\"><circle class=\"k-i\" cx=\"66\" cy=\"11\" r=\"2.3\"/></g><path class=\"k-p\" d=\"M71 15h3l-1.5 2z\"/><path class=\"k-w\" d=\"M69 19l12-1M69 21l11 2\"/></g></svg>"});

// how a savings fund is doing lately, for its cat: reached, taken from, napping, almost there, starting or growing
function fundMood(f,v,g){const t=today(),since=addDays(t,-30);let in30=0,out30=0,last=null;
  T.forEach(x=>{let d=0;if(x.t==='fund'){if(x.f===f.id)d=x.amt;else if(x.ff===f.id)d=-x.amt}else if(x.f===f.id)d=fundDelta(x);if(!d)return;
    if(d>0&&(!last||x.d>last))last=x.d;if(x.d>=since){if(d>0)in30+=d;else out30-=d}});
  const pct=g>0?v/g:0;
  if(g>0&&v>=g)return{k:'coins',st:'done',say:'Goal reached!'};
  if(out30>in30+0.5)return{k:'chase',st:'drop',say:`${fmt(Math.round(out30-in30))} more taken out than added in the last 30 days`};
  if(!last||dayDiff(last,t)>45)return{k:'sleep',st:'nap',say:last?`Napping: nothing added since ${nice(last)}`:'Napping: nothing added yet'};
  if(pct>=0.85)return{k:'run',st:'run',say:'Almost there!'};
  if(pct<0.04)return{k:'sit',st:'start',say:'Just getting started'};
  return{k:'walk',st:'walk',say:`Growing: ${fmt(Math.round(in30))} added in the last 30 days`}}
const catMode=()=>{const v=C.settings.cats;return v===false||v==='off'?'off':v==='still'?'still':'anim'};
const catsOn=()=>catMode()!=='off';
// key keeps the same drawing alive between screen refreshes, so its animation does not restart
function cat_(k,cls,label,key){if(!catsOn()||!CATS[k])return'';return`<span class="cat ${cls||''}" role="img" aria-label="${esc(label||'')}" title="${esc(label||'')}" data-ck="${esc((key||cls||'')+':'+k)}">${CATS[k]}</span>`}
function heroCat(s,pct){if(!catsOn()||!(s.budget>0))return'';const daysLeft=Math.max(1,s.len-s.done+1);let k,say;
  if(s.left<0){k='spook';say=s.past?`That one went over by ${fmt(Math.round(-s.left))}.`:`Over by ${fmt(Math.round(-s.left))}. Time to slow down.`}
  else if(s.past){k='coins';say=`Nice! ${fmt(Math.round(s.left))} left unspent.`}
  else if(pct>0.85||pct>s.elapsed+0.12){k='peek';say=`Easy now: ${fmt(Math.round(s.left))} left for ${daysLeft} day${daysLeft>1?'s':''}.`}
  else{k='sleep';say=`All calm. About ${fmt(Math.round(s.left/daysLeft))} a day to go.`}
  return`<button class="cat hcat in" data-act="catPoke" data-ck="hero:${k}:${esc(say)}" aria-label="${esc(say)}">${CATS[k]}<span class="cbub" aria-hidden="true">${esc(say)}</span></button>`}
let catKeep=null;
function keepCats(){document.querySelectorAll('.cat[data-ck]').forEach(n=>{const o=catKeep&&catKeep.get(n.dataset.ck);if(o&&!o.isConnected){if(n.dataset.l!=null)o.dataset.l=n.dataset.l;o.classList.remove('in');n.replaceWith(o)}});catKeep=null}

/* ---------- trends: small charts that each answer one question ---------- */
const kfmt=v=>{const a=Math.abs(v),sg=v<0?'−':'',sy=(SYM[C.settings.base]||'').trim();return sg+sy+(a>=1e6?parseFloat((a/1e6).toFixed(a>=1e8?0:2))+'M':a>=1e3?Math.round(a/1e3)+'k':Math.round(a))};
// HTML bars (text never stretches). items: {label,v,ref,cls,tip}
function barChart(items,o){o=o||{};const top=Math.max(1,...items.map(x=>Math.max(x.v||0,x.ref||0,(x.v2||0))))*1.08;
  return`<div class="tc"><div class="tbars">${items.map(x=>`<div class="tb" title="${esc(x.tip||'')}"><div class="tbv">${x.v?kfmt(x.v):''}</div><div class="tbcol">${x.v2!=null?`<i class="b2" style="height:${x.v2/top*100}%"></i>`:''}<i class="${x.cls||''}" style="height:${(x.v||0)/top*100}%"></i>${x.ref?`<b class="tref" style="bottom:${x.ref/top*100}%"></b>`:''}</div><div class="tbl">${esc(x.label)}</div></div>`).join('')}</div>
  ${o.legend?`<div class="tleg">${o.legend}</div>`:''}</div>`}
// Lines drawn in SVG that stretches; labels and grid are HTML so they stay readable. series: {pts:[v|null], cls, dash}
function lineChart(series,o){const n=Math.max(2,...series.map(x=>x.pts.length)),all=series.flatMap(x=>x.pts).filter(v=>v!=null);
  let lo=Math.min(0,...all),hi=Math.max(1,...all);if(o.fit){const a=Math.min(...all),b=Math.max(...all),sp=(b-a)||Math.abs(b)*.1||1;lo=a-sp*.6;hi=b+sp*.2}const pad=(hi-lo)*.08||1;hi+=pad;if(lo<0)lo-=pad;
  const X=i=>i/(n-1)*100,Y=v=>100-(v-lo)/(hi-lo)*100,grid=[hi-pad,(hi-pad+lo)/2,lo].map(v=>`<div class="tg" style="top:${Y(v)}%"><span>${kfmt(v)}</span></div>`).join('');
  const path=x=>{let d='',pen=false;x.pts.forEach((v,i)=>{if(v==null){pen=false;return}d+=(pen?'L':'M')+X(i).toFixed(2)+','+Y(v).toFixed(2)+' ';pen=true});return d};
  const ends=series.map(x=>{let k=x.pts.length-1;while(k>=0&&x.pts[k]==null)k--;return k<0?'':`<div class="tdot ${x.cls}${X(k)>75?' end':''}" style="left:${X(k)}%;top:${Y(x.pts[k])}%"><span>${x.endLabel||kfmt(x.pts[k])}</span></div>`}).join('');
  return`<div class="tc"><div class="tline">${grid}<svg viewBox="0 0 100 100" preserveAspectRatio="none">${series.map(x=>`<path d="${path(x)}" class="${x.cls}${x.dash?' dash':''}" vector-effect="non-scaling-stroke"/>`).join('')}</svg>${ends}</div>
  <div class="tx"><span>${esc(o.x0||'')}</span><span>${esc(o.x1||'')}</span></div>${o.legend?`<div class="tleg">${o.legend}</div>`:''}</div>`}
const lg=(cls,t)=>`<span class="lg ${cls}"></span>${t}`;
function dayToDay(r){const by={};T.forEach(x=>{if(x.t==='expense'&&inR(x,r)&&!x.f&&!x.plan&&((cat(x.c)||{}).kind||'expense')==='expense')by[x.d]=(by[x.d]||0)+x.base});return by}
function trendsSec(s){if(!T.length)return'';const k=ui.trend||'vs',PWs=PW();const tabs=[['vs','This vs last'],['periods','Each '+PWs.toLowerCase()],['flow','Money in and out'],feat('funds')&&['saved','Savings']].filter(Boolean);
  let body='',note='';
  if(k==='vs'){const r=s.r,pr=periodOf(addDays(r.start,-1)),n=Math.max(dayDiff(r.start,r.end),dayDiff(pr.start,pr.end))+1,a=dayToDay(r),b=dayToDay(pr);
    const cum=(st,end,by,stop)=>{let c=0;return Array.from({length:n},(_,i)=>{const d=addDays(st,i);if(d>end||(stop&&d>stop))return null;c+=by[d]||0;return c})};
    const cur=cum(r.start,r.end,a,s.past?null:s.t),prev=cum(pr.start,pr.end,b),day=s.done-1,lastAt=prev[Math.min(day,n-1)]||0,nowV=cur[day]||0;
    body=lineChart([{pts:prev,cls:'s2'},{pts:Array.from({length:n},(_,i)=>s.budget*(i+1)/n),cls:'s3',dash:1,endLabel:'budget '+kfmt(s.budget)},{pts:cur,cls:'s1'}],{x0:'day 1',x1:'day '+n,legend:lg('s1','This '+PWs.toLowerCase())+lg('s2','Last '+PWs.toLowerCase()+' ('+nice(pr.start)+' – '+nice(pr.end)+')')+lg('s3 dash','Even pace to budget')});
    note=s.past?'':nowV<=lastAt?`By day ${day+1} you’ve spent <b>${fmt(Math.round(lastAt-nowV))}</b> less than at the same point last ${esc(PWs.toLowerCase())}.`:`By day ${day+1} you’ve spent <b class="neg">${fmt(Math.round(nowV-lastAt))}</b> more than at the same point last ${esc(PWs.toLowerCase())}.`}
  else if(k==='periods'){const L=[];for(let i=7;i>=0;i--){const st=stats(-i);if(st.r.end<startDate())continue;L.push({label:nice(st.r.start),v:st.used,ref:st.budget,cls:st.used>st.budget&&st.budget?'over':'',tip:`${nice(st.r.start)} – ${nice(st.r.end)}: ${fmt(st.used)} spent of ${fmt(st.budget)}${i===0?' (so far)':''}`})}
    body=barChart(L,{legend:lg('s1','Day-to-day spending')+lg('over','Over budget')+lg('ref','Budget')});const done=L.slice(0,-1),avg=done.length?done.reduce((a,x)=>a+x.v,0)/done.length:0;
    note=done.length?`Your average over the last ${done.length} finished ${esc(PWs.toLowerCase())}s is <b>${fmt(Math.round(avg))}</b>${s.budget?`, ${avg>s.budget?'<b class="neg">above</b>':'below'} today’s budget of ${fmt(s.budget)}`:''}. The last bar is the current one so far.`:''}
  else if(k==='flow'){const L=[];const d=pd(today());for(let i=5;i>=0;i--){const m=monthOf(iso(new Date(d.getFullYear(),d.getMonth()-i,1)));if(m.end<startDate())continue;const o=rangeSum(m),out=o.spend+o.bills;
      L.push({label:pd(m.start).toLocaleDateString('en-US',{month:'short'}),v:o.inc,v2:out,cls:'inc',tip:`${pd(m.start).toLocaleDateString('en-US',{month:'long'})}: in ${fmt(o.inc)}, spent ${fmt(o.spend)} + bills ${fmt(o.bills)}, kept ${fmt(o.inc-out)}${i===0?' (so far)':''}`})}
    body=barChart(L,{legend:lg('inc','Income')+lg('s2','Spending and bills (behind)')});const fin=L.slice(0,-1),kept=fin.reduce((a,x)=>a+x.v-x.v2,0);
    note=fin.length?`Over the last ${fin.length} full months you kept <b class="${kept<0?'neg':''}">${fmt(Math.round(kept))}</b> of what came in (income minus spending and bills; fund-covered spends not counted).`:''}
  else{const pts=[],labs=[];for(let i=11;i>=0;i--){const st=stats(-i);if(st.r.end<startDate())continue;pts.push(st.fundsReal);labs.push(st.r.start)}
    body=lineChart([{pts,cls:'s1'}],{fit:1,x0:labs.length?nice(labs[0]):'',x1:'now',legend:lg('s1','Funds at the end of each '+PWs.toLowerCase()+' (savings plus money owed to you)')});
    const ch=pts.length>1?pts[pts.length-1]-pts[0]:0;note=pts.length>1?`${ch>=0?'Up':'<b class="neg">Down</b>'} <b>${fmt(Math.round(Math.abs(ch)))}</b> over the last ${pts.length-1} ${esc(PWs.toLowerCase())}s.`:''}
  return sec('Trends',`<div class="seg sm">${tabs.map(([v,t])=>`<button class="${k===v?'on':''}" data-act="setTrend" data-v="${v}">${esc(t)}</button>`).join('')}</div>`,body+(note?`<p class="tnote">${note}</p>`:''))}

function txForm(o,p){const types=[['expense','Spend'],['income','Income'],['transfer','Transfer'],feat('funds')&&['fund','Fund']].filter(Boolean);if(o.t==='fund'&&!feat('funds'))o.t='expense';const a=acc(o.a),to=acc(o.to),xc=o.t==='transfer'&&a&&to&&a.cur!==to.cur,role=fundRole(o);
  return`<div class="form"><div class="seg" role="group" aria-label="Type">${types.map(t=>`<button data-act="set" data-path="${p}.t" data-val="${t[0]}" class="${o.t===t[0]?'on':''}">${t[1]}</button>`).join('')}</div>
  <label class="f">Amount${o.t!=='fund'&&a&&(feat('currencies')||a.cur!==C.settings.base)?' in '+a.cur:''}<input id="${p}-amt" class="amt" type="text" inputmode="decimal" placeholder="0" data-b="${p}.amt" value="${esc(o.amt)}" autocomplete="off"></label>
  ${o.t==='fund'?`<div class="g2"><label class="f">From fund<select id="${p}-ff" data-b="${p}.ff">${fundOpts(o.ff,'Choose…')}</select></label><label class="f">To fund<select id="${p}-f" data-b="${p}.f">${fundOpts(o.f,'Choose…')}</select></label></div>`
  :`<div class="g2"><label class="f">${o.t==='transfer'?'From':o.t==='income'?'Into':'Paid with'}<select id="${p}-a" data-b="${p}.a">${accOpts(o.a)}</select></label>
  ${o.t==='transfer'?`<label class="f">To<select id="${p}-to" data-b="${p}.to">${opt('','Choose…',o.to)}${accOpts(o.to,x=>x.id!==o.a)}</select></label>`
  :`<label class="f">Category<select id="${p}-c" data-b="${p}.c">${catOpts(o.c,o.t==='income'?['income']:['expense','bill'])}</select></label>`}</div>
  ${xc?`<label class="f">Amount that arrives in ${to.cur}<input id="${p}-toAmt" type="text" inputmode="decimal" data-b="${p}.toAmt" value="${esc(o.toAmt)}" placeholder="${r2(num(o.amt)*fxOf(a.cur)/fxOf(to.cur))}"></label>`:''}
  ${role?`<label class="f">${role==='in'?'Into which fund':role==='out'?'From which fund':'Covered by a fund (optional)'}<select id="${p}-f" data-b="${p}.f">${fundOpts(o.f,role==='tag'?'No fund':'Choose…')}</select></label>`:''}`}
  <div class="g2"><label class="f">Date<input id="${p}-d" type="date" data-b="${p}.d" value="${esc(o.d)}"></label>
  <label class="f">Note<input id="${p}-n" type="text" data-b="${p}.n" value="${esc(o.n)}" placeholder="What was it?"></label></div></div>`}
function buildTx(o){const amt=num(o.amt);if(!amt||(amt<0&&o.t!=='expense'))return'Enter an amount above zero.';if(!o.d)return'Pick a date.';
  const x={t:o.t,d:o.d,amt:r2(amt),n:(o.n||'').trim()};if(o.amtf&&isExpr(o.amtf)&&Math.abs(calc(o.amtf)-amt)<0.005)x.amtf=String(o.amtf);
  if(o.t==='fund'){if(!fund(o.f)||!fund(o.ff))return'Choose the fund to take from and the fund to move it to.';if(o.f===o.ff)return'Choose two different funds.';x.f=o.f;x.ff=o.ff;x.base=x.amt;return x}
  if(!acc(o.a))return'Choose an account.';x.a=o.a;x.base=toBase(x.amt,o.a);
  if(o.t==='transfer'){if(!acc(o.to)||o.to===o.a)return'Choose where the money goes.';x.to=o.to;if(curOf(o.a)!==curOf(o.to))x.toAmt=r2(num(o.toAmt)||x.amt*fxOf(curOf(o.a))/fxOf(curOf(o.to)))}
  else if(o.c)x.c=o.c;
  const role=fundRole(o);if(role==='in'||role==='out'){if(!fund(o.f))return(role==='in'?'Pick the fund this goes into. ':'Pick the fund this comes out of. ')+(role==='in'?acc(o.t==='transfer'?o.to:o.a).name:acc(o.a).name)+' keeps all its money in funds.';x.f=o.f}else if(role==='tag'&&fund(o.f))x.f=o.f;
  return x}
function impact(s){const o=ui.qa,amt=num(o.amt);if(!(amt>0))return'<div class="impact muted">Type an amount to see what it does to your budget and balances before you add it.</div>';
  const L=[],a=acc(o.a),bal=id=>s.bal[id];
  if(o.t==='expense'){const c=cat(o.c),b=toBase(amt,o.a);
    if(c&&c.kind==='expense'&&!o.f){const bud=budgetOf(c),u=s.sp.m[c.id]||0,p1=bud?Math.min(100,u/bud*100):0,p2=bud?Math.min(100,(u+b)/bud*100):100;
      L.push(`<div><b>${esc(c.name)}</b> <span class="fig">${fmt(u)} → <b class="${u+b>bud?'neg':''}">${fmt(u+b)}</b> / ${fmt(bud)}</span><div class="bar"><i class="ghost ${u+b>bud?'bad':''}" data-k="ig" data-w="${p2.toFixed(1)}"></i><i data-k="ib" data-w="${p1.toFixed(1)}"></i></div>${u+b>bud?`<span class="neg">Puts it ${fmt(u+b-bud)} over.</span>`:`<span class="muted">${fmt(bud-u-b)} would be left.</span>`}</div>`);
      L.push(`<div>Left to spend <span class="fig">${fmt(s.left)} → <b class="${s.left-b<0?'neg':''}">${fmt(s.left-b)}</b></span></div>`)}
    else if(c&&c.kind==='bill')L.push(`<div><b>${esc(c.name)}</b> will be marked as paid this month${+c.budget?` (planned ${fmt(+c.budget)})`:''}.</div>`);
    if(a)L.push(isCard(a)?`<div>${esc(a.name)} owed <span class="fig">${fmt(-bal(a.id),a.cur)} → <b>${fmt(-bal(a.id)+amt,a.cur)}</b></span></div>`:`<div>${esc(a.name)} <span class="fig">${fmt(bal(a.id),a.cur)} → <b class="${bal(a.id)-amt<0?'neg':''}">${fmt(bal(a.id)-amt,a.cur)}</b></span></div>`)}
  else if(o.t==='income'){if(a)L.push(`<div>${esc(a.name)} <span class="fig">${fmt(bal(a.id),a.cur)} → <b>${fmt(bal(a.id)+amt,a.cur)}</b></span></div>`);}
  else if(o.t==='transfer'){const to=acc(o.to);if(a)L.push(`<div>${esc(a.name)} <span class="fig">${fmt(isCard(a)?-bal(a.id):bal(a.id),a.cur)} → <b class="${!isCard(a)&&bal(a.id)-amt<0?'neg':''}">${fmt(isCard(a)?-bal(a.id)+amt:bal(a.id)-amt,a.cur)}</b></span></div>`);
    if(to&&a){const ta=a.cur!==to.cur?(num(o.toAmt)||amt*fxOf(a.cur)/fxOf(to.cur)):amt;L.push(isCard(to)?`<div>${esc(to.name)} owed <span class="fig">${fmt(-bal(to.id),to.cur)} → <b>${fmt(-bal(to.id)-ta,to.cur)}</b></span></div>`:`<div>${esc(to.name)} <span class="fig">${fmt(bal(to.id),to.cur)} → <b>${fmt(bal(to.id)+ta,to.cur)}</b></span></div>`)}
    }
  else{if(fund(o.ff))L.push(`<div>${esc(fund(o.ff).name)} <span class="fig">${fmt(s.fb[o.ff])} → <b>${fmt(s.fb[o.ff]-amt)}</b></span></div>`);if(fund(o.f))L.push(`<div>${esc(fund(o.f).name)} <span class="fig">${fmt(s.fb[o.f])} → <b>${fmt(s.fb[o.f]+amt)}</b></span></div>`);
}
  if(o.t!=='fund'){const x=buildTx(o);if(typeof x==='string'){if(/fund/.test(x))L.push(`<div class="neg">${esc(x)}</div>`)}else if(x.f&&fund(x.f)){const d=fundDelta(x),nm=esc(fund(x.f).name);
    L.push(d?`<div>Fund <b>${nm}</b> <span class="fig">${fmt(s.fb[x.f])} → <b>${fmt(s.fb[x.f]+d)}</b></span></div>`:`<div class="muted">Covered by ${nm}, so it stays out of your budget. The fund itself goes down when you pay from savings.</div>`)}}
  return`<div class="impact" aria-live="polite">${L.join('')||'<span class="muted">Choose the details to see the effect.</span>'}</div>`}
function txRow(x,selectable){const a=acc(x.a),c=cat(x.c),V=txView(x,ui.view==='movements'?ui.filter:{});
  const title=x.n||(c?c.name:V.k==='pay'?'Card payment':x.t==='transfer'?'Transfer':x.t==='fund'?'Fund move':x.t==='adjust'?'Balance correction':'Uncategorized');
  const meta=[nice(x.d),x.t==='transfer'?(a?a.name:'?')+' → '+((acc(x.to)||{}).name||'?'):x.t==='fund'?[fund(x.ff)&&fund(x.ff).name,fund(x.f)&&fund(x.f).name].filter(Boolean).join(' → '):(a?a.name:''),c&&x.n?c.name:'',x.t!=='fund'&&x.f&&fund(x.f)?'fund: '+fund(x.f).name:''].filter(Boolean).join(' · ');
  const fx=x.amtf?`<div class="m" title="Formula">= ${esc(x.amtf)}</div>`:'';const fresh=(ui.fresh&&ui.fresh.id===x.id&&Date.now()-ui.fresh.t<1100)||(ui.freshSet&&ui.freshSet.ids.includes(x.id)&&Date.now()-ui.freshSet.t<1100);
  if(selectable===true){const sl=isSel('tx','',x.id);return`<div class="li txr${sl?' sel':''}${fresh?' fresh':''}" data-tx="${x.id}"><input type="checkbox" class="rsel" data-act="sel" data-kind="tx" data-key="${x.id}" ${sl?'checked':''} aria-label="Select"><span class="grip" data-grip="tx" data-key="${x.id}" title="Drag onto the Add panel to copy it">⠿</span><button class="txb" data-act="edit" data-id="${x.id}"><div><div class="t">${esc(title)}</div><div class="m"><span class="kt ${V.k}">${V.lbl}</span>${esc(meta)}</div></div><span class="lead"></span><div class="v ${V.cls}">${V.txt}${V.note?`<div class="m">${esc(V.note)}</div>`:''}${fx}</div></button></div>`}
  return`<button class="li${fresh?' fresh':''}" data-act="edit" data-id="${x.id}"><div><div class="t">${esc(title)}</div><div class="m"><span class="kt ${V.k}">${V.lbl}</span>${esc(meta)}</div></div><span class="lead"></span><div class="v ${V.cls}">${V.txt}${V.note?`<div class="m">${esc(V.note)}</div>`:''}${fx}</div></button>`}
function editModal(){const e=ui.edit;return`<header class="sh"><h2>Edit movement</h2><button class="link sp" data-act="closeEdit" data-force="1">Close</button></header>
  ${e.t==='adjust'?`<p class="muted">Balance correction of ${fmt(e.amtRaw,curOf(e.a))} on ${esc((acc(e.a)||{}).name)}.</p>`:txForm(e,'edit')}
  <div style="display:flex;gap:8px;margin-top:16px">${e.t==='adjust'?'':'<button class="btn pri" data-act="saveEdit">Save</button><button class="btn" data-act="dupTx" data-id="'+e.id+'">Duplicate</button>'}<button class="btn danger" data-act="delTx" data-id="${e.id}">${ui.confirm==='tx'+e.id?'Confirm delete':'Delete'}</button></div>`}

function lineForm(id,l){const k=l.k||'out',o={amt:String(l.amt==null?'':l.amt),amtf:l.amtf||'',d:l.d||ui.dd||today(),n:l.n||'',c:l.c||'',f:l.f||'',ff:'',toAmt:''};
  if(k==='in'){o.t='income';o.a=id}else if(k.startsWith('to:')){o.t='transfer';o.a=id;o.to=k.slice(3);o.c=''}
  else if(k.startsWith('from:')){o.t='transfer';o.a=k.slice(5);o.to=id;o.c='';if(curOf(o.a)!==curOf(id)){o.toAmt=o.amt;o.amt=String(r2(num(l.amt)*fxOf(curOf(id))/fxOf(curOf(o.a))))}}
  else{o.t='expense';o.a=id}return o}
function adjTx(id,l){const v=r2(lineEff(l));return{t:'adjust',d:l.d||ui.dd||today(),a:id,amt:v,base:toBase(v,id),n:l.n||'Balance correction'}}
function lineEff(l){const a=num(l.amt),k=l.k||'out';return k==='in'||k.startsWith('from:')?a:-a}
function effSum(id){const d=D.cards[id];return d?r2((d.lines||[]).reduce((s,l)=>s+lineEff(l),0)):0}
function draftDiff(id,bal){const a=acc(id),d=D.cards[id];if(!a||!d||d.target===''||d.target==null)return null;return r2((isCard(a)?-num(d.target):num(d.target))-(bal[id]+effSum(id)))}
let memoKey='',memoMap={};
function memo(n){n=(n||'').trim().toLowerCase();if(!n)return null;const key=T.length+':'+(T[0]?T[0].id:'');
  if(key!==memoKey){memoKey=key;memoMap={};for(let i=T.length-1;i>=0;i--){const x=T[i];if(x.n&&x.c&&cat(x.c)&&(x.t==='expense'||x.t==='income')){const k=x.n.trim().toLowerCase(),v={c:x.c,f:x.f||'',t:x.t};memoMap[k]=v;const w=k.split(/\s+/)[0];if(w.length>=4)memoMap['~'+w]=v}}}
  const hit=memoMap[n]||memoMap['~'+n.split(/\s+/)[0]];if(hit)return hit;
  const c=C.cats.find(c=>c.name.length>=3&&n.includes(c.name.toLowerCase()));return c?{c:c.id,f:'',t:c.kind==='income'?'income':'expense'}:null}
function applyMemo(l){if(l.c||!l.n)return;const k=l.k||'out';if(k!=='out'&&k!=='in')return;const m=memo(l.n);if(m&&(m.t==='income')===(k==='in')){l.c=m.c;if(!l.f&&m.f&&fund(m.f))l.f=m.f}}
function parseAmt(t){t=String(t).replace(/[^\d.,-]/g,'');if(!/\d/.test(t))return NaN;const neg=t.includes('-');t=t.replace(/-/g,'');const lc=t.lastIndexOf(','),ld=t.lastIndexOf('.');let dec=-1;
  if(lc>=0&&ld>=0)dec=Math.max(lc,ld);else{const i=Math.max(lc,ld);if(i>=0){const after=t.length-i-1,cnt=(t.match(/[.,]/g)||[]).length;if(cnt===1&&after!==3)dec=i}}
  const whole=(dec>=0?t.slice(0,dec):t).replace(/[.,]/g,''),fr=dec>=0?t.slice(dec+1):'',v=parseFloat(whole+(fr?'.'+fr:''));return neg?-v:v}
function parsePaste(text){const out=[],yr=today().slice(0,4);String(text||'').split(/\r?\n/).forEach(raw=>{let line=raw.trim();if(!line)return;let d='',m=line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if(m)d=m[0];else{m=line.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/);if(m&&+m[1]>=1&&+m[1]<=31&&+m[2]>=1&&+m[2]<=12){const y=m[3]?(m[3].length===2?'20'+m[3]:m[3]):yr;d=y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(!m[3]&&d>today())d=(+y-1)+d.slice(4)}else m=null}
  if(m)line=line.replace(m[0],'  ');
  const cells=line.split(/\t|;|\s{2,}/).map(c=>c.trim()).filter(Boolean),money=c=>/^[-+(]?\s*[₡$¢]?\s*[\d.,]*\d\)?\s*(CRC|USD)?$/i.test(c)&&!/^\d{7,}$/.test(c);
  let amt=NaN,ai=-1,desc;if(cells.length>1)for(let i=0;i<cells.length;i++)if(money(cells[i])){const v=parseAmt(cells[i]);if(v){amt=v;ai=i;break}}
  if(ai>=0)desc=cells.filter((c,i)=>i!==ai&&!money(c)&&!/^(CRC|USD|₡|\$)$/i.test(c)).join(' ');else{const t=line.match(/[-+]?[₡$]?\s?\d[\d.,]*/g);if(t){const last=t[t.length-1];amt=parseAmt(last);desc=line.slice(0,line.lastIndexOf(last)).trim()}else desc=line}
  if(!(Math.abs(amt)>0))return;const l={n:desc.replace(/\s+/g,' ').slice(0,80),amt:Math.abs(r2(amt)),k:'out',c:'',f:''};if(d)l.d=d;out.push(l)});return out}

function paydayChecklist(s){const all=visAccs(),order=[...all.filter(a=>!isCard(a)&&!a.savings),...all.filter(isCard),...all.filter(a=>!isCard(a)&&a.savings)];
  let payTot=0;all.filter(isCard).forEach(a=>payTot+=(-s.bal[a.id]+draftSum(a.id))*fxOf(a.cur));
  const step=(n,title,aside,body)=>`<section class="sec"><header class="sh"><span class="no">${n}</span><h2>${title}</h2>${aside||''}</header>${body}</section>`;
  const done=order.filter(a=>a.checked&&dayDiff(a.checked,s.t)<=3).length;
  return`<div class="strip"><div class="cell"><div class="l">Cards to pay</div><div class="v">${N('p-pay',payTot)}</div><div class="s">Posted plus drafted${feat('currencies')&&visAccs().some(a=>a.cur!==C.settings.base)?', USD at '+fmt(+C.settings.fx):''}</div></div>
  <div class="cell"><div class="l">Available now</div><div class="v">${N('p-av',s.avail)}</div><div class="s">Everyday accounts and cash</div></div>
  <div class="cell"><div class="l">After paying</div><div class="v ${s.avail-payTot<0?'neg':''}">${N('p-af',s.avail-payTot)}</div><div class="s">What this ${esc(PW())} starts with</div></div></div>
  ${step(1,'Match each account with the bank',`<span class="aside">${done&&done===order.length?cat_('coins','sm','Everything matches the bank','allok'):''}${done} of ${order.length} checked</span>`,`<p class="muted small" style="margin:0 0 6px">Open an account, type what the bank shows and list what is missing until it matches, then post.</p>
  ${order.map(a=>accRow(a,s)).join('')}`)}
  ${feat('funds')?saveStep(s,step):''}
  ${!feat('monthly')?'':step(feat('funds')?3:2,'Bills still open this month','',(()=>{const m=monthOf(s.t),paid=new Set(T.filter(x=>x.t==='expense'&&inR(x,m)).map(x=>x.c)),open=C.cats.filter(c=>c.kind==='bill'&&!planCat(c)&&!paid.has(c.id));
    return open.length?open.map(c=>`<div class="row"><div><div class="t">${esc(c.name)}</div><div class="m">${c.due?'due day '+esc(c.due):'no due day set'}</div></div><span class="lead"></span><div class="v">${fmt(+c.budget||0)}</div><button class="btn sm" data-act="payBill" data-id="${c.id}">Add</button></div>`).join(''):'<p class="muted">Every bill is recorded for this month.</p>'})())}`}
function drafts(s){const all=visAccs();if(!all.length)return emptyState('Check-in','Add the accounts you use in Settings, then come back on payday to match them with the bank.','accounts');
  if(!ui.openAcc||(ui.openAcc!=='__check'&&!acc(ui.openAcc)))ui.openAcc='__check';
  const chk=ui.openAcc==='__check',a=chk?all[0]:acc(ui.openAcc),groups=[['Everyday',all.filter(x=>!isCard(x)&&!x.savings)],['Cards',all.filter(isCard)],['Savings',all.filter(x=>!isCard(x)&&x.savings)]];
  let nl=0,off=0;all.forEach(x=>{nl+=((D.cards[x.id]||{}).lines||[]).length;const df=draftDiff(x.id,s.bal);if(df!=null&&Math.abs(df)>=1)off++});
  const item=x=>{const n=((D.cards[x.id]||{}).lines||[]).length,df=draftDiff(x.id,s.bal),st=df==null?'':Math.abs(df)<1?'ok':'warn';
    return`<button class="rail-i${!chk&&x.id===a.id?' on':''}" data-act="pickAcc" data-id="${x.id}" data-drop-acc="${x.id}" title="${st==='warn'?fmt(Math.abs(df),x.cur)+' away from the bank':st==='ok'?'Matches the bank':'Type the bank balance to compare'}"><span class="dot ${st}"></span><span class="nm">${esc(x.name)}</span>${n?`<span class="ct">${n}</span>`:''}<span class="bl">${fmt(isCard(x)?-s.bal[x.id]:s.bal[x.id],x.cur)}</span></button>`};
  const okN=all.filter(x=>{const df=draftDiff(x.id,s.bal);return df!=null&&Math.abs(df)<1}).length;
  return`<div class="dgrid"><aside class="rail" aria-label="Accounts"><button class="rail-i chk${chk?' on':''}" data-act="pickAcc" data-id="__check"><span class="dot ${off?'warn':okN?'ok':''}"></span><span class="nm">Checklist</span><span class="bl">${okN} of ${all.length} match</span></button>${groups.map(([g,L])=>L.length?`<div class="railg">${g}</div>${L.map(item).join('')}`:'').join('')}
  <p class="muted small" style="margin:10px 10px 4px">${nl?plural(nl,'line')+' drafted':'No lines drafted'}${off?' · '+plural(off,'account')+' off':''}. Drop lines on an account to move them there.</p></aside>
  ${chk?`<div class="dmain chkmain">${paydayChecklist(s)}</div>`:`<section class="sec dmain${Date.now()-ui.openAt<450?' in':''}"><header class="sh"><h2 style="font-size:20px">${esc(a.name)}</h2>${isCard(a)?'<span class="tag">card</span>':a.savings?'<span class="tag">savings</span>':''}<span class="tag">${a.cur}</span>
  <label class="f sp" style="flex-direction:row;display:flex;align-items:center;gap:8px;font-size:12.5px">Date for new lines<input id="dd" type="date" data-b="dd" max="${today()}" value="${esc(ui.dd||today())}" style="width:auto;padding:7px 10px" title="Lines without their own date are filed on this day"></label></header>
  <div class="m" style="margin:-4px 0 12px">${isCard(a)?'Owed':'Balance'} in ${esc(APPNAME)} ${fmt(isCard(a)?-s.bal[a.id]:s.bal[a.id],a.cur)} · ${a.checked?'checked '+nice(a.checked):'not checked yet'}</div>
  ${reconCard(a,s)}</section>`}</div>`}
function accRow(a,s){const d=D.cards[a.id]||{},n=(d.lines||[]).length,df=draftDiff(a.id,s.bal),recent=a.checked&&dayDiff(a.checked,s.t)<=3;
  const st=df!=null&&Math.abs(df)>=1?`<span class="tag warn">${fmt(Math.abs(df),a.cur)} off</span>`:df!=null?cat_('check','sm','Matches the bank','ok-'+a.id)+'<span class="tag ok">matches</span>':recent?'<span class="tag ok">checked</span>':'';
  return`<div class="acc"><button class="li" data-act="goDraft" data-id="${a.id}" data-drop-acc="${a.id}"><div><div class="t">${esc(a.name)} ${isCard(a)?'<span class="tag">card</span>':a.savings?'<span class="tag">savings</span>':''}</div><div class="m">${a.checked?'checked '+nice(a.checked):'not checked yet'}${n?' · '+n+' line'+(n>1?'s':'')+' drafted':''}</div></div><span class="lead"></span>${st}<div class="v">${fmt(isCard(a)?-s.bal[a.id]:s.bal[a.id],a.cur)}</div><span class="chev" aria-hidden="true">›</span></button></div>`}
// what posting would leave owing on a card, after groups and funds that pay their own lines
function payOwe(id){const dr=D.cards[id]||{},sel=selOn('draft',id)?new Set(selIdx()):null,Ls=(dr.lines||[]).filter((l,i)=>num(l.amt)>0&&(!sel||sel.has(i)));let owe=-Ls.reduce((t,l)=>t+lineEff(l),0);
  for(const g of dGroups(id)){if(!acc(g.from))continue;const o=-Ls.filter(l=>l.g===g.id).reduce((t,l)=>t+lineEff(l),0);if(o>0)owe-=o}
  if(!dr.noFundPay&&fundSrc())Object.values(fundPayFor(id,Ls)).forEach(v=>owe-=v);return r2(owe)}
function payFit(id){const a=acc(id);if(!isCard(a))return null;const dr=D.cards[id]||{},p=ui.pay[id]||{},from=acc(p.from)||acc(C.settings.payDefault)||acc(a.payFrom)||C.accounts.find(x=>!isCard(x)&&!x.savings);if(!from||isCard(from))return null;
  const fid=isSav(from.id)?(p.f!=null?p.f:(a.payFund&&fund(a.payFund)?a.payFund:'')):'',fu=fund(fid),G=dGroups(id),auto=feat('autopay')&&!dr.noFundPay&&fundSrc();
  const haveFrom=fu?(fundBals()[fu.id]||0)/fxOf(from.cur):balances()[from.id],avail=Math.floor(haveFrom*fxOf(from.cur)/fxOf(a.cur)*100+1e-6)/100,sel=selOn('draft',id)?new Set(selIdx()):null;
  const idx=(dr.lines||[]).map((l,i)=>i).filter(i=>{const l=dr.lines[i],g=G.find(x=>x.id===l.g);if(!(num(l.amt)>0)||(sel&&!sel.has(i)))return false;if(g&&acc(g.from))return false;if(auto&&!(g&&(g.from||g.f))&&fund(l.f)&&!isLoan(fund(l.f)))return false;return true});
  const owe=r2(idx.reduce((t,i)=>t-lineEff(dr.lines[i]),0));if(!(owe>avail+0.005))return null;
  let cum=0,cut=-1,part=0;for(const i of idx){const v=-lineEff(dr.lines[i]);if(cum+v>avail+0.005){cut=i;part=Math.floor((avail-cum)*100+1e-6)/100;break}cum+=v}
  return{who:fu?fu.name:from.name,haveFrom:r2(haveFrom),from,short:r2(owe-avail),idx,cut,part,rest:cut>=0?r2(num(dr.lines[cut].amt)-part):0}}
function draftTotals(id){const a=acc(id),bal=balances(),df=draftDiff(id,bal),exp=bal[id]+effSum(id);
  return`<span>${isCard(a)?'Owed':'Balance'} after these lines <b>${fmt(isCard(a)?-exp:exp,a.cur)}</b></span>${df==null?'<span class="muted">Type the bank balance to compare</span>':Math.abs(df)<1?'<span class="tag ok">matches the bank</span>':`<span class="tag warn">${fmt(Math.abs(df),a.cur)} ${isCard(a)?(df<0?'more owed at the bank: a charge is missing':'less owed at the bank: a payment or refund is missing'):(df<0?'less in the bank: spending is missing':'more in the bank: an income or a transfer in is missing')}</span>`}${a.cur!==C.settings.base?`<span class="muted small">≈ ${fmt(Math.abs(exp)*fxOf(a.cur))}</span>`:''}${fundPayNote(id)}`}
function reconCard(a,s){const id=a.id,d=D.cards[id]||{target:'',lines:[]},L=d.lines||[],owed=-s.bal[id],p=ui.pay[id]||{},from=p.from||(acc(C.settings.payDefault)?C.settings.payDefault:'')||a.payFrom||(C.accounts.find(x=>!isCard(x)&&!x.savings)||{}).id||'',df=draftDiff(id,s.bal),nPost=L.filter(l=>num(l.amt)>0).length;
  const others=C.accounts.filter(x=>x.id!==id&&(vis(x)||L.some(l=>l.k==='to:'+x.id||l.k==='from:'+x.id))),m=monthOf(ui.dd||s.t),paid=new Set(T.filter(x=>x.t==='expense'&&inR(x,m)).map(x=>x.c)),drafted=new Set();Object.values(D.cards).forEach(c=>(c.lines||[]).forEach(l=>l.c&&drafted.add(l.c)));
  const bills=a.savings?[]:C.cats.filter(c=>c.kind==='bill'&&!planCat(c)&&!paid.has(c.id)&&!drafted.has(c.id));
  return`<label class="f">${isCard(a)?'Amount owed in the bank app':'Balance in the bank app'}<input id="dt-in-${id}" type="text" inputmode="decimal" data-dr="${id}.target" data-n="1" value="${esc(d.target==null?'':d.target)}" placeholder="${isCard(a)?'what the card says you owe':'what the account says you have'}"></label>
  ${bills.length?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;align-items:center"><span class="muted small">Open bills, tap to add:</span>${bills.map(c=>`<button class="btn sm" style="background:var(--paper)" data-act="billLine" data-id="${id}" data-c="${c.id}">${esc(c.name)} ${+c.budget?(a.cur===C.settings.base?fmt(+c.budget):'≈'+fmt(+c.budget/fxOf(a.cur),a.cur)):''}</button>`).join('')}</div>`:''}
  ${selOn('draft',id)?selBar('draft',id):''}
  ${L.length?`<div class="scroll" style="margin-top:12px"><table style="min-width:700px"><tr><th class="gc"><input type="checkbox" class="rsel" data-act="selAll" data-kind="draft" data-acc="${id}" ${selKey('draft',id)&&ui.sel.keys.length===L.length?'checked':''} aria-label="Select all lines"></th><th style="width:128px">Date</th><th>What</th><th style="width:104px">Amount</th><th style="width:124px">Type</th><th>Category</th>${feat('funds')?'<th>Fund</th>':''}<th></th></tr>
  ${groupRows(id,L,(l,i)=>{const k=l.k||'out',role=l.adj?'':fundRole(lineForm(id,l)),tr=k!=='out'&&k!=='in',sl=isSel('draft',id,i),fl=ui.flash&&ui.flash.acc===id&&ui.flash.keys.includes(String(i))&&Date.now()-ui.flash.t<900;return`<tr data-row="${i}" data-acc="${id}" data-g="${esc(groupOf(id,l))}" class="${sl?'sel':''}${fl?' flash':''}${l.adj?' adj':''}"><td class="gc"><input type="checkbox" class="rsel" data-act="sel" data-kind="draft" data-acc="${id}" data-key="${i}" ${sl?'checked':''} aria-label="Select line"><span class="grip" data-grip="draft" data-acc="${id}" data-key="${i}" title="Drag to move. Hold Ctrl (Option on Mac) to copy. Drop on another account to move it there.">⠿</span></td><td><input id="dl-${id}-${i}-d" type="date" data-dr="${id}.lines.${i}.d" value="${esc(l.d||ui.dd||today())}" max="${today()}" style="padding:7px 8px;border-radius:10px;font-size:13px"></td><td><input id="dl-${id}-${i}-n" type="text" data-dr="${id}.lines.${i}.n" value="${esc(l.n||'')}" placeholder="what was it?" style="min-width:110px"></td><td><input id="dl-${id}-${i}-a" type="text" inputmode="decimal" data-dr="${id}.lines.${i}.amt" data-n="1" value="${esc(l.amt==null?'':l.amt)}"></td>
  <td>${l.adj?`<select id="dl-${id}-${i}-k" data-dr="${id}.lines.${i}.k" aria-label="Direction of the correction">${opt('out',isCard(a)?'More owed':'Less money',k)}${opt('in',isCard(a)?'Less owed':'More money',k)}</select></td><td><span class="adjnote" title="A balance correction: it fixes the balance and is not counted as spending or income">Not spending</span></td>`:`<select id="dl-${id}-${i}-k" data-dr="${id}.lines.${i}.k">${opt('out',isCard(a)?'Charge':'Spend',k)}${opt('in',isCard(a)?'Refund':'Income',k)}<optgroup label="Transfer to">${others.map(x=>opt('to:'+x.id,'→ '+x.name,k)).join('')}</optgroup><optgroup label="${isCard(a)?'Payment from':'Transfer from'}">${others.filter(x=>!isCard(x)).map(x=>opt('from:'+x.id,'← '+x.name,k)).join('')}</optgroup></select></td>
  <td>${tr?'':`<select id="dl-${id}-${i}-c" data-dr="${id}.lines.${i}.c">${catOpts(l.c,k==='in'?['income']:['expense','bill'])}</select>`}</td>`}${feat('funds')?`<td>${role?`<select id="dl-${id}-${i}-f" data-dr="${id}.lines.${i}.f">${fundOpts(l.f,role==='tag'?'No':'Choose…')}</select>`:''}</td>`:''}
  <td style="white-space:nowrap">${l.adj?'<button class="btn sm" style="visibility:hidden" tabindex="-1" aria-hidden="true">½</button> ':`<button class="btn sm" data-act="splitLine" data-id="${id}" data-i="${i}" aria-label="Split line" title="Split: pay part from a fund or another way">½</button> `}<button class="btn sm" data-act="dupLine" data-id="${id}" data-i="${i}" aria-label="Duplicate line" title="Duplicate">⧉</button> <button class="btn sm" data-act="rmLine" data-id="${id}" data-i="${i}" aria-label="Remove line" title="Remove">×</button></td></tr>`})}</table></div>
  <p class="muted small" style="margin:6px 0 0">Drag ⠿ to reorder; hold Ctrl (Option on Mac) as you drop to copy; drop on another account to move lines there. Shift-click selects a range. Ctrl+C, Ctrl+V, Ctrl+D and Delete work on selected lines; Ctrl+Z undoes and Ctrl+Y redoes. Amounts take math: 1500+2300, 3*4500, 90000/2. Use + Group to split lines by who pays them; drag lines onto a group. Enter adds a line right below, in the same group.</p>`:`<p class="muted small" style="margin:10px 0 0">Copied rows paste here with Ctrl+V.</p>`}
  <div style="display:flex;gap:14px;margin-top:10px;flex-wrap:wrap"><button class="link" data-act="addLine" data-id="${id}">+ Line</button><button class="link" data-act="addGroup" data-id="${id}" title="Split lines by who pays them">+ Group</button><button class="link" data-act="togglePaste" data-id="${id}">${ui.pasteOpen===id?'Hide paste box':'Paste from the bank'}</button></div>
  ${ui.pasteOpen===id?`<div style="margin-top:10px"><textarea id="paste-${id}" data-b="paste.${id}" rows="4" placeholder="Paste rows copied from your bank: one movement per line, with its amount and, if it has one, its date">${esc(ui.paste[id]||'')}</textarea><button class="btn sm" data-act="paste" data-id="${id}" style="margin-top:6px;background:var(--paper)">Turn into lines</button></div>`:''}
  <div class="totals" id="dt-${id}">${draftTotals(id)}</div>
  <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">${(()=>{const sn=selOn('draft',id)?selLines().filter(l=>num(l.amt)>0).length:0;const po=isCard(a)?payOwe(id):0,fa=acc(from);return(sn?`<button class="btn pri" data-act="post" data-id="${id}">Post ${sn} selected line${sn===1?'':'s'}</button>`:`<button class="btn pri" data-act="post" data-id="${id}" ${nPost?'':'disabled'}>Post ${nPost>1?'all '+nPost+' lines':nPost?'1 line':'lines'}</button>`)
    +(po>0&&fa?`<button class="btn" style="background:var(--paper)" data-act="post" data-pay="1" data-id="${id}" title="Posts ${sn?'the selected lines':'these lines'} and records a ${esc(fmt(po,a.cur))} payment from ${esc(fa.name)}, the account in Pay from. Lines in a group with its own Pay from are paid by that group.">Post and pay ${fmt(po,a.cur)}${fa.cur!==a.cur?` (≈ ${fmt(po*fxOf(a.cur)/fxOf(fa.cur),fa.cur)})`:''} from ${esc(fa.name)}</button>`:'')
    +(()=>{const f=po>0&&fa?payFit(id):null;if(!f)return'';const ln=f.cut>=0?L[f.cut]:null,nm=ln?(ln.n||(cat(ln.c)||{}).name||fmt(num(ln.amt),a.cur)):'',short=nm.length>22?nm.slice(0,21)+'…':nm;
      return`<span class="tag warn" title="Paying ${esc(fmt(po,a.cur))} would leave ${esc(f.who)} below zero">${esc(f.who)} has ${fmt(f.haveFrom,f.from.cur)}, ${fmt(f.short,a.cur)} short</span>`+(ln&&f.part>0?`<button class="btn" style="background:var(--paper)" data-act="splitFit" data-id="${id}" title="Cuts “${esc(nm)}” into ${esc(fmt(f.part,a.cur))}, paid now, and ${esc(fmt(f.rest,a.cur))}, which stays in drafts on its own line. Lines after it stay unselected. Then Post and pay covers only what ${esc(f.who)} has.">Split “${esc(short)}” to fit: pay ${fmt(f.part,a.cur)}, leave ${fmt(f.rest,a.cur)}</button>`:ln&&f.idx.indexOf(f.cut)>0?`<button class="btn" style="background:var(--paper)" data-act="splitFit" data-id="${id}">Keep only the lines ${esc(f.who)} can pay</button>`:'')})()})()}
  ${df!=null&&Math.abs(df)>=1?`<button class="btn" style="background:var(--paper)" data-act="adjust" data-id="${id}" title="Adds a Balance correction line for the difference. Use it for an old balance or something you will not list one by one. It is posted with your other lines and is not counted as spending.">Add the ${fmt(Math.abs(df),a.cur)} difference as a correction line</button>`:''}
  ${feat('interest')&&a.interest&&df!=null&&df>=1?`<button class="btn" style="background:var(--paper)" data-act="intOpen" data-id="${id}" aria-expanded="${ui.intSplit&&ui.intSplit.id===id}">Add ${fmt(df,a.cur)} as interest</button>`:''}
  ${!nPost&&(df==null||Math.abs(df)<1)?`<button class="btn" style="background:var(--paper)" data-act="checked" data-id="${id}">Mark checked</button>`:''}
  ${isCard(a)?`<label class="f" style="flex:1;min-width:120px">Pay from<select id="pf-${id}" data-b="pay.${id}.from">${accOpts(from,x=>!isCard(x))}</select></label>
  ${isSav(from)&&!Object.keys(fundPayFor(id,L.filter(l=>num(l.amt)>0))).length?`<label class="f" style="flex:1;min-width:120px">Fund (optional)<select id="pfu-${id}" data-b="pay.${id}.f">${(()=>{const sug=p.f!=null?p.f:(a.payFund&&fund(a.payFund)?a.payFund:'');return opt('','No fund',sug)+goalFunds().map(f=>opt(f.id,f.name+(f.id===a.payFund&&p.f==null?' (last used)':''),sug)).join('')})()}</select></label>`:''}
  <label class="f" style="width:110px">Amount ${a.cur}<input id="pa-${id}" type="text" inputmode="decimal" data-b="pay.${id}.amt" value="${esc(p.amt!=null?p.amt:(owed>0?owed:''))}"></label>
  <button class="btn" style="background:var(--paper)" data-act="payCard" data-id="${id}">Record payment</button>`:''}</div>${ui.intSplit&&ui.intSplit.id===id&&a.interest&&df!=null&&df>=1?intPanel(a,df):''}`}
function saveStep(s,step){const v=savePlan(s);
  if(!v.planned.length||!v.from||!v.to)return step(2,'Move money into savings','','<p class="muted">In Settings → Funds, give a fund a monthly plan and mark an account as holding fund money.</p>');
  return step(2,'Move money into savings',`<span class="aside">monthly plan split across ${v.P} payday${v.P>1?'s':''}</span>`,`<p class="muted small" style="margin:0 0 12px">Each amount is recorded as a transfer into savings and credited to its fund, so funds and savings always match.</p>
  <div class="g2" style="margin-bottom:12px"><label class="f">Take it from<select id="sv-from" data-b="sv.from">${accOpts(v.from.id,a=>!isCard(a)&&!a.savings)}</select></label><label class="f">Put it in<select id="sv-to" data-b="sv.to">${accOpts(v.to.id,a=>!isCard(a)&&a.savings)}</select></label></div>
  <div class="scroll"><table><tr><th>Fund</th><th class="r">Has now</th><th class="r">Moved this payday</th><th>Move now</th></tr>${v.planned.map(f=>`<tr><td><b>${esc(f.name)}</b></td><td class="r fig">${fmt(s.fb[f.id])}</td><td class="r fig">${v.done[f.id]?fmt(v.done[f.id]):'<span class="muted">nothing yet</span>'}</td><td><input id="pl-${f.id}" type="text" inputmode="decimal" data-b="plan.${f.id}" value="${esc(v.val(f))}"></td></tr>`).join('')}</table></div>
  <div class="totals"><span>Total <b>${fmt(v.tot)}</b></span><span>${esc(v.from.name)} after <b class="${v.after<0?'neg':''}">${fmt(v.after,v.from.cur)}</b></span><button class="btn pri" data-act="moveSavings" ${v.tot>0&&v.after>=-0.5&&!ui.busy?'':'disabled'}>Record ${fmt(v.tot)} in transfers</button>${v.tot<=0?'<span class="tag ok">this payday is done</span>':v.after<-0.5?`<span class="tag warn">${esc(v.from.name)} does not have enough</span>`:''}</div>`)}
function movements(s){const f=ui.filter;const L=shownTx();
  let out=0,inc=0,pays=0;L.forEach(x=>{const V=txView(x,f);if(V.e<0)out+=-V.e;else if(V.e>0)inc+=V.e});
  const fsel=f.c&&f.c.startsWith('fund:')?fund(f.c.slice(5)):null,fin=r2(inc),fout=r2(out);
  return sec('Movements',`<span class="aside">${L.length} shown · ${fsel?`into ${esc(fsel.name)} ${fmt(fin)} · spent from it ${fmt(fout)} · has ${fmt(fundBals()[fsel.id]||0)} now`:`${f.a?esc((acc(f.a)||{}).name||'')+': ':''}out ${fmt(r2(out))} · in ${fmt(r2(inc))}${pays?` · card payments ${fmt(r2(pays))}`:''}`}</span>`,`<div class="g2" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:8px"><input id="fq" type="text" placeholder="search notes or amounts: 120000, >50000, 1000-5000" data-b="filter.q" value="${esc(f.q)}" aria-label="Search notes"><select id="fa" data-b="filter.a" aria-label="Account">${opt('','All accounts',f.a)}${C.accounts.map(x=>opt(x.id,x.name+(x.hidden?' (hidden)':''),f.a)).join('')}</select><select id="fc" data-b="filter.c" aria-label="Category">${catOpts(f.c,['expense','bill','income']).replace('Choose…','All categories and funds')}${feat('funds')&&goalFunds().length?`<optgroup label="Funds">${goalFunds().map(x=>opt('fund:'+x.id,x.name,f.c)).join('')}</optgroup>`:''}${feat('loans')&&loanList().length?`<optgroup label="Loans">${loanList().map(x=>opt('fund:'+x.id,loanName(x),f.c)).join('')}</optgroup>`:''}</select><select id="fdir" data-b="filter.dir" aria-label="In or out">${[['','Everything'],['in','Money in'],['out','Money out'],['pay','Card payments'],['tr','Transfers between my accounts']].map(o=>opt(o[0],o[1],f.dir||'')).join('')}</select>
  <label class="f">From<input id="ffrom" type="date" data-b="filter.from" value="${esc(f.from)}"></label><label class="f">To<input id="fto" type="date" data-b="filter.to" value="${esc(f.to)}"></label></div>
  <div class="chips" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><button class="btn sm" data-act="span" data-v="period">This payday</button><button class="btn sm" data-act="span" data-v="month">This month</button><button class="btn sm" data-act="span" data-v="all">All time</button><label class="check" style="margin:0 0 0 auto;align-items:center"><input id="fpays" type="checkbox" data-b="filter.pays" ${f.pays?'checked':''}><span>Show card payments</span></label><label class="check" style="margin:0 0 0 16px;align-items:center"><input type="checkbox" data-act="selAll" data-kind="tx" ${selKey('tx','')&&ui.sel.keys.length&&ui.sel.keys.length===Math.min(300,L.length)?'checked':''}><span>Select all shown</span></label></div>
  ${selOn('tx','')?selBar('tx',''):'<p class="muted small" style="margin:0 0 6px">Tick movements to duplicate, re-categorize, copy or send them to a draft. Drag ⠿ onto the Add panel to reuse one. Shift-click selects a range.</p>'}
  ${L.slice(0,300).map(x=>txRow(x,true)).join('')||'<p class="muted">Nothing here yet. Press Add to write your first movement.</p>'}${L.length?`<div class="mtot"><span>Total · ${L.length} movement${L.length===1?'':'s'}${L.length>300?' (all of them, not only the 300 shown)':''}</span>${out?`<span>out <b class="fig">−${fmt(r2(out))}</b></span>`:''}${inc?`<span>in <b class="fig pos">+${fmt(r2(inc))}</b></span>`:''}${out&&inc?`<span>net <b class="fig ${inc-out<0?'':'pos'}">${inc-out<0?'−':'+'}${fmt(Math.abs(r2(inc-out)))}</b></span>`:''}${!out&&!inc?'<span class="muted">transfers only, nothing in or out</span>':''}</div>`:''}${L.length>300?'<p class="muted small">Showing the latest 300. Filter to find older ones.</p>':''}`)}

function funds(s){return`<div class="strip"><div class="cell"><div class="l">In funds</div><div class="v">${N('fd-t',s.fundsReal)}</div><div class="s">What you have promised to goals</div></div><div class="cell"><div class="l">In savings accounts</div><div class="v">${N('fd-s',s.saved)}</div><div class="s">What the bank actually holds</div></div>${s.lentOut||loanList().length?`<div class="cell"><div class="l">Owed to you</div><div class="v">${N('fd-o',s.lentOut)}</div><div class="s"><button class="link" data-act="go" data-v="loans">See loans</button></div></div>`:''}
  <div class="cell"><div class="l">Difference</div><div class="v ${Math.abs(s.drift)<1?'':'neg'}">${N('fd-d',Math.abs(s.drift))}</div><div class="s">${Math.abs(s.drift)<1?'They match':s.drift>0?'Missing from savings':'Not assigned to a fund'}</div></div></div>
  ${fxSec()}
  ${interestSec()}
  ${sec('Funds','<span class="aside">a fund grows when you transfer into savings and shrinks when you pay from savings</span>',goalFunds().map(f=>{const v=s.fb[f.id],g=+f.goal||0,pct=g>0?Math.max(0,Math.min(100,v/g*100)):0,left=g-v,mo=+f.monthly>0&&left>0?Math.ceil(left/f.monthly):null;
    return`<div class="brow"><span class="n">${esc(f.name)} ${v<0?'<span class="tag warn">lent out</span>':g&&v>=g?'<span class="tag ok">reached</span>':''}</span><div>${g?`<div class="bar${catsOn()?' catbar':''}"><i data-k="fb-${f.id}" data-w="${pct.toFixed(1)}"></i>${catsOn()?(mood=>`<span class="cat bcat st-${mood.st}" role="img" aria-label="${esc(mood.say)}" title="${esc(mood.say)}" data-ck="fbc-${f.id}-${mood.st}" data-k="fbc-${f.id}" data-l="${mood.st==='start'?0:pct.toFixed(1)}">${CATS[mood.k]}</span>`)(fundMood(f,v,g)):''}</div>`:''}<div class="m" style="margin-top:4px">${g?`${catsOn()&&g?'<span class="mood">'+esc(fundMood(f,v,g).say)+'</span> · ':''}${Math.round(pct)}% of ${fmt(g)}${left>0?' · '+fmt(left)+' to go':''}${mo?' · about '+mo+' month'+(mo>1?'s':'')+' at '+fmt(+f.monthly)+'/mo':''}`:(v<0?'money owed back to you':'no goal set')}</div></div><span class="a"><b class="${v<0?'neg':''}" style="font-size:14px">${fmt(v)}</b><button class="link fh-t" data-act="fundHist" data-id="${f.id}">${ui.fundHist===f.id?'Hide history':'History'}</button></span></div>${ui.fundHist===f.id?fundHistory(f):''}`}).join('')||'<p class="muted">Add funds in Setup.</p>')}`}

function setup(){const inp=(path,v,n,w,ph)=>`<input id="s-${path.replace(/\./g,'-')}" type="text" ${n?'inputmode="decimal" data-n="1"':''} data-cfg="${path}" value="${esc(v==null?'':v)}"${w?` style="width:${w}px"`:''}${ph?` placeholder="${esc(ph)}"`:''}>`;
  const del=(k,i)=>`<button class="btn sm danger" data-act="del" data-k="${k}" data-i="${i}" title="Delete">${ui.confirm===k+i?'Confirm':'×'}</button>`;
  const addB=(k,kind,label)=>`<button class="btn sm" data-act="addRow" data-k="${k}"${kind?` data-kind="${kind}"`:''}>+ ${label||'Add'}</button>`;
  const sel=(path,val,opts,id)=>`<select id="${id||'s-'+path.replace(/\./g,'-')}" data-cfg="${path}">${opts.map(o=>opt(o[0],o[1],val)).join('')}</select>`;
  const S=C.settings,tab=ui.setTab||'start';
  const tabs=[['start','How you use it'],['pay','Pay and periods'],['accounts','Accounts and cards'],['budgets','Categories and budgets'],feat('funds')&&['funds','Funds'],['money','Money and currency'],['look','Appearance'],['account','Your account'],isAdmin()&&['people','People'],['data','Data and backup']].filter(Boolean);
  const catTable=(kind,title,amtLabel,due,help)=>sec(title,addB('cats',kind),`${help?`<p class="muted small" style="margin:-4px 0 10px">${help}</p>`:''}<div class="scroll"><table class="stable"><tr><th>Name</th><th>${amtLabel}</th>${due?'<th>Due day</th>':''}<th></th></tr>
    ${C.cats.map((c,i)=>c.kind!==kind?'':`<tr><td>${inp('cats.'+i+'.name',c.name)}</td><td>${inp('cats.'+i+'.budget',c.budget,1,130,'0')}</td>${due?`<td>${inp('cats.'+i+'.due',c.due,1,70,'day')}</td>`:''}<td class="r">${del('cats',i)}</td></tr>`).join('')}</table></div>`);
  let body='';
  if(tab==='start'){const cur=presetOf();
    body=sec('How do you want to use '+esc(APPNAME)+'?','<span class="aside">you can change this any time; nothing is deleted</span>',`<div class="presets">${Object.keys(PRESETS).map(k=>`<button class="preset${cur===k?' on':''}" data-act="preset" data-v="${k}"><b>${PRESET_INFO[k][0]}</b><span>${PRESET_INFO[k][1]}</span>${cur===k?'<em>In use</em>':''}</button>`).join('')}</div>${cur==='custom'?'<p class="muted small">You are using your own mix of tools.</p>':''}`)+
    sec('Tools','<span class="aside">switch on only what you need</span>',`<div class="feats">${FEATURES.map(([k,n,d])=>{const on=feat(k),blocked=(k==='loans'||k==='autopay')&&!feat('funds')||(k==='widget'&&!feat('payday'));return`<label class="feat${on?' on':''}${blocked?' dim':''}"><input type="checkbox" class="sw" id="s-feat-${k}" data-feat="${k}" ${on?'checked':''}><span><b>${n}</b><small>${d}</small></span></label>`}).join('')}</div>`)}
  else if(tab==='pay'){const k=paySched(),P=paydays(),rule=p=>sel('settings.payRules.'+p,(S.payRules||{})[p]||'exact',[['exact','On that day'],['weekend','Friday before, if it falls on a weekend'],['friday','Last Friday on or before']],'s-pr-'+p);
    body=sec('When you get paid','<span class="aside">budgets and Home follow these dates</span>',`<div class="form">
      <label class="f">How often<select id="s-sched" data-sched="1">${[['monthly','Once a month'],['twice','Twice a month'],['biweekly','Every two weeks'],['weekly','Every week']].map(o=>opt(o[0],o[1],k)).join('')}</select></label>
      ${k==='monthly'||k==='twice'?`<div class="g2"><label class="f">${k==='monthly'?'Day of the month':'Days of the month'}<input id="s-pd" type="text" data-cfg="settings.paydays" data-list="1" value="${esc(P.join(', '))}" placeholder="${k==='monthly'?'30':'15, 30'}"></label><span></span></div>
        ${P.map(p=>`<div class="g2"><label class="f">If the ${p}${ordSuf(p)} is not a work day${rule(p)}</label><div class="hint">Next: <b>${nice(nextPayday(p))}</b></div></div>`).join('')}`
      :`<div class="g2"><label class="f">A recent payday<input id="s-anchor" type="date" data-cfg="settings.payAnchor" value="${esc(S.payAnchor||'')}" max="${today()}"></label><div class="hint">${S.payAnchor?'This period: <b>'+nice(periodOf(today()).start)+' – '+nice(periodOf(today()).end)+'</b>':'Pick the date of your last pay'}</div></div>`}
      <div class="g2"><label class="f">Call each pay period${sel('settings.periodWord',PW(),[['pay period','Pay period'],['quincena','Quincena'],['paycheck','Paycheck'],['week','Week'],['month','Month']])}</label>
      <label class="f">Home opens on${sel('settings.viewMode',S.viewMode||'period',[['period','This '+PW()],['month','This month']])}</label></div></div>`)+
    sec('Recording','',`<div class="form"><div class="g2"><label class="f">Default account for spending${`<select id="s-paydef" data-cfg="settings.payDefault">${opt('','First everyday account',S.payDefault||'')}${accOpts(S.payDefault||'',x=>!isCard(x))}</select>`}</label>
      <label class="f">New lines are dated${sel('settings.dateDefault',S.dateDefault||'last',[['last','The last date I used'],['today','Today']])}</label></div>
      <div class="g2"><label class="f">Tracking since (Home will not go back further)<input id="s-start" type="date" data-cfg="settings.start" max="${today()}" value="${esc(startDate())}"></label>${feat('nospend')?`<label class="f">No-spend days goal per month${inp('settings.noSpend',S.noSpend,1)}</label>`:'<span></span>'}</div></div>`)}
  else if(tab==='accounts'){const cur=feat('currencies'),fu=feat('funds'),it=feat('interest');
    body=sec('Accounts and cards',addB('accounts','','Add account'),`<p class="muted small" style="margin:-4px 0 10px">Everyday accounts hold the money you spend. ${fu?'Savings accounts hold your funds. ':''}For cards, the starting balance is what you owed when you started.</p><div class="alist">${C.accounts.map((a,i)=>`<div class="acard${a.hidden?' hid':''}">
    <div class="arow"><label class="f an">Name${inp('accounts.'+i+'.name',a.name)}</label><label class="f">Type<select id="s-ak-${i}" data-cfg="accounts.${i}.kind">${['bank','cash','certificate','card'].map(k=>opt(k,k==='card'?'Credit card':k==='bank'?'Bank account':k[0].toUpperCase()+k.slice(1),a.kind)).join('')}</select></label>
    ${cur?`<label class="f">Currency<select id="s-ac-${i}" data-cfg="accounts.${i}.cur">${[...new Set([S.base,'USD','EUR',a.cur])].map(c=>opt(c,c,a.cur)).join('')}</select></label>`:''}<label class="f">${isCard(a)?'Owed when you started':'Starting balance'}${inp('accounts.'+i+'.open',a.open,1,0,'0')}</label></div>
    <div class="aopts">${isCard(a)?`<label class="f sm">Cut day${inp('accounts.'+i+'.cut',a.cut,1,0,'—')}</label><label class="f sm">Due day${inp('accounts.'+i+'.pay',a.pay,1,0,'—')}</label>`:`${fu?`<label class="ck"><input id="s-as-${i}" type="checkbox" data-cfg="accounts.${i}.savings" ${a.savings?'checked':''}> Savings (holds fund money)</label>`:''}${it?`<label class="ck"><input id="s-ai-${i}" type="checkbox" data-cfg="accounts.${i}.interest" ${a.interest?'checked':''}> Earns interest</label>`:''}`}
    <label class="ck"><input id="s-ah-${i}" type="checkbox" data-cfg="accounts.${i}.hidden" ${a.hidden?'checked':''}> Hide</label><span class="lead"></span>${del('accounts',i)}</div></div>`).join('')}</div>
    ${ui.curConv?curConvPanel():''}
    <p class="muted small">Hide keeps an account's history and totals but takes it out of lists and pickers. Accounts with movements cannot be deleted, only hidden.${cur?' Changing a currency asks for the balance at the bank so history stays right.':''}</p>`)}
  else if(tab==='budgets'){body=`<div class="grid2">${catTable('expense','Spending categories','Monthly budget',0,'Everyday spending. Budgets are per month; each '+esc(PW())+' gets its share.')}${catTable('bill','Bills and subscriptions','Monthly amount',1,'Fixed costs. A due day makes reminders and the '+esc(PW())+' plan exact.')}${catTable('income','Income','Expected per month',0,'Used to check that your plan fits what you earn.')}</div>`}
  else if(tab==='funds'){body=sec('Funds',addB('funds','','Add fund'),`<p class="muted small" style="margin:-4px 0 10px">Goals for your savings. The monthly plan is what the payday check suggests moving each month.</p><div class="scroll"><table class="stable"><tr><th>Name</th><th>Goal</th><th>Starting amount</th><th>Monthly plan</th><th></th></tr>
    ${C.funds.map((f,i)=>isLoan(f)?'':`<tr><td>${inp('funds.'+i+'.name',f.name)}</td><td>${inp('funds.'+i+'.goal',f.goal,1,110,'none')}</td><td>${inp('funds.'+i+'.open',f.open,1,110,'0')}</td><td>${inp('funds.'+i+'.monthly',f.monthly,1,100,'0')}</td><td class="r">${del('funds',i)}</td></tr>`).join('')}</table></div>${loanList().length?`<p class="muted small">Loans are managed in the <button class="link" data-act="go" data-v="loans">${feat('loans')?'Savings':'Loans'}</button> tab.</p>`:''}`)}
  else if(tab==='money'){const cur=feat('currencies');
    body=sec('Money and currency','',`<div class="form"><div class="g2"><label class="f">Main currency<select id="s-base" data-cfg="settings.base">${['CRC','USD','EUR','MXN','COP','GTQ','PEN','CLP','ARS','BRL','GBP','CAD'].map(c=>opt(c,c+' '+(SYM[c]||'').trim(),S.base)).join('')}</select></label>
      <label class="f">Show cents${sel('settings.cents',S.cents||'auto',[['auto','Only when there are cents'],['always','Always'],['never','Never (round to whole)']])}</label></div>
      ${cur?`<div class="g2"><label class="f">Exchange rate (${esc(S.base)} per 1 USD)${inp('settings.fx',S.fx,1)}</label><div class="hint">${S.fxDate?'Last updated '+nice(S.fxDate):'Not updated yet'}</div></div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center"><button class="btn" data-act="fxFetch">Use today's reference rate</button><label class="check" style="margin:0"><input id="s-fxauto" type="checkbox" data-cfg="settings.fxAuto" ${S.fxAuto?'checked':''}><span>Update it automatically each day</span></label></div>`:'<p class="muted small" style="margin:0">Switch on "Several currencies" in How you use it to add accounts in dollars or other currencies.</p>'}</div>`)}
  else if(tab==='look'){const ac=S.accent||'olive';
    body=sec('Appearance','',`<div class="form"><div class="g2"><label class="f">Theme${sel('settings.theme',S.theme||'auto',[['auto','Match my computer'],['light','Light'],['dark','Dark']])}</label>
      <label class="f">Spacing${sel('settings.density',S.density||'comfortable',[['comfortable','Comfortable'],['compact','Compact']])}</label></div>
      <div class="f"><span>Accent colour</span><div class="swatches">${Object.entries(ACCENTS).map(([k,v])=>`<button class="sw-c${ac===k?' on':''}" data-act="accent" data-v="${k}" title="${k}" style="--c:${v[0]};--c2:${v[1]}"><i></i>${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div></div>
      <label class="f" style="max-width:340px"><span>Cats</span><select id="s-cats" data-cfg="settings.cats">${opt('anim','Animated',catMode())}${opt('still','Still',catMode())}${opt('off','Hidden',catMode())}</select><span class="hint">Little cats show how you’re doing: asleep when you’re on track, peeking when a budget gets close, startled when you go over, on a coin pile when a goal is reached. Click the big one on Home for a tip.</span></label></div>`)}
  else if(tab==='account'){body=accountSec()}
  else if(tab==='people'){body=usersSec()}
  else if(tab==='data'){body=backupSec()+importSec()+whereSec()}
  return`<div class="setgrid"><nav class="setnav" aria-label="Settings sections">${tabs.map(([k,n])=>`<button class="${tab===k?'on':''}" data-act="setTab" data-v="${k}">${n}</button>`).join('')}</nav><div class="setbody">${body}</div></div>`}

/* ---------- history import from the Google Sheet ---------- */
const imp={state:'idle',msg:'',data:null,done:0,total:0};let impT=0;
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12,ene:1,abr:4,ago:8,dic:12,set:9};
function sheetNum(v){if(v==null)return NaN;const s=String(v).replace(/[₡$\s,]/g,'');if(s===''||s==='-')return 0;const n=parseFloat(s);return isFinite(n)?n:NaN}
function sheetDate(s,mq,yr,prev){s=String(s||'').trim();let r,mo=0,d=0,y=+yr>1990?+yr:0;
  if(r=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)){mo=+r[1];d=+r[2];y=+r[3];if(y<100)y+=2000}
  else if(r=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)){y=+r[1];mo=+r[2];d=+r[3]}
  else if(r=s.match(/^(\d{1,2})\/(\d{1,2})$/)){mo=+r[1];d=+r[2]}
  else if(r=s.match(/^([A-Za-zñ]{3,})[-\s.](\d{1,2})$/)){mo=MON[r[1].slice(0,3).toLowerCase()]||0;d=+r[2]}
  else if(r=s.match(/^(\d{1,2})[-\s.]([A-Za-zñ]{3,})$/)){mo=MON[r[2].slice(0,3).toLowerCase()]||0;d=+r[1]}
  else return prev||'';
  if(!mo&&+mq>=1&&+mq<=12)mo=+mq;if(!y)y=prev?+prev.slice(0,4):+today().slice(0,4);
  if(!(mo>=1&&mo<=12&&d>=1&&d<=31))return prev||'';
  return y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
function mapSheet(vals,dash,sf,cfg0){const cfg=clone(cfg0),warn=[],tx=[],lc=s=>String(s||'').trim().toLowerCase(),slug=s=>lc(s).replace(/[^a-z0-9]+/g,'')||uid();
  const accBy={},fundBy={},sheetCur={},sheetFund={};cfg.accounts.forEach(a=>accBy[lc(a.name)]=a);cfg.funds.forEach(f=>fundBy[lc(f.name)]=f);
  const getAcc=n=>{const k=lc(n);if(!accBy[k]){const a={id:'a'+slug(n),name:String(n).trim(),kind:'bank',cur:cfg.settings.base,open:0};cfg.accounts.push(a);accBy[k]=a;warn.push('Account "'+a.name+'" was not in the app and has been added.')}return accBy[k]};
  const getFund=n=>{const k=lc(n);if(!k)return null;if(!fundBy[k]){const f={id:'f'+slug(n),name:String(n).trim(),goal:'',open:0,monthly:''};cfg.funds.push(f);fundBy[k]=f}return fundBy[k]};
  const getCat=(n,kind)=>{const k=lc(n);if(!k)return null;let c=cfg.cats.find(c=>lc(c.name)===k&&c.kind===kind)||cfg.cats.find(c=>lc(c.name)===k&&(kind==='income')===(c.kind==='income'));if(!c){c={id:'c'+slug(n)+kind[0],name:String(n).trim(),kind,budget:''};cfg.cats.push(c)}return c};
  (dash||[]).forEach(r=>{const n=String((r||[])[1]||'').trim();if(!n||/^total$/i.test(n))return;const a=getAcc(n);a.open=sheetNum(r[6])||0;const c=sheetNum(r[12]);if(isFinite(c))sheetCur[a.id]=c});
  (sf||[]).forEach(r=>{const n=String((r||[])[1]||'').trim();if(!n||/total/i.test(n))return;const f=getFund(n);f.open=sheetNum(r[7])||0;const g=sheetNum(r[3]);if(g>0&&!+f.goal)f.goal=g;const t=sheetNum(r[11]);if(isFinite(t))sheetFund[f.id]=t});
  const R=[];let prev='';(vals||[]).forEach((r,i)=>{r=r||[];const type=lc(r[1]),an=String(r[5]||'').trim(),amt=sheetNum(r[4]),d=sheetDate(r[0],r[8],r[9],prev);if(d)prev=d;
    if(!type||!an)return;if(!isFinite(amt)||!d){warn.push('Row '+(i+11)+' skipped: '+(d?'the amount "'+r[4]+'" is not a number':'no date could be read')+'.');return}if(!amt)return;
    R.push({i:i+11,d,type,sub:String(r[2]||'').trim(),amt:r2(amt),a:getAcc(an),n:String(r[6]||'').trim(),used:false})});
  // an annual sheet: a handful of rows typed with another year are typos for the sheet's own year
  const yc={};R.forEach(r=>{const y=r.d.slice(0,4);yc[y]=(yc[y]||0)+1});const dom=Object.keys(yc).sort((a,b)=>yc[b]-yc[a])[0],off=R.filter(r=>r.d.slice(0,4)!==dom);
  if(dom&&off.length&&off.length<=R.length*0.1){const ys=[...new Set(off.map(r=>r.d.slice(0,4)))].sort().join(', ');off.forEach(r=>{r.d=dom+r.d.slice(4)});warn.unshift(off.length+' row'+(off.length>1?'s were':' was')+' dated '+ys+' in the sheet and '+(off.length>1?'were':'was')+' read as '+dom+' (rows '+off.slice(0,6).map(r=>r.i).join(', ')+(off.length>6?', …':'')+').')}
  const fxA=a=>a.cur===cfg.settings.base?1:(+cfg.settings.fx||1),put=(r,o)=>{o.id='s'+r.i;o.d=o.d||r.d;o.base=r2(Math.abs(o.amt)*fxA(r.a))*(o.amt<0?-1:1);o.n=o.n!=null?o.n:r.n;o.src='sheet';tx.push(o)};
  let nPair=0,nSave=0;
  // two rows with opposite amounts and no category are a move between accounts
  R.forEach((r,k)=>{if(r.used||r.type!=='expense'||r.sub)return;for(let j=k+1;j<Math.min(R.length,k+4);j++){const s=R[j];if(!s.used&&s.type==='expense'&&!s.sub&&s.a!==r.a&&Math.abs(s.amt+r.amt)<0.01){const from=r.amt>0?r:s,to=r.amt>0?s:r;r.used=s.used=true;nPair++;put(r,{t:'transfer',a:from.a.id,to:to.a.id,amt:Math.abs(r.amt),n:r.n||s.n||'Moved between accounts'});break}}});
  // an "Expense / Savings" row is the other side of the deposits into funds around it
  const eq=(a,b)=>Math.abs(a-b)<0.5;
  R.forEach((S,k)=>{if(S.used||S.type!=='expense'||lc(S.sub)!=='savings'||!(S.amt>0))return;const ok=c=>!c.used&&c.type==='saving'&&c.amt>0;let pick=null;
    const same=R.filter(c=>ok(c)&&c.d===S.d);if(same.length&&eq(same.reduce((t,c)=>t+c.amt,0),S.amt))pick=same;
    const run=(step,dateOnly)=>{let sum=0;const got=[];for(let j=k+step,n=0;j>=0&&j<R.length&&n<40;j+=step,n++){const c=R[j];if(!ok(c)||(dateOnly&&c.d!==S.d))continue;sum+=c.amt;got.push(c);if(eq(sum,S.amt))return got;if(sum>S.amt+0.5)return null}return null};
    if(!pick)pick=run(-1,true)||run(1,true)||run(-1,false)||run(1,false);
    if(!pick){warn.push('Row '+S.i+': '+fmt(S.amt)+' sent to savings on '+nice(S.d)+' has no matching fund deposits, so it is kept as a "Savings" expense.');return}
    S.used=true;nSave++;pick.forEach(c=>{c.used=true;const f=getFund(c.sub);const o={t:'transfer',a:S.a.id,to:c.a.id,amt:c.amt,n:c.n||S.n||''};if(f){o.f=f.id;o.fd=c.amt}put(c,o)})});
  R.forEach(r=>{if(r.used)return;
    if(r.type==='saving'){const f=getFund(r.sub),o=r.amt>0?{t:'income',a:r.a.id,amt:r.amt}:{t:'expense',a:r.a.id,amt:-r.amt};if(f){o.f=f.id;o.fd=r.amt}else warn.push('Row '+r.i+': a Saving row with no fund name.');
      if(r.amt>0&&/inter[eé]s|ganancia|rendimiento/i.test(r.n))o.c=getCat('Interes','income').id;put(r,o)}
    else if(r.type==='income'){const c=getCat(r.sub,'income'),o={t:'income',a:r.a.id,amt:r.amt};if(c)o.c=c.id;put(r,o)}
    else{const c=getCat(r.sub,r.type==='bill'?'bill':'expense'),o={t:'expense',a:r.a.id,amt:r.amt};if(c)o.c=c.id;put(r,o)}});
  const ab={},fb={};cfg.accounts.forEach(a=>ab[a.id]=a.kind==='card'?-(+a.open||0):(+a.open||0));cfg.funds.forEach(f=>fb[f.id]=+f.open||0);
  tx.forEach(x=>{if(x.t==='expense')ab[x.a]-=x.amt;else if(x.t==='income')ab[x.a]+=x.amt;else{ab[x.a]-=x.amt;ab[x.to]+=x.amt}if(x.f&&x.fd!=null)fb[x.f]+=x.fd});
  const ds=tx.map(x=>x.d).sort();if(ds.length)cfg.settings.start=ds[0];
  return{cfg,tx,warn,nPair,nSave,first:ds[0]||'',last:ds[ds.length-1]||'',
    accs:cfg.accounts.filter(a=>a.id in sheetCur).map(a=>({name:a.name,sheet:sheetCur[a.id],calc:r2(ab[a.id]),cur:a.cur})),
    funds:cfg.funds.filter(f=>f.id in sheetFund).map(f=>({name:f.name,sheet:sheetFund[f.id],calc:r2(fb[f.id])}))}}
function impError(e){return(e&&e.message)||'That file could not be read. Download the spreadsheet again as Excel (.xlsx) and retry.'}
async function impRead(file){if(!file||imp.state==='reading'||imp.state==='writing')return;imp.state='reading';imp.msg='';render();
  try{if(!window.XLSX)throw{message:'The spreadsheet reader did not load. Check your connection and reload the page.'};
    const wb=XLSX.read(await file.arrayBuffer()),pad=n=>String(n).padStart(2,'0');
    const grid=(name,r0,r1,c0,c1,dateCol)=>{const key=Object.keys(wb.Sheets).find(k=>k.trim().toLowerCase()===name.toLowerCase()),ws=key&&wb.Sheets[key];if(!ws)throw{message:'The file has no "'+name+'" tab. Download the whole budget spreadsheet as Excel (.xlsx).'};
      const end=XLSX.utils.decode_range(ws['!ref']||'A1').e.r+1,out=[];
      for(let r=r0;r<=Math.min(r1||end,end);r++){const row=[];for(let c=c0;c<=c1;c++){const cell=ws[XLSX.utils.encode_cell({r:r-1,c})];let v='';
        if(cell){if(cell.t==='n'){if(c===dateCol){const p=XLSX.SSF.parse_date_code(cell.v);v=p&&p.y>1990?p.y+'-'+pad(p.m)+'-'+pad(p.d):(cell.w||'')}else v=cell.v}else if(cell.t==='e')v='';else v=cell.w!=null?cell.w:String(cell.v==null?'':cell.v)}row.push(v)}out.push(row)}return out};
    const vals=grid('Transactions',11,0,8,17,8),dash=grid('Account dashboard',10,43,0,12,-1),sf=grid('Sinking funds',16,31,0,11,-1);
    if(!vals.some(r=>r[1]))throw{message:'The Transactions tab has no rows.'};
    imp.data=mapSheet(vals,dash,sf,C);imp.state='preview'}catch(e){imp.state='error';imp.msg=impError(e)}render()}
async function impWrite(){const D0=imp.data;if(!D0||imp.state!=='preview')return;imp.state='writing';imp.done=0;render();
  try{const keep=new Set(D0.tx.map(x=>x.id)),old={};T.forEach(x=>old[x.id]=x);
    const same=x=>{const o=old[x.id];return o&&['t','d','a','to','amt','c','f','fd','n'].every(k=>(o[k]==null?'':o[k])===(x[k]==null?'':x[k]))};
    const dels=T.filter(x=>x.src==='sheet'&&!keep.has(x.id)).map(x=>x.id),puts=D0.tx.filter(x=>!same(x)).map(x=>Object.assign({ts:+x.id.slice(1)||0},x));imp.total=dels.length+puts.length;
    C=norm(D0.cfg);ui.off=0;await api('PUT','/api/config',C);
    for(let i=0;i<Math.max(1,Math.ceil(puts.length/250));i++){const chunk=puts.slice(i*250,i*250+250);await api('POST','/api/tx/bulk',{put:chunk,del:i===0?dels:[]});imp.done+=chunk.length+(i===0?dels.length:0);render()}
    imp.state='done';imp.msg=D0.tx.length+' movements are in, from '+nice(D0.first)+', '+D0.first.slice(0,4)+' to '+nice(D0.last)+', '+D0.last.slice(0,4)+'.';imp.data=null;await loadState()}
  catch(e){imp.state='error';imp.msg='Saving stopped partway ('+imp.done+' of '+imp.total+'). Choose the file and import again to finish; nothing is duplicated.'}
  render()}
function importSec(){const d=imp.data,row=(n,a,b,cur)=>`<tr><td>${esc(n)}</td><td class="r fig">${fmt(a,cur)}</td><td class="r fig">${fmt(b,cur)}</td><td class="r"><span class="tag warn">${fmt(b-a,cur)}</span></td></tr>`;
  let body='';
  if(imp.state==='reading')body='<p class="muted">Reading your sheet…</p>';
  else if(imp.state==='writing')body=`<p>Saving ${imp.done} of ${imp.total}. Keep this page open.</p><div class="bar"><i data-k="imp" data-w="${imp.total?(imp.done/imp.total*100).toFixed(1):0}"></i></div>`;
  else if(imp.state==='done')body=`<div class="flag ok"><span class="stamp">Done</span><span>${esc(imp.msg)}</span></div>`;
  else if(imp.state==='error')body=`<div class="flag bad"><span class="stamp">Stopped</span><span>${esc(imp.msg)}</span></div>`;
  else if(imp.state==='preview'&&d){const ba=d.accs.filter(a=>Math.abs(a.sheet-a.calc)>=1),bf=d.funds.filter(f=>Math.abs(f.sheet-f.calc)>=1);
    body=`<p><b>${d.tx.length} movements</b> from ${nice(d.first)}, ${d.first.slice(0,4)} to ${nice(d.last)}, ${d.last.slice(0,4)}. ${d.nSave} savings transfers and ${d.nPair} moves between accounts were paired up.</p>
    <div class="chips" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><span class="tag ${ba.length?'warn':'ok'}">${d.accs.length-ba.length} of ${d.accs.length} account balances match the sheet</span><span class="tag ${bf.length?'warn':'ok'}">${d.funds.length-bf.length} of ${d.funds.length} funds match the sheet</span></div>
    ${ba.length||bf.length?`<div class="scroll"><table style="min-width:420px"><tr><th>Does not match</th><th class="r">Sheet says</th><th class="r">Import gives</th><th class="r">Difference</th></tr>${ba.map(a=>row(a.name,a.sheet,a.calc,a.cur)).join('')}${bf.map(f=>row('Fund: '+f.name,f.sheet,f.calc)).join('')}</table></div><p class="muted small">A difference usually means a row in the sheet that its own formulas skip, such as an amount typed as text.</p>`:''}
    ${d.warn.length?`<details style="margin:8px 0"><summary class="small muted" style="cursor:pointer">${d.warn.length} note${d.warn.length>1?'s':''} about rows</summary><ul class="small muted" style="margin:6px 0;padding-left:18px">${d.warn.slice(0,25).map(w=>'<li>'+esc(w)+'</li>').join('')}</ul></details>`:''}
    <p class="muted small">Importing sets starting balances to the sheet's beginning balances and replaces anything imported from the sheet before. Movements you added in the app stay as they are.</p>
    <button class="btn pri" data-act="impWrite">Import ${d.tx.length} movements</button>`}
  return sec('History from your Google Sheet','',`<div class="form"><label class="f">Budget spreadsheet, downloaded from Google Sheets as Excel (.xlsx)<input id="impFile" type="file" accept=".xlsx"></label>
  <p class="muted small" style="margin:0">In Google Sheets choose File, Download, Microsoft Excel. ${esc(APPNAME)} reads the Transactions, Account dashboard and Sinking funds tabs in your browser; the file itself is not uploaded.</p>${body}</div>`)}
/* ---------- interest ---------- */
function intCat(make){let c=C.cats.find(c=>c.kind==='income'&&/^inter/i.test(c.name));if(!c&&make){c={id:uid(),name:'Interest',kind:'income',budget:''};C.cats.push(c);saveCfg()}return c}
function interestSec(){if(!feat('interest'))return'';const ic=intCat(),L=ic?T.filter(x=>x.t==='income'&&x.c===ic.id):[],accs=C.accounts.filter(a=>a.interest);if(!L.length&&!accs.length)return'';
  const t=today(),ym=t.slice(0,7),y=t.slice(0,4),by={},mon={};let m=0,yr=0,all=0;L.forEach(x=>{all+=x.base;if(x.d.slice(0,4)===y)yr+=x.base;if(x.d.slice(0,7)===ym)m+=x.base;by[x.a]=(by[x.a]||0)+x.base;mon[x.d.slice(0,7)]=(mon[x.d.slice(0,7)]||0)+x.base});
  /* interest you set aside by hand before Moneta: the starting amount of the fund that receives an account's interest */
  const seen=new Set(),pri=[];accs.forEach(a=>{const f=fund(a.intFund);if(f&&!seen.has(f.id)&&+f.open>0){seen.add(f.id);pri.push({a,f,v:+f.open})}});
  const sy=String(C.settings.start||t).slice(0,4);pri.forEach(p=>{all+=p.v;if(sy===y)yr+=p.v;by[p.a.id]=(by[p.a.id]||0)+p.v});
  const keys=[];for(let i=11;i>=0;i--){const d=pd(t);keys.push(iso(new Date(d.getFullYear(),d.getMonth()-i,1)).slice(0,7))}const max=Math.max(1,...keys.map(k=>mon[k]||0));
  const ids=[...new Set([...accs.map(a=>a.id),...Object.keys(by)])];
  return sec('Interest earned',`<span class="aside">money your accounts paid you for keeping it there</span>`,`<div class="strip" style="margin-bottom:14px"><div class="cell" style="box-shadow:none;background:var(--soft)"><div class="l">This month</div><div class="v">${N('i-m',m)}</div></div><div class="cell" style="box-shadow:none;background:var(--soft)"><div class="l">This year</div><div class="v">${N('i-y',yr)}</div></div><div class="cell" style="box-shadow:none;background:var(--soft)"><div class="l">All time</div><div class="v">${N('i-a',all)}</div></div></div>
  <div class="cols12" role="img" aria-label="Interest by month for the last twelve months">${keys.map(k=>`<div class="colb" title="${fmt(mon[k]||0)}"><div class="colt"><i style="height:${((mon[k]||0)/max*100).toFixed(1)}%"></i></div><span>${pd(k+'-01').toLocaleDateString('en-US',{month:'short'})}</span></div>`).join('')}</div>
  ${ids.map(id=>{const a=acc(id);return a?`<div class="row"><div class="t">${esc(a.name)}</div><span class="lead"></span><div class="v">${fmt(by[id]||0,a.cur)}</div></div>`:''}).join('')}
  ${pri.length?`<p class="muted small">Includes ${pri.map(p=>fmt(p.v)+' you set aside in the '+esc(p.f.name)+' fund before Moneta').join(' and ')}, counted in ${sy} but not in any one month.</p>`:''}${L.length||pri.length?'':'<p class="muted small">Nothing recorded yet. In Check-in, when one of these accounts holds more than your lines add up to, add the difference as interest.</p>'}`)}

/* ---------- groups inside a draft: split lines by who pays them ---------- */
function dGroups(id){const dr=D.cards[id];return dr&&Array.isArray(dr.groups)?dr.groups:[]}
function groupOf(id,l){return dGroups(id).some(g=>g.id===l.g)?l.g:''}
function lineSpot(id,g,after){const dr=ensureDraft(id);if(g==null)g=ui.lineAt&&ui.lineAt.acc===id?ui.lineAt.g:'';if(g&&!dGroups(id).some(x=>x.id===g))g='';
  let at=after!=null&&dr.lines[+after]?+after+1:-1;if(at<0){at=dr.lines.length;if(g){const last=dr.lines.reduce((p,l,i)=>groupOf(id,l)===g?i:p,-1);if(last>=0)at=last+1}}
  return{g,at}}
function shiftSel(id,at){const up=k=>+k>=at?String(+k+1):String(k);if(ui.sel.kind==='draft'&&ui.sel.acc===id)ui.sel.keys=ui.sel.keys.map(up);if(ui.selAnchor&&ui.selAnchor.kind==='draft'&&ui.selAnchor.acc===id)ui.selAnchor.key=up(ui.selAnchor.key)}
function lineBtn(){document.querySelectorAll('button[data-act="addLine"]:not([data-g])').forEach(b=>{const id=b.dataset.id,la=ui.lineAt&&ui.lineAt.acc===id?ui.lineAt:null,g=la&&la.g?dGroups(id).find(x=>x.id===la.g):null,t=g?'+ Line in '+(g.name||'the group'):'+ Line';if(b.textContent!==t)b.textContent=t})}
document.addEventListener('focusin',e=>{const el=e.target;if(!el||!el.closest)return;const tr=el.closest('tr[data-acc]');
  if(tr&&tr.dataset.row!=null)ui.lineAt={acc:tr.dataset.acc,g:tr.dataset.g||'',i:+tr.dataset.row};
  else if(tr&&tr.dataset.grp!=null)ui.lineAt={acc:tr.dataset.acc,g:tr.dataset.grp,i:null};
  else if(/INPUT|SELECT|TEXTAREA/.test(el.tagName)&&!el.closest('#notesw'))ui.lineAt=null;else return;lineBtn()},true);
function groupTotal(id,gid){return((D.cards[id]||{}).lines||[]).filter(l=>groupOf(id,l)===gid).reduce((t,l)=>t+lineEff(l),0)}
function groupRows(id,L,row){const G=dGroups(id);if(!G.length)return L.map(row).join('');
  const part=(g,gi)=>{const gid=g?g.id:'',idx=L.map((_,i)=>i).filter(i=>groupOf(id,L[i])===gid);if(!g&&!idx.length)return'';return groupHead(id,g,gi,idx)+idx.map(i=>row(L[i],i)).join('')};
  return part(null,-1)+G.map(part).join('')}
function groupHead(id,g,gi,idx){const a=acc(id),L=(D.cards[id]||{}).lines||[],tot=idx.reduce((t,i)=>t+lineEff(L[i]),0),show=fmt(Math.abs(tot),a.cur),gfx=a.cur!==C.settings.base?`<span class="gfx" title="At ${esc(fmt(fxOf(a.cur)))} per $1, your rate in Settings">≈ ${fmt(Math.abs(tot)*fxOf(a.cur))}</span>`:'';
  const allOn=idx.length&&idx.every(i=>isSel('draft',id,i)),someOn=idx.some(i=>isSel('draft',id,i)),gcb=`<input type="checkbox" class="rsel gsel" data-act="selGroup" data-id="${id}" data-g="${g?g.id:''}" ${allOn?'checked':''} ${!allOn&&someOn?'data-mixed="1"':''} aria-label="Select the lines in this group" title="Select only this group">`;
  if(!g)return`<tr class="grp ungrp" data-grp="" data-acc="${id}"><td colspan="8"><div class="grph">${gcb}<span class="gname muted">Not in a group</span><span class="gtot">${show}</span>${gfx}<button class="btn sm gadd" data-act="addLine" data-id="${id}" data-g="" title="Add a line that is not in a group">+ Line</button></div></td></tr>`;
  const src=acc(g.from),p=`${id}.groups.${gi}`,byFund=!!(g.f&&src&&src.savings),fb=fundBals(),sav=C.accounts.filter(x=>!isCard(x)&&x.savings);
  const pay=isCard(a)?`<label class="gf">Pay from<select id="dg-${id}-${gi}-pay" data-gpay="${id}|${gi}"><option value="">Not paying yet</option>
      <optgroup label="Accounts">${visAccs().filter(x=>!isCard(x)&&!x.savings).map(x=>opt(x.id,x.name,byFund?'':g.from)).join('')}</optgroup>
      ${C.funds.length&&sav.length?`<optgroup label="Funds">${goalFunds().map(f=>opt('fund:'+f.id,f.name+' ('+fmt(fb[f.id]||0)+')',byFund?'fund:'+g.f:'')).join('')}<option value="__newfund">+ New fund…</option></optgroup>`:''}</select></label>
      ${byFund?`<label class="gf">held in<select id="dg-${id}-${gi}-from" data-dr="${p}.from">${sav.map(x=>opt(x.id,x.name,g.from)).join('')}</select></label>`:''}`
    :`<label class="gf">Covered by fund<select id="dg-${id}-${gi}-f" data-dr="${p}.f">${fundOpts(g.f,'No fund')}</select></label>`;
  const note=isCard(a)&&src&&tot<0?`<span class="gnote">Posting also records a ${show} payment from ${byFund?'the '+esc((fund(g.f)||{}).name||'')+' fund, out of '+esc(src.name):esc(src.name)}${byFund&&(fb[g.f]||0)<-tot*fxOf(a.cur)?' · the fund has less than that':''}</span>`:'';
  return`<tr class="grp" data-grp="${g.id}" data-acc="${id}"><td colspan="8"><div class="grph">${gcb}<input id="dg-${id}-${gi}-n" class="gname" type="text" data-dr="${p}.name" value="${esc(g.name||'')}" aria-label="Group name">
    ${pay}<span class="gtot">${show}</span>${gfx}${note}<button class="btn sm gadd" data-act="addLine" data-id="${id}" data-g="${g.id}" title="Add a line to this group">+ Line</button><button class="btn sm" data-act="rmGroup" data-id="${id}" data-g="${g.id}" title="Remove the group; its lines stay">Ungroup</button></div></td></tr>`}
function newGroup(id,keys){const dr=ensureDraft(id);if(!Array.isArray(dr.groups))dr.groups=[];const g={id:uid(),name:'Group '+(dr.groups.length+1),from:'',f:''};dr.groups.push(g);(keys||[]).forEach(k=>{const l=dr.lines[+k];if(l)l.g=g.id});return g}
function setGroup(id,keys,gid){const dr=ensureDraft(id),undo=snapDrafts();if(gid==='new')gid=newGroup(id,[]).id;
  keys.forEach(k=>{const l=dr.lines[+k];if(l){if(gid)l.g=gid;else delete l.g}});flash(id,keys);clearSel();saveDr();render();
  const g=dGroups(id).find(x=>x.id===gid);toastU(plural(keys.length,'line')+(g?' moved to '+(g.name||'the group'):' taken out of their group'),undo)}
// the date you are most likely to want next: the one on the movement you recorded last
function lastUsedDate(){let b=null;T.forEach(x=>{if(!b||(x.ts||0)>(b.ts||0))b=x});const d=b&&b.d;return d&&d<=today()?d:today()}
function nextDate(id,at){if(C.settings.dateDefault==='today')return ui.dd||today();const L=((D.cards[id]||{}).lines)||[],prev=at==null?L[L.length-1]:L[Math.min(at,L.length)-1];return(prev&&prev.d)||ui.lastDate||ui.dd||lastUsedDate()}
document.addEventListener('input',e=>{const el=e.target;if(el.type==='date'&&el.value&&el.value<=today()&&(el.dataset.b==='qa.d'||el.dataset.b==='edit.d'||el.dataset.b==='dd'||(el.dataset.dr&&/\.lines\.\d+\.d$/.test(el.dataset.dr))))ui.lastDate=el.value});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset)return;
  if(el.dataset.gpay!=null){const [id,gi]=el.dataset.gpay.split('|'),g=dGroups(id)[+gi];if(!g)return;const undo=snapDrafts(),v=el.value;
    if(v.startsWith('fund:')){g.f=v.slice(5);if(!isSav(g.from)){const sv=C.accounts.filter(x=>!isCard(x)&&x.savings),rem=C.settings.fundFrom;g.from=rem&&isSav(rem)?rem:(sv[0]||{}).id||''}}
    else{g.from=v;g.f=''}
    saveDr();render();const src=acc(g.from);toastU((g.name||'Group')+(v?' will be paid from '+(g.f?'the '+((fund(g.f)||{}).name||'')+' fund':src.name)+' when you post':' is not being paid yet'),undo);return}
  if(/^dg-.+-from$/.test(el.id||'')&&isSav(el.value)&&C.settings.fundFrom!==el.value){C.settings.fundFrom=el.value;saveCfg()}});

/* ---------- math in amount fields ---------- */
let calcBub=null;
function showCalc(el){const v=el.value;if(!isExpr(v)){hideCalc();return}const r=calc(v.replace(/[-+*/x×÷(]+\s*$/,''));if(!calcBub){calcBub=document.createElement('div');calcBub.className='calcbub';document.body.appendChild(calcBub)}
  calcBub.textContent=isFinite(r)?'= '+r2(r).toLocaleString('en-US',{maximumFractionDigits:2}):'…';calcBub.classList.toggle('bad',!isFinite(r));const b=el.getBoundingClientRect();calcBub.style.left=Math.round(b.left)+'px';calcBub.style.top=Math.round(b.bottom+6)+'px';calcBub.hidden=false}
function hideCalc(){if(calcBub)calcBub.hidden=true}
const amtField=el=>el&&el.tagName==='INPUT'&&el.getAttribute('inputmode')==='decimal';
function fPath(el){const d=el.dataset;return d.dr!=null?[D.cards,d.dr]:d.b!=null?[ui,d.b]:d.cfg!=null?[C,d.cfg]:null}
function getPath(o,p){return p.split('.').reduce((a,k)=>a==null?a:a[k],o)}
function storedF(el){const fp=fPath(el),v=fp&&getPath(fp[0],fp[1]+'f');return v&&isExpr(v)?String(v):''}
// after each render, fields that hold a formula show its result and remember the formula
function markFormulas(){document.querySelectorAll('input[inputmode="decimal"]').forEach(el=>{const fx=storedF(el);if(fx){el.dataset.f=fx;el.classList.add('hasf');el.title='Formula: '+fx+'  (click to edit)'}else if(el.dataset.f){delete el.dataset.f;el.classList.remove('hasf');el.removeAttribute('title')}})}
// leaving the field (or Enter) turns a sum into its result and keeps the sum as the field's formula
function commitFormula(el){const fp=fPath(el),v=el.value.trim();
  if(isExpr(v)){const r=calc(v);if(!isFinite(r))return;if(fp)setPath(fp[0],fp[1]+'f',v);el.dataset.f=v;el.classList.add('hasf');el.value=String(r2(r));el.dispatchEvent(new Event('input',{bubbles:true}));hideCalc()}
  else if(fp){const old=getPath(fp[0],fp[1]+'f');if(old&&!(v!==''&&Math.abs(num(v)-r2(calc(old)))<0.005)){setPath(fp[0],fp[1]+'f','');delete el.dataset.f;el.classList.remove('hasf');el.dispatchEvent(new Event('input',{bubbles:true}))}}}
document.addEventListener('focusin',e=>{const el=e.target;if(!amtField(el))return;const fx=el.dataset.f||storedF(el);if(fx&&el.value!==fx){el.value=fx;try{el.setSelectionRange(fx.length,fx.length)}catch(_){}}if(fx)showCalc(el)},true);
document.addEventListener('input',e=>{if(amtField(e.target))showCalc(e.target)});
document.addEventListener('focusout',e=>{const el=e.target;if(!amtField(el))return;hideCalc();const fx=el.dataset.f;if(fx&&el.value===fx){const r=calc(fx);if(isFinite(r))el.value=String(r2(r))}});
// when you leave the field, the sum is replaced by its result, before anything else reads it
document.addEventListener('change',e=>{if(amtField(e.target))commitFormula(e.target)},true);
document.addEventListener('keydown',e=>{const el=e.target;if(e.key==='Enter'&&amtField(el)&&isExpr(el.value))commitFormula(el)},true);

/* ---------- select, copy, paste, duplicate and drag ---------- */
let drag=null;
const selKey=(kind,acc)=>ui.sel.kind===kind&&ui.sel.acc===(acc||'');
const isSel=(kind,acc,key)=>selKey(kind,acc)&&ui.sel.keys.includes(String(key));
const selOn=(kind,acc)=>selKey(kind,acc)&&ui.sel.keys.length>0;
function setSel(kind,acc,keys){ui.sel={kind,acc:acc||'',keys:[...new Set(keys.map(String))]}}
function clearSel(){ui.sel={kind:'',acc:'',keys:[]};ui.selAnchor=null}
function shownTx(){const f=ui.filter,q=f.q.toLowerCase();return T.filter(x=>(f.pays||f.dir==='pay'||!(x.t==='transfer'&&isCard(acc(x.to))&&!isCard(acc(x.a)))||f.a===x.to)&&txDir(x,f)&&(!f.from||x.d>=f.from)&&(!f.to||x.d<=f.to)&&(!f.a||x.a===f.a||x.to===f.a)&&(!f.c||(f.c.startsWith('fund:')?(x.f===f.c.slice(5)||x.ff===f.c.slice(5)):x.c===f.c))&&(!q||txMatch(x,q)))}
function selOrder(kind,acc){return kind==='draft'?(((D.cards[acc]||{}).lines)||[]).map((_,i)=>String(i)):shownTx().slice(0,300).map(x=>x.id)}
function selIdx(){return ui.sel.keys.map(Number).sort((a,b)=>a-b)}
function selLines(){const d=D.cards[ui.sel.acc];return d?selIdx().map(i=>d.lines[i]).filter(Boolean):[]}
function selTx(){const s=new Set(ui.sel.keys);return T.filter(x=>s.has(x.id))}
function kindName(k){return k==='out'?'Spend':k==='in'?'Income':k.startsWith('to:')?'To '+((acc(k.slice(3))||{}).name||''):'From '+((acc(k.slice(5))||{}).name||'')}
function lineText(l){const c=cat(l.c),f=fund(l.f);return[l.d||'',l.n||'',l.amt==null?'':l.amt,kindName(l.k||'out'),c?c.name:'',f?f.name:''].join('\t')}
function txText(x){const a=acc(x.a),c=cat(x.c);return[x.d,x.n||'',a?a.name:'',c?c.name:x.t==='transfer'?'To '+((acc(x.to)||{}).name||''):x.t,x.t==='expense'?-x.amt:x.amt].join('\t')}
function txLine(x){if(x.t!=='expense'&&x.t!=='income'&&x.t!=='transfer')return null;return{acc:x.a,l:{n:x.n||'',amt:x.amt,amtf:x.amtf||'',k:x.t==='expense'?'out':x.t==='income'?'in':'to:'+x.to,c:x.t==='transfer'?'':(x.c||''),f:x.f||''}}}
function fitLine(l,id){l=clone(l);if(l.g&&!dGroups(id).some(g=>g.id===l.g))delete l.g;const k=l.k||'out',other=k.includes(':')?k.split(':')[1]:'';if(other&&(other===id||!acc(other)||(k.startsWith('from:')&&isCard(acc(other))))){l.k='out'}if(l.c&&cat(l.c)&&(cat(l.c).kind==='income')!==((l.k||'out')==='in'))l.c='';return l}
async function pasteTx(){const ids=await dupTxList(ui.clip.tx);setSel('tx','',ids);render();toastU(plural(ids.length,'movement')+' pasted',async()=>{for(const id of ids)await delTx(id)},async()=>{for(const c of ids.made)await putTx(clone(c))})}
function buildClip(){if(ui.sel.kind==='draft'){const L=selLines();return L.length?{text:L.map(lineText).join('\n'),items:L.map(l=>({acc:ui.sel.acc,l:clone(l)}))}:null}
  if(ui.sel.kind==='tx'){const X=selTx();if(!X.length)return null;return{text:X.map(txText).join('\n'),items:X.map(txLine).filter(Boolean),tx:X.map(clone)}}return null}
function releaseFocus(){const el=document.activeElement;if(el&&el!==document.body&&/INPUT|SELECT|TEXTAREA/.test(el.tagName))el.blur()}
function snapDrafts(){releaseFocus();const u=()=>{};u.before=clone(D);return u}
const HIST=[],REDO=[];
function record(label,undo,redo){HIST.push({label,undo,redo});if(HIST.length>100)HIST.shift();REDO.length=0;ui.undo=true}
function toastU(m,undo,redo){if(undo&&undo.before){const b=undo.before,a=clone(D);record(m,()=>{D=clone(b);saveDr()},()=>{D=clone(a);saveDr()})}else if(undo)record(m,undo,redo);toast(m,!!undo)}
let histBusy=false;
async function runUndo(){if(histBusy)return;const h=HIST.pop();if(!h)return toast('Nothing to undo');releaseFocus();histBusy=true;try{await h.undo()}finally{histBusy=false}REDO.push(h);ui.undo=HIST.length>0;clearSel();render();toast('Undone: '+h.label)}
async function runRedo(){if(histBusy)return;const h=REDO.pop();if(!h)return toast('Nothing to redo');releaseFocus();if(!h.redo){return toast('That one cannot be redone')}histBusy=true;try{await h.redo()}finally{histBusy=false}HIST.push(h);ui.undo=true;clearSel();render();toast('Redone: '+h.label)}
function flash(acc,keys){ui.flash={acc,keys:keys.map(String),t:Date.now()}}
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
function focusLine(id,i,f){setTimeout(()=>{const el=$('dl-'+id+'-'+i+'-'+f);if(el){el.focus();if(el.select)el.select()}},60)}
function insertLines(id,at,lines,replaceBlank){const undo=snapDrafts(),dr=ensureDraft(id);if(at==null||at>dr.lines.length)at=dr.lines.length;const dd0=nextDate(id,at);lines.forEach(l=>{if(!l.d)l.d=dd0});
  if(replaceBlank&&dr.lines[at]&&!dr.lines[at].n&&!(num(dr.lines[at].amt)>0))dr.lines.splice(at,1);
  dr.lines.splice(at,0,...lines);const keys=lines.map((_,j)=>at+j);setSel('draft',id,keys);flash(id,keys);saveDr();return undo}
function pasteInto(id,at,text,replaceBlank){let lines,g=null;const c=ui.clip;
  if(c&&(text==null||text.trim()===c.text.trim()))lines=c.items.map(it=>fitLine(it.l,id));
  else{lines=parsePaste(text);lines.forEach(applyMemo)}
  if(!lines.length)return toast('Nothing to paste: no amounts found.');
  if(ui.openAcc!==id){ui.openAcc=id;ui.openAt=Date.now()}
  {const dr=ensureDraft(id);if(at!=null&&dr.lines[at])g=groupOf(id,dr.lines[at]);else if(at==null&&ui.lineAt&&ui.lineAt.acc===id){const sp=lineSpot(id);g=sp.g;at=sp.at}}
  if(g!=null)lines.forEach(l=>{if(g)l.g=g;else delete l.g});
  const undo=insertLines(id,at,lines,replaceBlank);render();toastU(plural(lines.length,'line')+' pasted into '+acc(id).name,undo)}
function reorderLines(id,keys,to,copy,g){const dr=ensureDraft(id),idx=keys.map(Number).sort((a,b)=>a-b).filter(i=>dr.lines[i]);if(!idx.length)return;
  const sameG=g==null||idx.every(i=>groupOf(id,dr.lines[i])===(g||''));if(!copy&&sameG&&idx.length===1&&(to===idx[0]||to===idx[0]+1))return render();
  const undo=snapDrafts(),picked=idx.map(i=>clone(dr.lines[i]));if(g!=null)picked.forEach(l=>{if(g)l.g=g;else delete l.g});let at=to;
  if(!copy){dr.lines=dr.lines.filter((_,i)=>!idx.includes(i));at=to-idx.filter(i=>i<to).length}
  dr.lines.splice(at,0,...picked);const nk=picked.map((_,j)=>at+j);setSel('draft',id,nk);flash(id,nk);saveDr();render();
  toastU(copy?plural(picked.length,'line')+' copied':plural(picked.length,'line')+' moved',undo)}
function moveLinesTo(from,keys,to,copy){const src=ensureDraft(from),idx=keys.map(Number).sort((a,b)=>a-b).filter(i=>src.lines[i]);if(!idx.length||!acc(to))return;
  const undo=snapDrafts(),picked=idx.map(i=>{const l=fitLine(src.lines[i],to);delete l.g;return l}),dst=ensureDraft(to);dst.lines=dst.lines.filter(l=>l.n||num(l.amt)>0).concat(picked);
  if(!copy)src.lines=src.lines.filter((_,i)=>!idx.includes(i));clearSel();saveDr();render();toastU(plural(picked.length,'line')+(copy?' copied to ':' moved to ')+acc(to).name,undo)}
async function dupTxList(X){const ids=[],made=[];for(const x of X){const c=clone(x);delete c.id;delete c.src;c.id=uid();const id=await putTx(c);if(!id)break;ids.push(id);made.push(clone(c))}
  ui.freshSet={ids,t:Date.now()};ids.made=made;return ids}
function bulkSet(f,v){if(!v)return render();
  if(ui.sel.kind==='draft'){const id=ui.sel.acc,keys=ui.sel.keys.slice();if(f==='m')return moveLinesTo(id,keys,v.slice(3),v.startsWith('cp:'));if(f==='g')return setGroup(id,keys,v==='-'?'':v);
    const undo=snapDrafts(),L=selLines();L.forEach(l=>{const k=l.k||'out';if(f==='c'){const c=cat(v);if(c&&(c.kind==='income')===(k==='in')&&!k.includes(':'))l.c=v}else if(f==='f')l.f=v==='-'?'':v;else if(f==='d')l.d=v});
    flash(id,keys);saveDr();render();return toastU(plural(L.length,'line')+' updated',undo)}
  if(ui.sel.kind==='tx'&&f==='c'){const c=cat(v),X=selTx().filter(x=>(x.t==='expense'&&c.kind!=='income')||(x.t==='income'&&c.kind==='income')),old=X.map(clone);
    (async()=>{const news=X.map(x=>{const y=clone(x);y.c=v;return y});for(const y of news)await putTx(clone(y));ui.freshSet={ids:X.map(x=>x.id),t:Date.now()};render();
      toastU(plural(X.length,'movement')+' now in '+c.name+(X.length<ui.sel.keys.length?' (transfers and other types were left alone)':''),async()=>{for(const o of old)await putTx(clone(o))},async()=>{for(const y of news)await putTx(clone(y))})})()}}
function selBar(kind,id){const others=visAccs().filter(x=>x.id!==id);
  if(kind==='draft'){const L=selLines(),a=acc(id),sum=L.reduce((t,l)=>t+lineEff(l),0);
    return`<div class="selbar" role="toolbar" aria-label="Selected lines"><b>${plural(L.length,'line')}</b><span class="selsum">${fmt(Math.abs(sum),a.cur)}</span>${a.cur!==C.settings.base?`<span class="selfx" title="At ${esc(fmt(fxOf(a.cur)))} per $1, your rate in Settings">≈ ${fmt(Math.abs(sum)*fxOf(a.cur))}</span>`:''}
    <button class="btn sm pri" data-act="post" data-id="${id}" data-only="1">Post ${plural(L.filter(l=>num(l.amt)>0).length,'line')}</button><button class="btn sm" data-act="selDup" title="Ctrl+D">Duplicate</button><button class="btn sm" data-act="selCopy" title="Ctrl+C">Copy</button>
    <select id="bk-c" data-bulk="c" aria-label="Set category">${catOpts('',['expense','bill','income']).replace('>Choose…<','>Set category…<')}</select>
    ${feat('funds')?'':'<!--'}<select id="bk-f" data-bulk="f" aria-label="Set fund"><option value="">Set fund…</option>${goalFunds().map(f=>opt(f.id,f.name)).join('')}${loanList().length?`<optgroup label="Loans">${loanList().map(f=>opt(f.id,f.name)).join('')}</optgroup>`:''}<option value="-">No fund</option></select>${feat('funds')?'':'-->'}
    <input id="bk-d" type="date" data-bulk="d" max="${today()}" aria-label="Set date" title="Set date">
    <select id="bk-g" data-bulk="g" aria-label="Group"><option value="">Group…</option><option value="new">New group</option>${dGroups(id).map(g=>opt(g.id,g.name||'Group')).join('')}${dGroups(id).length?'<option value="-">No group</option>':''}</select>
    <select id="bk-m" data-bulk="m" aria-label="Move or copy to another account"><option value="">Move or copy to…</option><optgroup label="Move to">${others.map(x=>opt('mv:'+x.id,x.name)).join('')}</optgroup><optgroup label="Copy to">${others.map(x=>opt('cp:'+x.id,x.name)).join('')}</optgroup></select>
    <button class="btn sm" data-act="selDel" title="Delete">Delete</button><button class="selx" data-act="selClear" aria-label="Clear selection" title="Esc">×</button></div>`}
  const X=selTx();let out=0,inc=0;X.forEach(x=>{if(x.t==='expense')out+=x.base;if(x.t==='income')inc+=x.base});
  return`<div class="selbar" role="toolbar" aria-label="Selected movements"><b>${plural(X.length,'movement')}</b><span class="selsum">${out?'out '+fmt(out):''}${out&&inc?' · ':''}${inc?'in '+fmt(inc):''}</span>
  <button class="btn sm" data-act="selDup" title="Ctrl+D: same date, same amounts">Duplicate</button><button class="btn sm" data-act="selToDraft" title="Puts copies in each account's draft on the Drafts tab, to edit before posting">Copy to drafts</button><button class="btn sm" data-act="selCopy" title="Ctrl+C">Copy</button>
  <select id="bk-tc" data-bulk="c" aria-label="Set category">${catOpts('',['expense','bill','income']).replace('>Choose…<','>Set category…<')}</select>
  <button class="btn sm" data-act="selDel" title="Delete">Delete</button><button class="selx" data-act="selClear" aria-label="Clear selection" title="Esc">×</button></div>`}
function dragLabel(){if(drag.kind==='draft'){const dr=D.cards[drag.acc]||{lines:[]},l=dr.lines[+drag.keys[0]]||{};return drag.keys.length>1?plural(drag.keys.length,'line'):esc(l.n||fmt(num(l.amt),curOf(drag.acc)))}
  const x=T.find(y=>y.id===drag.keys[0])||{};return drag.keys.length>1?plural(drag.keys.length,'movement'):esc((x.n||(cat(x.c)||{}).name||'Movement')+' · '+fmt(x.amt||0,curOf(x.a)))}
function startDrag(){drag.on=true;drag.keys=isSel(drag.kind,drag.acc,drag.key)?ui.sel.keys.slice():[drag.key];
  const g=document.createElement('div');g.className='dragghost';document.body.appendChild(g);drag.ghost=g;
  const l=document.createElement('div');l.className='dropline';l.hidden=true;document.body.appendChild(l);drag.line=l;document.body.classList.add('dragging');
  const ks=new Set(drag.keys);document.querySelectorAll(drag.kind==='draft'?`tr[data-acc="${drag.acc}"][data-row]`:'[data-tx]').forEach(r=>{if(ks.has(drag.kind==='draft'?r.dataset.row:r.dataset.tx))r.classList.add('dragsrc')});
  if(drag.kind==='tx'&&!deskOpen()){drag.opened=true;$('shell').classList.add('open');document.body.classList.add('desk-open')}}
function hilite(el){if(drag.hl===el)return;if(drag.hl)drag.hl.classList.remove('droptarget');drag.hl=el;if(el)el.classList.add('droptarget')}
function moveDrag(x,y){const g=drag.ghost;g.innerHTML=dragLabel()+(drag.kind==='draft'?(drag.copy?'<span class="cp">+ copy</span>':''):'<span class="cp">copy</span>');
  g.style.transform=`translate(${x+14}px,${y+12}px) rotate(-1.5deg)`;
  if(y<70)window.scrollBy(0,-14);else if(y>innerHeight-70)window.scrollBy(0,14);
  const el=document.elementFromPoint(x,y);drag.target=null;drag.line.hidden=true;let hl=null;
  if(drag.kind==='draft'&&el){const row=el.closest('tr[data-row]'),hdr=el.closest('[data-drop-acc]'),body=el.closest('.accbody'),gh=el.closest('tr[data-grp]');
    if(gh&&gh.dataset.acc===drag.acc){hl=gh;drag.target={type:'grp',g:gh.dataset.grp}}
    else if(row&&row.dataset.acc===drag.acc){const r=row.getBoundingClientRect(),after=y>r.top+r.height/2;drag.target={type:'pos',idx:+row.dataset.row+(after?1:0),g:row.dataset.g};Object.assign(drag.line.style,{left:r.left+'px',width:r.width+'px',top:((after?r.bottom:r.top)-1)+'px'});drag.line.hidden=false}
    else if(hdr&&hdr.dataset.dropAcc!==drag.acc){hl=hdr;drag.target={type:'acc',id:hdr.dataset.dropAcc}}
    else if(body&&body.querySelector(`tr[data-acc="${drag.acc}"]`)){const rows=body.querySelectorAll(`tr[data-acc="${drag.acc}"][data-row]`),last=rows[rows.length-1],r=last.getBoundingClientRect();if(y>r.bottom){drag.target={type:'pos',idx:rows.length};Object.assign(drag.line.style,{left:r.left+'px',width:r.width+'px',top:(r.bottom-1)+'px'});drag.line.hidden=false}}}
  if(drag.kind==='tx'&&el&&el.closest('#desk')){hl=$('deskIn');drag.target={type:'slip'}}
  hilite(hl)}
function endDrag(d){if(d.hl)d.hl.classList.remove('droptarget');d.ghost.remove();d.line.remove();document.body.classList.remove('dragging');document.querySelectorAll('.dragsrc').forEach(r=>r.classList.remove('dragsrc'));
  const t=d.target;
  if(d.kind==='draft'&&t&&t.type==='grp')return d.copy?reorderLines(d.acc,d.keys,((D.cards[d.acc]||{}).lines||[]).length,true,t.g):setGroup(d.acc,d.keys,t.g);
  if(d.kind==='draft'&&t&&t.type==='pos')return reorderLines(d.acc,d.keys,t.idx,d.copy,t.g);
  if(d.kind==='draft'&&t&&t.type==='acc')return moveLinesTo(d.acc,d.keys,t.id,d.copy);
  if(d.kind==='tx'&&t&&t.type==='slip'){const x=T.find(y=>y.id===d.keys[0]);if(x){ui.qa=Object.assign(blank(),{t:x.t==='adjust'?'expense':x.t,amt:String(x.amt),amtf:x.amtf||'',a:x.a||ui.qa.a,to:x.to||'',toAmt:x.toAmt!=null?String(x.toAmt):'',c:x.c||'',f:x.f||'',ff:x.ff||'',d:ui.lastDate||lastUsedDate(),n:x.n||''});setDesk(true,true);
      return toast(d.keys.length>1?'The first one is in the Add panel. Use Copy to drafts to bring several.':'Copied into the Add panel with your last date. Change what you need and press Add.')}}
  if(d.opened){$('shell').classList.remove('open');document.body.classList.remove('desk-open')}
  render()}
document.addEventListener('pointerdown',e=>{const g=e.target.closest&&e.target.closest('[data-grip]');if(!g||e.button>0)return;e.preventDefault();
  drag={kind:g.dataset.grip,acc:g.dataset.acc||'',key:String(g.dataset.key),x0:e.clientX,y0:e.clientY,on:false,copy:false,target:null,pend:false};try{g.setPointerCapture(e.pointerId)}catch(_){}});
document.addEventListener('pointermove',e=>{if(!drag)return;if(!drag.on){if(Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<5)return;startDrag()}drag.copy=e.ctrlKey||e.altKey||e.metaKey;drag.lx=e.clientX;drag.ly=e.clientY;moveDrag(e.clientX,e.clientY)});
document.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;if(d.on){d.copy=d.copy||e.ctrlKey||e.altKey||e.metaKey;endDrag(d)}else acts.sel({kind:d.kind,acc:d.acc,key:d.key},null,e)});
document.addEventListener('pointercancel',()=>{if(!drag)return;const d=drag;drag=null;if(d.on){d.target=null;endDrag(d)}});
document.addEventListener('keyup',e=>{if(drag&&drag.on){drag.copy=e.ctrlKey||e.altKey||e.metaKey;moveDrag(drag.lx,drag.ly)}});
document.addEventListener('keydown',e=>{const tg=e.target,typing=/INPUT|SELECT|TEXTAREA/.test(tg.tagName||'')&&tg.type!=='checkbox',mod=e.ctrlKey||e.metaKey,k=(e.key||'').toLowerCase();
  if(drag&&drag.on){if(e.key==='Escape'){const d=drag;drag=null;d.target=null;endDrag(d);e.stopImmediatePropagation()}else{drag.copy=e.ctrlKey||e.altKey||e.metaKey;moveDrag(drag.lx,drag.ly)}return}
  if(ui.edit)return;if(typing&&!(mod&&(k==='z'||k==='y')&&tg.dataset&&tg.dataset.dr!=null&&(tg.tagName==='SELECT'||tg.value===tg.dataset.v0)))return;let done=true;
  if(mod&&k==='z'&&!e.shiftKey)runUndo();
  else if(mod&&(k==='y'||(k==='z'&&e.shiftKey)))runRedo();
  else if(mod&&k==='a'&&(ui.view==='movements'||(ui.view==='drafts'&&ui.openAcc&&((D.cards[ui.openAcc]||{}).lines||[]).length))){const kind=ui.view==='movements'?'tx':'draft',a=kind==='draft'?ui.openAcc:'';setSel(kind,a,selOrder(kind,a));render()}
  else if(ui.sel.keys.length&&mod&&k==='d')acts.selDup();
  else if(ui.sel.keys.length&&(e.key==='Delete'||e.key==='Backspace'))acts.selDel();
  else if(ui.sel.keys.length&&e.key==='Escape'){clearSel();render()}
  else done=false;
  if(done){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('copy',e=>{const tg=e.target;if(tg&&tg.selectionStart!=null&&tg.selectionStart!==tg.selectionEnd)return;const c=buildClip();if(!c)return;e.preventDefault();e.clipboardData.setData('text/plain',c.text);ui.clip=c;toast('Copied '+plural(c.items.length,ui.sel.kind==='tx'?'movement':'line')+'. Ctrl+V in a draft pastes them.')});
document.addEventListener('paste',e=>{const tg=e.target,text=(e.clipboardData||{getData:()=>''}).getData('text')||'',m=(tg.id||'').match(/^dl-(.+)-(\d+)-[a-z]$/);
  if(m&&tg.tagName==='INPUT'&&/[\t\n]/.test(text.trim())){e.preventDefault();return pasteInto(m[1],+m[2],text,true)}
  if(/INPUT|SELECT|TEXTAREA/.test(tg.tagName||'')&&tg.type!=='checkbox')return;
  if(ui.view==='drafts'&&ui.openAcc&&text.trim()){e.preventDefault();pasteInto(ui.openAcc,null,text)}
  else if(ui.view==='movements'){e.preventDefault();if(ui.clip&&ui.clip.tx&&(!text.trim()||text.trim()===ui.clip.text.trim()))pasteTx();else toast('To paste rows from elsewhere, open an account on Drafts and press Ctrl+V there.')}});
document.addEventListener('focusin',e=>{const el=e.target;if(el.dataset&&el.dataset.dr!=null)el.dataset.v0=el.value});
document.addEventListener('input',e=>{const el=e.target;if(el.dataset&&el.dataset.dr!=null&&ui.fieldEl!==el){ui.fieldEl=el;ui.fieldBase=clone(D)}});
document.addEventListener('change',e=>{const el=e.target;if(!(el.dataset&&el.dataset.dr!=null)||ui.fieldEl!==el||!ui.fieldBase)return;const b=ui.fieldBase;ui.fieldEl=null;ui.fieldBase=null;setTimeout(()=>{const a=clone(D);if(JSON.stringify(a)===JSON.stringify(b))return;record('Edit draft',()=>{D=clone(b);saveDr()},()=>{D=clone(a);saveDr()});el.dataset.v0=el.value},0)});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.bulk){const v=el.value;el.value='';bulkSet(el.dataset.bulk,v)}});

/* ---------- actions ---------- */
function setPath(o,p,v){const ks=p.split('.');for(let i=0;i<ks.length-1;i++){if(o[ks[i]]==null)o[ks[i]]={};o=o[ks[i]]}o[ks[ks.length-1]]=v}
function valOf(el){if(el.type==='checkbox')return el.checked;if(el.dataset.list)return el.value.split(/[,\s]+/).map(Number).filter(x=>x>=1&&x<=31).sort((a,b)=>a-b);if(el.dataset.n)return el.value.trim()===''?'':num(el.value);return el.value}
function ensureDraft(id){if(!D.cards[id])D.cards[id]={target:'',lines:[]};if(!D.cards[id].lines)D.cards[id].lines=[];return D.cards[id]}
// the Add panel is one panel with one open/closed state, offered only where you record money (not Settings)
const DESK_VIEWS=['home','drafts','movements','funds','plans'];
function deskOpen(){return DESK_VIEWS.includes(ui.view)&&!!ui.desk}
function setDesk(v,focus){ui.desk=v;try{localStorage.setItem('quincena-desk',v?'1':'0')}catch(e){}render();if(v&&focus)setTimeout(()=>{const el=$('qa-amt');if(el)el.focus()},120)}
const acts={
  go(d){let v=d.v;if(v==='payday')ui.openAcc='__check';if(v==='loans')ui.scrollTo='loans';v=VIEW_ALIAS[v]||v;if(!views().some(x=>x[0]===v))v='home';location.hash=v;ui.view=v;ui.confirm='';clearSel();render();window.scrollTo(0,0)},
  mode(d){if(d.v===ui.mode)return;const r=range(ui.off),mid=addDays(r.start,Math.floor(dayDiff(r.start,r.end)/2)),was=ui.off;ui.mode=d.v;ui.off=was?offFor(mid):0;render()},
  shift(d){ui.off=+d.v?Math.max(minOff(),Math.min(0,ui.off+ +d.v)):0;render()},
  span(d){const r=d.v==='all'?{start:'',end:''}:d.v==='month'?monthOf(today()):periodOf(today());ui.filter.from=r.start;ui.filter.to=r.end;render()},
  set(d){setPath(ui,d.path,d.val);render()},
  toggleDesk(){setDesk(!deskOpen(),true)},
  async addTx(){const x=buildTx(ui.qa);if(typeof x==='string')return toast(x);x.id=uid();const dB=clone(D);const id=await putTx(x);if(!id)return;ui.lastDate=x.d;const sh=shiftTargets(x);{const y=clone(x),dA=clone(D);record('Add movement',async()=>{await delTx(id);D=clone(dB);saveDr()},async()=>{await putTx(clone(y));D=clone(dA);saveDr()})}if(sh.length)toast('Added. Bank balance moved on '+sh.join(' and '),true);ui.recent.unshift(id);ui.fresh={id,t:Date.now()};ui.qa.amt='';ui.qa.amtf='';ui.qa.n='';ui.qa.toAmt='';render();const el=$('qa-amt');if(el)el.focus()},
  edit(d){const x=T.find(y=>y.id===d.id);if(!x)return;ui.confirm='';ui.edit={id:x.id,t:x.t,amt:String(x.amt),amtf:x.amtf||'',amtRaw:x.amt,a:x.a||'',to:x.to||'',toAmt:x.toAmt!=null?String(x.toAmt):'',c:x.c||'',f:x.f||'',ff:x.ff||'',d:x.d,n:x.n||''};render()},
  closeEdit(d,el,e){if(!d.force&&e&&e.target.closest('[data-stop]'))return;ui.edit=null;render()},
  async saveEdit(){const x=buildTx(ui.edit);if(typeof x==='string')return toast(x);x.id=ui.edit.id;const o=T.find(y=>y.id===x.id);if(o&&o.src)x.src=o.src;if(o&&o.fd!=null&&x.f)x.fd=(o.fd<0?-1:1)*Math.abs(x.t==='transfer'&&x.toAmt!=null?x.toAmt*fxOf(curOf(x.to)):x.base);ui.edit=null;const o0=o?clone(o):null;await putTx(x);if(o0){const y=clone(x);record('Edit movement',()=>putTx(clone(o0)),()=>putTx(clone(y)))}render()},
  async delTx(d){if(ui.confirm!=='tx'+d.id){ui.confirm='tx'+d.id;return render()}ui.confirm='';ui.edit=null;const g0=T.find(y=>y.id===d.id),g=g0?clone(g0):null;await delTx(d.id);if(g){record('Delete movement',()=>putTx(clone(g)),()=>delTx(g.id));toast('Movement deleted',true)}render()},
  impWrite(){impWrite()},
  authMode(d){const a=ui.auth;a.mode=d.v;a.err='';a.question='';a.pass='';a.pass2='';a.ans='';render()},
  catPoke(d,el){el.classList.remove('poke');void el.offsetWidth;el.classList.add('poke','talk');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('talk','poke'),3200)},
  setTrend(d){ui.trend=d.v;render()},
  goAccount(){ui.setTab='account';acts.go({v:'setup'})},
  async saveSecret(){const q=ui.sq,t=qText(q);if(!t||!q.ans.trim()||!q.cur)return toast('Choose a question, write the answer and enter your password.');try{const r=await api('POST','/api/auth/secret',{current:q.cur,question:t,answer:q.ans});me=r.user;ui.sq={q:QUESTIONS[0],qOwn:'',ans:'',cur:''};render();toast('Secret question saved')}catch(e){fail(e)}},
  async legacyDel(){if(ui.confirm!=='legacy'){ui.confirm='legacy';return render()}ui.confirm='';try{gotUsers(await api('DELETE','/api/legacy'));render();toast('Unencrypted copies deleted')}catch(e){fail(e)}},
  async logout(){await flushSaves();try{await api('POST','/api/auth/logout',{})}catch(e){}location.reload()},
  async logoutAll(){if(ui.confirm!=='outall'){ui.confirm='outall';toast('Press again to sign out everywhere.');return}ui.confirm='';await flushSaves();try{await api('POST','/api/auth/logout-all',{})}catch(e){}location.reload()},
  async changePass(){const p=ui.pw;if(!p.cur||!p.next)return toast('Enter your current and new password.');try{const r=await api('POST','/api/auth/password',{current:p.cur,next:p.next});if(r&&r.user)me=r.user;ui.pw={cur:'',next:''};render();toast('Password changed')}catch(e){fail(e)}},
  async userAdd(){const n=ui.nu;try{gotUsers(await api('POST','/api/users',{email:n.email,name:n.name,password:n.pass,role:ui.canAdmin?n.role:'user'}));ui.nu={email:'',name:'',pass:'',role:'user'};render();toast('Account created')}catch(e){fail(e)}},
  async userToggle(d){try{gotUsers(await api('PATCH','/api/users/'+d.id,{disabled:!d.on}));render()}catch(e){fail(e)}},
  async userReset(d){const pw=ui.reset[d.id]||'';try{gotUsers(await api('PATCH','/api/users/'+d.id,{password:pw}));delete ui.reset[d.id];render();toast('Temporary password set')}catch(e){fail(e)}},
  async userDel(d){if(ui.confirm!=='user'+d.id){ui.confirm='user'+d.id;return render()}ui.confirm='';try{gotUsers(await api('DELETE','/api/users/'+d.id));render();toast('Account and its data deleted')}catch(e){fail(e)}},
  restoreText(){if(ui.confirm!=='restore'){ui.confirm='restore';return render()}ui.confirm='';doRestore(ui.restoreText)},
  async fxFetch(d){try{const r=await api('GET','/api/fx');C.settings.fx=r.venta;C.settings.fxDate=today();saveCfg();render();if(!(d&&d.quiet))toast('Rate set to '+r.venta+' (sell rate for '+r.date+')')}catch(e){if(!(d&&d.quiet))fail(e)}},

  intLine(d){const a=acc(d.id),df=draftDiff(d.id,balances());if(!a||!(df>=1))return;const dr=ensureDraft(d.id);dr.lines=dr.lines.filter(l=>l.n||num(l.amt)>0);dr.lines.push({n:'Interest',amt:df,k:'in',c:intCat(true).id,f:a.intFund&&fund(a.intFund)?a.intFund:''});saveDr();render()},
  sel(d,el,e){const kind=d.kind,a=d.acc||'',key=String(d.key);if(!selKey(kind,a))setSel(kind,a,[]);let keys=ui.sel.keys.slice();
    if(e&&e.shiftKey&&ui.selAnchor&&ui.selAnchor.kind===kind&&ui.selAnchor.acc===a){const o=selOrder(kind,a),i=o.indexOf(ui.selAnchor.key),j=o.indexOf(key);if(i>=0&&j>=0)keys=[...new Set(keys.concat(o.slice(Math.min(i,j),Math.max(i,j)+1)))]}
    else if(keys.includes(key))keys=keys.filter(k=>k!==key);else keys.push(key);
    ui.selAnchor={kind,acc:a,key};setSel(kind,a,keys);render()},
  selAll(d){const a=d.acc||'',o=selOrder(d.kind,a);if(selKey(d.kind,a)&&ui.sel.keys.length===o.length)clearSel();else setSel(d.kind,a,o);render()},
  selClear(){clearSel();render()},
  undo(){runUndo()},
  selCopy(){const c=buildClip();if(!c)return;ui.clip=c;const n=plural(c.items.length,ui.sel.kind==='tx'?'movement':'line');
    try{navigator.clipboard.writeText(c.text).then(()=>toast('Copied '+n+'. Ctrl+V in a draft pastes them.'),()=>toast('Copied '+n+' inside '+APPNAME+'. Ctrl+V in a draft pastes them.'))}catch(e){toast('Copied '+n+' inside '+APPNAME+'. Ctrl+V in a draft pastes them.')}},
  async selDup(){if(ui.sel.kind==='draft'){const id=ui.sel.acc,idx=selIdx(),dr=ensureDraft(id),undo=snapDrafts(),picked=idx.map(i=>clone(dr.lines[i])).filter(Boolean),at=idx[idx.length-1]+1;
      dr.lines.splice(at,0,...picked);const nk=picked.map((_,j)=>at+j);setSel('draft',id,nk);flash(id,nk);saveDr();render();return toastU(plural(picked.length,'line')+' duplicated',undo)}
    if(ui.sel.kind==='tx'){if(ui.busy)return;ui.busy=true;try{const ids=await dupTxList(selTx());setSel('tx','',ids);render();toastU(plural(ids.length,'movement')+' duplicated with the same dates',async()=>{for(const id of ids)await delTx(id)},async()=>{for(const c of ids.made)await putTx(clone(c))})}finally{ui.busy=false}}},
  async selDel(){if(ui.sel.kind==='draft'){const id=ui.sel.acc,idx=selIdx(),dr=ensureDraft(id),undo=snapDrafts();dr.lines=dr.lines.filter((_,i)=>!idx.includes(i));clearSel();saveDr();render();return toastU(plural(idx.length,'line')+' removed',undo)}
    if(ui.sel.kind==='tx'){const gone=selTx().map(clone);if(!gone.length)return;if(gone.length>1&&ui.confirm!=='seldel'){ui.confirm='seldel';return toast('Press Delete again to delete '+plural(gone.length,'movement')+'.')}ui.confirm='';
      for(const x of gone)await delTx(x.id);clearSel();render();toastU(plural(gone.length,'movement')+' deleted',async()=>{for(const x of gone)await putTx(clone(x))},async()=>{for(const x of gone)await delTx(x.id)})}},
  selToDraft(){const items=selTx().map(txLine).filter(Boolean);if(!items.length)return toast('Only spending, income and transfers can go into a draft.');const undo=snapDrafts(),touched=[];
    items.forEach(it=>{const dr=ensureDraft(it.acc);dr.lines=dr.lines.filter(l=>l.n||num(l.amt)>0);dr.lines.push(fitLine(it.l,it.acc));if(!touched.includes(it.acc))touched.push(it.acc)});
    saveDr();clearSel();ui.openAcc=touched[0];ui.openAt=Date.now();location.hash='drafts';ui.view='drafts';render();window.scrollTo(0,0);
    toastU(plural(items.length,'line')+' added to '+touched.map(id=>acc(id).name).join(', ')+'. They take the date for new lines; change anything before posting.',undo)},
  dupLine(d){const undo=snapDrafts(),dr=ensureDraft(d.id),i=+d.i;if(!dr.lines[i])return;dr.lines.splice(i+1,0,clone(dr.lines[i]));setSel('draft',d.id,[i+1]);flash(d.id,[i+1]);saveDr();render();toastU('Line duplicated',undo);focusLine(d.id,i+1,'a')},
  async dupTx(d){const x=T.find(y=>y.id===d.id);if(!x)return;const ids=await dupTxList([x]);if(!ids.length)return;ui.edit=null;acts.edit({id:ids[0]});toastU('Copy created. Change what you need and save.',async()=>{ui.edit=null;await delTx(ids[0])},async()=>{await putTx(clone(ids.made[0]))})},
  openAcc(d){if(ui.sel.kind==='draft')clearSel();ui.openAcc=ui.openAcc===d.id?'':d.id;ui.openAt=Date.now();ui.confirm='';render()},
  togglePaste(d){ui.pasteOpen=ui.pasteOpen===d.id?'':d.id;render();if(ui.pasteOpen)setTimeout(()=>{const el=$('paste-'+d.id);if(el)el.focus()},60)},
  paste(d){const L=parsePaste(ui.paste[d.id]);if(!L.length)return toast('No amounts found in what you pasted.');L.forEach(applyMemo);const dr=ensureDraft(d.id);dr.lines=dr.lines.filter(l=>l.n||num(l.amt)>0).concat(L);ui.paste[d.id]='';ui.pasteOpen='';saveDr();render();toast(L.length+' line'+(L.length>1?'s':'')+' added. Check the types and categories.')},
  billLine(d){const c=cat(d.c);if(!c)return;const dr=ensureDraft(d.id);dr.lines=dr.lines.filter(l=>l.n||num(l.amt)>0);const cu=curOf(d.id);const sp=lineSpot(d.id),nl={n:c.name,amt:+c.budget?(cu===C.settings.base?+c.budget:r2(+c.budget/fxOf(cu))):'',k:'out',c:c.id,f:'',d:nextDate(d.id,sp.at)};if(sp.g)nl.g=sp.g;dr.lines.splice(sp.at,0,nl);clearSel();saveDr();render();if(sp.g){const g=dGroups(d.id).find(x=>x.id===sp.g);toast(c.name+' added to '+((g&&g.name)||'the group'))}},
  checked(d){const a=acc(d.id);if(a){a.checked=today();saveCfg();render();toast(a.name+' marked as checked')}},
  adjust(d){const a=acc(d.id),diff=draftDiff(d.id,balances());if(!a||!diff)return;const undo=snapDrafts(),dr=ensureDraft(d.id),sp=lineSpot(d.id,''),i=sp.at;
    dr.lines.splice(i,0,{n:'Balance correction',amt:Math.abs(diff),k:diff<0?'out':'in',c:'',f:'',d:ui.dd||today(),adj:1});shiftSel(d.id,i);flash(d.id,[i]);saveDr();render();
    toastU('Correction line added. Post it with the rest and '+a.name+' matches the bank.',undo);setTimeout(()=>{const el=$('dl-'+d.id+'-'+i+'-n');if(el)el.scrollIntoView({block:'center',behavior:'smooth'})},60)},
  addGroup(d){const undo=snapDrafts(),keys=selOn('draft',d.id)?ui.sel.keys.slice():[];const g=newGroup(d.id,keys);clearSel();saveDr();render();toastU((g.name)+' added'+(keys.length?' with '+plural(keys.length,'line'):'. Drag lines onto it.'),undo);setTimeout(()=>{const el=$('dg-'+d.id+'-'+(dGroups(d.id).length-1)+'-n');if(el){el.focus();el.select()}},80)},
  rmGroup(d){const dr=ensureDraft(d.id),undo=snapDrafts();dr.groups=dGroups(d.id).filter(g=>g.id!==d.g);dr.lines.forEach(l=>{if(l.g===d.g)delete l.g});saveDr();render();toastU('Group removed; its lines stay',undo)},
  addLine(d){const dr=ensureDraft(d.id),sp=lineSpot(d.id,d.g,d.after),nl={n:'',amt:'',c:'',f:'',k:'out',d:nextDate(d.id,sp.at)};if(sp.g)nl.g=sp.g;dr.lines.splice(sp.at,0,nl);shiftSel(d.id,sp.at);ui.lineAt={acc:d.id,g:sp.g,i:sp.at};saveDr();render();const i=sp.at;setTimeout(()=>{const el=$('dl-'+d.id+'-'+i+'-n');if(el)el.focus()},60)},
  rmLine(d){ensureDraft(d.id).lines.splice(+d.i,1);saveDr();render()},
  async post(d){if(ui.busy)return;const a=acc(d.id),dr=ensureDraft(d.id),only=selOn('draft',d.id)?new Set(selIdx()):null,L=dr.lines.filter((l,i)=>num(l.amt)>0&&(!only||only.has(i)));if(!L.length)return toast(only?'The selected lines have no amount.':'Nothing to post.');const X=[],G=dGroups(d.id),gOf=l=>G.find(g=>g.id===l.g);
    for(const l0 of L){const g=gOf(l0),l=clone(l0);if(g&&g.f&&!l.f&&(!isCard(a)||isSav(g.from)))l.f=g.f;const x=l.adj?adjTx(d.id,l):buildTx(lineForm(d.id,l));if(typeof x==='string'){const i=dr.lines.indexOf(l0),k=/fund/i.test(x)?'f':/date/i.test(x)?'d':/amount/i.test(x)?'a':/account|goes/i.test(x)?'k':'n';
      setTimeout(()=>{const el=$('dl-'+d.id+'-'+i+'-'+k);if(el){el.classList.add('need');el.scrollIntoView({block:'center',behavior:'smooth'});el.focus()}},60);return toast('"'+(l.n||fmt(num(l.amt),a.cur))+'": '+x)}if(l.plan)x.plan=l.plan;x.id=uid();X.push(x)}
    let nPay=0;if(isCard(a))for(const g of G){const from=acc(g.from);if(!from)continue;const owe=-L.filter(l=>l.g===g.id).reduce((t,l)=>t+lineEff(l),0);if(!(owe>0))continue;
      const y={t:'transfer',d:today(),a:from.id,to:a.id,n:'Payment: '+(g.name||'group')};if(from.cur===a.cur)y.amt=r2(owe);else{y.toAmt=r2(owe);y.amt=r2(owe*fxOf(a.cur)/fxOf(from.cur))}y.base=toBase(y.amt,from.id);
      if(isSav(from.id)){if(!fund(g.f))return toast('"'+(g.name||'Group')+'" is paid from '+from.name+': choose which fund pays it.');y.f=g.f}y.id=uid();X.push(y);nPay++}
    if(isCard(a)&&!dr.noFundPay){const src=fundSrc();for(const [fid,owe] of Object.entries(fundPayFor(d.id,L))){if(!src)break;
      const y={t:'transfer',d:today(),a:src.id,to:a.id,f:fid,n:'Payment from '+fund(fid).name};if(src.cur===a.cur)y.amt=r2(owe);else{y.toAmt=r2(owe);y.amt=r2(owe*fxOf(a.cur)/fxOf(src.cur))}y.base=toBase(y.amt,src.id);y.id=uid();X.push(y);nPay++}}
    if(d.pay&&isCard(a)){const p=ui.pay[d.id]||{},from=acc(p.from)||acc(C.settings.payDefault)||acc(a.payFrom)||C.accounts.find(x=>!isCard(x)&&!x.savings);if(!from||isCard(from))return toast('Choose the account you pay from.');
      const paid=X.filter(x=>x.t==='transfer'&&x.to===d.id).reduce((t,x)=>t+(x.toAmt!=null?x.toAmt:x.amt),0),owe=r2(-L.reduce((t,l)=>t+lineEff(l),0)-paid);
      if(owe>0){const y={t:'transfer',d:today(),a:from.id,to:a.id,n:'Card payment'};if(from.cur===a.cur)y.amt=owe;else{y.toAmt=owe;y.amt=r2(owe*fxOf(a.cur)/fxOf(from.cur))}y.base=toBase(y.amt,from.id);
        if(isSav(from.id)){const fid=p.f!=null?p.f:(a.payFund&&fund(a.payFund)?a.payFund:'');if(fund(fid))y.f=fid}y.id=uid();X.push(y);nPay++;if(a.payFrom!==from.id){a.payFrom=from.id;saveCfg()}}}
    const dBefore=clone(D);
    const df=draftDiff(d.id,balances()),ic=intCat();if(ic){const il=L.find(l=>l.c===ic.id&&l.f);if(il&&a.intFund!==il.f){a.intFund=il.f;saveCfg()}}ui.busy=true;render();try{for(const x of X)if(!await putTx(x))return}finally{ui.busy=false}
    {const P=new Set(L);dr.lines=dr.lines.filter(l=>!P.has(l)&&(only||l.n||num(l.amt)>0))}if(only)clearSel();if(G.length)dr.groups=G.filter(g=>dr.lines.some(l=>l.g===g.id));
    /* payments made on post: shift the typed bank balances like a real payment would */
    X.filter(x=>x.t==='transfer'&&x.to===d.id&&isCard(a)).forEach(x=>{const t=(c,v)=>{if(c&&c.target!==''&&c.target!=null&&isFinite(num(c.target))){c.target=r2(num(c.target)+v);delete c.targetf}};t(D.cards[d.id],-(x.toAmt!=null?x.toAmt:x.amt));t(D.cards[x.a],-x.amt)});saveDr();{const dA=clone(D),XX=X.map(clone);record('Post '+plural(X.length,'line'),async()=>{for(const x of XX)await delTx(x.id);D=clone(dBefore);saveDr()},async()=>{for(const x of XX)await putTx(clone(x));D=clone(dA);saveDr()})}const ok=!only&&df!=null&&Math.abs(df)<1;if(ok){a.checked=today();saveCfg()}render();toast(plural(L.length,'line')+(nPay?' and '+plural(nPay,'payment'):'')+' posted to '+a.name+(ok?'. It matches the bank.':only?'. The rest stay in drafts.':''),true)},
  async payCard(d){const a=acc(d.id),p=ui.pay[d.id]||{},owed=-balances()[d.id],amt=num(p.amt!=null?p.amt:owed),from=acc(p.from)||acc(C.settings.payDefault)||acc(a.payFrom)||C.accounts.find(x=>!isCard(x)&&!x.savings);if(!(amt>0))return toast('Enter the amount you paid.');if(!from)return toast('Choose the account you paid from.');
    const x={t:'transfer',d:today(),a:from.id,to:a.id,n:'Card payment'};if(from.cur===a.cur)x.amt=r2(amt);else{x.toAmt=r2(amt);x.amt=r2(amt*fxOf(a.cur)/fxOf(from.cur))}x.base=toBase(x.amt,from.id);if(isSav(from.id)){const fid=p.f!=null?p.f:(a.payFund&&fund(a.payFund)?a.payFund:'');if(fund(fid)){x.f=fid;if(a.payFund!==fid){a.payFund=fid;saveCfg()}}}
    x.id=uid();const dB=clone(D);if(await putTx(x)){delete ui.pay[d.id];if(ui.payOpen)delete ui.payOpen[d.id];if(a.payFrom!==from.id){a.payFrom=from.id;saveCfg()}const dr=D.cards[d.id];if(dr&&dr.target!==''&&dr.target!=null){dr.target=Math.max(0,r2(num(dr.target)-(x.toAmt!=null?x.toAmt:x.amt)));delete dr.targetf}const sr=D.cards[from.id];if(sr&&sr.target!==''&&sr.target!=null&&isFinite(num(sr.target))){sr.target=r2(num(sr.target)-x.amt);delete sr.targetf}saveDr();touchAcc(from.id);{const y=clone(x),dA=clone(D);record('Card payment',async()=>{await delTx(y.id);D=clone(dB);saveDr()},async()=>{await putTx(clone(y));D=clone(dA);saveDr()})}render();toast('Payment recorded for '+a.name+' from '+from.name+(isSav(from.id)?(x.f?', '+fund(x.f).name+' fund':'. It came from savings without a fund, so check Funds'):''),true)}},
  async moveSavings(){if(ui.busy)return;const v=savePlan(stats());if(!(v.tot>0))return toast('Nothing to move.');if(v.after<-0.5)return toast(v.from.name+' does not have enough for that.');
    const dB=clone(D),X=[];ui.busy=true;render();let n=0,out=0,inn=0;try{for(const f of v.planned){const b=r2(num(v.val(f)));if(!(b>0))continue;const x={id:uid(),t:'transfer',d:today(),a:v.from.id,to:v.to.id,f:f.id,amt:r2(b/fxOf(v.from.cur)),base:b,n:'Savings: '+f.name};if(v.from.cur!==v.to.cur)x.toAmt=r2(b/fxOf(v.to.cur));if(!await putTx(x))break;X.push(x);out+=x.amt;inn+=x.toAmt!=null?x.toAmt:x.amt;n++}}finally{ui.busy=false;ui.plan={};render()}
    /* the bank balances typed in Drafts were read before this transfer: move them by the same amount so both accounts still match */
    const adj=(id,d)=>{const c=D.cards[id];if(c&&c.target!==''&&c.target!=null&&isFinite(num(c.target))){c.target=r2(num(c.target)+d);delete c.targetf;return true}return false};
    const moved=[adj(v.from.id,-out)&&v.from.name,adj(v.to.id,inn)&&v.to.name].filter(Boolean);if(moved.length)saveDr();
    const dA=clone(D),XX=X.map(clone);if(n)record('Move to savings',async()=>{for(const x of XX)await delTx(x.id);D=clone(dB);saveDr()},async()=>{for(const x of XX)await putTx(clone(x));D=clone(dA);saveDr()});render();
    toast(n+' transfer'+(n===1?'':'s')+' into '+v.to.name+' recorded'+(moved.length?'. Bank balance updated on '+moved.join(' and '):''),!!n)},
  goDraft(d){clearSel();ui.openAcc=d.id;ui.openAt=Date.now();acts.go({v:'drafts'})},
  pickAcc(d){if(ui.openAcc===d.id)return;clearSel();ui.openAcc=d.id;ui.openAt=Date.now();ui.confirm='';render()},
  payBill(d){const c=cat(d.id);ui.qa=Object.assign(blank(),{t:'expense',c:c.id,amt:String(+c.budget||''),a:ui.qa.a,d:ui.lastDate||lastUsedDate(),n:c.name});setDesk(true,true)},
  addRow(d){if(d.k==='accounts')C.accounts.push({id:uid(),name:'New account',kind:'bank',cur:C.settings.base,open:0});else if(d.k==='funds')C.funds.push({id:uid(),name:'New fund',goal:'',open:0,monthly:''});else C.cats.push({id:uid(),name:'New',kind:d.kind,budget:''});saveCfg();render()},
  del(d){const k=d.k,i=+d.i,it=C[k][i];if(!it)return;const used=T.filter(x=>k==='accounts'?x.a===it.id||x.to===it.id:k==='funds'?x.f===it.id||x.ff===it.id:x.c===it.id).length;if(used)return toast('"'+it.name+'" is used by '+used+' movement'+(used>1?'s':'')+'. Delete or change those first.');
    if(ui.confirm!==k+i){ui.confirm=k+i;return render()}ui.confirm='';C[k].splice(i,1);saveCfg();render()},
  backup(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'quincena',at:new Date().toISOString(),config:C,drafts:D,movements:T})],{type:'application/json'}));a.download=APPNAME.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-backup-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const f=acts[b.dataset.act];if(f)f(b.dataset,b,e)});
document.addEventListener('input',e=>{const el=e.target,ds=el.dataset;
  if(ds.b){setPath(ui,ds.b,el.type==='checkbox'?el.checked:el.value);if(ds.b==='qa.a'||ds.b==='qa.t')ui.qa.toAmt='';render()}
  else if(ds.cfg){setPath(C,ds.cfg,valOf(el));saveCfg();if(el.tagName==='SELECT'||el.type==='checkbox')render()}
  else if(ds.dr){const id=ds.dr.split('.')[0];ensureDraft(id);setPath(D.cards,ds.dr,valOf(el));saveDr();touchAcc(id);const box=$('dt-'+id);if(box)box.innerHTML=draftTotals(id);updAccW();if(el.tagName==='SELECT')render()}});
document.addEventListener('submit',e=>{if(e.target.id==='authForm'){e.preventDefault();authSubmit()}});
document.addEventListener('change',async e=>{const ds=e.target.dataset,el=e.target;
  if(el.id==='impFile'&&el.files[0])return impRead(el.files[0]);
  if(el.id==='restoreFile'&&el.files[0]){ui.restoreText=await el.files[0].text();ui.confirm='';render();return toast('File loaded. Press Restore to replace your data.')}
  if(ds.urole){try{gotUsers(await api('PATCH','/api/users/'+ds.urole,{role:el.value}))}catch(err){fail(err)}return render()}
  if(el.id==='signup-open'){try{gotUsers(await api('PUT','/api/signup',{on:el.checked}))}catch(err){fail(err)}return render()}
  if(el.id==='acc-rem'){try{const r=await api('POST','/api/auth/remember',{on:el.checked});me=r.user;toast(el.checked?'You will stay signed in on this computer.':APPNAME+' will ask for your password next time.')}catch(err){fail(err)}return render()}
  if(ds.me==='name'){try{const r=await api('PATCH','/api/me',{name:el.value});me=r.user;shell();render()}catch(err){fail(err)}return}
  if(ds.dr&&/\.n$/.test(ds.dr)){const p=ds.dr.split('.'),l=((D.cards[p[0]]||{}).lines||[])[+p[2]];if(l){applyMemo(l);saveDr()}}
  if(ds.dr&&/\.k$/.test(ds.dr)){const p=ds.dr.split('.'),l=((D.cards[p[0]]||{}).lines||[])[+p[2]];if(l){l.c='';l.f='';applyMemo(l);saveDr()}}
  if(ds.b==='qa.n'&&!ui.qa.c&&(ui.qa.t==='expense'||ui.qa.t==='income')){const m=memo(ui.qa.n);if(m&&(m.t==='income')===(ui.qa.t==='income')){ui.qa.c=m.c;if(m.f&&fundRole(Object.assign({},ui.qa,{c:m.c}))&&fund(m.f)&&!ui.qa.f)ui.qa.f=m.f;render()}}if(e.target.id==='jump'&&e.target.value){ui.off=offFor(e.target.value);render()}if(ds.cfg||ds.dr)render()});
document.addEventListener('keydown',e=>{const tg=e.target,typing=/INPUT|SELECT|TEXTAREA/.test(tg.tagName||'');
  if(e.key==='Escape'){if(ui.edit){ui.edit=null;render()}else if(ui.desk&&window.matchMedia&&matchMedia('(max-width:900px)').matches)setDesk(false)}
  if(e.key==='n'&&me&&!typing&&!e.metaKey&&!e.ctrlKey&&!ui.edit){e.preventDefault();setDesk(true,true)}
  if(e.key==='Enter'&&tg.tagName==='INPUT'){const id=tg.id||'';if(id.startsWith('dl-')){const m=id.match(/^dl-(.+)-(\d+)-[a-z]$/);if(m){tg.dispatchEvent(new Event('change',{bubbles:true}));const l=((D.cards[m[1]]||{}).lines||[])[+m[2]];acts.addLine(l?{id:m[1],after:m[2],g:groupOf(m[1],l)}:{id:m[1]})}}else if(id.startsWith('dg-')){const m=id.match(/^dg-(.+)-(\d+)-n$/),g=m&&dGroups(m[1])[+m[2]];if(g){tg.dispatchEvent(new Event('change',{bubbles:true}));acts.addLine({id:m[1],g:g.id})}}else if(id.startsWith('pw-'))acts.changePass();else if(id.startsWith('qa-'))acts.addTx();else if(id.startsWith('edit-'))acts.saveEdit()}});
boot();

/* ---------- create a fund straight from any fund picker ---------- */
document.addEventListener('focusin',e=>{const el=e.target;if(el.tagName==='SELECT')el.dataset.prev=el.value},true);
let nfBox=null;
function closeNewFund(){if(nfBox){nfBox.remove();nfBox=null}}
function newFundFrom(sel,loan){const prev=sel.dataset.prev||'';sel.value=prev;const selId=sel.id,ds=Object.assign({},sel.dataset);closeNewFund();
  nfBox=document.createElement('div');nfBox.className='newfund';nfBox.innerHTML='<input type="text" placeholder="'+(loan?'Who is the loan for?':'Fund name')+'" aria-label="New fund name"><span>Enter to create · Esc to cancel</span>';
  document.body.appendChild(nfBox);const b=sel.getBoundingClientRect();nfBox.style.left=Math.round(Math.min(b.left,innerWidth-300))+'px';nfBox.style.top=Math.round(b.bottom+6)+'px';
  const inp=nfBox.querySelector('input');inp.focus();
  inp.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Escape'){ev.preventDefault();closeNewFund()}
    else if(ev.key==='Enter'){ev.preventDefault();const name=inp.value.trim();if(!name)return;
      const ex=C.funds.find(f=>f.name.toLowerCase()===name.toLowerCase()||(loan&&loanName(f).toLowerCase()===name.toLowerCase()));let f=ex;
      if(!f){f={id:uid(),name:loan&&!/^pr[eé]stamo/i.test(name)?'Prestamo-'+name:name,goal:'',open:0,monthly:'',loan:!!loan};C.funds.push(f);saveCfg();const y=clone(f);record('New fund '+name,()=>{C.funds=C.funds.filter(x=>x.id!==y.id);saveCfg()},()=>{C.funds.push(clone(y));saveCfg()})}
      closeNewFund();render();
      if(ds.dr){const id=ds.dr.split('.')[0];ensureDraft(id);setPath(D.cards,ds.dr,f.id);saveDr();render()}
      else if(ds.b){setPath(ui,ds.b,f.id);render()}
      else if(ds.cfg){setPath(C,ds.cfg,f.id);saveCfg();render()}
      else{const el=document.getElementById(selId);if(el){el.value=[...el.options].some(o=>o.value===f.id)?f.id:'fund:'+f.id;el.dispatchEvent(new Event('change',{bubbles:true}))}}
      toast((ex?'Using the existing ':'Created the ')+(isLoan(f)?'loan ':'fund ')+f.name,true)}});
  inp.addEventListener('blur',()=>setTimeout(()=>{if(nfBox&&!nfBox.contains(document.activeElement))closeNewFund()},150))}
['input','change'].forEach(t=>document.addEventListener(t,e=>{const el=e.target;if(el.tagName==='SELECT'&&(el.value==='__newfund'||el.value==='__newloan')){e.stopImmediatePropagation();if(!nfBox)newFundFrom(el,el.value==='__newloan')}},true));

/* ---------- loans: money you lent out of savings ----------
   A loan is stored as a fund flagged loan:true, so every number keeps the exact
   math it always had: lending from savings lowers the loan fund (owed goes up),
   a repayment into savings raises it (owed goes down). Funds = savings + owed. */
function loanRows(f){let owed=-(+f.open||0);const rows=[];
  T.slice().sort((p,q)=>p.d<q.d?-1:p.d>q.d?1:(p.ts||0)-(q.ts||0)).forEach(x=>{let d=0,counted=true;
    if(x.t==='fund'){if(x.f===f.id)d=-x.amt;else if(x.ff===f.id)d=x.amt;else return}
    else if(x.f===f.id){d=-fundDelta(x);if(!d)counted=false}else return;
    owed=r2(owed+d);rows.push({x,d,owed,counted})});
  return{start:-(+f.open||0),rows,owed:r2(owed)}}
function loanForm(f){const k=ui.loanForm,sav=C.accounts.filter(a=>!isCard(a)&&a.savings),from=acc(k.a)||acc(C.settings.fundFrom)||sav[0],p='lf';
  return`<div class="form loanf"><div class="g2"><label class="f">${k.kind==='lend'?'Amount lent':'Amount paid back'}<input id="${p}-amt" type="text" inputmode="decimal" data-b="loanForm.amt" value="${esc(k.amt||'')}" placeholder="0"></label>
  <label class="f">${k.kind==='lend'?'Taken from':'Paid into'}<select id="${p}-a" data-b="loanForm.a">${sav.map(a=>opt(a.id,a.name+' · '+fmt(balances()[a.id],a.cur),from&&from.id)).join('')}</select></label></div>
  <div class="g2"><label class="f">Date<input id="${p}-d" type="date" data-b="loanForm.d" value="${esc(k.d||'')}"></label><label class="f">Note<input id="${p}-n" type="text" data-b="loanForm.n" value="${esc(k.n||'')}" placeholder="${k.kind==='lend'?'what it was for':'optional'}"></label></div>
  <div class="row-btns"><button class="btn pri" data-act="loanSave" data-id="${f.id}">${k.kind==='lend'?'Record the loan':'Record the repayment'}</button><button class="btn" data-act="loanCancel">Cancel</button></div></div>`}
function loanCard(f,s){const L=loanRows(f),lent=r2(L.start+L.rows.filter(r=>r.d>0).reduce((t,r)=>t+r.d,0)),back=r2(-L.rows.filter(r=>r.d<0).reduce((t,r)=>t+r.d,0)),pct=lent>0?Math.max(0,Math.min(100,back/lent*100)):0,i=C.funds.indexOf(f),open=ui.loanOpen===f.id;
  const hist=L.rows.slice().reverse().slice(0,open?500:4).map(r=>{const a=acc(r.x.a)||{};return`<div class="lrow${r.counted?'':' off'}"><span class="d">${nice(r.x.d)}</span><span class="n">${esc(r.x.n||(r.x.t==='fund'?'Moved between funds':r.d>0?'Lent':'Repaid'))}<small>${esc(r.x.t==='fund'?(fund(r.d>0?r.x.f:r.x.ff)||{}).name||'':a.name||'')}${r.counted?'':' · not from savings, so it does not change this loan'}</small></span><b class="fig ${r.d>0?'':'pos'}">${r.counted?(r.d>0?'+':'−')+fmt(Math.abs(r.d)):fmt(r.x.amt,(acc(r.x.a)||{}).cur)}</b><span class="fig muted">${fmt(r.owed)}</span></div>`}).join('');
  return`<section class="sec loan${L.owed<0.5?' settled':''}" id="loan-${f.id}"><header class="sh"><h2>${esc(loanName(f))}</h2><span class="aside">${L.owed<-0.5?'paid back '+fmt(-L.owed)+' more than lent':L.owed<0.5?'settled':'owes you'}</span></header>
  <div class="lhead"><div class="big fig">${fmt(Math.max(0,L.owed))}</div><div class="lmeta"><div class="bar"><i data-k="lb-${f.id}" data-w="${pct.toFixed(1)}"></i></div><div class="m">${fmt(back)} paid back of ${fmt(lent)} lent${L.start?' · '+fmt(L.start)+' from before you started':''}</div></div>
  <div class="row-btns"><button class="btn sm" data-act="loanNew" data-id="${f.id}" data-kind="repay">Repayment</button><button class="btn sm" data-act="loanNew" data-id="${f.id}" data-kind="lend">Lend more</button></div></div>
  ${ui.loanForm&&ui.loanForm.id===f.id?loanForm(f):''}
  ${hist?`<div class="lhist"><div class="lrow th"><span>Date</span><span>What</span><span class="r">Change</span><span class="r">Owed after</span></div>${hist}</div>`:'<p class="muted small">No movements yet.</p>'}
  <div class="lfoot">${L.rows.length>4?`<button class="link" data-act="loanToggle" data-id="${f.id}">${open?'Show less':'Show all '+L.rows.length}</button>`:'<span></span>'}
  <details class="ledit"><summary>Edit</summary><div class="g2"><label class="f">Name<input id="ln-${f.id}" type="text" data-cfg="funds.${i}.name" value="${esc(f.name)}"></label><label class="f">Owed before you started<input id="lo-${f.id}" type="text" inputmode="decimal" data-loanopen="${i}" value="${esc(-(+f.open||0)||'')}"></label></div>
  <div class="row-btns"><button class="btn sm" data-act="loanUnmark" data-id="${f.id}">Treat as a normal fund</button><button class="btn sm danger" data-act="del" data-k="funds" data-i="${i}">${ui.confirm==='funds'+i?'Confirm':'Delete'}</button></div></details></div></section>`}
function loans(s){const Ls=loanList(),act=Ls.filter(f=>loanRows(f).owed>=0.5||ui.loanForm&&ui.loanForm.id===f.id),done=Ls.filter(f=>!act.includes(f)),ok=Math.abs(s.drift)<1;
  const lentYear=r2(T.filter(x=>x.d.slice(0,4)===s.t.slice(0,4)&&Ls.some(f=>f.id===x.f)&&x.t!=='fund').reduce((t,x)=>t+Math.max(0,-fundDelta(x)),0));
  return`<div class="strip"><div class="cell"><div class="l">Owed to you</div><div class="v">${N('ln-t',s.lentOut)}</div><div class="s">${act.length} open loan${act.length===1?'':'s'}</div></div>
  <div class="cell"><div class="l">Lent this year</div><div class="v">${N('ln-y',lentYear)}</div><div class="s">From your savings accounts</div></div>
  <div class="cell"><div class="l">Funds check</div><div class="v ${ok?'':'neg'}">${ok?'Matches':N('ln-d',Math.abs(s.drift))}</div><div class="s">Funds ${fmt(s.fundsReal)} = savings ${fmt(s.saved)} + owed ${fmt(s.lentOut)}${ok?'':' · off'}</div></div></div>
  <p class="muted small lnote">A loan is money that left a savings account but is still yours. Lending lowers savings and raises what is owed; a repayment does the opposite, so your funds never change. In drafts, pick the loan in the Fund column of a savings line.</p>
  ${act.map(f=>loanCard(f,s)).join('')}
  ${ui.loanAdd?`<section class="sec"><header class="sh"><h2>New loan</h2></header><div class="form"><div class="g2"><label class="f">Who<input id="la-n" type="text" data-b="loanAdd.n" value="${esc(ui.loanAdd.n||'')}" placeholder="Name"></label><label class="f">Already owed before today<input id="la-o" type="text" inputmode="decimal" data-b="loanAdd.o" value="${esc(ui.loanAdd.o||'')}" placeholder="0"></label></div>
  <div class="row-btns"><button class="btn pri" data-act="loanCreate">Create</button><button class="btn" data-act="loanAddToggle">Cancel</button></div></div></section>`:`<p><button class="btn" data-act="loanAddToggle">+ New loan</button></p>`}
  ${done.length?sec('Settled',`<span class="aside">${done.length}</span>`,done.map(f=>`<div class="brow"><span class="n">${esc(loanName(f))}</span><span class="m muted">${loanRows(f).rows.length} movements</span><span class="a"><button class="link" data-act="loanNew" data-id="${f.id}" data-kind="lend">Lend again</button></span></div>`).join('')):''}`}
Object.assign(acts,{
  loanNew(d){const sav=C.accounts.filter(a=>!isCard(a)&&a.savings);if(!sav.length)return toast('Mark a savings account in Setup first.');
    ui.loanForm={id:d.id,kind:d.kind,amt:'',a:(acc(C.settings.fundFrom)&&isSav(C.settings.fundFrom)?C.settings.fundFrom:sav[0].id),d:ui.lastDate||lastUsedDate(),n:''};render();setTimeout(()=>{const el=$('lf-amt');if(el)el.focus()},30)},
  loanCancel(){ui.loanForm=null;render()},
  loanToggle(d){ui.loanOpen=ui.loanOpen===d.id?'':d.id;render()},
  loanAddToggle(){ui.loanAdd=ui.loanAdd?null:{n:'',o:''};render();setTimeout(()=>{const el=$('la-n');if(el)el.focus()},30)},
  async loanSave(d){const k=ui.loanForm,f=fund(d.id),a=acc(k.a),amt=r2(num(k.amt));if(!f||!a)return;if(!(amt>0))return toast('Type an amount.');
    const x={id:uid(),t:k.kind==='lend'?'expense':'income',d:k.d||today(),a:a.id,amt,base:toBase(amt,a.id),c:'',f:f.id,n:k.n||(k.kind==='lend'?'Loan to ':'Repayment from ')+loanName(f)};
    if(!await putTx(x))return;ui.lastDate=x.d;C.settings.fundFrom=a.id;saveCfg();ui.loanForm=null;const y=clone(x);record((k.kind==='lend'?'Loan to ':'Repayment from ')+loanName(f),()=>delTx(y.id),()=>putTx(clone(y)));render();
    toast((k.kind==='lend'?'Lent ':'Repaid ')+fmt(amt,a.cur)+'. '+loanName(f)+' now owes '+fmt(Math.max(0,loanRows(f).owed)),true)},
  loanCreate(){const n=(ui.loanAdd.n||'').trim();if(!n)return toast('Type a name.');const o=r2(num(ui.loanAdd.o));
    const f={id:uid(),name:/^pr[eé]stamo/i.test(n)?n:'Prestamo-'+n,goal:'',open:-o,monthly:'',loan:true};C.funds.push(f);saveCfg();ui.loanAdd=null;const y=clone(f);
    record('New loan '+n,()=>{C.funds=C.funds.filter(x=>x.id!==y.id);saveCfg()},()=>{C.funds.push(clone(y));saveCfg()});render();toast('Loan for '+loanName(f)+' created',true)},
  loanUnmark(d){const f=fund(d.id);if(!f)return;f.loan=false;saveCfg();record('Fund '+f.name,()=>{f.loan=true;saveCfg()},()=>{f.loan=false;saveCfg()});render();toast(f.name+' is a normal fund again',true)}});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||el.dataset.loanopen==null)return;const f=C.funds[+el.dataset.loanopen];if(!f)return;const was=f.open,v=-r2(num(el.value));f.open=v;saveCfg();record('Starting amount',()=>{f.open=was;saveCfg()},()=>{f.open=v;saveCfg()});render()});

/* ---------- interest split by month ----------
   The gap on an interest account is usually several months of interest that were
   never written down. Split it: earlier months get the amounts you know, the
   current month gets whatever is left. Each month becomes its own interest line. */
const ymAdd=(ym,n)=>{const d=new Date(+ym.slice(0,4),+ym.slice(5,7)-1+n,1);return iso(d).slice(0,7)};
const ymEnd=ym=>iso(new Date(+ym.slice(0,4),+ym.slice(5,7),0));
const ymName=ym=>new Date(+ym.slice(0,4),+ym.slice(5,7)-1,1).toLocaleDateString('en-US',{month:'long',year:'numeric'});
function intHist(id){const ic=intCat(),m={};if(ic)T.forEach(x=>{if(x.t==='income'&&x.c===ic.id&&x.a===id){const k=x.d.slice(0,7);m[k]=r2((m[k]||0)+x.amt)}});return m}
function intMonths(id){const cur=(ui.dd||today()).slice(0,7),h=intHist(id),done=Object.keys(h).filter(k=>k<cur).sort(),S=ui.intSplit;
  let first=done.length?ymAdd(done[done.length-1],1):ymAdd(cur,-1);if(first>cur)first=cur;first=ymAdd(first,-(S.extra||0));const L=[];for(let k=first;k<=cur&&L.length<24;k=ymAdd(k,1))L.push(k);return L}
function intPanel(a,df){const S=ui.intSplit,h=intHist(a.id),Ms=intMonths(a.id),cur=Ms[Ms.length-1],prev=Ms.slice(0,-1);
  const known=prev.reduce((t,k)=>t+num(S.v[k]),0),rest=r2(df-known),last=Object.keys(h).sort().pop(),hasThis=h[cur];
  const row=(k,inner,note)=>`<div class="isr"><span class="m">${ymName(k)}${note?`<small>${note}</small>`:''}</span>${inner}</div>`;
  return`<div class="intsplit"><div class="ish"><b>Split ${fmt(df,a.cur)} of interest by month</b><span class="muted small">${last?'Last recorded: '+ymName(last)+' · '+fmt(h[last],a.cur):'No interest recorded on this account yet'}</span></div>
  <button class="link" data-act="intEarlier">+ Earlier month</button>
  ${prev.map(k=>row(k,`<input id="is-${k}" type="text" inputmode="decimal" data-b="intSplit.v.${k}" value="${esc(S.v[k]||'')}" placeholder="0">`,h[k]?fmt(h[k],a.cur)+' already recorded':'')).join('')}
  ${row(cur,`<b class="fig ${rest<0?'neg':''}" id="is-rest">${fmt(rest,a.cur)}</b>`,(hasThis?fmt(h[cur],a.cur)+' already recorded · ':'')+'whatever is left')}
  <div class="isf"><label class="f">Into which fund<select id="is-f" data-b="intSplit.f">${fundOpts(S.f,'Choose…')}</select></label>
  <div class="row-btns"><button class="btn pri" data-act="intAdd" data-id="${a.id}" ${rest<0?'disabled':''}>Add ${plural(prev.filter(k=>num(S.v[k])>0).length+(rest>0.004?1:0),'interest line')}</button><button class="btn" data-act="intClose">Cancel</button></div></div>
  ${rest<0?`<p class="small neg">The earlier months add up to ${fmt(-rest,a.cur)} more than the difference.</p>`:''}</div>`}
Object.assign(acts,{
  intOpen(d){const a=acc(d.id);if(ui.intSplit&&ui.intSplit.id===d.id){ui.intSplit=null;return render()}ui.intSplit={id:d.id,v:{},extra:0,f:a&&a.intFund&&fund(a.intFund)?a.intFund:''};render();
    setTimeout(()=>{const el=document.querySelector('.intsplit input');if(el)el.focus()},40)},
  intClose(){ui.intSplit=null;render()},
  intEarlier(){if(ui.intSplit){ui.intSplit.extra=(ui.intSplit.extra||0)+1;render()}},
  intAdd(d){const a=acc(d.id),S=ui.intSplit,df=draftDiff(d.id,balances());if(!a||!S||!(df>=1))return;if(isSav(a.id)&&!fund(S.f))return toast('Choose the fund the interest goes into.');
    const Ms=intMonths(a.id),cur=Ms[Ms.length-1],prev=Ms.slice(0,-1),known=prev.reduce((t,k)=>t+num(S.v[k]),0),rest=r2(df-known);if(rest<-0.004)return toast('The earlier months add up to more than the difference.');
    const undo=snapDrafts(),dr=ensureDraft(d.id),ic=intCat(true);dr.lines=dr.lines.filter(l=>l.n||num(l.amt)>0);let n=0;
    prev.forEach(k=>{const v=r2(num(S.v[k]));if(v>0){dr.lines.push({n:'Interest '+ymName(k),amt:v,k:'in',c:ic.id,f:S.f,d:ymEnd(k)});n++}});
    if(rest>0.004){dr.lines.push({n:'Interest '+ymName(cur),amt:rest,k:'in',c:ic.id,f:S.f,d:ui.dd||today()});n++}
    if(S.f&&a.intFund!==S.f){a.intFund=S.f;saveCfg()}ui.intSplit=null;saveDr();render();toastU(plural(n,'interest line')+' added to '+a.name+'. Post when ready.',undo)}});

/* ---------- change an account's currency without breaking history ----------
   Every movement keeps its colón (base) value and its fund effect is frozen, so
   funds do not move. Amounts on the account are rescaled so its balance becomes
   what the bank shows in the new currency. */
const txOnAcc=id=>T.filter(x=>x.a===id||x.to===id);
function curConvPanel(){const k=ui.curConv,a=C.accounts[k.i];if(!a)return'';const old=balances()[a.id],nb=num(k.bal),rate=nb>0&&Math.abs(old)>0.5?old/nb:null,toBaseCur=k.to===C.settings.base;
  return`<div class="intsplit" style="margin-top:12px"><div class="ish"><b>Change ${esc(a.name)} from ${a.cur} to ${k.to}</b><span class="muted small">${txOnAcc(a.id).length} movements on this account</span></div>
  <p class="small" style="margin:0">Moneta has <b>${fmt(old,a.cur)}</b> here. Type what the bank shows in ${k.to}. Each past movement keeps its ${C.settings.base} value, so your funds stay exactly the same; only this account's amounts are rescaled.</p>
  <div class="isr"><span class="m">Balance at the bank in ${k.to}</span><input id="cc-bal" type="text" inputmode="decimal" data-b="curConv.bal" value="${esc(k.bal||'')}" placeholder="0.00"></div>
  ${rate?`<p class="small muted" style="margin:0">That is about <b>${symOf(a.cur)}${fmtN(rate>=1?rate:1/rate,'USD')}</b> per ${rate>=1?symOf(k.to)+'1':symOf(a.cur)+'1'} on average${!toBaseCur?` · today's rate is ${symOf(C.settings.base)}${fmtN(+C.settings.fx,'USD')}, so it is worth ${fmt(nb*fxOf(k.to))} today`:''}.</p>`:''}
  <div class="row-btns"><button class="btn pri" data-act="curConvGo" ${nb>0?'':'disabled'}>Change to ${k.to}</button><button class="btn" data-act="curRelabel" title="Use this when the currency was set wrong and the amounts are already in ${k.to}">Only fix the label: amounts are already in ${k.to}</button><button class="btn" data-act="curConvClose">Cancel</button></div></div>`}
['input','change'].forEach(t=>document.addEventListener(t,e=>{const el=e.target;const m=/^s-ac-(\d+)$/.exec(el.id||'');if(!m)return;const i=+m[1],a=C.accounts[i];if(!a||el.value===a.cur)return;
  if(txOnAcc(a.id).length||Math.abs(+a.open||0)>0.004){e.stopImmediatePropagation();const to=el.value;el.value=a.cur;if(t==='change'||!ui.curConv){ui.curConv={i,to,bal:''};render();setTimeout(()=>{const x=$('cc-bal');if(x)x.focus()},40)}}},true));
Object.assign(acts,{
  curConvClose(){ui.curConv=null;render()},
  curRelabel(){const k=ui.curConv,a=C.accounts[k.i];if(!a)return;const was=a.cur,to=k.to;a.cur=to;saveCfg();ui.curConv=null;record(a.name+' label '+to,()=>{a.cur=was;saveCfg()},()=>{a.cur=to;saveCfg()});render();toast(a.name+' is labeled '+to+' again. No amounts changed: '+fmt(balances()[a.id],to),true)},
  async curConvGo(){const k=ui.curConv,a=C.accounts[k.i];if(!a||ui.busy)return;const id=a.id,nb=r2(num(k.bal)),old=balances()[id];if(!(nb>0))return toast('Type the balance at the bank.');
    const f=Math.abs(old)>0.5?nb/old:fxOf(a.cur)/fxOf(k.to),fb0=JSON.stringify(fundBals()),before=txOnAcc(id).map(clone),aBefore=clone(a),dBefore=clone(D);
    const changed=[];for(const x0 of before){const x=clone(x0),fd=fundDelta(x0);
      if(x.t==='transfer'){if(x.a===id){const R=x.toAmt!=null?x.toAmt:x.amt;x.amt=r2(x.amt*f);x.toAmt=R}else if(x.to===id){x.toAmt=r2((x.toAmt!=null?x.toAmt:x.amt)*f)}}
      else if(x.a===id)x.amt=r2(x.amt*f);
      if(x.fd==null&&fd)x.fd=fd;changed.push(x)}
    ui.busy=true;render();let ok=true;try{for(const x of changed)if(!await putTx(x)){ok=false;break}}finally{ui.busy=false}
    if(!ok){for(const x of before)await putTx(clone(x));return toast('Could not change the currency. Nothing was changed.')}
    if(a.openBase==null)a.openBase=r2((+a.open||0)*fxOf(a.cur));a.cur=k.to;a.open=r2((+a.open||0)*f);const now=balances()[id];a.open=r2(a.open+nb-now);
    const dr=D.cards[id];if(dr){(dr.lines||[]).forEach(l=>{if(num(l.amt))l.amt=r2(num(l.amt)*f);delete l.amtf});if(dr.target!==''&&dr.target!=null)dr.target=r2(num(dr.target)*f);saveDr()}
    saveCfg();ui.curConv=null;const fundsSame=JSON.stringify(fundBals())===fb0,aAfter=clone(a),after=changed.map(clone),dAfter=clone(D);
    record(a.name+' to '+k.to,async()=>{for(const x of before)await putTx(clone(x));Object.assign(a,aBefore);if(aAfter.openBase!=null&&aBefore.openBase==null)delete a.openBase;D=clone(dBefore);saveDr();saveCfg()},async()=>{for(const x of after)await putTx(clone(x));Object.assign(a,aAfter);D=clone(dAfter);saveDr();saveCfg()});
    render();toast(a.name+' is now in '+k.to+': '+fmt(balances()[id],k.to)+(fundsSame?'. Funds unchanged.':'. Check your funds.'),true)}});

/* ---------- exchange-rate gains and losses on foreign-currency savings ----------
   Funds are kept in the main currency. When the rate moves, a dollar savings
   account is worth more or less in colones and funds no longer match. This finds
   that difference and lets you put it in a fund with one press. */
function fxBook(a){let b=a.openBase!=null?+a.openBase:r2((+a.open||0)*fxOf(a.cur));
  T.forEach(x=>{if(x.fx&&x.a===a.id){b+=x.fd||0;return}if(x.t==='expense'&&x.a===a.id)b-=x.base;else if((x.t==='income'||x.t==='adjust')&&x.a===a.id)b+=x.base;
    else if(x.t==='transfer'){if(x.a===a.id)b-=x.base;if(x.to===a.id)b+=x.base}});return r2(b)}
function fxRows(){const bal=balances();return C.accounts.filter(a=>isSav(a.id)&&a.cur!==C.settings.base).map(a=>{const worth=r2(bal[a.id]*fxOf(a.cur)),book=fxBook(a);return{a,bal:bal[a.id],worth,book,diff:r2(worth-book)}})}
function fxSec(){if(!feat('currencies'))return'';const R=fxRows();if(!R.length)return'';const sav=goalFunds();
  return sec('Exchange rate',`<span class="aside">${symOf(C.settings.base)}${fmtN(+C.settings.fx,'USD')} per ${symOf('USD')}1${C.settings.fxDate?' · '+nice(C.settings.fxDate):''}${C.settings.fxAuto?'':' · <button class="link" data-act="go" data-v="setup">turn on daily rate</button>'}</span>`,R.map(r=>{const id=r.a.id,f=(ui.fxf||{})[id]||r.a.fxFund||(sav.find(x=>/multi|dolar|dólar|usd/i.test(x.name))||{}).id||'';
    return`<div class="fxrow"><div><b>${esc(r.a.name)}</b><div class="m muted small">${fmt(r.bal,r.a.cur)} is worth ${fmt(r.worth)} today · your funds count ${fmt(r.book)}</div></div>
    <b class="fig ${Math.abs(r.diff)<1?'muted':r.diff<0?'neg':'pos'}">${Math.abs(r.diff)<1?'No change':(r.diff>0?'+':'')+fmt(r.diff)}</b>
    ${Math.abs(r.diff)>=1?`<div class="row-btns"><select id="fxf-${id}" data-b="fxf.${id}" aria-label="Fund for the difference">${opt('','Choose fund…',f)}${sav.map(x=>opt(x.id,x.name,f)).join('')}</select><button class="btn sm" data-act="fxBook" data-id="${id}">Record ${r.diff>0?'gain':'loss'} in fund</button></div>`:''}</div>`}).join('')+'<p class="muted small" style="margin:8px 0 0">A gain or loss here is the rate moving, not money in or out. Recording it in a fund keeps your funds equal to your savings.</p>')}
Object.assign(acts,{
  async fxBook(d){const r=fxRows().find(r=>r.a.id===d.id);if(!r||Math.abs(r.diff)<1)return;const fid=((ui.fxf||{})[d.id])||r.a.fxFund||(goalFunds().find(x=>/multi|dolar|dólar|usd/i.test(x.name))||{}).id;if(!fund(fid))return toast('Choose the fund that takes the difference.');
    const x={id:uid(),t:'adjust',d:today(),a:r.a.id,amt:0,base:0,fd:r.diff,f:fid,fx:1,n:'Exchange rate '+(r.diff>0?'gain':'loss')+' at '+symOf(C.settings.base)+fmtN(+C.settings.fx,'USD')};
    if(!await putTx(x))return;if(r.a.fxFund!==fid){r.a.fxFund=fid;saveCfg()}const y=clone(x);record('Exchange rate '+(r.diff>0?'gain':'loss'),()=>delTx(y.id),()=>putTx(clone(y)));render();toast(fmt(r.diff)+' recorded in '+fund(fid).name,true)}});

/* ---------- monthly payments: installments (Paguitos, tasa cero) and fixed payments ----------
   A plan has an amount, the account it is charged to, an optional fund that covers it,
   the day it is due and how many payments in total (empty = ongoing, like a car loan).
   Progress = payments made before Moneta + movements posted with this plan. */
const plan=id=>C.plans.find(p=>p.id===id);
const planTx=p=>T.filter(x=>x.plan===p.id);
function planInfo(p,t){t=t||today();const L=planTx(p),paid=(+p.paid0||0)+L.length,total=+p.total||0,m=monthOf(t),thisM0=L.filter(x=>x.d>=m.start&&x.d<=m.end),
  found=thisM0.length?null:T.find(x=>!x.plan&&x.d>=m.start&&x.d<=m.end&&x.a===p.acc&&(x.t==='expense'||x.t==='transfer')&&Math.abs(x.amt-(+p.amt||0))<1),thisM=found?[found]:thisM0,
  dim=pd(m.end).getDate(),due=iso(new Date(pd(t).getFullYear(),pd(t).getMonth(),Math.min(+p.day||1,dim))),drafted=Object.entries(D.cards).some(([id,c])=>(c.lines||[]).some(l=>l.plan===p.id)),
  done=total>0&&paid>=total,left=total>0?Math.max(0,total-paid):null,amt=+p.amt||0;
  const notYet=p.start&&p.start>t.slice(0,7),due2=notYet?iso(new Date(+p.start.slice(0,4),+p.start.slice(5,7)-1,Math.min(+p.day||1,new Date(+p.start.slice(0,4),+p.start.slice(5,7),0).getDate()))):due;
  const st=done?'done':notYet?(drafted?'drafted':'later'):thisM.length?'paid':drafted?'drafted':t>due?'late':dayDiff(t,due)<=4?'soon':'later';
  return{L,paid,total,left,done,due:due2,thisM,found,drafted,st,amt,leftAmt:left!=null?r2(left*amt):null,next:paid+1}}
function planFlags(t){const F=[];C.plans.forEach(p=>{const i=planInfo(p,t);if(i.st==='late')F.push({lv:'bad',tag:'Late',html:`<b>${esc(p.name)}</b> was due ${nice(i.due)}: ${fmt(i.amt,curOf(p.acc))}`});
  else if(i.st==='soon')F.push({lv:'warn',tag:'Due',html:`<b>${esc(p.name)}</b> ${i.total?`(${i.next}/${i.total}) `:''}is due ${when(i.due)}: ${fmt(i.amt,curOf(p.acc))}`})});return F}
function planLineName(p,i){return p.name+(i.total?' ('+i.next+'/'+i.total+')':'')}
function planCard(p,s){const i=planInfo(p,s.t),a=acc(p.acc)||{},f=fund(p.fund),cu=curOf(p.acc),idx=C.plans.indexOf(p),ed=ui.planEdit===p.id;
  const lbl={done:['ok','Finished'],paid:['ok',i.thisM.length?'Paid '+nice(i.thisM[0].d)+(i.found?' (found)':''):'Paid'],drafted:['','In drafts'],late:['bad','Late'],soon:['warn','Due '+when(i.due)],later:['','Due '+nice(i.due)]}[i.st];
  const pct=i.total?Math.min(100,i.paid/i.total*100):0;
  return`<div class="plan ${i.st}"><div class="pl-top"><div class="pl-n"><b>${esc(p.name)}</b><small>${esc(a.name||'No account')}${f?' · from '+esc(f.name):''}${p.day?' · day '+p.day:''}</small></div>
  <span class="tag ${lbl[0]}">${lbl[1]}</span><b class="fig pl-a">${fmt(i.amt,cu)}</b></div>
  ${i.total?`<div class="pl-prog"><div class="bar"><i data-k="pl-${p.id}" data-w="${pct.toFixed(1)}"></i></div><span class="muted small">${i.paid} of ${i.total} paid${i.left?' · '+fmt(i.leftAmt,cu)+' left':''}</span></div>`:`<div class="pl-prog"><span class="muted small">Ongoing · ${i.paid} payment${i.paid===1?'':'s'} recorded</span></div>`}
  <div class="row-btns pl-btns">${i.done||i.st==='paid'?'':i.drafted?`<button class="btn sm" data-act="goDraft" data-id="${p.acc}">See in drafts</button>`:`<button class="btn sm pri" data-act="planDraft" data-id="${p.id}">Add to drafts</button><button class="btn sm" data-act="planPaid" data-id="${p.id}">Mark paid now</button>`}
  <button class="link" data-act="planEditT" data-id="${p.id}">${ed?'Close':'Edit'}</button></div>
  ${ed?planForm(p,idx):''}</div>`}
function planForm(p,idx){const pre=idx==null?'planNew':'plans.'+idx,bind=k=>idx==null?`data-b="planNew.${k}"`:`data-cfg="plans.${idx}.${k}"`,v=k=>esc(p[k]==null?'':p[k]),id=k=>'pf-'+(idx==null?'new':idx)+'-'+k;
  return`<div class="form planf"><div class="g2"><label class="f">Name<input id="${id('name')}" type="text" ${bind('name')} value="${v('name')}" placeholder="Surface laptop"></label>
  <label class="f">Amount each month<input id="${id('amt')}" type="text" inputmode="decimal" ${bind('amt')} value="${v('amt')}" placeholder="113011.90/3"></label></div>
  <div class="g2"><label class="f">Charged to<select id="${id('acc')}" ${bind('acc')}>${opt('','Choose…',p.acc)}${accOpts(p.acc)}</select></label>
  <label class="f">Paid from a fund (optional)<select id="${id('fund')}" ${bind('fund')}>${opt('','No fund',p.fund)}${goalFunds().map(f=>opt(f.id,f.name,p.fund)).join('')}</select></label></div>
  <div class="g2"><label class="f">Category (optional)<select id="${id('cat')}" ${bind('cat')}>${catOpts(p.cat,['bill','expense'])}</select></label>
  <label class="f">Due day of the month<input id="${id('day')}" type="text" inputmode="numeric" ${bind('day')} value="${v('day')}" placeholder="15"></label></div>
  <div class="g2"><label class="f">Total payments (empty if ongoing)<input id="${id('total')}" type="text" inputmode="numeric" ${bind('total')} value="${v('total')}" placeholder="12"></label>
  <label class="f">Already paid before Moneta<input id="${id('paid0')}" type="text" inputmode="numeric" ${bind('paid0')} value="${v('paid0')}" placeholder="0"></label></div>
  <div class="g2"><label class="f">First payment month (optional)<input id="${id('start')}" type="month" ${bind('start')} value="${v('start')}"></label><span></span></div>
  <div class="row-btns">${idx==null?`<button class="btn pri" data-act="planCreate">Add payment</button><button class="btn" data-act="planNewT">Cancel</button>`:`<button class="btn sm danger" data-act="planDel" data-id="${p.id}">${ui.confirm==='plan'+p.id?'Confirm delete':'Delete'}</button>`}</div></div>`}
function plans(s){const P=C.plans.slice().sort((a,b)=>(+a.day||32)-(+b.day||32)),act=P.filter(p=>!planInfo(p,s.t).done),fin=P.filter(p=>planInfo(p,s.t).done);
  const tot=act.reduce((t,p)=>t+(+p.amt||0)*fxOf(curOf(p.acc)),0),todo=act.filter(p=>{const st=planInfo(p,s.t).st;return st!=='paid'}).reduce((t,p)=>t+(+p.amt||0)*fxOf(curOf(p.acc)),0),
    rem=act.reduce((t,p)=>{const i=planInfo(p,s.t);return t+(i.leftAmt||0)*fxOf(curOf(p.acc))},0);
  const byDay={};act.forEach(p=>{const k=+p.day||0;(byDay[k]=byDay[k]||[]).push(p)});
  return`<div class="strip"><div class="cell"><div class="l">Every month</div><div class="v">${N('pl-t',tot)}</div><div class="s">${act.length} payment${act.length===1?'':'s'}</div></div>
  <div class="cell"><div class="l">Still to pay this month</div><div class="v">${N('pl-d',todo)}</div><div class="s">${act.filter(p=>planInfo(p,s.t).st==='paid').length} already paid</div></div>
  <div class="cell"><div class="l">Left on installments</div><div class="v">${N('pl-r',rem)}</div><div class="s">Until every plan is finished</div></div></div>
  ${billsSec(s)}
  ${Object.keys(byDay).sort((a,b)=>a-b).map(k=>sec(+k?'Installments due on the '+k+ordSuf(+k):'Installments without a due day',`<span class="aside">${fmt(byDay[k].reduce((t,p)=>t+(+p.amt||0)*fxOf(curOf(p.acc)),0))}</span>`,byDay[k].map(p=>planCard(p,s)).join(''))).join('')||'<p class="muted">Nothing yet. Add your car payment and installments below.</p>'}
  ${ui.planNew?sec('New monthly payment','',planForm(ui.planNew,null)):`<p><button class="btn" data-act="planNewT">+ New monthly payment</button></p>`}
  ${fin.length?sec('Finished',`<span class="aside">${fin.length}</span>`,fin.map(p=>planCard(p,s)).join('')):''}`}
const ordSuf=n=>n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]||'th';
Object.assign(acts,{
  planNewT(){ui.planNew=ui.planNew?null:{name:'',amt:'',acc:'',fund:'',cat:'',day:'',total:'',paid0:''};render();setTimeout(()=>{const e=$('pf-new-name');if(e)e.focus()},30)},
  planEditT(d){ui.planEdit=ui.planEdit===d.id?'':d.id;render()},
  planCreate(){const n=ui.planNew;if(!(n.name||'').trim())return toast('Give it a name.');if(!acc(n.acc))return toast('Choose the account it is charged to.');const amt=r2(num(n.amt));if(!(amt>0))return toast('Type the monthly amount.');
    const p={id:uid(),name:n.name.trim(),amt,acc:n.acc,fund:n.fund||'',cat:n.cat||'',day:+n.day||'',total:+n.total||'',paid0:+n.paid0||0,start:n.start||''};C.plans.push(p);saveCfg();ui.planNew=null;const y=clone(p);
    record('New payment '+p.name,()=>{C.plans=C.plans.filter(x=>x.id!==y.id);saveCfg()},()=>{C.plans.push(clone(y));saveCfg()});render();toast(p.name+' added',true)},
  planDel(d){const p=plan(d.id);if(!p)return;if(ui.confirm!=='plan'+p.id){ui.confirm='plan'+p.id;return render()}ui.confirm='';const i=C.plans.indexOf(p),y=clone(p);C.plans.splice(i,1);saveCfg();ui.planEdit='';
    record('Delete '+p.name,()=>{C.plans.splice(i,0,clone(y));saveCfg()},()=>{C.plans=C.plans.filter(x=>x.id!==y.id);saveCfg()});render();toast(p.name+' deleted. Its past movements stay.',true)},
  planDraft(d){const p=plan(d.id),a=p&&acc(p.acc);if(!a)return toast('Choose the account in Edit first.');const i=planInfo(p),undo=snapDrafts(),dr=ensureDraft(a.id);dr.lines=dr.lines.filter(l=>l.n||num(l.amt)>0);
    dr.lines.push({n:planLineName(p,i),amt:i.amt,k:'out',c:p.cat||cuotasCat().id,f:p.fund||'',d:i.due,plan:p.id});saveDr();render();toastU(planLineName(p,i)+' added to '+a.name+' drafts',undo)},
  async planPaid(d){const p=plan(d.id),a=p&&acc(p.acc);if(!a)return toast('Choose the account in Edit first.');const i=planInfo(p);
    const x=buildTx(Object.assign(lineForm(a.id,{n:planLineName(p,i),amt:i.amt,k:'out',c:p.cat||cuotasCat().id,f:p.fund||'',d:today()<i.due?today():i.due})));if(typeof x==='string')return toast(p.name+': '+x+' Set it in Edit.');x.plan=p.id;x.id=uid();
    if(!await putTx(x))return;const y=clone(x);record('Paid '+p.name,()=>delTx(y.id),()=>putTx(clone(y)));render();toast(planLineName(p,i)+' recorded on '+a.name,true)}});

function nextPayday(p){const t=today(),d=pd(t);for(let k=0;k<3;k++){const x=payDate(d.getFullYear(),d.getMonth()+k,p);if(x>=t)return x}return t}

/* ---------- split a line: part from a fund, the rest another way ---------- */
let spBox=null;
function closeSplit(){if(spBox){spBox.remove();spBox=null}}
Object.assign(acts,{splitFit(d){const f=payFit(d.id),a=acc(d.id);if(!f||f.cut<0)return;const dr=ensureDraft(d.id),undo=snapDrafts(),i=f.cut,l=dr.lines[i],keep=f.idx.filter(k=>k<i);
    if(f.part>0){const rest=clone(l);rest.amt=f.rest;delete rest.amtf;l.amt=f.part;delete l.amtf;dr.lines.splice(i+1,0,rest);keep.push(i)}
    setSel('draft',d.id,keep.map(String));flash(d.id,f.part>0?[i,i+1]:keep);saveDr();render();
    toastU(f.part>0?`Split “${l.n||fmt(f.part+f.rest,a.cur)}”: ${fmt(f.part,a.cur)} is paid now, ${fmt(f.rest,a.cur)} stays in drafts`:'Kept only the lines '+f.who+' can pay',undo)}});
Object.assign(acts,{splitLine(d,btn){const dr=ensureDraft(d.id),i=+d.i,l=dr.lines[i],a=acc(d.id);if(!l)return;const tot=num(l.amt);if(!(tot>0))return toast('Type the amount first.');closeSplit();
  spBox=document.createElement('div');spBox.className='newfund splitbox';
  spBox.innerHTML=`<b style="font-size:13px">Split ${esc(fmt(tot,a.cur))}</b><label class="f">This part<input id="sp-amt" type="text" inputmode="decimal" placeholder="40000"></label><label class="f">Paid from<select id="sp-f">${fundOpts(l.f,'No fund').replace(/<option value="__new(fund|loan)">[^<]*<\/option>/g,'')}</select></label><span id="sp-rest">The rest stays on its own line, ready for a group or another fund</span><div class="row-btns"><button class="btn sm pri" id="sp-go">Split</button><button class="btn sm" id="sp-x">Cancel</button></div>`;
  document.body.appendChild(spBox);const r=btn.getBoundingClientRect();spBox.style.left=Math.round(Math.max(8,Math.min(r.right-290,innerWidth-300)))+'px';spBox.style.top=Math.round(Math.min(r.bottom+6,innerHeight-260))+'px';
  const inp=spBox.querySelector('#sp-amt'),rest=spBox.querySelector('#sp-rest');inp.focus();
  const upd=()=>{const v=num(inp.value);rest.textContent=v>0&&v<tot?'Rest: '+fmt(r2(tot-v),a.cur)+' on its own line':v>=tot?'The part must be less than the total':'The rest stays on its own line'};inp.addEventListener('input',upd);
  const go=()=>{const v=r2(num(inp.value));if(!(v>0&&v<tot))return upd();const f=spBox.querySelector('#sp-f').value;const undo=snapDrafts(),L=dr.lines,b=clone(L[i]);
    L[i].amt=v;delete L[i].amtf;L[i].f=f;b.amt=r2(tot-v);delete b.amtf;b.f='';L.splice(i+1,0,b);closeSplit();setSel('draft',d.id,[i,i+1]);flash(d.id,[i,i+1]);saveDr();render();
    toastU('Split into '+fmt(v,a.cur)+(f&&fund(f)?' from '+fund(f).name:'')+' and '+fmt(b.amt,a.cur),undo)};
  spBox.querySelector('#sp-go').onclick=go;spBox.querySelector('#sp-x').onclick=closeSplit;
  spBox.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();closeSplit()}else if(e.key==='Enter'){e.preventDefault();go()}});
  setTimeout(()=>document.addEventListener('mousedown',function h(e){if(spBox&&!spBox.contains(e.target)){closeSplit();document.removeEventListener('mousedown',h)}}),0)}});

/* ---------- card charges covered by a fund: pick the fund once ----------
   On a card, choosing a fund on a charge means that fund pays it. When the lines are
   posted Moneta also records the payment to the card from savings, taken from that fund,
   so there is no second fund to choose. Lines in a group that already has "Pay from" are left to the group. */
const fundSrc=()=>acc(C.settings.fundFrom)&&isSav(C.settings.fundFrom)?acc(C.settings.fundFrom):C.accounts.find(x=>isSav(x.id));
function fundPayFor(id,L){const a=acc(id),G=dGroups(id),out={};if(!isCard(a)||!feat('autopay'))return out;
  L.forEach(l=>{const g=G.find(g=>g.id===l.g);if(g&&(g.from||g.f))return;const f=fund(l.f);if(!f||isLoan(f))return;const v=-lineEff(l);if(v)out[f.id]=r2((out[f.id]||0)+v)});
  for(const k in out)if(!(out[k]>0))delete out[k];return out}
function fundPayNote(id){const a=acc(id);if(!isCard(a))return'';const dr=D.cards[id]||{},sel=selOn('draft',id)?new Set(selIdx()):null,L=(dr.lines||[]).filter((l,i)=>num(l.amt)>0&&(!sel||sel.has(i))),m=fundPayFor(id,L),ks=Object.keys(m);if(!ks.length)return'';const src=fundSrc();
  if(!src)return'<span class="muted small">Mark a savings account in Setup so funds can pay card charges.</span>';
  const list=ks.map(k=>`<b>${fmt(m[k],a.cur)}</b> from ${esc(fund(k).name)}`).join(', ');
  return dr.noFundPay?`<span class="fundnote muted small">Fund charges will be paid later with Record payment. <button class="link" data-act="fundPayToggle" data-id="${id}">Pay them when I post</button></span>`
    :`<span class="fundnote small">When you post, Moneta also pays the card ${list} out of ${esc(src.name)}. <button class="link" data-act="fundPayToggle" data-id="${id}">I'll pay later</button></span>`}
Object.assign(acts,{fundPayToggle(d){const dr=ensureDraft(d.id);dr.noFundPay=!dr.noFundPay;saveDr();render()}});

Object.assign(acts,{payOpenT(d){ui.payOpen=ui.payOpen||{};ui.payOpen[d.id]=!ui.payOpen[d.id];render()}});

/* ---------- live accounts widget: Moneta vs the bank, on every page ----------
   Shows the accounts you are working with (bank balance typed, lines drafted, or
   touched this session), most recently changed first. Click one to open its drafts. */
const accTouch={};function touchAcc(id){if(id&&acc(id))accTouch[id]=Date.now()}
let accwOpen=(()=>{try{return localStorage.getItem('accw')!=='0'}catch(e){return true}})(),accwAll=false;
function accLast(id){let t=accTouch[id]||0;if(!t)T.forEach(x=>{if((x.a===id||x.to===id)&&(x.ts||0)>t)t=x.ts||0});return t}
function accRows(){const bal=balances();return visAccs().map(a=>{const d=D.cards[a.id]||{},n=(d.lines||[]).filter(l=>num(l.amt)>0).length,has=d.target!==''&&d.target!=null,df=draftDiff(a.id,bal),exp=r2(bal[a.id]+effSum(a.id));
  return{a,n,has,df,exp,bank:has?num(d.target):null,last:accLast(a.id),active:has||n>0||!!accTouch[a.id]}}).sort((x,y)=>y.last-x.last)}
function updAccW(){if(!me||!loaded)return;let w=$('accw');if(!feat('widget')||ui.view==='setup'){if(w)w.remove();return}
  // with the Add panel open the widget sits under it, so it never covers the page; otherwise it floats bottom-right
  const dk0=document.body.classList.contains('desk-open')&&innerWidth>900&&$('deskCol'),rail=dk0||null;
  if(w&&((rail&&w.parentNode!==rail)||(!rail&&w.parentNode!==document.body))){w.remove();w=null}
  if(!w){w=document.createElement('div');w.id='accw';if(rail)rail.appendChild(w);else document.body.appendChild(w)}
  const R=accRows(),act=R.filter(r=>r.active),show=accwAll||!act.length?R:act,off=act.filter(r=>r.df!=null&&Math.abs(r.df)>=1).length;
  const dk=rail?' docked':'';if(!(rail?accwOpen:accwFloat)){w.className='accw min'+dk;w.innerHTML=`<button class="aw-pill" data-act="accwT" aria-label="Show accounts"><span class="dot ${off?'warn':act.some(r=>r.has)?'ok':''}"></span>Accounts${off?` · ${off} off`:''}</button>`;return}
  const row=(r,top)=>{const cu=r.a.cur,st=r.df==null?'':Math.abs(r.df)<1?'ok':'warn',v=isCard(r.a)?-r.exp:r.exp;
    return`<button class="aw-r${top?' top':''}" data-act="goDraft" data-id="${r.a.id}" title="Open ${esc(r.a.name)} in Drafts"><span class="dot ${st}"></span><span class="aw-n">${esc(r.a.name)}${r.n?`<i>${r.n}</i>`:''}</span>
    <span class="aw-v fig">${fmt(v,cu)}</span><span class="aw-b fig ${st}">${r.bank==null?'<em>no bank #</em>':st==='ok'?'✓ matches':(r.df>0?'+':'−')+fmt(Math.abs(r.df),cu).replace('−','')}</span>${top&&r.bank!=null?`<span class="aw-sub">bank ${fmt(r.bank,cu)}${isCard(r.a)?' owed':''}</span>`:''}</button>`};
  w.className='accw'+dk;w.innerHTML=`<div class="aw-h"><b>Accounts</b><span class="muted">${off?off+' off':act.some(r=>r.has)?'all match':'live'}</span><button class="link" data-act="accwAll">${accwAll?'Working set':'All'}</button><button class="aw-x" data-act="accwT" aria-label="Minimize">–</button></div>
  <div class="aw-cols"><span></span><span>Moneta</span><span>vs bank</span></div>
  <div class="aw-list">${show.slice(0,accwAll?40:8).map((r,i)=>row(r,i===0)).join('')}</div>`}
let accwFloat=false;
Object.assign(acts,{accwT(){const w=$('accw');if(w&&!w.classList.contains('docked')){accwFloat=!accwFloat;return updAccW()}accwOpen=!accwOpen;try{localStorage.setItem('accw',accwOpen?'1':'0')}catch(e){}updAccW()},accwAll(){accwAll=!accwAll;updAccW()}});
/* keep page content scrollable above the floating widget so it never hides buttons */
function padForAccW(){const w=$('accw'),fl=w&&w.parentNode===document.body;document.body.style.paddingBottom=fl?(w.offsetHeight+28)+'px':''}
{const _p=paint;paint=function(){_p.apply(this,arguments);try{updAccW();padForAccW()}catch(e){}}}
{const _a=acts.accwT,_b=acts.accwAll;acts.accwT=function(){_a.apply(this,arguments);padForAccW()};acts.accwAll=function(){_b.apply(this,arguments);padForAccW()}}

Object.assign(acts,{selGroup(d){const L=(D.cards[d.id]||{}).lines||[],idx=L.map((_,i)=>i).filter(i=>groupOf(d.id,L[i])===(d.g||'')).map(String);if(!idx.length)return;
  const cur=selKey('draft',d.id)?ui.sel.keys.map(String):[],all=idx.every(k=>cur.includes(k));setSel('draft',d.id,all?cur.filter(k=>!idx.includes(k)):[...cur,...idx]);if(!ui.sel.keys.length)clearSel();render()}});
{const _u=paint;paint=function(){_u.apply(this,arguments);document.querySelectorAll('input.gsel[data-mixed]').forEach(x=>x.indeterminate=true)}}

/* a movement recorded as it happens (Add panel) also moves the bank balance typed in Drafts,
   so an account that matched keeps matching. Posting draft lines does not do this: those lines
   are already in the bank figure. */
function shiftTargets(x){if(!feat('bankshift'))return[];const out=[],t=(id,v)=>{const c=D.cards[id],a=acc(id);if(!a||!c||c.target===''||c.target==null||!isFinite(num(c.target))||!v)return;c.target=r2(num(c.target)+(isCard(a)?-v:v));delete c.targetf;out.push(a.name)};
  if(x.t==='expense')t(x.a,-x.amt);else if(x.t==='income')t(x.a,x.amt);else if(x.t==='transfer'){t(x.a,-x.amt);t(x.to,x.toAmt!=null?x.toAmt:x.amt)}
  if(out.length)saveDr();return out}

/* search: words match notes, category, account and fund names; numbers match amounts.
   "120000" or "120,000" finds that amount (also partial digits like "1200"),
   ">50000" / "<5000" compare, "1000-5000" is a range. Several terms must all match. */
function txMatch(x,q){const amts=[x.amt,x.toAmt,x.base].filter(v=>v!=null&&isFinite(v)).map(v=>Math.abs(+v));
  const text=[x.n,(cat(x.c)||{}).name,(acc(x.a)||{}).name,(acc(x.to)||{}).name,(fund(x.f)||{}).name,(fund(x.ff)||{}).name].filter(Boolean).join(' ').toLowerCase();
  const nv=t=>parseFloat(t.replace(/[₡$,\s]/g,''));
  return q.trim().split(/\s+/).every(t=>{let m;
    if((m=/^([<>]=?)\s*([₡$]?[\d.,]+)$/.exec(t))){const v=nv(m[2]);return amts.some(a=>m[1]==='>'?a>v:m[1]==='>='?a>=v:m[1]==='<'?a<v:a<=v)}
    if((m=/^([₡$]?[\d.,]+)\s*(?:-|–|\.\.)\s*([₡$]?[\d.,]+)$/.exec(t))){const lo=nv(m[1]),hi=nv(m[2]);return amts.some(a=>a>=Math.min(lo,hi)&&a<=Math.max(lo,hi))}
    if(/^[₡$]?[\d][\d.,]*$/.test(t)){const v=nv(t),dig=t.replace(/[^\d.]/g,'');return amts.some(a=>Math.abs(a-v)<0.005||String(r2(a)).includes(dig))||text.includes(t)}
    return text.includes(t)})}

/* ---------- fund history: what went in, what came out, month by month ---------- */
function fundFlow(f){const R=[];T.forEach(x=>{let d=0;if(x.t==='fund'){if(x.f===f.id)d=x.amt;else if(x.ff===f.id)d=-x.amt;else return}else if(x.f===f.id)d=fundDelta(x);else return;if(d)R.push({x,d:r2(d)})});return R.sort((a,b)=>a.x.d<b.x.d?-1:a.x.d>b.x.d?1:0)}
function fundHistory(f){const R=fundFlow(f),open=+f.open||0,y=today().slice(0,4),mon={};
  R.forEach(r=>{const k=r.x.d.slice(0,7),m=mon[k]=mon[k]||{in:0,out:0};if(r.d>0)m.in+=r.d;else m.out-=r.d});
  const start=String(C.settings.start||(R[0]||{x:{d:today()}}).x.d).slice(0,7),keys=[];for(let k=start;k<=today().slice(0,7)&&keys.length<36;k=ymAdd(k,1))keys.push(k);
  let bal=open,peak={v:open,k:start};const rows=keys.map(k=>{const m=mon[k]||{in:0,out:0};bal=r2(bal+m.in-m.out);if(bal>peak.v)peak={v:bal,k};return{k,in:r2(m.in),out:r2(m.out),bal}});
  const yIn=r2(rows.filter(r=>r.k.startsWith(y)).reduce((t,r)=>t+r.in,0)),yOut=r2(rows.filter(r=>r.k.startsWith(y)).reduce((t,r)=>t+r.out,0)),allIn=r2(rows.reduce((t,r)=>t+r.in,0)),allOut=r2(rows.reduce((t,r)=>t+r.out,0));
  const mx=Math.max(1,...rows.map(r=>Math.max(r.in,r.out)));
  const big=R.filter(r=>r.d<0).sort((a,b)=>a.d-b.d).slice(0,5);
  return`<div class="fhist"><div class="strip fh-strip"><div class="cell"><div class="l">Put in ${y}</div><div class="v sm">${fmt(yIn)}</div></div><div class="cell"><div class="l">Taken out ${y}</div><div class="v sm">${fmt(yOut)}</div></div>
  <div class="cell"><div class="l">Net ${y}</div><div class="v sm ${yIn-yOut<0?'neg':''}">${fmt(r2(yIn-yOut))}</div></div><div class="cell"><div class="l">Highest</div><div class="v sm">${fmt(peak.v)}</div><div class="s">${ymName(peak.k)}</div></div></div>
  <p class="muted small" style="margin:6px 0 10px">Started at ${fmt(open)}${open?' (before Moneta)':''} · all time put in ${fmt(allIn)}, taken out ${fmt(allOut)}, now ${fmt(r2(open+allIn-allOut))}.</p>
  <div class="fh-rows"><div class="fh-r th"><span>Month</span><span>In</span><span>Out</span><span class="r">End of month</span></div>${rows.slice().reverse().map(r=>`<div class="fh-r"><span>${ymName(r.k).replace(/ \d{4}$/,r.k.startsWith(y)?'':' '+r.k.slice(0,4))}</span>
  <span class="fh-b"><i class="in" style="width:${(r.in/mx*100).toFixed(1)}%"></i><em>${r.in?fmt(r.in):''}</em></span><span class="fh-b"><i class="out" style="width:${(r.out/mx*100).toFixed(1)}%"></i><em>${r.out?fmt(r.out):''}</em></span><span class="r fig">${fmt(r.bal)}</span></div>`).join('')}</div>
  ${big.length?`<p class="small" style="margin:12px 0 4px"><b>Biggest withdrawals</b></p>${big.map(r=>`<div class="fh-w"><span class="muted">${nice(r.x.d)}</span><span>${esc(r.x.n||(cat(r.x.c)||{}).name||'')}</span><b class="fig neg">${fmt(r.d)}</b></div>`).join('')}`:''}</div>`}
Object.assign(acts,{fundHist(d){ui.fundHist=ui.fundHist===d.id?'':d.id;render()}});

/* in / out filter: with an account picked, a transfer into it counts as in and out of it as out;
   with a fund picked, it follows the fund (money into the fund vs taken from it) */
function txDir(x,f){const d=f.dir||'';if(!d)return true;{const V=txView(x,f);if(d==='pay')return V.k==='pay';if(d==='tr')return V.k==='move'||V.k==='fund';if(d==='in')return V.e>0;if(d==='out')return V.e<0||V.covered}const pay=x.t==='transfer'&&isCard(acc(x.to))&&!isCard(acc(x.a));
  if(d==='tr')return(x.t==='transfer'&&!pay)||x.t==='fund';
  if(pay&&!(f.c&&f.c.startsWith('fund:'))){if(f.a===x.to)return d==='in';return d==='out'}
  const fs=f.c&&f.c.startsWith('fund:')?f.c.slice(5):null;let v;
  if(fs){v=x.t==='fund'?(x.f===fs?1:-1):x.f!==fs?0:x.t==='expense'?-1:x.t==='income'?1:fundDelta(x)}
  else if(x.t==='expense')v=-1;else if(x.t==='income')v=1;else if(x.t==='adjust')v=x.amt;
  else if(x.t==='transfer'){if(!f.a)return false;v=x.to===f.a?1:x.a===f.a?-1:0}else return false;
  return d==='in'?v>0:v<0}

/* ---------- one way to show every movement ----------
   k: spend | income | pay (card payment) | move (between my accounts) | fund | adjust
   e: what it did to what you are looking at, in the main currency:
      a fund picked -> effect on that fund; an account picked -> effect on that account;
      nothing picked -> spending is out, income is in, card payments and transfers are neither
      (the spending already counted when the card was charged). */
function txView(x,f){f=f||{};const ta=acc(x.to),fa=acc(x.a),pay=x.t==='transfer'&&isCard(ta)&&!isCard(fa);
  const k=x.t==='expense'?'spend':x.t==='income'?'income':x.t==='fund'?'fund':x.t==='adjust'?'adjust':pay?'pay':'move';
  const lbl={spend:'Spend',income:'Income',pay:'Card payment',move:'Transfer',fund:'Fund move',adjust:'Correction'}[k];
  const fs=f.c&&String(f.c).startsWith('fund:')?f.c.slice(5):null,cur=x.t==='fund'?C.settings.base:curOf(x.a);let e=0,amt=x.amt,cu=cur,covered=false,note='';
  if(fs){if(x.t==='fund')e=x.f===fs?x.amt:-x.amt;else if(x.f===fs){e=fundDelta(x);if(!e&&x.t==='expense')e=-x.base}amt=Math.abs(e)||x.amt;cu=C.settings.base}
  else if(f.a){const A=acc(f.a);if(x.t==='expense'&&x.a===f.a)e=-x.base;else if((x.t==='income'||x.t==='adjust')&&x.a===f.a)e=x.base;else if(x.t==='transfer'){if(x.a===f.a)e=-x.base;else if(x.to===f.a)e=x.base}
    if(isCard(A)&&pay&&x.to===f.a)note='paid off';amt=x.t==='transfer'&&x.to===f.a&&x.toAmt!=null?x.toAmt:x.amt;cu=curOf(f.a)}
  else{/* overall = money leaving your accounts: card charges are paid by the card payment, so the payment is the money out */
    if(k==='spend')e=-x.base;else if(k==='income')e=x.base;else if(k==='adjust')e=x.base;else if(k==='pay')note='settles '+(ta?ta.name:'the card')
    if(k==='move'&&x.f&&fund(x.f))note='to savings · '+fund(x.f).name}
  const sign=covered?(k==='spend'?'−':''):e<0?'−':e>0?'+':'',neutral=!e&&!covered;
  return{k,lbl,e:r2(e),covered,note,txt:(neutral&&k!=='adjust'?(k==='pay'?'↘ ':'↔ '):sign)+fmt(Math.abs(amt),cu).replace('−',''),cls:covered?'muted':e>0?'pos':e<0?'negv':'muted'}}

/* ---------- Home: plan for this quincena, advice, and what the last ones teach ---------- */
const isInterest=x=>{const c=cat(x.c);return!!(c&&c.kind==='income'&&/^inter/i.test(c.name))};
function rangeSum(r){const o={inc:0,interest:0,spend:0,fromFunds:0,bills:0,cat:{},big:[],toSav:0,fin:0,fout:0,days:0,spendDays:new Set()};
  const last=r.end<today()?r.end:today();o.days=Math.max(0,dayDiff(r.start,last)+1);
  T.forEach(x=>{if(!inR(x,r))return;const c=cat(x.c);
    if(x.t==='income'){if(isInterest(x))o.interest+=x.base;else if(!(fund(x.f)&&isLoan(fund(x.f))))o.inc+=x.base}
    else if(x.t==='expense'){if(fund(x.f)&&isLoan(fund(x.f)))return;if(x.f)o.fromFunds+=x.base;else if(x.plan||(c&&c.kind==='bill'))o.bills+=x.base;else{o.spend+=x.base;o.cat[x.c||'']=(o.cat[x.c||'']||0)+x.base;o.big.push(x)}if(!x.plan&&(!c||c.kind!=='bill'))o.spendDays.add(x.d)}
    else if(x.t==='transfer'&&!(acc(x.a)||{}).savings&&(acc(x.to)||{}).savings&&!isCard(acc(x.to)))o.toSav+=x.base;
    if(x.t!=='fund'&&x.f&&fund(x.f)&&!isLoan(fund(x.f))){const d=x.t==='expense'&&!fundDelta(x)?-x.base:fundDelta(x);if(d>0)o.fin+=d;else o.fout-=d}});
  o.big=o.big.sort((p,q)=>q.base-p.base).slice(0,3);for(const k of['inc','interest','spend','fromFunds','bills','toSav','fin','fout'])o[k]=r2(o[k]);return o}
function prevPeriods(n){const L=[];let p=periodOf(today());for(let i=0;i<n;i++){p=periodOf(addDays(p.start,-1));L.push(p)}return L}
const perPay=()=>payFactor();
function homePlan(s,flagRows,F){const t=today(),P0=periodOf(t),P1=periodOf(addDays(P0.start,-1)),M0=monthOf(t),M1=monthOf(addDays(M0.start,-1)),next=monthOf(addDays(M0.end,1));
  const daysLeft=Math.max(1,dayDiff(t,P0.end)+1),f=perPay(),exp=C.cats.filter(c=>c.kind==='expense'),bills=C.cats.filter(c=>c.kind==='bill'&&+c.budget>0);
  const varBudget=r2(exp.reduce((a,c)=>a+(+c.budget||0),0)*f),billMonth=r2(bills.reduce((a,c)=>a+(+c.budget||0),0));
  /* money already spoken for in this quincena */
  const owed=r2(s.owed+s.drafted),plansDue=(feat('monthly')?C.plans:[]).map(p=>({p,i:planInfo(p,t)})).filter(o=>!o.i.done&&o.i.st!=='paid'&&o.i.st!=='drafted'&&o.i.due>=t&&o.i.due<=P0.end).map(o=>({name:o.p.name+(o.i.total?' ('+o.i.next+'/'+o.i.total+')':''),amt:r2(o.i.amt*fxOf(curOf(o.p.acc))),due:o.i.due,fromFund:!!o.p.fund}));
  const plansCash=r2(plansDue.filter(o=>!o.fromFund).reduce((a,o)=>a+o.amt,0)),sv=savePlan(s),saveTot=feat('funds')?r2(sv.tot||0):0;
  const monthStarts=next.start<=P0.end,paidNow=new Set(T.filter(x=>x.t==='expense'&&inR(x,M0)).map(x=>x.c));
  /* bills: you pay them on paydays, so a bill belongs to the quincena that contains the day you usually pay it,
     and it is done if you already paid it since this payday. Bills paid from a fund, bills that match a monthly payment,
     and bills with no recent history (usually charged to a card) are left out. */
  const fromFundBill=c=>{const L=T.filter(x=>x.t==='expense'&&x.c===c.id).sort((p,q)=>p.d<q.d?1:-1).slice(0,3);return L.length&&L.filter(x=>x.f).length>=Math.ceil(L.length/2)};
  const isPlanBill=c=>C.plans.some(p=>Math.abs((+p.amt||0)-(+c.budget||0))<=(+c.budget||0)*0.05);
  const typDay=c=>{if(+c.due)return +c.due;const since=addDays(t,-125),ds=T.filter(x=>x.t==='expense'&&x.c===c.id&&x.d>=since).map(x=>+x.d.slice(8,10)).sort((p,q)=>p-q);return ds.length>=2?ds[Math.floor(ds.length/2)]:0};
  const occ=(d,m)=>iso(new Date(+m.slice(0,4),+m.slice(5,7)-1,Math.min(d,new Date(+m.slice(0,4),+m.slice(5,7),0).getDate())));
  const paidSince=c=>T.some(x=>x.t==='expense'&&x.c===c.id&&x.d>=addDays(P0.start,-3)&&x.d<=t);
  const dueBills=bills.filter(c=>!fromFundBill(c)&&!isPlanBill(c)).map(c=>({c,d:typDay(c)})).filter(o=>o.d&&[M0.start,next.start].some(m=>{const x=occ(o.d,m);return x>=P0.start&&x<=P0.end})&&!paidSince(o.c));
  const billsLeft=r2(dueBills.reduce((a,o)=>a+(+o.c.budget||0),0)),billsDone=bills.filter(c=>paidSince(c)).map(c=>c.name);
  const free=r2(s.avail-owed-plansCash-saveTot-billsLeft),perDay=r2(free/daysLeft);
  const row=(l,v,note,cls)=>`<div class="pl-row ${cls||''}"><span>${l}${note?`<small>${note}</small>`:''}</span><b class="fig">${v}</b></div>`;
  const plan=`<div class="hp-plan">${row('In your everyday accounts',fmt(s.avail),C.accounts.filter(a=>!isCard(a)&&!a.savings&&!a.hidden).map(a=>a.name).slice(0,3).join(', ')+' today')}
    ${owed>=1?row('Cards still owed','−'+fmt(owed),visAccs().filter(isCard).filter(a=>-s.bal[a.id]+draftSum(a.id)>0.5).map(a=>esc(a.name)+' '+fmt(-s.bal[a.id]+draftSum(a.id),a.cur)).join(' · ')):''}
    ${plansDue.map(o=>row(esc(o.name),o.fromFund?'from fund':'−'+fmt(o.amt),'due '+nice(o.due),o.fromFund?'muted':'')).join('')}
    ${billsLeft>=1?row('Bills still to pay','−'+fmt(billsLeft),dueBills.map(o=>esc(o.c.name)+' ~'+o.d).join(', ')+' (the day you usually pay)'):''}${billsDone.length?row('Bills already paid this '+esc(PW()),'✓',billsDone.map(esc).join(', '),'muted'):''}
    ${saveTot>=1?row('Savings plan for this payday','−'+fmt(saveTot),sv.planned.map(x=>esc(x.name)).join(', ')):''}
    ${row('Free to spend until '+nice(P0.end),fmt(free),fmt(Math.max(0,perDay))+' a day for '+daysLeft+' day'+(daysLeft===1?'':'s'),'tot '+(free<0?'neg':''))}</div>`;
  /* advice */
  const A=[],add=(lv,html)=>A.push({lv,html});const P=paydays(),gap=P.length===2?Math.abs(P[1]-P[0]):15;
  if(P.length===2&&(gap<10||gap>20))add('bad',`Your paydays are set to the <b>${P.join(' and ')}</b>, only ${gap} days apart, so every ${PW()} here is cut wrong. If you are paid around the 15th and the 29th, set Paydays to <b>15, 29</b> in Setup.`);
  {const incM=r2(C.cats.filter(c=>c.kind==='income'&&+c.budget>0).reduce((a,c)=>a+(+c.budget||0),0)),billM=r2(bills.filter(c=>!fromFundBill(c)&&!isPlanBill(c)).reduce((a,c)=>a+(+c.budget||0),0)),
    cuoM=r2((feat('monthly')?C.plans:[]).filter(p=>!p.fund&&!planInfo(p,t).done).reduce((a,p)=>a+(+p.amt||0)*fxOf(curOf(p.acc)),0)),savM=feat('funds')?r2(goalFunds().reduce((a,x)=>a+(+x.monthly||0),0)):0,varM=r2(exp.reduce((a,c)=>a+(+c.budget||0),0)),left=r2(incM-billM-cuoM-savM-varM);
    if(incM)add(left<0?'bad':left<incM*0.03?'warn':'',`Your monthly plan: income ${fmt(incM)} − bills ${fmt(billM)}${cuoM?' − cuotas '+fmt(cuoM):''}${savM?' − savings plan '+fmt(savM):''} − everyday budgets ${fmt(varM)} = <b>${left<0?'short '+fmt(-left):fmt(left)+' to spare'}</b>.${left<0?' Lower a budget or a fund\'s monthly plan in Setup so the month fits.':''}`)}
  if(free<0)add('bad',`This ${PW()} is short by <b>${fmt(-free)}</b> once cards, payments and savings are covered. Move part of the savings plan or use a fund before spending more.`);
  else if(free<varBudget)add('warn',`Your budgets allow ${fmt(varBudget)} of everyday spending this ${PW()}, but after commitments you have <b>${fmt(free)}</b>. Aim for about <b>${fmt(perDay)} a day</b>.`);
  else add('ok',`After cards, payments and savings you have <b>${fmt(free)}</b> until ${nice(P0.end)}: about <b>${fmt(perDay)} a day</b>${free>varBudget*1.2?` and ${fmt(r2(free-varBudget))} more than your budgets need. Consider sending the extra to a fund`:''}.`);
  const L1=rangeSum(P1),hist=prevPeriods(5).slice(1).map(rangeSum),avgSpend=hist.length?r2(hist.reduce((a,o)=>a+o.spend,0)/hist.length):0;
  exp.filter(c=>+c.budget>0).map(c=>({c,u:L1.cat[c.id]||0,b:r2(+c.budget*f)})).filter(o=>o.u>o.b*1.1&&o.u-o.b>=5000).sort((p,q)=>(q.u-q.b)-(p.u-p.b)).slice(0,3)
    .forEach(o=>add('warn',`<b>${esc(o.c.name)}</b> went ${fmt(r2(o.u-o.b))} over last ${PW()} (${fmt(o.u)} of ${fmt(o.b)}). Keeping it to ${fmt(o.b)} this time means about ${fmt(r2(o.b/Math.max(1,dayDiff(P0.start,P0.end)+1)))} a day.`));
  if(avgSpend>0&&L1.spend>avgSpend*1.15)add('warn',`Last ${PW()} you spent <b>${fmt(L1.spend)}</b>, ${Math.round((L1.spend/avgSpend-1)*100)}% more than your usual ${fmt(avgSpend)}.`);
  else if(avgSpend>0&&L1.spend<avgSpend*0.85)add('ok',`Last ${PW()} you spent ${fmt(L1.spend)}, ${Math.round((1-L1.spend/avgSpend)*100)}% less than your usual ${fmt(avgSpend)}. Nice.`);
  const oth=(L1.cat['']||0)+(L1.cat[(C.cats.find(c=>/^other/i.test(c.name))||{}).id]||0);if(L1.spend>0&&oth/L1.spend>0.25)add('',`${fmt(r2(oth))} (${Math.round(oth/L1.spend*100)}%) of last ${PW()} went to Other or no category. Giving those a real category makes the budgets and this advice sharper.`);
  const months3=[1,2,3].map(k=>monthOf(iso(new Date(pd(M0.start).getFullYear(),pd(M0.start).getMonth()-k,1))));
  exp.filter(c=>+c.budget>=10000).filter(c=>months3.every(m=>T.filter(x=>x.t==='expense'&&!x.f&&x.c===c.id&&inR(x,m)).reduce((a,x)=>a+x.base,0)<+c.budget*0.4)).slice(0,2)
    .forEach(c=>add('',`<b>${esc(c.name)}</b> has used under 40% of its ${fmt(+c.budget)} budget for three months. Lowering it would free money for funds.`));
  const fb=fundBals(),FU=feat('funds'),inNext=next.start<=P0.end||M0.start.slice(5,7)==='12',dec=(inNext?next:M0).start.slice(5,7)==='12';
  if(dec){const nv=FU&&goalFunds().find(x=>/navid|christ/i.test(x.name));if(nv){const v=fb[nv.id]||0,g=+nv.goal||0;add(v<g*0.5?'warn':'',`December is here: the <b>${esc(nv.name)}</b> fund has ${fmt(v)}${g?' of its '+fmt(g)+' goal':''}. Decide what gifts and outings it has to cover before the month starts.`)}
    const sal=C.cats.find(c=>c.kind==='income'&&+c.budget>0);if(C.settings.base==='CRC')add('',`Aguinaldo is due by December 20${sal?`, roughly one month of salary (around ${fmt(+sal.budget)})`:''}. Decide now how it splits between funds and spending so it does not disappear.`)}
  (feat('monthly')?C.plans:[]).map(p=>({p,i:planInfo(p,t)})).filter(o=>o.i.total&&o.i.left===1).forEach(o=>add('ok',`<b>${esc(o.p.name)}</b> has its last payment next (${o.i.total}/${o.i.total}). After that, ${fmt(o.i.amt,curOf(o.p.acc))} a month is free: point it at a fund.`));
  (FU?goalFunds():[]).map(x=>{const r=fundFlow(x).filter(z=>inR(z.x,M0)||inR(z.x,months3[0]));const i=r.filter(z=>z.d>0).reduce((a,z)=>a+z.d,0),o=-r.filter(z=>z.d<0).reduce((a,z)=>a+z.d,0);return{x,i,o}}).filter(z=>z.o>z.i+50000).sort((p,q)=>(q.o-q.i)-(p.o-p.i)).slice(0,2)
    .forEach(z=>add('',`<b>${esc(z.x.name)}</b> paid out ${fmt(r2(z.o))} and got ${fmt(r2(z.i))} over the last two months, so it is shrinking. It has ${fmt(fb[z.x.id]||0)} left.`));
  if(FU&&Math.abs(s.drift)>=1)add('warn',`Funds and savings are ${fmt(Math.abs(s.drift))} apart${fxRows().some(r=>Math.abs(r.diff)>=1)?' — mostly the exchange-rate change on your dollar savings, which you can record on the Funds tab':''}.`);
  const ord={bad:0,warn:1,'':2,ok:3},adv=A.slice().sort((p,q)=>ord[p.lv]-ord[q.lv]).slice(0,ui.advAll?99:6).map(a=>`<div class="adv ${a.lv}"><span class="dot ${a.lv==='bad'?'warn':a.lv}"></span><p>${a.html}</p></div>`).join('');
  /* summaries */
  const card=(title,r,o,cmp,cmpLbl)=>{if(!o.inc&&!o.spend&&!o.bills&&!o.fin&&!o.fromFunds)return'';const bud=r2(exp.reduce((a,c)=>a+(+c.budget||0),0)*(dayDiff(r.start,r.end)>20?1:f)),bl=r2(bills.reduce((a,c)=>a+(+c.budget||0),0)*(dayDiff(r.start,r.end)>20?1:f)),top=Object.entries(o.cat).map(([k,v])=>({c:cat(k),v})).sort((p,q)=>q.v-p.v).slice(0,5),mx=Math.max(1,...top.map(z=>z.v));
    const nsd=Math.max(0,o.days-o.spendDays.size),dv=cmp&&cmp.spend?Math.round((o.spend/cmp.spend-1)*100):null;
    return`<div class="hsum"><div class="hs-h"><b>${title}</b><span class="muted small">${nice(r.start)} – ${nice(r.end)}${r.end>t?' · so far':''}</span></div>
    <div class="hs-k"><div><small>Income</small><b class="fig pos">${fmt(Math.round(o.inc))}</b></div><div><small>Everyday spending</small><b class="fig">${fmt(Math.round(o.spend))}</b><em class="${bud&&o.spend>bud?'neg':'pos'}">${bud?Math.round(o.spend/bud*100)+'% of '+fmt(Math.round(bud)):''}${dv!=null?' · '+(dv>0?'+':'')+dv+'% vs '+cmpLbl:''}</em></div><div><small>Bills and cuotas</small><b class="fig">${fmt(Math.round(o.bills))}</b></div><div><small>${feat('funds')?'Saved into funds':'Moved to savings'}</small><b class="fig">${fmt(Math.round(feat('funds')?o.fin:o.toSav))}</b></div></div>
    <div class="hs-bars">${top.map(z=>`<div><span>${esc(z.c?z.c.name:'No category')}</span><i style="width:${(z.v/mx*100).toFixed(1)}%"></i><b class="fig">${fmt(Math.round(z.v))}</b></div>`).join('')||'<p class="muted small">No spending recorded.</p>'}</div>
    <p class="small muted" style="margin:8px 0 0">${feat('funds')?'Paid from funds '+fmt(Math.round(o.fromFunds))+' · ':''}${o.interest?`interest ${fmt(Math.round(o.interest))} · `:''}${nsd} no-spend day${nsd===1?'':'s'}${o.big.length?` · biggest: ${o.big.map(x=>esc(x.n||(cat(x.c)||{}).name||'')+' '+fmt(Math.round(x.base))).join(', ')}`:''}</p></div>`};
  const mPrev=monthOf(addDays(M0.start,-1));
  return`<div class="grid2 hp">${sec('This '+esc(PW()),`<span class="aside">${nice(P0.start)} – ${nice(P0.end)}</span>`,plan)}${sec('Needs attention',`<span class="aside">${(F||[]).filter(f=>f.lv==='bad'||f.lv==='warn').length?(F||[]).filter(f=>f.lv==='bad'||f.lv==='warn').length+' to resolve · ':''}tips for this ${esc(PW())}${dec?' and December':''}</span>`,`${flagRows?`<div class="todo">${flagRows}</div>`:''}<div class="advs">${adv}</div>${A.length>6?`<button class="link" style="margin-top:10px" data-act="advAll">${ui.advAll?'Show less':'Show all '+A.length}</button>`:''}`)}</div>
  <div class="grid2 hp">${card('Last '+esc(PW()),P1,L1,hist[0],'the one before')}${card(ymName(M0.start.slice(0,7)).replace(/ \d{4}$/,''),M0,rangeSum(M0),rangeSum(mPrev),ymName(mPrev.start.slice(0,7)).replace(/ \d{4}$/,''))}</div>`}

Object.assign(acts,{advAll(){ui.advAll=!ui.advAll;render()}});

// a bill category that a Monthly payment already tracks (car payment, installments) is shown there, not twice
function planCat(c){return feat('monthly')&&(C.plans||[]).some(p=>p.cat===c.id)}
function cuotasCat(){let c=C.cats.find(c=>c.kind==='bill'&&/^cuota|installment/i.test(c.name));if(!c){c={id:'cuotas',name:'Cuotas (installments)',kind:'bill',budget:''};C.cats.push(c);saveCfg()}return c}

function emptyState(title,text,go){return`<section class="sec empty"><h2>${esc(title)}</h2><p class="muted">${text}</p>${go?`<button class="btn pri" data-act="setGo" data-v="${go}">Open Settings</button>`:''}</section>`}
Object.assign(acts,{setGo(d){ui.setTab=d.v;acts.go({v:'setup'})}});
{const _p=paint;paint=function(){_p.apply(this,arguments);if(ui.scrollTo){const e=$(ui.scrollTo+'-sec');ui.scrollTo=null;if(e)setTimeout(()=>e.scrollIntoView({behavior:'smooth',block:'start'}),60)}}}

/* settings actions */
Object.assign(acts,{
  setTab(d){ui.setTab=d.v;ui.confirm='';render();window.scrollTo(0,0)},
  preset(d){const was=clone(C.settings.features||PRESETS.full);C.settings.features=clone(PRESETS[d.v]);delete C.settings.fresh;saveCfg();record('Use '+PRESET_INFO[d.v][0],()=>{C.settings.features=was;saveCfg();refreshTabs()},()=>{C.settings.features=clone(PRESETS[d.v]);saveCfg();refreshTabs()});refreshTabs();render();toast(d.v==='full'?'Everything is on.':PRESET_INFO[d.v][0]+' is on. Hidden tools keep their data; switch them back on any time.',true)},
  accent(d){C.settings.accent=d.v;saveCfg();applyLook();render()}});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset)return;
  if(el.dataset.feat){if(!C.settings.features)C.settings.features=Object.fromEntries(FEATURES.map(f=>[f[0],1]));const k=el.dataset.feat,v=el.checked?1:0;C.settings.features[k]=v;
    if(v&&(k==='loans'||k==='autopay'))C.settings.features.funds=1;if(v&&k==='widget')C.settings.features.payday=1;delete C.settings.fresh;saveCfg();refreshTabs();render();return}
  if(el.dataset.sched){const k=el.value;C.settings.paySched=k;if(k==='monthly'&&paydays().length!==1)C.settings.paydays=[paydays()[paydays().length-1]||30];if(k==='twice'&&paydays().length<2)C.settings.paydays=[15,30];if((k==='biweekly'||k==='weekly')&&!C.settings.payAnchor)C.settings.payAnchor=lastPayGuess();saveCfg();render()}
  if(el.dataset.cfg==='settings.theme'||el.dataset.cfg==='settings.density')applyLook();
  if(el.dataset.cfg==='settings.viewMode'){ui.mode=el.value==='month'?'month':'period';ui.off=0}});
function lastPayGuess(){const sal=T.filter(x=>x.t==='income'&&x.d<=today()).sort((a,b)=>a.d<b.d?1:-1)[0];return sal?sal.d:today()}

/* bills for this month, with what is paid (moved here from Home) */
function billsSec(s){const m=monthOf(s.t),paid={};T.forEach(x=>{if(x.t==='expense'&&inR(x,m)&&x.c)paid[x.c]=(paid[x.c]||0)+x.base});
  const B=C.cats.filter(c=>c.kind==='bill'&&!planCat(c)&&(+c.budget>0||paid[c.id])).sort((a,b)=>(+a.due||32)-(+b.due||32));if(!B.length)return sec('Bills','',`<p class="muted">Add bills and subscriptions in <button class="link" data-act="setGo" data-v="budgets">Settings → Categories</button> to track them here.</p>`);
  const tot=B.reduce((a,c)=>a+(+c.budget||0),0),done=B.reduce((a,c)=>a+(paid[c.id]||0),0);
  return sec('Bills in '+ymName(m.start.slice(0,7)).replace(/ \d{4}$/,''),`<span class="aside">${fmt(Math.round(done))} paid of ${fmt(Math.round(tot))}</span>`,B.map(c=>{const p=paid[c.id];return`<div class="row bill${p?' done':''}"><span class="box">${p?'✓':''}</span><div><div class="t">${esc(c.name)}</div><div class="m">${c.due?'due day '+esc(c.due):'no due day'}${p?' · paid '+fmt(Math.round(p)):''}</div></div><span class="lead"></span><div class="v">${fmt(+c.budget||0)}</div>${p?'':`<button class="btn sm" data-act="payBill" data-id="${c.id}">Record</button>`}</div>`}).join(''))}

/* ---------- getting started: three short steps for a new person ---------- */
const STARTER={expense:[['Groceries',0],['Eating out',0],['Transport',0],['Home',0],['Health',0],['Fun',0],['Other',0]],bill:[['Rent',0],['Phone',0],['Internet',0]],income:[['Salary',0]]};
function gettingStarted(){const g=ui.gs||(ui.gs={name:'',kind:'bank',open:''}),cur=presetOf(),hasA=C.accounts.length,hasC=C.cats.length;
  const step=(n,done,title,body)=>`<div class="gs-step${done?' done':''}"><span class="gs-n">${done?'✓':n}</span><div><h3>${title}</h3>${body}</div></div>`;
  return`<section class="hero gs-hero"><div class="kick">Welcome to ${esc(APPNAME)}</div><div class="gs-big">Let's set you up in a minute.</div><p>Start simple. Every extra tool can be switched on later in Settings, and nothing you enter is lost when you change.</p></section>
  <section class="sec gs">${step(1,cur!=='custom','How much do you want to track?',`<div class="presets">${Object.keys(PRESETS).map(k=>`<button class="preset${cur===k?' on':''}" data-act="gsPreset" data-v="${k}"><b>${PRESET_INFO[k][0]}</b><span>${PRESET_INFO[k][1]}</span></button>`).join('')}</div>`)}
  ${step(2,hasA,'Add the accounts you use',`${hasA?`<div class="gs-list">${C.accounts.map(a=>`<span class="tag">${esc(a.name)} · ${fmt(isCard(a)?-(+a.open||0):+a.open||0,a.cur)}</span>`).join('')}</div>`:''}
    <div class="gs-form"><input id="gs-name" type="text" data-b="gs.name" value="${esc(g.name)}" placeholder="${hasA?'Another account':'e.g. My bank account'}"><select id="gs-kind" data-b="gs.kind">${[['bank','Bank account'],['cash','Cash'],['card','Credit card'],['savings','Savings account']].map(o=>opt(o[0],o[1],g.kind)).join('')}</select><input id="gs-open" type="text" inputmode="decimal" data-b="gs.open" value="${esc(g.open)}" placeholder="${g.kind==='card'?'Owed today':'Balance today'}"><button class="btn pri" data-act="gsAcc">Add</button></div>`)}
  ${step(3,hasC,'Pick your categories',hasC?`<p class="muted small">${C.cats.length} categories ready. Set budgets any time in Settings.</p>`:`<p class="muted small" style="margin-top:0">Start with a common set and rename later.</p><button class="btn" data-act="gsCats">Add a starter set</button>`)}
  <div class="gs-foot"><button class="btn pri" data-act="gsDone" ${hasA?'':'disabled'}>${hasA?'Start using '+esc(APPNAME):'Add an account to continue'}</button><button class="link" data-act="setGo" data-v="pay">Set your payday</button></div></section>`}
Object.assign(acts,{
  gsPreset(d){C.settings.features=clone(PRESETS[d.v]);saveCfg();refreshTabs();render()},
  gsAcc(){const g=ui.gs,n=(g.name||'').trim();if(!n)return toast('Give the account a name.');const sv=g.kind==='savings',a={id:uid(),name:n,kind:sv?'bank':g.kind,cur:C.settings.base,open:r2(num(g.open))};if(sv)a.savings=true;C.accounts.push(a);saveCfg();ui.gs={name:'',kind:g.kind,open:''};render();setTimeout(()=>{const e=$('gs-name');if(e)e.focus()},40)},
  gsCats(){Object.entries(STARTER).forEach(([k,L])=>L.forEach(([n])=>{if(!C.cats.some(c=>c.kind===k&&c.name===n))C.cats.push({id:uid(),name:n,kind:k,budget:''})}));saveCfg();render()},
  gsDone(){if(!C.accounts.length)return;delete C.settings.fresh;saveCfg();refreshTabs();render();toast('All set. Press Add to record your first movement.')}});
/* ---------- notes: a scratch pad where lines with numbers become math ---------- */
// One pass over the text. Each line becomes text, a heading, or math with a value, the parts that made it,
// and the other lines it used (for highlighting). fx: base-currency units per dollar.
const NOTE_KW={total:'total',sum:'total',suma:'total',subtotal:'total',prev:'prev',ans:'prev',anterior:'prev'};
const NOTE_MONTHS=/^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|ene|abr|ago|dic|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|january|february|march|april|june|july|august|september|october|november|december)$/i;
const NOTE_USD=/^(usd|dolares|dólares|dollars|dolar|dólar|dollar)$/i, NOTE_BASE=/^(crc|colones|colon|colón)$/i;
function notesEval(text,fx){fx=+fx>0?+fx:1;const L=String(text||'').split('\n'),out=[],vars=new Map();let scope=0,grp=null;
  const close=()=>{const M=grp?grp.m:[];if(M.length>1&&!M.some(o=>o.isTotal||o.tok.some(t=>t.isTotal))){let v=0,unit;M.forEach(o=>{v+=o.v;unit=unit===undefined?o.unit:unit===o.unit?unit:'BASE'});unit=unit||null;
    out[grp.h]={i:grp.h,kind:'sub',head:out[grp.h].kind==='head',v,unit,refs:M.map(o=>o.i),parts:[{sub:M}],isTotal:true,tok:[],expr:'',single:false}}grp=null};
  const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  L.forEach((raw,i)=>{const line=raw.trim();
    if(!line){out.push({i,kind:'blank'});return}
    if(/^#/.test(line)){close();out.push({i,kind:'head'});scope=i+1;grp={h:i,m:[]};return}
    if(/^\/\//.test(line)){out.push({i,kind:'text'});return}
    // "name = expression" or "name: expression" stores a value under that name when the right side is math
    let name=null,body=line;const am=line.match(/^([^=:\d₡$+\-*\/()%]{1,40}?)\s*[=:]\s*(.+)$/);
    if(am){name=am[1].replace(/^[-•*]\s*/,'').trim();body=am[2]}
    const r=noteLine(body,i,out,vars,scope,fx,norm);
    if(!r){if(/:$/.test(line)||i===0||!L[i-1].trim()){close();scope=i+1;grp={h:i,m:[]}}out.push({i,kind:'text'});return}
    r.i=i;r.kind='math';if(name){r.name=name;if(norm(name))vars.set(norm(name),{v:r.v,unit:r.unit,line:i,name})}
    out.push(r);if(grp)grp.m.push(r);if(r.isTotal){scope=i+1;grp=null}});
  close();return out}
// "1,500" and "1,500,000" are thousands, "98,72" is a decimal comma, "1.500,50" uses dots for thousands, "1.500.000" too
function noteNum(r){const c=r.lastIndexOf(','),d=r.lastIndexOf('.');
  if(c>=0&&d>=0)return c>d?parseFloat(r.replace(/\./g,'').replace(/,/g,'.')):parseFloat(r.replace(/,/g,''));
  if(c>=0)return/^\d+,\d{1,2}$/.test(r)?parseFloat(r.replace(',','.')):parseFloat(r.replace(/,/g,''));
  if(/^\d{1,3}(\.\d{3}){2,}$/.test(r))return parseFloat(r.replace(/\./g,''));
  return parseFloat(r)}
function noteLine(s,i,out,vars,scope,fx,norm){
  s=s.replace(/=\s*$/,'').replace(/^\s*=\s*/,'');if(/\d/.test(s.replace(/\(?\b\d{1,2}\/\d{1,2}\b\)?/g,'')))s=s.replace(/(^|[^\d\s(+\-*\/,.=×÷^xX])\s*\(?\b(\d{1,2})\/(\d{1,2})\b\)?(?=\s+[^\d\s+\-*\/]|\s*$|\s+\d)/g,'$1 ');s=s.replace(/\b\d{1,2}:\d{2}\b/g,' ').replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g,' ');
  // raw tokens
  const re=/(US\$|[₡$])?\s?(\d[\d,.]*\d|\d|\.\d+)(?:\s?(k|K|mil|M)(?![A-Za-z]))?(%?)([A-Za-zÀ-ÿ]*)|([A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ_']*)|([+\-*\/×÷^()x])|(\S)/g;
  const raw=[];let m;
  while((m=re.exec(s))){
    if(m[2]!=null){if(m[5]&&!/^(x)$/i.test(m[5])){raw.push({t:'w',w:m[0]});continue}
      let v=noteNum(m[2]);const suf=m[3];if(suf==='k'||suf==='K'||suf==='mil')v*=1e3;else if(suf==='M')v*=1e6;
      const cur=m[1]?(m[1]==='₡'?'BASE':'USD'):null;raw.push({t:'n',v,cur,pct:!!m[4],raw:m[0].trim(),gap:m.index>0&&/\s/.test(s[m.index-1]||' ')});
      if(m[5])raw.push({t:'o',o:'*'});continue}
    if(m[6]){raw.push({t:'w',w:m[6]});continue}
    if(m[7]){raw.push({t:'o',o:m[7],tight:/\d|\(/.test(s[m.index+1]||'')});continue}
  }
  // join multi-word names, keywords, currency words, "x" as times, labels
  const tk=[],names=[...vars.keys()].sort((a,b)=>b.length-a.length);let label=[],target=null,used=false;
  for(let k=0;k<raw.length;k++){const t=raw[k];
    if(t.t==='w'){
      // a stored name, possibly several words long
      let hit=null;for(const nm of names){const n=nm.split(' ').length;const cand=norm(raw.slice(k,k+n).map(x=>x.w||'').join(' '));if(raw.slice(k,k+n).every(x=>x.t==='w')&&cand===nm){hit={nm,n};break}}
      if(hit){const vv=vars.get(hit.nm);tk.push({t:'n',v:vv.unit==='USD'?vv.v/fx:vv.v,cur:vv.unit,raw:vv.name,label:label.join(' '),ref:vv.line,isVar:true});label=[];k+=hit.n-1;used=true;continue}
      const lw=t.w.toLowerCase(),kw=NOTE_KW[lw];
      if(kw==='total'){let v=0,refs=[],unit,parts=[];for(const o of out){if(o.i>=scope&&o.kind==='math'){v+=o.v;refs.push(o.i);parts.push(o);unit=unit===undefined?o.unit:unit===o.unit?unit:'BASE'}}unit=unit||null;
        tk.push({t:'n',v:unit==='USD'?v/fx:v,cur:unit,raw:'total',label:'',refs,isTotal:true,parts});label=[];used=true;continue}
      if(kw==='prev'){const p=[...out].reverse().find(o=>o.kind==='math');if(p){tk.push({t:'n',v:p.unit==='USD'?p.v/fx:p.v,cur:p.unit,raw:'previous',label:'',ref:p.i});used=true}label=[];continue}
      if((lw==='in'||lw==='en'||lw==='to'||lw==='a')&&k>=raw.length-2){const nx=raw[k+1];
        if(nx&&nx.t==='w'&&NOTE_USD.test(nx.w)){target='USD';k++;continue}if(nx&&nx.t==='w'&&NOTE_BASE.test(nx.w)){target='BASE';k++;continue}}
      if(NOTE_USD.test(lw)||NOTE_BASE.test(lw)){const pv=tk[tk.length-1];if(pv&&pv.t==='n'&&!pv.cur&&!pv.isVar){let h=tk.length-1;while(h>=2&&tk[h-1].t==='o'&&(tk[h-1].o==='*'||tk[h-1].o==='/')&&tk[h-2].t==='n'&&!tk[h-2].isVar&&!tk[h-2].pct)h-=2;const tg=tk[h].cur?pv:tk[h];tg.cur=NOTE_USD.test(lw)?'USD':'BASE';continue}}
      if((lw==='of'||lw==='de')&&tk.length&&tk[tk.length-1].pct){tk.push({t:'of'});continue}
      if(lw==='x'&&tk.length&&(tk[tk.length-1].t==='n'||tk[tk.length-1].t===')')&&raw[k+1]&&(raw[k+1].t==='n'||raw[k+1].o==='(')){tk.push({t:'o',o:'*'});continue}
      if(lw==='por'&&tk.length&&tk[tk.length-1].t==='n'&&raw[k+1]&&raw[k+1].t==='n'){tk.push({t:'o',o:'*'});continue}
      label.push(t.w);continue}
    if(t.t==='n'){const prevW=raw[k-1]&&raw[k-1].t==='w'?raw[k-1].w:'';if(NOTE_MONTHS.test(prevW)&&!t.cur){label=[];continue}
      const nt=Object.assign({},t,{label:label.join(' ')});label=[];
      if(nt.cur==='USD')nt.v=nt.v;tk.push(nt);used=true;continue}
    if(t.t==='o'){let o=t.o==='×'||t.o==='x'?'*':t.o==='÷'?'/':t.o;
      if(o==='$'||o==='₡'){if(k>=raw.length-1&&tk.length){target=o==='$'?'USD':'BASE'}continue}
      const pv=tk[tk.length-1];
      if(o==='-'&&!t.tight&&(!pv||pv.t==='o'||pv.t==='(')){continue}           // a dash used as a bullet or separator
      if(o==='('||o===')'){tk.push({t:o});continue}
      tk.push({t:'o',o});continue}
  }
  // a trailing "in $" written with the symbol
  if(!target){const tm=s.match(/\b(in|en|to|a)\s*(US\$|\$|₡)\s*$/i);if(tm)target=tm[2]==='₡'?'BASE':'USD'}
  if(!used)return null;
  // implicit "+" between values written side by side ("súper 15000 uber 3500")
  const T=[];tk.forEach(t=>{const pv=T[T.length-1];if(pv&&(pv.t==='n'||pv.t===')')&&(t.t==='n'||t.t==='('))T.push({t:'o',o:'+',implicit:true});T.push(t)});
  while(T.length&&T[T.length-1].t==='o')T.pop();
  if(!T.length)return null;
  // units: dollars convert at fx; the result shows in dollars when only dollars were used
  const curs=new Set(T.filter(t=>t.t==='n'&&t.cur).map(t=>t.cur));
  const unit=target||(curs.size===1?[...curs][0]:curs.size>1?'BASE':null);
  const valOf=t=>t.cur==='USD'?t.v*fx:t.v;
  let p=0;const peek=()=>T[p],eat=()=>T[p++];
  function expr(){let a=term();while(peek()&&peek().t==='o'&&(peek().o==='+'||peek().o==='-')){const o=eat().o,b=term();
      if(b.pct)a={v:a.v*(1+(o==='+'?1:-1)*b.v),s:`${a.s} ${o==='-'?'−':'+'} ${b.s}`};else a={v:o==='+'?a.v+b.v:a.v-b.v,s:`${a.s} ${o==='-'?'−':'+'} ${b.s}`}}return a}
  function term(){let a=pow();while(peek()&&peek().t==='o'&&(peek().o==='*'||peek().o==='/')){const o=eat().o,b=pow();const bv=b.pct?b.v:b.v;
      if(o==='/'&&!bv)throw 0;a={v:o==='*'?a.v*bv:a.v/bv,s:`${a.s} ${o==='*'?'×':'÷'} ${b.s}`}}return a}
  function pow(){let a=un();if(peek()&&peek().t==='o'&&peek().o==='^'){eat();const b=pow();a={v:Math.pow(a.v,b.v),s:`${a.s}^${b.s}`}}return a}
  function un(){if(peek()&&peek().t==='o'&&peek().o==='-'){eat();const a=un();return{v:-a.v,s:'−'+a.s,pct:a.pct}}if(peek()&&peek().t==='o'&&peek().o==='+'){eat();return un()}return prim()}
  function prim(){const t=eat();if(!t)throw 0;
    if(t.t==='('){const a=expr();if(!peek()||peek().t!==')')throw 0;eat();return{v:a.v,s:`(${a.s})`}}
    if(t.t==='n'){if(t.pct){const pv=t.v/100;if(peek()&&peek().t==='of'){eat();const b=un();return{v:pv*b.v,s:`${t.raw} of ${b.s}`}}return{v:pv,s:t.raw,pct:true}}
      return{v:valOf(t),s:'{'+T.indexOf(t)+'}'}}
    throw 0}
  let res;try{res=expr();if(p<T.length)return null}catch(e){return null}
  if(!isFinite(res.v))return null;
  const isF=t=>{const k=T.indexOf(t),o=x=>x&&x.t==='o'&&(x.o==='*'||x.o==='/');return!t.cur&&(o(T[k-1])||o(T[k+1]))};
  const parts=T.filter(t=>t.t==='n'&&!t.pct).map(t=>({label:t.label||'',raw:t.raw,v:valOf(t),n:t.v,factor:isF(t),cur:t.cur,ref:t.ref,refs:t.refs,isTotal:t.isTotal,sub:t.parts}));
  const refs=[...new Set(T.flatMap(t=>t.refs||(t.ref!=null?[t.ref]:[])))];
  return{v:res.v,unit,expr:res.s,tok:T,parts,refs,isTotal:T.length===1&&!!T[0].isTotal,single:T.filter(t=>t.t==='n').length===1}}

// ---- notes widget: lives outside the page, so typing never redraws the app ----
let notesOpen=false,notesPin=null,notesT=0,notesDelArm=0;
try{notesOpen=localStorage.getItem('moneta-notes')==='1'}catch(e){}
function notesData(){if(!C.notes||!Array.isArray(C.notes.pages)||!C.notes.pages.length){C.notes={pages:[{id:uid(),text:'',upd:Date.now()}]};C.notes.cur=C.notes.pages[0].id}
  if(!C.notes.pages.some(p=>p.id===C.notes.cur))C.notes.cur=C.notes.pages[0].id;return C.notes}
const notesPage=()=>{const n=notesData();return n.pages.find(p=>p.id===n.cur)};
const notesTitle=p=>{const l=(p.text||'').split('\n').map(x=>x.replace(/^#+\s*/,'').trim()).find(Boolean);return l?(l.length>28?l.slice(0,27)+'…':l):'Empty page'};
const notesFx=()=>+(C.settings.fx)||1;
function notesFmt(v,unit){if(unit==='USD')return'$'+(v/notesFx()).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  if(unit==='BASE')return fmt(v);const a=Math.abs(v),d=Math.abs(a-Math.round(a))>0.004?2:0;return(v<0?'−':'')+a.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})}
function notesTokFmt(t){if(t.isTotal)return'total';if(t.isVar)return t.raw;if(t.cur==='USD')return'$'+(+t.v).toLocaleString('en-US',{maximumFractionDigits:2});return notesFmt(t.v,t.cur==='BASE'?'BASE':null)}
const notesExpr=r=>r.expr.replace(/\{(\d+)\}/g,(_,k)=>notesTokFmt(r.tok[+k]));
const NOTES_HINT='Write anything. Lines with numbers do the math:\n\nsúper 15000 + uber 3500\nrenta = 250000\nrenta / 2\n$40 in ₡\n15% of 20000\ntotal';
function updNotes(){let w=$('notesw');
  if(!me||!loaded||!feat('notes')){if(w)w.remove();document.body.classList.remove('has-notes','notes-open');placeWidgets();return}
  document.body.classList.add('has-notes');document.body.classList.toggle('notes-open',notesOpen);
  if(!w){w=document.createElement('div');w.id='notesw';document.body.appendChild(w)}
  if(!notesOpen){if(!w.classList.contains('min')){w.className='nw min';w.innerHTML=`<button class="aw-pill nw-pill" data-act="notesT" title="Notes (Alt+N)" aria-label="Open notes (Alt+N)"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>Notes</button>`}placeWidgets();return}
  const n=notesData(),pg=notesPage();
  if(!w.classList.contains('open')){w.className='nw open';w.innerHTML=`<div class="nw-h"><b>Notes</b><select class="nw-pg" id="nw-pg" aria-label="Page"></select>
    <button class="aw-x" data-act="notesNew" title="New page" aria-label="New page">+</button><button class="aw-x nw-del" data-act="notesDel" title="Delete this page" aria-label="Delete this page"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button class="aw-x" data-act="notesT" title="Minimize (Alt+N)" aria-label="Minimize notes">–</button></div>
    <div class="nw-body" id="nw-body"><div class="nw-in"><div class="nw-mir" id="nw-mir" aria-hidden="true"></div><textarea id="nw-ta" class="nw-ta" spellcheck="false" placeholder="${esc(NOTES_HINT)}" aria-label="Notes"></textarea><div class="nw-res" id="nw-res"></div></div></div>
    <div class="nw-pop" id="nw-pop" hidden></div><div class="nw-f" id="nw-f"></div>`;
    const ta=$('nw-ta');ta.value=pg.text||'';wireNotes(w,ta)}
  const sel=$('nw-pg');sel.innerHTML=n.pages.map(p=>`<option value="${esc(p.id)}"${p.id===n.cur?' selected':''}>${esc(notesTitle(p))}</option>`).join('');
  const ta=$('nw-ta');if(ta.dataset.pg!==pg.id||(document.activeElement!==ta&&ta.value!==(pg.text||''))){ta.value=pg.text||'';ta.dataset.pg=pg.id;notesPin=null}
  w.querySelector('.nw-del').classList.toggle('arm',notesDelArm>Date.now());
  notesCalc();placeWidgets()}
function wireNotes(w,ta){
  ['input','keydown','keyup','change','paste'].forEach(ev=>ta.addEventListener(ev,e=>e.stopPropagation()));
  ta.addEventListener('input',()=>{const pg=notesPage();pg.text=ta.value;pg.upd=Date.now();notesPin=null;notesCalc();clearTimeout(notesT);notesT=setTimeout(()=>{saveCfg();const s=$('nw-pg'),o=s&&s.selectedOptions[0];if(o)o.textContent=notesTitle(pg)},600)});
  ta.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();acts.notesT()}});
  ['select','keyup','mouseup','focus','blur'].forEach(ev=>ta.addEventListener(ev,notesStat));
  const sel=$('nw-pg');['change','input'].forEach(ev=>sel.addEventListener(ev,e=>{e.stopPropagation();if(ev==='change'){notesData().cur=sel.value;saveCfg();notesPin=null;updNotes()}}));
  const res=$('nw-res');
  res.addEventListener('mouseover',e=>{const b=e.target.closest('.nr');if(b&&notesPin==null)notesShow(+b.dataset.i,false)});
  res.addEventListener('mouseleave',()=>{if(notesPin==null)notesHide()});
  res.addEventListener('focusin',e=>{const b=e.target.closest('.nr');if(b&&notesPin==null)notesShow(+b.dataset.i,false)});
  $('nw-body').addEventListener('scroll',()=>{if(notesPin!=null)notesShow(notesPin,true);else notesHide()});
  new ResizeObserver(()=>notesLayout()).observe(ta)}
let notesRes=[];
function notesCalc(){const ta=$('nw-ta');if(!ta)return;notesRes=notesEval(ta.value,notesFx());
  const lines=ta.value.split('\n'),mir=$('nw-mir');
  mir.innerHTML=lines.map((l,i)=>`<div class="nl ${notesRes[i]?notesRes[i].kind+(notesRes[i].head?' head':''):''}" data-i="${i}">${esc(l)||'&#8203;'}</div>`).join('')+'<div class="nl">&#8203;</div>';
  $('nw-res').innerHTML=notesRes.map(r=>r.kind==='sub'?`<button class="nr tot sub" data-act="notesPin" data-i="${r.i}" title="Subtotal of this group. Click for details">Σ ${esc(notesFmt(r.unit!=='USD'&&Math.abs(r.v)>=1000?Math.round(r.v):r.v,r.unit))}</button>`:r.kind==='math'?`<button class="nr${r.isTotal?' tot':''}${r.single&&!r.isTotal&&!r.name?' one':''}" data-act="notesPin" data-i="${r.i}" title="Click for details">${esc(notesFmt(r.v,r.unit))}</button>`:'').join('');
  notesLayout();notesStat()}
function notesLayout(){const ta=$('nw-ta'),mir=$('nw-mir'),res=$('nw-res');if(!ta||!mir)return;
  mir.style.width=ta.clientWidth+'px';ta.style.height='auto';ta.style.height=Math.max(mir.scrollHeight,ta.scrollHeight)+'px';
  const rows=mir.children;res.querySelectorAll('.nr').forEach(b=>{const d=rows[+b.dataset.i];if(d)b.style.top=d.offsetTop+'px'})}
function notesShow(i,pinned){const r=notesRes[i],pop=$('nw-pop'),b=document.querySelector(`#nw-res .nr[data-i="${i}"]`),body=$('nw-body');if(!r||(r.kind!=='math'&&r.kind!=='sub')||!b)return notesHide();
  document.querySelectorAll('#nw-mir .nl').forEach(d=>{const k=+d.dataset.i;d.classList.toggle('src',k===i);d.classList.toggle('ref',r.refs.includes(k))});
  document.querySelectorAll('#nw-res .nr').forEach(x=>x.classList.toggle('on',x===b||r.refs.includes(+x.dataset.i)));
  const row=(l,v)=>`<div class="np-r"><span>${esc(l)}</span><b>${esc(v)}</b></div>`;let rows='';
  if(r.isTotal){const subs=r.parts[0].sub||[];rows=subs.map(o=>row(notesLabel(o.i),notesFmt(o.v,o.unit))).join('')||'<div class="np-r muted">Nothing above to add up yet.</div>'}
  else rows=r.parts.map(p=>row(p.isTotal?'total above':p.ref!=null&&!p.label?`${p.raw} (line ${p.ref+1})`:p.ref!=null?(p.label?p.label+' · ':'')+p.raw:(p.label||''),p.factor?(+p.n).toLocaleString('en-US',{maximumFractionDigits:4}):p.cur==='USD'&&r.unit!=='USD'?`$${(p.v/notesFx()).toLocaleString('en-US',{maximumFractionDigits:2})} → ${fmt(p.v)}`:!p.cur&&r.unit==='USD'?fmt(p.v):notesFmt(p.v,p.cur||r.unit))).join('');
  const usd=r.tok.some(t=>t.cur==='USD')&&r.unit!=='USD'||r.unit==='USD'&&r.tok.some(t=>t.cur==='BASE');
  pop.innerHTML=`<div class="np-t">${r.name?esc(r.name):r.kind==='sub'?'Subtotal of '+esc(notesLabel(r.i).replace(/^#+\s*/,'').replace(/:$/,'')):r.isTotal?'Total of the lines above':'How this was worked out'}</div>${rows}
    ${!r.isTotal&&!r.single?`<div class="np-x">${esc(notesExpr(r))}</div>`:''}<div class="np-r np-sum"><span>Result</span><b>${esc(notesFmt(r.v,r.unit))}</b></div>
    ${usd?`<div class="np-n">Dollars at ₡${notesFx().toLocaleString('en-US')} per $1 (your rate in Settings).</div>`:''}
    ${pinned?`<div class="np-a"><button class="btn sm" data-act="notesCopy" data-i="${i}">Copy</button><button class="btn sm pri" data-act="notesUse" data-i="${i}">Use as amount</button></div>`:''}`;
  pop.hidden=false;pop.classList.toggle('pinned',pinned);
  const wr=$('notesw').getBoundingClientRect(),br=b.getBoundingClientRect();let top=br.bottom-wr.top+6;
  pop.style.top='0px';const h=pop.offsetHeight;if(top+h>wr.height-8)top=Math.max(44,br.top-wr.top-h-6);pop.style.top=top+'px'}
function notesHide(){const pop=$('nw-pop');if(pop){pop.hidden=true;pop.classList.remove('pinned')}document.querySelectorAll('#nw-mir .nl.src,#nw-mir .nl.ref').forEach(d=>d.classList.remove('src','ref'));document.querySelectorAll('#nw-res .nr.on').forEach(x=>x.classList.remove('on'))}
function notesLabel(i){const ta=$('nw-ta'),l=(ta.value.split('\n')[i]||'').trim().replace(/^[-•*]\s*/,'');return l.length>30?l.slice(0,29)+'…':l}
function notesStat(){const ta=$('nw-ta'),f=$('nw-f');if(!ta||!f)return;const a=ta.selectionStart,b=ta.selectionEnd,math=notesRes.filter(r=>r.kind==='math');
  if(document.activeElement===ta&&b>a){const before=ta.value.slice(0,a).split('\n').length-1,after=ta.value.slice(0,b).split('\n').length-1;let vals=[],unit;
    if(after>before){math.filter(r=>r.i>=before&&r.i<=after&&!r.isTotal).forEach(r=>{vals.push(r.v);unit=unit===undefined?r.unit:unit===r.unit?unit:'BASE'})}
    else{const sub=notesEval(ta.value.slice(a,b).replace(/[+\-*\/×÷^=]/g,' '),notesFx());sub.forEach(r=>{if(r.kind==='math')r.parts.forEach(p=>{vals.push(p.v);unit=unit===undefined?(p.cur||null):unit===(p.cur||null)?unit:'BASE'})})}
    if(vals.length){unit=unit||null;const sum=vals.reduce((x,y)=>x+y,0);f.innerHTML=`<span>Selected: <b>${vals.length}</b> value${vals.length>1?'s':''}</span><span>Sum <b>${esc(notesFmt(sum,unit))}</b></span>${vals.length>1?`<span>Average <b>${esc(notesFmt(sum/vals.length,unit))}</b></span>`:''}`;return}}
  const tot=math.filter(r=>!r.isTotal).length;f.innerHTML=tot?`<span class="muted">Hover a result to see what went into it. Select lines to add them up.</span>`:`<span class="muted">Try “total”, “$40 in ₡”, “15% of 20000”, or “name = 5000”.</span>`}
function placeWidgets(){const n=$('notesw'),a=$('accw');if(!a)return;const fl=a.parentNode===document.body&&!document.body.classList.contains('desk-open')&&innerWidth>900;a.style.right=fl&&n?(18+n.offsetWidth+10)+'px':''}
Object.assign(acts,{
  notesT(){notesOpen=!notesOpen;try{localStorage.setItem('moneta-notes',notesOpen?'1':'0')}catch(e){}notesPin=null;updNotes();if(notesOpen)setTimeout(()=>{const t=$('nw-ta');if(t){t.focus();notesLayout()}},30)},
  notesNew(){const n=notesData(),p={id:uid(),text:'',upd:Date.now()};n.pages.unshift(p);n.cur=p.id;saveCfg();notesPin=null;updNotes();setTimeout(()=>$('nw-ta')&&$('nw-ta').focus(),30)},
  notesDel(){const n=notesData();if(!(notesDelArm>Date.now())&&(notesPage().text||'').trim()){notesDelArm=Date.now()+3000;updNotes();toast('Click the bin again to delete this page.');setTimeout(()=>{notesDelArm=0;if($('notesw'))updNotes()},3100);return}
    notesDelArm=0;n.pages=n.pages.filter(p=>p.id!==n.cur);if(!n.pages.length)n.pages=[{id:uid(),text:'',upd:Date.now()}];n.cur=n.pages[0].id;saveCfg();notesPin=null;updNotes()},
  notesPin(d){const i=+d.i;if(notesPin===i){notesPin=null;notesHide();return}notesPin=i;notesShow(i,true)},
  async notesCopy(d){const r=notesRes[+d.i];if(!r)return;const v=r.unit==='USD'?r.v/notesFx():r.v,txt=String(Math.round(v*100)/100);try{await navigator.clipboard.writeText(txt);toast('Copied '+txt)}catch(e){toast('Could not copy. Select the number and copy it instead.')}},
  notesUse(d){const r=notesRes[+d.i];if(!r)return;const v=r.unit==='USD'?r.v/notesFx():r.v;ui.qa.amt=String(Math.round(Math.abs(v)*100)/100);notesPin=null;notesHide();setDesk(true,true);toast('Amount added to the Add panel'+(r.unit==='USD'?' (in dollars: pick a dollar account)':''))}});
document.addEventListener('click',e=>{if(notesPin!=null&&!e.target.closest('#nw-pop,.nr')){notesPin=null;notesHide()}});
document.addEventListener('keydown',e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.key||'').toLowerCase()==='n'&&me&&loaded&&feat('notes')){e.preventDefault();e.stopPropagation();if(!notesOpen)acts.notesT();else{const t=$('nw-ta');if(t&&document.activeElement!==t)t.focus();else acts.notesT()}}},true);
addEventListener('resize',()=>{notesLayout();placeWidgets()});
{const _p2=paint;paint=function(){_p2.apply(this,arguments);try{updNotes()}catch(e){console.error(e)}}}
{const _p=paint;paint=function(){_p.apply(this,arguments);try{lineBtn()}catch(e){}}}
document.addEventListener('change',e=>{const t=e.target;if(t&&t.classList&&t.classList.contains('need'))t.classList.remove('need')},true);
