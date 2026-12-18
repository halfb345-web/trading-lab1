"use strict";
const TF={"15m":{ms:9e5,bn:"15m",td:"15min",lb:"15 دقيقة"},"1h":{ms:36e5,bn:"1h",td:"1h",lb:"ساعة"}};
/* sp = تكلفة السبريد التقديرية كنسبة من السعر (تُستعمل لفلترة الإشارات فقط) */
const PAIRS={
XAUUSD:{td:"XAU/USD",sp:1.2e-4,dec:2},XAGUSD:{td:"XAG/USD",sp:6e-4,dec:3},WTI:{td:"WTI/USD",sp:5e-4,dec:2},
EURUSD:{td:"EUR/USD",sp:9e-5,dec:5},GBPUSD:{td:"GBP/USD",sp:1.2e-4,dec:5},USDJPY:{td:"USD/JPY",sp:1e-4,dec:3},
USDCHF:{td:"USD/CHF",sp:1.3e-4,dec:5},AUDUSD:{td:"AUD/USD",sp:1.5e-4,dec:5},USDCAD:{td:"USD/CAD",sp:1.3e-4,dec:5},
BTCUSDT:{bn:"BTCUSDT",sp:5e-5,dec:2},ETHUSDT:{bn:"ETHUSDT",sp:1e-4,dec:2}};
const $=id=>document.getElementById(id);
let S={key:"",tf:"15m",refMin:15};try{Object.assign(S,JSON.parse(localStorage.getItem("gold_lab_settings")||"{}"))}catch(e){}
const saveS=()=>{try{localStorage.setItem("gold_lab_settings",JSON.stringify(S))}catch(e){}};
let ctx=makeCtx(S.tf),DATA={},sel="XAUUSD",lastTD=0,tdBlock=0;
const chart=new Chart($("cv"));
const f=(s,v)=>v==null||isNaN(v)?"-":v.toFixed(PAIRS[s].dec);

/* ---------- حصة Twelve Data اليومية ---------- */
const ck=()=>"td_credits_"+new Date().toISOString().slice(0,10);
const credits=()=>{try{return+localStorage.getItem(ck())||0}catch(e){return 0}};
const bump=()=>{try{localStorage.setItem(ck(),credits()+1)}catch(e){}};
function weekendClosed(){const d=new Date(),w=d.getUTCDay(),h=d.getUTCHours();return w===6||(w===5&&h>=22)||(w===0&&h<22)}

/* ---------- جلب البيانات ---------- */
/* العملات الرقمية: مصادر متعددة بالتتابع (Binance ثم Bybit ثم OKX)، ينتقل للتالي عند الفشل */
async function fetchBN(s){
const b=PAIRS[s].bn,iv=S.tf==="1h"?{bn:"1h",by:"60",ok:"1H"}:{bn:"15m",by:"15",ok:"15m"},errs=[];
const src=[
["Binance",async()=>{const r=await fetch("https://api.binance.com/api/v3/klines?symbol="+b+"&interval="+iv.bn+"&limit=1000");if(!r.ok)throw new Error("HTTP "+r.status);return(await r.json()).map(x=>[+x[0],+x[1],+x[2],+x[3],+x[4]])}],
["Binance-vision",async()=>{const r=await fetch("https://data-api.binance.vision/api/v3/klines?symbol="+b+"&interval="+iv.bn+"&limit=1000");if(!r.ok)throw new Error("HTTP "+r.status);return(await r.json()).map(x=>[+x[0],+x[1],+x[2],+x[3],+x[4]])}],
["Bybit",async()=>{const r=await fetch("https://api.bybit.com/v5/market/kline?category=spot&symbol="+b+"&interval="+iv.by+"&limit=1000");if(!r.ok)throw new Error("HTTP "+r.status);const j=await r.json();if(!j.result||!j.result.list)throw new Error("Bybit");return j.result.list.map(x=>[+x[0],+x[1],+x[2],+x[3],+x[4]])}],
["OKX",async()=>{const r=await fetch("https://www.okx.com/api/v5/market/candles?instId="+b.replace("USDT","-USDT")+"&bar="+iv.ok+"&limit=300");if(!r.ok)throw new Error("HTTP "+r.status);const j=await r.json();if(!j.data)throw new Error("OKX");return j.data.map(x=>[+x[0],+x[1],+x[2],+x[3],+x[4]])}]];
for(const[name,fn]of src){try{const rows=await fn();if(rows.length>=CFG.WARM+20){const o=pack(rows);o.src=name;return o}errs.push(name+": بيانات قليلة")}catch(e){errs.push(name+": "+(e.message||e))}}
throw new Error("كل مصادر العملات فشلت: "+errs.join(" | "))}
async function fetchTD(s){
bump();
const r=await fetch("https://api.twelvedata.com/time_series?symbol="+encodeURIComponent(PAIRS[s].td)+"&interval="+TF[S.tf].td+"&outputsize=1000&order=asc&timezone=UTC&apikey="+encodeURIComponent(S.key));
const j=await r.json();
if(j.status==="error"||!j.values)throw new Error(j.message||"خطأ من Twelve Data");
return pack(j.values.map(v=>[Date.parse(v.datetime.replace(" ","T")+"Z"),+v.open,+v.high,+v.low,+v.close]))}
const REPO="halfb345-web/trading-lab1";
async function fetchGH(s){
const r=await fetch("https://raw.githubusercontent.com/"+REPO+"/data/"+s+"_"+S.tf+".json?b="+Math.floor(Date.now()/6e4));
if(!r.ok){let why="";try{const m=await(await fetch("https://raw.githubusercontent.com/"+REPO+"/data/meta.json?b="+Math.floor(Date.now()/6e4))).json();if(m.errors&&m.errors.length)why=" · السبب: "+m.errors[0].replace(/^.*: /,"")+" من Yahoo (يحجب سيرفرات GitHub). حل: مفتاح Twelve Data"}catch(e){}
throw new Error((r.status===404?"لا توجد بيانات من GitHub":"HTTP "+r.status)+why)}
const j=await r.json(),o=pack(j.t.map((t,i)=>[t,j.o[i],j.h[i],j.l[i],j.c[i]]));o.src=j.src;return o}
function pack(a){a=a.filter(x=>x.every(v=>isFinite(v)));a.sort((x,y)=>x[0]-y[0]);
const g=k=>Float64Array.from(a.map(x=>x[k]));return{t:g(0),o:g(1),h:g(2),l:g(3),c:g(4)}}

