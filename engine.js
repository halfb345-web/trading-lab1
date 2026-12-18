"use strict";
/* محرك الوكلاء: مؤشرات + 16 وكيل + تعلّم من التاريخ الحقيقي ومن السجل الحي */
const CFG={SL:1.5,TP:2.5,HOLD:60,MAXSP:.12,WARM:120,AGREE:4,MINSCORE:.10};

/* ---------- indicators ---------- */
function ema(x,n){const a=2/(n+1),o=new Float64Array(x.length);o[0]=x[0];for(let i=1;i<x.length;i++)o[i]=a*x[i]+(1-a)*o[i-1];return o}
function wilder(x,n){const o=new Float64Array(x.length);o[0]=x[0];for(let i=1;i<x.length;i++)o[i]=(o[i-1]*(n-1)+x[i])/n;return o}
function build(o,h,l,c,t){const n=c.length,I={o,h,l,c,t,ema:{}};
for(const k of[9,13,21,34,50])I.ema[k]=ema(c,k);
const up=new Float64Array(n),dn=new Float64Array(n);
for(let i=1;i<n;i++){const d=c[i]-c[i-1];if(d>0)up[i]=d;else dn[i]=-d}
const au=wilder(up,14),ad=wilder(dn,14);I.rsi=new Float64Array(n);
for(let i=0;i<n;i++)I.rsi[i]=100-100/(1+au[i]/(ad[i]+1e-12));
const tr=new Float64Array(n),pdm=new Float64Array(n),mdm=new Float64Array(n);tr[0]=h[0]-l[0];
for(let i=1;i<n;i++){tr[i]=Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));
const u=h[i]-h[i-1],d=l[i-1]-l[i];if(u>d&&u>0)pdm[i]=u;if(d>u&&d>0)mdm[i]=d}
I.atr=wilder(tr,14);const pa=wilder(pdm,14),ma=wilder(mdm,14),dx=new Float64Array(n);
for(let i=0;i<n;i++){const a=I.atr[i]+1e-12,p=100*pa[i]/a,m=100*ma[i]/a;dx[i]=100*Math.abs(p-m)/(p+m+1e-12)}
I.adx=wilder(dx,14);const e12=ema(c,12),e26=ema(c,26);I.macd=e12.map((v,i)=>v-e26[i]);I.sig=ema(I.macd,9);
I.bbm=new Float64Array(n);I.bbs=new Float64Array(n);I.bbw=new Float64Array(n);
for(let i=0;i<n;i++){const s=Math.max(0,i-19);let m=0;for(let j=s;j<=i;j++)m+=c[j];m/=(i-s+1);let v=0;for(let j=s;j<=i;j++)v+=(c[j]-m)**2;
I.bbm[i]=m;I.bbs[i]=Math.sqrt(v/(i-s+1));I.bbw[i]=I.bbs[i]/(m+1e-12)}
for(const k of[20,55]){I["hh"+k]=new Float64Array(n);I["ll"+k]=new Float64Array(n);
for(let i=0;i<n;i++){if(!i){I["hh"+k][i]=h[0];I["ll"+k][i]=l[0];continue}
let H=-Infinity,L=Infinity;for(let j=Math.max(0,i-k);j<i;j++){if(h[j]>H)H=h[j];if(l[j]<L)L=l[j]}I["hh"+k][i]=H;I["ll"+k][i]=L}}
I.roc={};for(const k of[5,10,20]){const r=new Float64Array(n);for(let i=k;i<n;i++)r[i]=c[i]/c[i-k]-1;I.roc[k]=r}
return I}
function pctile(arr,p){const s=Array.from(arr).sort((a,b)=>a-b),x=(p/100)*(s.length-1),lo=Math.floor(x),hi=Math.ceil(x);return s[lo]+(s[hi]-s[lo])*(x-lo)}

