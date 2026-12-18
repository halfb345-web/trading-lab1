"use strict";
/* شارت شموع بأسلوب MT5: خلفية سوداء، EMA، مستويات الدخول/SL/TP، تحريك وتكبير */
const PR=66,TB=22;
function niceStep(r){const e=Math.pow(10,Math.floor(Math.log10(r))),f=r/e;return(f<1.5?1:f<3.5?2:f<7.5?5:10)*e}
function fmtT(t){const d=new Date(t);return d.getHours()+d.getMinutes()===0?d.toLocaleDateString([],{day:"2-digit",month:"short"}):d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",hour12:false})}
class Chart{
constructor(cv){this.cv=cv;this.x=cv.getContext("2d");this.d=null;this.sym=null;this.bars=110;this.end=0;this.m=null;this.ptr=new Map();this.lastDist=0;
cv.style.touchAction="none";
cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);this.ptr.set(e.pointerId,{x:e.offsetX,y:e.offsetY});if(this.ptr.size===2)this.lastDist=this.dist();this.m={x:e.offsetX,y:e.offsetY};this.draw()});
cv.addEventListener("pointermove",e=>{const p=this.ptr.get(e.pointerId);
if(p){if(this.ptr.size===1){this.end-=(e.offsetX-p.x)/this.bw();this.clamp()}
p.x=e.offsetX;p.y=e.offsetY;
if(this.ptr.size===2){const d=this.dist();if(this.lastDist&&d)this.bars=Math.min(400,Math.max(20,this.bars*this.lastDist/d));this.lastDist=d;this.clamp()}}
this.m={x:e.offsetX,y:e.offsetY};this.draw()});
const up=e=>{this.ptr.delete(e.pointerId);this.lastDist=0;if(e.pointerType!=="mouse")this.m=null;this.draw()};
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
cv.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"){this.m=null;this.draw()}});
cv.addEventListener("wheel",e=>{e.preventDefault();this.bars=Math.min(400,Math.max(20,this.bars*(e.deltaY>0?1.12:1/1.12)));this.clamp();this.draw()},{passive:false});
if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>this.draw()).observe(cv)}
dist(){const a=[...this.ptr.values()];return a.length<2?0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}
bw(){return Math.max(1,(this.cv.clientWidth-PR)/this.bars)}
clamp(){const n=this.d?this.d.t.length:0;this.end=Math.min(n+this.bars*.5,Math.max(this.bars*.3,this.end))}
reset(){const n=this.d?this.d.t.length:0;this.bars=110;this.end=n+24;this.draw()}
/* d: {t,o,h,l,c,e1,e2,dec,lv} */
setData(sym,d){const old=this.d?this.d.t.length:0,wasEdge=this.end>=old+1;
this.d=d;if(sym!==this.sym){this.sym=sym;this.bars=110;this.end=d.t.length+24}else if(wasEdge)this.end+=d.t.length-old;
this.clamp();this.draw()}
clear(msg){this.d=null;this.sym=null;this.msg=msg||"";this.draw()}
draw(){const cv=this.cv,x=this.x,dpr=window.devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle="#000";x.fillRect(0,0,W,H);x.font="11px Consolas,Menlo,monospace";
const d=this.d;
if(!d){x.fillStyle="#7a8594";x.textAlign="center";x.fillText(this.msg||"لا توجد بيانات بعد...",W/2,H/2);return}
const n=d.t.length,pw=W-PR,ph=H-TB,bw=this.bw(),left=this.end-this.bars,i0=Math.max(0,Math.floor(left)),i1=Math.min(n-1,Math.ceil(this.end));
let mn=Infinity,mx=-Infinity;for(let i=i0;i<=i1;i++){if(d.l[i]<mn)mn=d.l[i];if(d.h[i]>mx)mx=d.h[i]}
const lv=d.lv;if(lv){for(const v of[lv.sl,lv.tp,lv.entry]){if(v<mn)mn=v;if(v>mx)mx=v}}
if(!isFinite(mn)||mn===mx){mn=(d.c[n-1]||1)*.999;mx=mn*1.002}
const pad=(mx-mn)*.06;mn-=pad;mx+=pad;
const Y=v=>ph*(1-(v-mn)/(mx-mn)),X=i=>(i-left+.5)*bw,dec=d.dec;
x.textAlign="left";x.lineWidth=1;
// grid + price axis
const step=niceStep((mx-mn)/6);x.strokeStyle="#1b1f27";x.fillStyle="#9aa4b2";
for(let v=Math.ceil(mn/step)*step;v<mx;v+=step){const y=Math.round(Y(v))+.5;x.beginPath();x.moveTo(0,y);x.lineTo(pw,y);x.stroke();x.fillText(v.toFixed(dec),pw+6,y+4)}
const k=Math.max(1,Math.ceil(95/bw));
for(let i=Math.max(0,Math.ceil(left));i<=i1;i++){if(i%k)continue;const xx=Math.round(X(i))+.5;x.beginPath();x.moveTo(xx,0);x.lineTo(xx,ph);x.stroke();x.fillText(fmtT(d.t[i]),xx-16,H-7)}
x.strokeStyle="#3a414d";x.beginPath();x.moveTo(pw+.5,0);x.lineTo(pw+.5,ph);x.moveTo(0,ph+.5);x.lineTo(W,ph+.5);x.stroke();
// clip plot
x.save();x.beginPath();x.rect(0,0,pw,ph);x.clip();
// level zones (behind candles)
let si=-1;
if(lv){si=0;for(let i=n-1;i>=0;i--)if(d.t[i]<=lv.te){si=i;break}
const x0=Math.max(0,X(si)),ye=Y(lv.entry);
x.fillStyle="rgba(0,200,120,.13)";x.fillRect(x0,Math.min(ye,Y(lv.tp)),pw-x0,Math.abs(Y(lv.tp)-ye));
x.fillStyle="rgba(240,70,70,.13)";x.fillRect(x0,Math.min(ye,Y(lv.sl)),pw-x0,Math.abs(Y(lv.sl)-ye))}
// EMAs
for(const[arr,col]of[[d.e1,"#f0b90b"],[d.e2,"#4da3ff"]]){if(!arr)continue;x.strokeStyle=col;x.lineWidth=1.2;x.beginPath();let st=false;
for(let i=i0;i<=i1;i++){const xx=X(i),yy=Y(arr[i]);if(!st){x.moveTo(xx,yy);st=true}else x.lineTo(xx,yy)}x.stroke()}
// candles
const cw=Math.max(1,Math.floor(bw*.7));
for(let i=i0;i<=i1;i++){const up=d.c[i]>=d.o[i],col=up?"#26d07c":"#f0463c",xx=Math.round(X(i));
x.strokeStyle=col;x.fillStyle=col;x.lineWidth=1;
x.beginPath();x.moveTo(xx+.5,Y(d.h[i]));x.lineTo(xx+.5,Y(d.l[i]));x.stroke();
const yo=Y(d.o[i]),yc=Y(d.c[i]);x.fillRect(xx-Math.floor(cw/2),Math.min(yo,yc),cw,Math.max(1,Math.abs(yo-yc)))}
// level lines
x.lineWidth=1;
if(lv){const x0=Math.max(0,X(si)),L=[[lv.tp,"#26d07c","TP"],[lv.entry,"#f0b90b","ENTRY"],[lv.sl,"#f0463c","SL"]];
x.setLineDash([6,4]);for(const[v,c,tx]of L){x.strokeStyle=c;x.beginPath();x.moveTo(x0,Math.round(Y(v))+.5);x.lineTo(pw,Math.round(Y(v))+.5);x.stroke()}x.setLineDash([]);
for(const[v,c,tx]of L){x.fillStyle=c;x.textAlign="left";x.fillText(tx,Math.max(4,x0+6),Y(v)-4)}
// entry marker
const mx0=X(si),buy=lv.d>0,my=buy?Y(d.l[si])+10:Y(d.h[si])-10;
x.fillStyle=buy?"#26d07c":"#f0463c";x.beginPath();
if(buy){x.moveTo(mx0,my-7);x.lineTo(mx0-6,my+4);x.lineTo(mx0+6,my+4)}else{x.moveTo(mx0,my+7);x.lineTo(mx0-6,my-4);x.lineTo(mx0+6,my-4)}x.fill()}
// last price line
const lc=d.c[n-1],ly=Math.round(Y(lc))+.5;x.strokeStyle="#6b7686";x.setLineDash([2,3]);x.beginPath();x.moveTo(0,ly);x.lineTo(pw,ly);x.stroke();x.setLineDash([]);
// crosshair
const m=this.m;let ro="";
if(m&&m.x<pw&&m.y<ph){x.strokeStyle="#6b7686";x.setLineDash([3,3]);x.beginPath();x.moveTo(m.x+.5,0);x.lineTo(m.x+.5,ph);x.moveTo(0,m.y+.5);x.lineTo(pw,m.y+.5);x.stroke();x.setLineDash([]);
const bi=Math.round(m.x/bw+left-.5);if(bi>=0&&bi<n)ro=new Date(d.t[bi]).toLocaleString([],{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:false})+"  O "+d.o[bi].toFixed(dec)+"  H "+d.h[bi].toFixed(dec)+"  L "+d.l[bi].toFixed(dec)+"  C "+d.c[bi].toFixed(dec)}
x.restore();
// price tags on axis
const tag=(v,bg,fg,txt)=>{const y=Y(v);if(y<0||y>ph)return;x.fillStyle=bg;x.fillRect(pw,y-8,PR,16);x.fillStyle=fg;x.textAlign="left";x.fillText(txt||v.toFixed(dec),pw+5,y+4)};
if(lv){tag(lv.tp,"#26d07c","#000");tag(lv.entry,"#f0b90b","#000");tag(lv.sl,"#f0463c","#fff")}
tag(lc,d.c[n-1]>=d.o[n-1]?"#26d07c":"#f0463c",d.c[n-1]>=d.o[n-1]?"#000":"#fff");
if(m&&m.x<pw&&m.y<ph)tag(mn+(1-m.y/ph)*(mx-mn),"#3a414d","#fff");
// header
x.textAlign="left";x.fillStyle="#cfd6df";x.fillText((this.sym||"")+" · "+(d.tfLabel||""),8,14);
x.fillStyle="#f0b90b";x.fillText("EMA21",8,28);x.fillStyle="#4da3ff";x.fillText("EMA50",58,28);
if(ro){x.fillStyle="#9aa4b2";x.fillText(ro,8,42)}}}