async function fetchPair(s){
const D=DATA[s]||(DATA[s]={at:0});D.busy=true;
try{const raw=PAIRS[s].bn?await fetchBN(s):(S.key?await fetchTD(s):await fetchGH(s));
if(raw.c.length<CFG.WARM+20)throw new Error("بيانات قليلة");
D.I=build(raw.o,raw.h,raw.l,raw.c,raw.t);D.src=raw.src||null;D.srcTxt=raw.src||"";D.err=null;D.at=Date.now();processPair(s)}
catch(e){D.err=e.message||String(e);D.at=Date.now();if(/limit|credits|minute|run out/i.test(D.err))tdBlock=Date.now()+65000;render()}
finally{D.busy=false}}

function processPair(s){
const D=DATA[s],I=D.I,n=I.c.length,sp=PAIRS[s].sp;
resolveJournal(ctx,s,I);train(s,sp,I,ctx);
D.fresh=Date.now()-I.t[n-1]<=2.5*TF[S.tf].ms;D.res=null;
if(D.fresh){D.res=evalAt(s,sp,I,n-2,ctx);if(D.res.st==="sig")touchJournal(ctx,s,I,D.res)}
saveCtx(ctx);render()}

async function tick(){
if(document.hidden)return;const now=Date.now(),jobs=[];
for(const s in PAIRS){const D=DATA[s]||(DATA[s]={at:0});if(D.busy||!(PAIRS[s].bn||!S.key))continue;if(now-D.at>=(PAIRS[s].bn?3e4:6e4))jobs.push(fetchPair(s))}
if(S.key&&now>tdBlock&&now-lastTD>=8000&&credits()<780){
let best=null;
for(const s in PAIRS){if(!PAIRS[s].td)continue;const D=DATA[s]||(DATA[s]={at:0});if(D.busy)continue;
const due=!D.at||(now-D.at>=S.refMin*6e4&&!weekendClosed());
if(due&&(!best||D.at<DATA[best].at))best=s}
if(best){lastTD=now;jobs.push(fetchPair(best))}}
await Promise.all(jobs)}
setInterval(tick,4000);document.addEventListener("visibilitychange",tick);

/* ---------- العرض ---------- */
function statusText(s){const D=DATA[s]||{};const P=PAIRS[s];
if(D.busy&&!D.I)return["جارٍ التحميل...",""];
if(D.err&&!D.I)return["خطأ: "+D.err,"neg"];
if(!D.I)return["في الانتظار...",""];
const e=openJ(ctx,s);
if(!D.fresh)return["السوق مغلق/متوقف",""];
const r=D.res;if(!r)return["...",""];
if(r.st==="sig")return[(r.d>0?"فرصة شراء ▲":"فرصة بيع ▼"),r.d>0?"pos":"neg"];
if(e)return["صفقة قيد المتابعة",""];
if(r.st==="banned")return["محظور (أداء سيئ بهذا النوع من السوق)",""];
if(r.st==="wide")return["السبريد واسع مقارنة بالتذبذب",""];
return["لا إشارة",""]}