/* ---------- strategy families ---------- */
const FAM={
trend:(I,i,p)=>I.adx[i]<p.adx?[0,0]:[I.ema[p.f][i]>I.ema[p.s][i]?1:-1,Math.min(1,I.adx[i]/40)],
mom:(I,i,p)=>{const r=I.roc[p.n][i]/(I.atr[i]/I.c[i]+1e-12);return Math.abs(r)<p.th?[0,0]:[r>0?1:-1,Math.min(1,Math.abs(r)/5)]},
brk:(I,i,p)=>I.c[i]>I["hh"+p.n][i]?[1,.7]:I.c[i]<I["ll"+p.n][i]?[-1,.7]:[0,0],
mr:(I,i,p)=>{if(I.adx[i]>p.adx)return[0,0];const r=I.rsi[i];if(r<p.lo)return[1,Math.min(1,(50-r)/30)];if(r>100-p.lo)return[-1,Math.min(1,(r-50)/30)];return[0,0]},
bb:(I,i,p)=>{if(I.adx[i]>25)return[0,0];const c=I.c[i],m=I.bbm[i],s=I.bbs[i];return c<m-p.k*s?[1,.7]:c>m+p.k*s?[-1,.7]:[0,0]},
macd:(I,i,p)=>{if(I.adx[i]<p.adx)return[0,0];const m=I.macd[i],s=I.sig[i];return m>s&&m>0?[1,.6]:m<s&&m<0?[-1,.6]:[0,0]},
pull:(I,i,p)=>{if(I.adx[i]<20)return[0,0];const a=I.ema[21][i],b=I.ema[50][i],r=I.rsi[i];return a>b&&r<p.rsi?[1,.7]:a<b&&r>100-p.rsi?[-1,.7]:[0,0]},
sq:(I,i,p)=>{if(i<100)return[0,0];if(I.bbw[i-1]>pctile(I.bbw.subarray(i-100,i),p.pct))return[0,0];const c=I.c[i];return c>I.hh20[i]?[1,.8]:c<I.ll20[i]?[-1,.8]:[0,0]}};
const SPACE={trend:{f:[9,13],s:[21,34,50],adx:[15,20,25]},mom:{n:[5,10,20],th:[1.5,2.5,3.5]},brk:{n:[20,55]},mr:{lo:[25,30,35],adx:[20,25]},bb:{k:[1.8,2,2.4]},macd:{adx:[15,20,25]},pull:{rsi:[40,45,50]},sq:{pct:[15,25,35]}};
const FAMAR={trend:"اتجاه",mom:"زخم",brk:"اختراق",mr:"ارتداد",bb:"بولينجر",macd:"MACD",pull:"تصحيح",sq:"انضغاط"};

/* ---------- agents ---------- */
class Agent{constructor(name,fam,params,stats){this.name=name;this.fam=fam;this.params=params;this.stats=stats||{}}
trust(r){const[w,l]=this.stats[r]||[0,0];return(w+1)/(w+l+2)}
totals(){let w=0,l=0;for(const v of Object.values(this.stats)){w+=v[0];l+=v[1]}return[w,l]}
n(){const[w,l]=this.totals();return w+l}
overall(){const[w,l]=this.totals();return(w+1)/(w+l+2)}
vote(I,i){return FAM[this.fam](I,i,this.params)}
dump(){return{name:this.name,fam:this.fam,params:this.params,stats:this.stats}}}
function rngf(seed){let a=seed>>>0;const r=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};r.pick=x=>x[Math.floor(r()*x.length)];return r}
function newAgents(){const rng=rngf(7),out=[];for(const fam in SPACE)for(const k of[1,2]){const p={};for(const key in SPACE[fam])p[key]=rng.pick(SPACE[fam][key]);out.push(new Agent(fam+"-"+k,fam,p))}return out}
const pick=x=>x[Math.floor(Math.random()*x.length)];
function peerLearn(agents,wisdom){
for(const fam in SPACE){const g=agents.filter(a=>a.fam===fam).sort((a,b)=>b.overall()-a.overall()),best=g[0],worst=g[g.length-1];
if(Math.min(best.n(),worst.n())>=12&&best.overall()-worst.overall()>.05){
worst.params={...best.params};const key=pick(Object.keys(SPACE[fam]));worst.params[key]=pick(SPACE[fam][key]);
for(const r in worst.stats)worst.stats[r]=[worst.stats[r][0]>>1,worst.stats[r][1]>>1];
wisdom.push(worst.name+" نسخ إعدادات "+best.name+" وعدّل '"+key+"'")}}
for(const a of agents){const t=a.trust("trend"),r=a.trust("range");
if(a.n()>=20&&Math.abs(t-r)>.12)wisdom.push(a.name+" أفضل في سوق "+(t>r?"الاتجاه":"العرضي")+" ("+Math.max(t,r).toFixed(2)+" مقابل "+Math.min(t,r).toFixed(2)+")")}
wisdom.splice(0,Math.max(0,wisdom.length-60))}

