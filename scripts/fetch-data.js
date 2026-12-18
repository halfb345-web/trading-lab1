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
async function get(ticker,tf){
for(const host of["query1","query2"])for(let a=0;a<2;a++){
try{const r=await fetch("https://"+host+".finance.yahoo.com/v8/finance/chart/"+encodeURIComponent(ticker)+"?interval="+TFS[tf].interval+"&range="+TFS[tf].range+"&includePrePost=false",{headers:{"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",Accept:"application/json"}});
if(!r.ok)throw new Error("HTTP "+r.status);const p=parse(await r.json(),1000);if(p)return p}catch(e){await new Promise(x=>setTimeout(x,800))}}
return null}
async function main(){const out=process.argv[2]||"out";fs.mkdirSync(out,{recursive:true});let ok=0;const meta={at:new Date().toISOString(),src:{}};
for(const sym in Y)for(const tf in TFS){let done=false;
for(const tk of Y[sym]){const p=await get(tk,tf);if(p){p.src=tk;fs.writeFileSync(path.join(out,sym+"_"+tf+".json"),JSON.stringify(p));meta.src[sym+"_"+tf]=tk;ok++;done=true;break}}
if(!done)console.error("FAILED",sym,tf)}
fs.writeFileSync(path.join(out,"meta.json"),JSON.stringify(meta));
console.log("written",ok,"files");if(!ok)process.exit(1)}
if(require.main===module)main();else module.exports={parse};
