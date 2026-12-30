// Void Swarm's fixed gravity rift, reconciled with the earlier duel refinement.
// Damage budgets, eligibility/defense, boss immunity and terrain belong to the mode adapter.
export const VOID_SWARM_TIMING=Object.freeze({duration:550,radius:48,height:45,pullSpeed:45,guardFactor:.25});
export function createVoidSwarmRift({x,y,damage}){
 if(![x,y,damage].every(Number.isFinite)||damage<0)throw Error('invalid void swarm rift');
 return {x,y,damage:Math.round(damage),elapsed:0,spent:false};
}
export function stepVoidSwarmRift(r,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,guarded=()=>false,pullFactor=()=>1,move,hit,onBurst=()=>{}}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid rift step');
 if(r.spent||!active())return false;
 const inside=e=>eligible(e)&&Math.abs(e.wx-r.x)<=VOID_SWARM_TIMING.radius&&Math.abs(e.y-r.y)<=VOID_SWARM_TIMING.height;
 const remaining=Math.max(0,VOID_SWARM_TIMING.duration-r.elapsed);
 const step=Math.min(dt,remaining);
 r.elapsed=Math.min(VOID_SWARM_TIMING.duration,r.elapsed+dt);
 for(const e of targets){
  if(!active())return false;
  if(!inside(e))continue;
  const dx=r.x-e.wx;
  const pull=Math.sign(dx)*Math.min(Math.abs(dx),VOID_SWARM_TIMING.pullSpeed*step/1000)*(guarded(e)?VOID_SWARM_TIMING.guardFactor:1)*Math.max(0,Math.min(1,pullFactor(e)));
  if(pull)move(e,pull);
 }
 if(r.elapsed+1e-7<VOID_SWARM_TIMING.duration)return true;
 r.spent=true;onBurst(r);
 for(const e of targets){if(!active())return false;if(inside(e)&&r.damage>0)hit(e,r.damage);}
 return false;
}
// Same bounded collision-aware movement in the browser and trusted story.
export function moveVoidSwarmTarget(e,dx,width,pushOut){
 if(!Number.isFinite(dx)||!Number.isFinite(width)||!Number.isFinite(e.w))return;
 const n=Math.max(1,Math.ceil(Math.abs(dx)/4));
 for(let i=0;i<n;i++){
  e.wx=Math.max(e.w/2,Math.min(width-e.w/2,e.wx+dx/n));
  if(pushOut(e,'wx').wall)break;
 }
}