function render(){
const nTD=Object.keys(PAIRS).filter(s=>PAIRS[s].td).length;
const live=Object.values(DATA).filter(d=>d.I&&d.fresh).length;
$("status").textContent="المصدر: Binance + "+(S.key?"Twelve Data":"Yahoo عبر GitHub")+" · الإطار: "+TF[S.tf].lb+" · أزواج حية: "+live+"/"+Object.keys(PAIRS).length+" · "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",hour12:false});
$("credits").textContent="طلبات Twelve Data اليوم: "+credits()+" / 800"+(S.key?"":" (بدون مفتاح: المصدر GitHub)")+(tdBlock>Date.now()?" · انتظار حد الدقيقة":"");
document.querySelectorAll("[data-tf]").forEach(b=>b.classList.toggle("on",b.dataset.tf===S.tf));
// opportunities
const sigs=Object.keys(PAIRS).filter(s=>DATA[s]&&DATA[s].res&&DATA[s].res.st==="sig"&&openJ(ctx,s)).sort((a,b)=>DATA[b].res.rank-DATA[a].res.rank);
let oh="";
for(const s of sigs){const r=DATA[s].res,e=openJ(ctx,s),h=ctx.mem.hist[s+"|"+S.tf];
const mins=Math.max(0,Math.round((Date.now()-e.ts)/6e4));
oh+='<div class="opp'+(s===sel?" on":"")+'" data-s="'+s+'"><div class="oh"><b>'+s+'</b><span class="tag '+(e.d>0?"buy":"sell")+'">'+(e.d>0?"شراء ▲":"بيع ▼")+'</span><span class="mu">'+(r.regime==="trend"?"سوق اتجاه":"سوق عرضي")+" · منذ "+mins+'د</span></div>'+
'<div class="lv"><div><span>الدخول</span><b>'+f(s,e.entry)+'</b></div><div><span>الوقف SL</span><b class="neg">'+f(s,e.sl)+'</b></div><div><span>الهدف TP</span><b class="pos">'+f(s,e.tp)+'</b></div></div>'+
'<div class="mu">اتفاق '+r.agree+"/"+r.total+" وكيل · نسبة المخاطرة للعائد 1:"+(CFG.TP/CFG.SL).toFixed(2)+(h&&h.n>=10?" · تاريخياً "+h.n+" صفقة، نجاح "+(100*h.w/h.n).toFixed(0)+"%":"")+'</div>'+
'<div class="tb"><i style="width:'+Math.min(100,Math.round(Math.abs(r.score)*200))+'%"></i></div></div>'}
$("opps").innerHTML=oh||'<div class="mu">لا توجد فرص قوية الآن. الوكلاء ينتظرون اتفاقاً كافياً بين استراتيجياتهم، وهذا طبيعي.'+"</div>";
// pairs table
let ph="<tr><th>الزوج</th><th>السعر</th><th>الحالة</th><th>آخر شمعة</th></tr>";
for(const s in PAIRS){const D=DATA[s]||{},[tx,cl]=statusText(s);
ph+='<tr data-s="'+s+'"'+(s===sel?' class="sel"':"")+"><td><b>"+s+'</b></td><td style="direction:ltr;text-align:right">'+(D.I?f(s,D.I.c[D.I.c.length-1]):"-")+'</td><td class="'+cl+'">'+tx+"</td><td>"+(D.I?new Date(D.I.t[D.I.c.length-1]).toLocaleString([],{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:false}):"-")+"</td></tr>"}
$("pairs").innerHTML=ph;
updateChart();renderLearn()}

function updateChart(){
const D=DATA[sel];
if(!D||!D.I){chart.clear(D&&D.err?D.err:"جارٍ تحميل البيانات...");$("ctitle").textContent=sel;return}
const I=D.I,e=openJ(ctx,sel),n=I.c.length;
chart.setData(sel,{t:I.t,o:I.o,h:I.h,l:I.l,c:I.c,e1:I.ema[21],e2:I.ema[50],dec:PAIRS[sel].dec,tfLabel:S.tf==="1h"?"H1":"M15",
lv:e?{d:e.d,entry:e.entry,sl:e.sl,tp:e.tp,te:e.te}:null});
$("ctitle").textContent=sel+" · "+f(sel,I.c[n-1])+(e?(e.d>0?" · شراء":" · بيع"):"")+(D.src==="GC=F"||D.src==="SI=F"?" · عقد آجل "+D.src+" (قد يفرق عن السبوت)":(D.src&&D.src!=="Binance"&&PAIRS[sel].bn?" · مصدر: "+D.src:""))}

