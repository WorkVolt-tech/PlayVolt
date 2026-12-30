// Original form effect target selection and hit formulas.
export const formFoesNear=(targets,x,y,r,n=99)=>targets.filter(e=>!e.dead&&!e.hidden&&Math.hypot(e.wx-x,e.y-y)<r).sort((a,b)=>Math.hypot(a.wx-x,a.y-y)-Math.hypot(b.wx-x,b.y-y)).slice(0,n);
export function resolveFormEcho(targets,x,y,d,R,hit){for(const e of formFoesNear(targets,x,y,R))hit(e,d);}
export function resolveFormShards(targets,x,y,d,n,skip,{random=Math.random,critChance,critMult,hit,onShard=()=>{}}){
 for(const e of formFoesNear(targets,x,y,200,n+1).filter(e=>e!==skip).slice(0,n)){
  const crit=random()<critChance();hit(e,d*(crit?critMult():1),crit);onShard(e);
 }
}
export function createMasteryWave(f,dir,dist,dmg){return {x0:f.x,y:f.y+10,dir,dist,dmg,t:0,hit:new Set()};}
export function advanceMasteryWave(w,dt,targets,hit){
 w.t+=dt;const x=w.x0+w.dir*w.t*.55;
 for(const e of targets)if(!e.dead&&!w.hit.has(e)&&Math.abs(e.wx-x)<22&&Math.abs(e.y-w.y)<50){w.hit.add(e);hit(e,w.dmg);e.vy=Math.min(e.vy||0,-4);}
 return w.t*.55<w.dist;
}

// Original heavy-form quake contact and control.
export function resolveFormQuake(targets,x,y,d,R,hit,knock){for(const e of formFoesNear(targets,x,y,R)){hit(e,d);if(!e.isBoss){e.vy=Math.min(e.vy||0,-5);e.stun=Math.max(e.stun||0,500);knock(e,Math.sign(e.wx-x)||1,4);}}}
