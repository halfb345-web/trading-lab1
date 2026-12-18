"use strict";
/* يجلب شموع حقيقية من Yahoo Finance ويكتبها كملفات JSON (يشتغل داخل GitHub Actions) */
const fs=require("fs"),path=require("path");
const Y={XAUUSD:["XAUUSD=X","GC=F"],XAGUSD:["XAGUSD=X","SI=F"],WTI:["CL=F"],EURUSD:["EURUSD=X"],GBPUSD:["GBPUSD=X"],USDJPY:["USDJPY=X","JPY=X"],USDCHF:["USDCHF=X","CHF=X"],AUDUSD:["AUDUSD=X"],USDCAD:["USDCAD=X","CAD=X"]};
const TFS={"15m":{interval:"15m",range:"30d"},"1h":{interval:"60m",range:"6mo"}};
function parse(j,limit){const r=j&&j.chart&&j.chart.result&&j.chart.result[0];if(!r||!r.timestamp)return null;
const q=r.indicators.quote[0],o={t:[],o:[],h:[],l:[],c:[]};
r.timestamp.forEach((s,i)=>{const v=[q.open[i],q.high[i],q.low[i],q.close[i]];if(v.every(x=>typeof x==="number"&&x>0)){o.t.push(s*1000);o.o.push(v[0]);o.h.push(v[1]);o.l.push(v[2]);o.c.push(v[3])}});
if(o.t.length<200)return null;
if(limit&&o.t.length>limit)for(const k in o)o[k]=o[k].slice(-limit);return o}
const ERR=[];
async function get(ticker,tf){
for(const host of["query1","query2"])for(let a=0;a<2;a++){
try{const r=await fetch("https://"+host+".finance.yahoo.com/v8/finance/chart/"+encodeURIComponent(ticker)+"?interval="+TFS[tf].interval+"&range="+TFS[tf].range+"&includePrePost=false",{headers:{"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",Accept:"application/json"}});
if(!r.ok)throw new Error("HTTP "+r.status);const p=parse(await r.json(),1000);if(p)return p;throw new Error("بيانات ناقصة")}catch(e){ERR.push(ticker+" "+tf+" "+host+": "+e.message);await new Promise(x=>setTimeout(x,800))}}
return null}
const TD={XAUUSD:"XAU/USD",XAGUSD:"XAG/USD",WTI:"WTI/USD",EURUSD:"EUR/USD",GBPUSD:"GBP/USD",USDJPY:"USD/JPY",USDCHF:"USD/CHF",AUDUSD:"AUD/USD",USDCAD:"USD/CAD"};
async function getTD(sym,tf){const k=process.env.TD_KEY;if(!k)return null;
try{const r=await fetch("https://api.twelvedata.com/time_series?symbol="+encodeURIComponent(TD[sym])+"&interval="+(tf==="1h"?"1h":"15min")+"&outputsize=1000&order=asc&timezone=UTC&apikey="+k);const j=await r.json();
if(!j.values)throw new Error(j.message||"no values");const o={t:[],o:[],h:[],l:[],c:[]};
for(const v of j.values){o.t.push(Date.parse(v.datetime.replace(" ","T")+"Z"));o.o.push(+v.open);o.h.push(+v.high);o.l.push(+v.low);o.c.push(+v.close)}
return o.t.length>=200?o:null}catch(e){ERR.push("twelvedata "+sym+" "+tf+": "+e.message);return null}}
async function main(){const out=process.argv[2]||"out";fs.mkdirSync(out,{recursive:true});let ok=0;const meta={at:new Date().toISOString(),src:{}};
for(const sym in Y)for(const tf in TFS){let done=false;
for(const tk of Y[sym]){const p=await get(tk,tf);if(p){p.src=tk;fs.writeFileSync(path.join(out,sym+"_"+tf+".json"),JSON.stringify(p));meta.src[sym+"_"+tf]=tk;ok++;done=true;break}}
if(!done){const p=await getTD(sym,tf);if(p){p.src="twelvedata";fs.writeFileSync(path.join(out,sym+"_"+tf+".json"),JSON.stringify(p));meta.src[sym+"_"+tf]="twelvedata";ok++;done=true}}
if(!done)console.error("FAILED",sym,tf)}
meta.ok=ok;meta.errors=ERR.slice(0,40);fs.writeFileSync(path.join(out,"meta.json"),JSON.stringify(meta,null,1));
console.log("written",ok,"files");ERR.slice(0,10).forEach(e=>console.log(e))}
if(require.main===module)main();else module.exports={parse};