/* ---------- memory / context ---------- */
const MKEY=tf=>"gold_lab_mem_v1_"+tf;
function mkMem(){return{agents:null,ps:{},banned:[],trained:{},journal:[],hist:{},wisdom:[],lessons:[],nClosed:0}}
function loadMem(tf){const d=mkMem();try{const s=localStorage.getItem(MKEY(tf));if(s)Object.assign(d,JSON.parse(s))}catch(e){}return d}
function makeCtx(tf,mem){mem=mem||loadMem(tf);
const agents=mem.agents?mem.agents.map(d=>new Agent(d.name,d.fam,d.params,d.stats)):newAgents();
const byName={};agents.forEach(a=>byName[a.name]=a);
return{tf,mem,agents,byName,ban:new Set(mem.banned)}}
function saveCtx(ctx){const m=ctx.mem;m.agents=ctx.agents.map(a=>a.dump());m.banned=[...ctx.ban].sort();
m.lessons=m.lessons.slice(-100);m.journal=m.journal.slice(-300);try{localStorage.setItem(MKEY(ctx.tf),JSON.stringify(m))}catch(e){}}

/* ---------- signal at candle i ---------- */
function evalAt(sym,sp,I,i,ctx){
const atr=I.atr[i],c=I.c[i];if(!(atr>0))return{st:"none"};
const spr=sp*c/atr;if(spr>CFG.MAXSP)return{st:"wide",spr};
const regime=I.adx[i]>25?"trend":"range";
if(ctx.ban.has(sym+"|"+regime))return{st:"banned",regime};
const top3=new Set([...ctx.agents].sort((a,b)=>b.overall()-a.overall()).slice(0,3).map(a=>a.name));
let num=0,den=0;const votes=[],ag={1:0,"-1":0};
for(const a of ctx.agents){const[d,cf]=a.vote(I,i),w=a.trust(regime)*(top3.has(a.name)?1.3:1);den+=w;if(d){num+=d*cf*w;votes.push([a.name,d]);ag[d]++}}
const score=num/den,d=score>0?1:-1;
if(ag[d]<CFG.AGREE||Math.abs(score)<CFG.MINSCORE)return{st:"none",score,regime};
return{st:"sig",d,score,regime,votes,agree:ag[d],total:ctx.agents.length,rank:Math.abs(score)*(1-spr)*(1+I.adx[i]/100),atr,spr}}

/* ---------- learning ---------- */
function learn(ctx,sym,regime,dir,win,votes,score){
const m=ctx.mem;
for(const[nm,d]of votes){const a=ctx.byName[nm];if(!a)continue;const ok=win===(d===dir);const s=a.stats[regime]||(a.stats[regime]=[0,0]);s[ok?0:1]++}
const key=sym+"|"+regime,p=m.ps[key]||(m.ps[key]=[0,0]);p[win?0:1]++;
const n=p[0]+p[1];if(n>=12&&p[0]/n<.35)ctx.ban.add(key);else if(ctx.ban.has(key)&&n>=20&&p[0]/n>.45)ctx.ban.delete(key);
if(!win)m.lessons.push("خسارة "+sym+" "+(regime==="trend"?"اتجاه":"عرضي")+" قوة="+Math.abs(score).toFixed(2));
m.nClosed++;if(m.nClosed%30===0)peerLearn(ctx.agents,m.wisdom)}

