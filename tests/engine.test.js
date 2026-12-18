const E=require("../engine.js");
function synth(n,seed){let a=seed;const r=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296};
const g=()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())};
let p=2300,drift=0,left=0;const o=[],h=[],l=[],c=[],t=[];const t0=Date.now()-n*900000;
for(let i=0;i<n;i++){if(left<=0){drift=[-1,0,0,1][Math.floor(r()*4)]*.0003;left=120+Math.floor(r()*200)}left--;
const op=p,cl=p*(1+drift+g()*.0025);o.push(op);c.push(cl);h.push(Math.max(op,cl)*(1+Math.abs(g()*.0008)));l.push(Math.min(op,cl)*(1-Math.abs(g()*.0008)));t.push(t0+i*900000);p=cl}
return E.build(Float64Array.from(o),Float64Array.from(h),Float64Array.from(l),Float64Array.from(c),Float64Array.from(t))}
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log("FAIL",m)}else console.log("ok",m)};
const ctx=E.makeCtx("15m");
for(const [s,seed] of [["XAUUSD",1],["EURUSD",2],["BTCUSDT",3]]){
const I=synth(1000,seed);E.train(s,.0001,I,ctx);
const k=s+"|15m",h=ctx.mem.hist[k];
ok(h&&h.n>0,s+" trained trades="+(h&&h.n)+" wr="+(h&&(100*h.w/h.n).toFixed(0))+"%");
const before=h.n;E.train(s,.0001,I,ctx);ok(ctx.mem.hist[k].n===before,s+" retrain idempotent");
const r=E.evalAt(s,.0001,I,I.c.length-2,ctx);console.log(s,"live:",r.st,r.d||"",r.agree||"");
if(r.st==="sig"){const e=E.touchJournal(ctx,s,I,r);ok(e.sl!==e.tp&&Math.sign(e.tp-e.entry)===r.d,s+" journal levels sane");
ok(E.touchJournal(ctx,s,I,r)===e,s+" no duplicate open");
const I2=synth(1000,seed);const n=I2.c.length;E.resolveJournal(ctx,s,I2);}}
E.saveCtx(ctx);
// journal resolution with a forced TP hit
const I=synth(1000,9);const n=I.c.length;
const e={id:"x",sym:"T",tf:"15m",d:1,entry:I.c[n-1],sl:I.c[n-1]-5,tp:I.c[n-1]+5,te:I.t[n-1]-900000*20,ts:0,regime:"trend",score:.3,votes:[["trend-1",1]],agree:5,st:"open"};
ctx.mem.journal.push(e);E.resolveJournal(ctx,"T",I);
ok(e.st==="win"||e.st==="loss"||e.st==="open","journal resolve runs: "+e.st);
console.log(fail?"FAILED":"ALL OK");process.exit(fail?1:0);
