import {mapVisit} from '../mapVisit.js';
const LIMIT=24,life=700,finite=(n,b)=>Number.isFinite(n)&&Math.abs(n)<=b;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),round=n=>Math.round(n*10)/10;
const colors=/^#[0-9a-f]{6}$/i;
const kinds=new Set(['particle','jump','airjump','wallkick','dash','blink','slide','sidestep','land']);
let visit=-1,serial=Math.floor(Math.random()*1e9),queue=[],scope=0;
function reset(){const v=mapVisit();if(v!==visit){visit=v;queue=[];}}
export function withPlayerVisuals(fn){scope++;try{return fn();}finally{scope--;}}
export function recordParticle(x,y,col,n,speed){if(scope)emitVisual('particle',x,y,col,n,speed);}
export function emitVisual(kind,x,y,col,n=1,speed=1,dir=1){
 reset();if(typeof col==='string'&&/^#[0-9a-f]{3}$/i.test(col))col='#'+col.slice(1).split('').map(c=>c+c).join('');const e=validateVisual([++serial,kind,x,y,col,n,speed,dir,0]);if(!e)return;
 queue.push({e,at:performance.now()});const particle=kind==='particle',cap=particle?16:8;const same=queue.filter(o=>(o.e[1]==='particle')===particle);if(same.length>cap)queue.splice(queue.indexOf(same[0]),1);
}
export function validateVisual(e){
 if(!Array.isArray(e)||!Number.isSafeInteger(e[0])||!kinds.has(e[1])||!finite(e[2],30000)||!finite(e[3],10000)||typeof e[4]!=='string'||!colors.test(e[4])||!finite(e[5],1000)||!finite(e[6],1000)||!finite(e[8],1000)||e[8]<0)return null;
 return [e[0],e[1],round(e[2]),round(e[3]),e[4],Math.round(clamp(e[5],1,18)),round(clamp(e[6],0,12)),e[7]===-1?-1:1,round(e[8])];
}
export function captureVisualEvents(now=performance.now()){
 reset();queue=queue.filter(o=>now-o.at<life);return queue.map(({e,at})=>[...e.slice(0,8),round(now-at)]);
}
const hash=(id,i)=>((Math.imul(id+i*97,2654435761)>>>0)%10000)/10000;
export function drawVisualEvent(ctx,e,age,camX=0,camY=0){
 const [id,kind,wx,wy,col,n,speed,dir]=e,x=wx-camX,y=wy-camY;
 const duration=kind==='particle'?620:340,k=clamp(age/duration,0,1);if(k>=1)return;
 ctx.save();try{
 ctx.globalAlpha=1-k;ctx.fillStyle=ctx.strokeStyle=col;
 if(kind==='particle'){
  const t=age/16.67;
  for(let i=0;i<n;i++){const vx=(hash(id,i*3)-.5)*speed,vy=(hash(id,i*3+1)-.5)*speed-1.5;ctx.beginPath();ctx.arc(x+vx*t,y+vy*t+.04*t*t,Math.max(.7,(1.5+hash(id,i*3+2)*2.5)*(1-k*.4)),0,Math.PI*2);ctx.fill();}
 }else{
  const vertical=['dash','blink','sidestep','wallkick'].includes(kind);
  ctx.lineWidth=2.5*(1-k)+.6;ctx.globalCompositeOperation='lighter';
  ctx.beginPath();ctx.ellipse(x-(vertical?dir*k*10:0),y,vertical?3+k*10:8+k*24,vertical?10+k*19:3+k*9,0,0,Math.PI*2);ctx.stroke();
 }
 }finally{ctx.restore();}
}
export function createVisualPlayback(){
 const seen=new Map(),active=[];
 return {accept(rows,now,delay=0){
  for(const [id,t] of seen)if(now-t>2500)seen.delete(id);
  for(const raw of Array.isArray(rows)?rows.slice(-LIMIT):[]){
   const e=validateVisual(raw);if(!e||seen.has(e[0])||e[8]+Math.max(0,delay)>life)continue;
   seen.set(e[0],now);active.push({e,at:now-Math.min(e[8],e[1]==='particle'?300:100)});
  }
  while(seen.size>128)seen.delete(seen.keys().next().value);
  if(active.length>48)active.splice(0,active.length-48);
 },draw(ctx,now,x,y){
  for(let i=active.length-1;i>=0;i--){const o=active[i],age=now-o.at;if(age>=life){active.splice(i,1);continue;}drawVisualEvent(ctx,o.e,age,x,y);}
 }};
}
// Local particles already use their native renderer. Movement rings use the
// exact same visual function as remote playback.
export function drawLocalMovement(ctx,now,x,y){reset();for(const o of queue)if(o.e[1]!=='particle')drawVisualEvent(ctx,o.e,now-o.at,x,y);}