/* محاكاة صفقة على شموع مغلقة فقط؛ تُرجع null إذا لم تُحسم بعد */
function simTrade(I,i,d,atr,sp,last){
const o=I.o[i+1];if(i+1>last||!(o>0))return null;
const s=sp*o,entry=o+d*s/2,sl=entry-d*CFG.SL*atr,tp=entry+d*CFG.TP*atr,end=Math.min(i+CFG.HOLD,last);
const fin=(k,ex)=>({j:k,R:d*((ex-d*s/2)-entry)/(CFG.SL*atr)});
for(let k=i+1;k<=end;k++){
if(d>0?I.l[k]<=sl:I.h[k]>=sl)return fin(k,sl);
if(d>0?I.h[k]>=tp:I.l[k]<=tp)return fin(k,tp)}
if(i+CFG.HOLD<=last)return fin(i+CFG.HOLD,I.c[i+CFG.HOLD]);
return null}

/* تدريب على التاريخ الحقيقي (الشمعة الأخيرة قيد التكوّن فلا تُستعمل) */
function train(sym,sp,I,ctx){
const key=sym+"|"+ctx.tf,m=ctx.mem,from=m.trained[key]||0,last=I.c.length-2;
const h=m.hist[key]||(m.hist[key]={n:0,w:0,sw:0,sl:0});
let i=CFG.WARM;
while(i<last-1){
if(I.t[i]<=from){i++;continue}
const r=evalAt(sym,sp,I,i,ctx);
if(r.st!=="sig"){i++;continue}
const t=simTrade(I,i,r.d,r.atr,sp,last);
if(!t)break;
h.n++;if(t.R>0){h.w++;h.sw+=t.R}else h.sl+=-t.R;
learn(ctx,sym,r.regime,r.d,t.R>0,r.votes,r.score);
m.trained[key]=I.t[t.j];i=t.j}}

/* ---------- السجل الحي (خارج العينة): يتابع كل إشارة ظهرت للمستخدم ---------- */
function openJ(ctx,sym){return ctx.mem.journal.find(e=>e.sym===sym&&e.st==="open")}
function touchJournal(ctx,sym,I,r){
const n=I.c.length;let e=openJ(ctx,sym);
if(e&&e.d!==r.d){e.st="cancel";e=null}
if(!e){const entry=I.c[n-1];
e={id:Date.now()+"-"+sym,sym,tf:ctx.tf,d:r.d,entry,sl:entry-r.d*CFG.SL*r.atr,tp:entry+r.d*CFG.TP*r.atr,te:I.t[n-1],ts:Date.now(),regime:r.regime,score:r.score,votes:r.votes,agree:r.agree,st:"open"};
ctx.mem.journal.push(e)}
return e}
function resolveJournal(ctx,sym,I){
const last=I.c.length-2;let changed=0;
for(const e of ctx.mem.journal){
if(e.sym!==sym||e.st!=="open")continue;
let res=null,cnt=0;
for(let k=0;k<=last;k++){
if(I.t[k]<=e.te)continue;cnt++;
if(e.d>0?I.l[k]<=e.sl:I.h[k]>=e.sl){res={st:"loss",ex:e.sl,k};break}
if(e.d>0?I.h[k]>=e.tp:I.l[k]<=e.tp){res={st:"win",ex:e.tp,k};break}
if(cnt>=CFG.HOLD){const w=e.d*(I.c[k]-e.entry)>0;res={st:w?"win":"loss",ex:I.c[k],k};break}}
if(res){e.st=res.st;e.ex=res.ex;e.R=e.d*(res.ex-e.entry)/Math.abs(e.entry-e.sl);e.tc=I.t[res.k];changed++;
learn(ctx,sym,e.regime,e.d,res.st==="win",e.votes,e.score)}}
return changed}

if(typeof module!=="undefined")module.exports={CFG,build,evalAt,train,makeCtx,saveCtx,touchJournal,resolveJournal,openJ,Agent,FAMAR,simTrade};
