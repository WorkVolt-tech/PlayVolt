// Pallbearer's Requiem: preserve the existing refined duel pulse sequence.
// Mode adapters provide trusted total damage, eligible opponents and damage resolution.
export const GRAVE_TIMING=Object.freeze({windup:200,period:300,duration:1300,range:250,height:45});
export function gravePulseDamage(total){
 const n=Math.max(0,Math.round(total)),a=Math.round(n*8/26);
 return [a,a,Math.max(0,n-2*a)];
}
export function graveTargets(f,targets){
 return targets.filter(e=>e!==f&&!e.dead&&!e.hidden&&e.hp>0&&Math.abs(e.wx-f.x)<=GRAVE_TIMING.range&&Math.abs(e.y-f.y)<=GRAVE_TIMING.height);
}
export function createGraveCast(total){
 return {elapsed:0,next:GRAVE_TIMING.windup,step:0,damage:gravePulseDamage(total),contacts:[]};
}
export function stepGraveCast(state,dt,f,targets,{canCast=()=>!f.dead&&f.hp>0,hit,heal=amount=>{if(!f.dead&&f.hp>0)f.hp=Math.min(f.maxHp,f.hp+amount);},onContact=()=>{}}){
 state.elapsed+=dt;
 if(!canCast()||state.elapsed>GRAVE_TIMING.duration||state.step>=3)return false;
 if(state.elapsed<state.next)return true;
 const damage=state.damage[state.step++];
 state.next=state.elapsed+GRAVE_TIMING.period;
 // A missed pulse is consumed. Resolve each target independently against current defenses.
 for(const e of graveTargets(f,targets)){
  if(!canCast())return false;
  const before=e.hp;
  if(damage>0)hit(e,damage);
  const actual=Math.max(0,Math.min(before,before-e.hp));
  if(actual>0){
   if(!f.dead&&f.hp>0)heal(Math.floor(actual*.5));
   state.contacts.push({x:e.wx,y:e.y,t:state.elapsed});
   onContact(e,actual);
  }
 }
 return canCast()&&state.step<3;
}
