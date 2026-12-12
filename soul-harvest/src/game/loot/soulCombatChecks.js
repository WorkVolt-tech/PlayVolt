import { enemyHurtboxes } from '../entities/enemyHurtboxes.js';
// Pure helpers shared by weapon soul delivery and its regression tests.
// Segment versus expanded rectangle; returns first normalized contact, or Infinity.
export function contact(ax,ay,bx,by,left,top,right,bottom){
 let lo=0,hi=1;
 for(const [p,d,min,max] of [[ax,bx-ax,left,right],[ay,by-ay,top,bottom]]){
  if(Math.abs(d)<1e-9){if(p<min||p>max)return Infinity;continue;}
  const u=(min-p)/d,v=(max-p)/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return Infinity;
 }
 return lo;
}
export function wallContact(platforms,ax,ay,bx,by){
 let hit=Infinity;for(const q of platforms)if(q.kind==='solid'&&!q.off&&!q.spirit)hit=Math.min(hit,contact(ax,ay,bx,by,q.wx,q.y,q.wx+q.w,q.y+q.h));return hit;
}
export function enemyContact(e,ax,ay,bx,by,rx,ry){
 let t=Infinity;for(const b of enemyHurtboxes(e))t=Math.min(t,contact(ax,ay,bx,by,b.left-rx,b.top-ry,b.right+rx,b.bottom+ry));return t;
}
export function visible(x,y,cam,w,h,margin=80){return x>=cam.x-margin&&x<=cam.x+w+margin&&y>=cam.y-margin&&y<=cam.y+h+margin;}
export function nextSoulShot(counters,type,every){
 const n=(counters[type]||0)+1;counters[type]=n%every;return n===every;
}
export function applySoulControl(e,kind,duration,now=Date.now()){
 if(!e||e.dead||e.hidden||e.isBoss)return false;
 const cd=kind==='frozen'?'iceCD':'soulRootCD';
 if((e[cd]||0)>now)return false;
 e[kind]=Math.max(e[kind]||0,duration);e[cd]=now+(kind==='frozen'?3000:Math.max(1200,duration+450));return true;
}