function renderLearn(){
const J=ctx.mem.journal,done=J.filter(e=>e.st==="win"||e.st==="loss"),w=done.filter(e=>e.st==="win"),op=J.filter(e=>e.st==="open");
const sumR=done.reduce((a,e)=>a+(e.R||0),0);
$("jsum").innerHTML=[["مفتوحة",op.length,""],["مغلقة",done.length,""],["نسبة النجاح",done.length?(100*w.length/done.length).toFixed(0)+"%":"-",""],["مجموع R",done.length?sumR.toFixed(1):"-",sumR>=0?"pos":"neg"]].map(x=>'<div class="k"><b class="'+x[2]+'">'+x[1]+"</b><span>"+x[0]+"</span></div>").join("");
$("jtab").innerHTML="<tr><th>الزوج</th><th>الاتجاه</th><th>الدخول</th><th>SL</th><th>TP</th><th>النتيجة</th><th>R</th></tr>"+J.slice(-30).reverse().map(e=>"<tr><td>"+e.sym+"</td><td>"+(e.d>0?"شراء":"بيع")+"</td><td>"+f(e.sym,e.entry)+"</td><td>"+f(e.sym,e.sl)+"</td><td>"+f(e.sym,e.tp)+'</td><td class="'+(e.st==="win"?"pos":e.st==="loss"?"neg":"")+'">'+({open:"مفتوحة",win:"ربح",loss:"خسارة",cancel:"أُلغيت"})[e.st]+"</td><td>"+(e.R!=null?e.R.toFixed(2):"-")+"</td></tr>").join("");
const H=Object.entries(ctx.mem.hist).filter(([k])=>k.endsWith("|"+S.tf)).sort((a,b)=>b[1].n-a[1].n);
$("htab").innerHTML="<tr><th>الزوج</th><th>صفقات</th><th>نجاح</th><th>متوسط R</th></tr>"+H.map(([k,h])=>"<tr><td>"+k.split("|")[0]+"</td><td>"+h.n+"</td><td>"+(100*h.w/Math.max(1,h.n)).toFixed(0)+"%</td><td>"+((h.sw-h.sl)/Math.max(1,h.n)).toFixed(2)+"</td></tr>").join("");
$("banned").textContent="الأزواج المحظورة (زوج|نوع السوق): "+(ctx.ban.size?[...ctx.ban].join("، "):"لا يوجد");
$("atab").innerHTML="<tr><th>الوكيل</th><th>النوع</th><th>الثقة</th><th></th><th>اتجاه</th><th>عرضي</th><th>قراراته</th></tr>"+[...ctx.agents].sort((a,b)=>b.overall()-a.overall()).map(a=>"<tr><td>"+a.name+"</td><td>"+FAMAR[a.fam]+"</td><td>"+a.overall().toFixed(2)+'</td><td><div class="tb" style="min-width:70px;margin:0"><i style="width:'+Math.round(a.overall()*100)+'%"></i></div></td><td>'+a.trust("trend").toFixed(2)+"</td><td>"+a.trust("range").toFixed(2)+"</td><td>"+a.n()+"</td></tr>").join("");
const wl=ctx.mem.wisdom.slice(-8).concat(ctx.mem.lessons.slice(-5));
$("wis").innerHTML=wl.length?wl.map(x=>"<li>"+x+"</li>").join(""):'<li class="mu">تظهر بعد تراكم صفقات كافية</li>'}

/* ---------- أحداث ---------- */
document.addEventListener("click",e=>{
const t=e.target.closest("[data-tab]");if(t){document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("on",b===t));document.querySelectorAll(".pane").forEach(p=>p.classList.toggle("on",p.id===t.dataset.tab));return}
const r=e.target.closest("[data-s]");if(r){sel=r.dataset.s;render();$("cv").scrollIntoView({block:"nearest",behavior:"smooth"});return}
const tf=e.target.closest("[data-tf]");if(tf&&tf.dataset.tf!==S.tf){S.tf=tf.dataset.tf;saveS();ctx=makeCtx(S.tf);DATA={};chart.clear("جارٍ تحميل البيانات...");render();tick()}});
$("rv").onclick=()=>chart.reset();
$("key").value=S.key;$("ref").value=String(S.refMin);
$("save").onclick=()=>{S.key=$("key").value.trim();S.refMin=+$("ref").value||15;saveS();tdBlock=0;
for(const s in PAIRS)if(PAIRS[s].td&&DATA[s]){DATA[s].at=0;DATA[s].err=null}render();tick()};
$("wipe").onclick=()=>{if(!confirm("مسح ذاكرة الوكلاء والسجل لهذا الإطار؟"))return;try{localStorage.removeItem(MKEY(S.tf))}catch(e){}ctx=makeCtx(S.tf);DATA={};render();tick()};
render();tick();
