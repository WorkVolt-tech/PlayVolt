// Gyro: shared ricochet state. Story keeps its original per-contact spell/rank scaling.
// The prior duel refinement used 3/3/3/3/3/2 normalized damage and 220ms relaunches.
export const GYRO_TIMING=Object.freeze({contacts:6,relaunch:220,offset:55,range:260,life:4000,speed:660,contact:12});
export function createGyroCast({x,y,target,damage}){
 return {x,y,target,damage,elapsed:0,wait:0,contacts:0,visited:new Set(),last:null,done:false,dir:1};
}
export function gyroDamage(total,contact,mode='story'){
 if(mode==='duel'){const base=Math.floor(total/6),remainder=total%6;return base+(contact<remainder?1:0);}
 return total;
}
function choose(st,targets,eligible,origin){
 const list=targets.filter(e=>eligible(e)&&Math.hypot(e.wx-origin.x,e.y-origin.y)<GYRO_TIMING.range);
 const other=list.filter(e=>e!==st.last),pool=other.length?other:list;
 return pool.sort((a,b)=>Number(st.visited.has(a))-Number(st.visited.has(b))||Math.hypot(a.wx-origin.x,a.y-origin.y)-Math.hypot(b.wx-origin.x,b.y-origin.y))[0]||null;
}
export function stepGyroCast(st,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,hit,onContact=()=>{},width=Infinity,wall=()=>Infinity,mode='story'}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid gyro step');
 if(st.done||!active())return false;
 st.elapsed+=dt;if(st.elapsed>GYRO_TIMING.life){st.done=true;return false;}
 if(st.wait>0){st.wait=Math.max(0,st.wait-dt);if(st.wait>1e-7)return true;st.wait=0;}
 if(!eligible(st.target)||!targets.includes(st.target))st.target=choose(st,targets,eligible,{x:st.x,y:st.y});
 const e=st.target;if(!e){st.done=true;return false;}
 const dx=e.wx-st.x,dy=e.y-st.y,d=Math.hypot(dx,dy);
 const travel=Math.min(d,GYRO_TIMING.speed*dt/1000);
 const nx=d?st.x+dx/d*travel:st.x,ny=d?st.y+dy/d*travel:st.y;
 st.dir=Math.sign(dx)||st.dir;
 if(wall(st.x,st.y,nx,ny)<=1){st.done=true;return false;}
 st.x=nx;st.y=ny;
 if(Math.hypot(e.wx-st.x,e.y-st.y)>GYRO_TIMING.contact)return true;
 // A blocked hit ends the chain (as in the prior duel); only accepted contacts consume its budget.
 if(hit(e,gyroDamage(st.damage,st.contacts,mode))===false){st.done=true;return false;}
 st.contacts++;st.visited.add(e);st.last=e;onContact(e,st);
 if(st.contacts>=GYRO_TIMING.contacts){st.done=true;return false;}
 st.target=choose(st,targets,eligible,{x:e.wx,y:e.y});
 if(!st.target){st.done=true;return false;}
 // Prefer another foe, but a lone survivor can be struck again after a real relaunch.
 const dir=Number.isFinite(width)?(e.wx<width/2?1:-1):-st.dir;
 const ox=Math.max(0,Math.min(width,e.wx+dir*GYRO_TIMING.offset)),oy=e.y-12;
 const fraction=wall(e.wx,e.y,ox,oy);
 const safe=Number.isFinite(fraction)?Math.max(0,Math.min(1,fraction-.02)):1;
 st.x=e.wx+(ox-e.wx)*safe;st.y=e.y+(oy-e.y)*safe;st.wait=GYRO_TIMING.relaunch;
 return true;
}
