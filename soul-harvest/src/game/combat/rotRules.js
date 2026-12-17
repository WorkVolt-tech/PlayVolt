// Tyrant's Blight: one stationary, telegraphed expanding poison cloud.
// Preserve the refined duel timing; callers provide trusted mode damage and geometry.
export const ROT_TIMING=Object.freeze({windup:450,period:500,duration:2800,growth:2000,minRadius:35,maxRadius:95,reach:300,height:45,poisonDuration:4000});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function rotPulseDamage(total){
 const n=Math.max(0,Math.round(total));
 const weights=[6,6,6,6,5];
 // Allocate via cumulative weights so rounding never changes the total budget.
 let cumulative=0,previous=0;
 return weights.map(w=>{cumulative+=w;const next=Math.round(n*cumulative/29),d=next-previous;previous=next;return d;});
}
export function createRotCast({casterX,targetX,groundY,minX,maxX,total}){
 const x=clamp(clamp(targetX,casterX-ROT_TIMING.reach,casterX+ROT_TIMING.reach),minX,maxX);
 return {x,y:groundY(x),elapsed:0,next:ROT_TIMING.windup,step:0,radius:ROT_TIMING.minRadius,damage:rotPulseDamage(total),pulseAt:null};
}
export function rotRadius(elapsed){
 return ROT_TIMING.minRadius+(ROT_TIMING.maxRadius-ROT_TIMING.minRadius)*clamp((elapsed-ROT_TIMING.windup)/ROT_TIMING.growth,0,1);
}
export function stepRotCast(state,dt,targets,{active=()=>true,heightAboveGround=e=>state.y-e.y,hit,poison=()=>{},onPulse=()=>{},onContact=()=>{}}){
 state.elapsed+=dt;
 if(!active()||state.elapsed>=ROT_TIMING.windup+ROT_TIMING.duration||state.step>=5)return false;
 state.radius=rotRadius(state.elapsed);
 if(state.elapsed<state.next)return true;
 const damage=state.damage[state.step++];
 state.next=state.elapsed+ROT_TIMING.period;
 state.pulseAt=state.elapsed;
 onPulse(state);
 // Missed pulses are consumed; check current positions and defenses at each pulse.
 for(const e of targets){
  if(!active())return false;
  if(e.dead||e.hidden||e.hp<=0||Math.abs(e.wx-state.x)>state.radius||Math.abs(heightAboveGround(e))>ROT_TIMING.height)continue;
  if(damage<=0)continue;
  // The hit resolver owns defense/guard/ward/reflect and returns the resolved result.
  const result=hit(e,damage);
  if(!result||result.damage<=0)continue;
  if(!result.guarded&&!e.dead&&e.hp>0)poison(e,ROT_TIMING.poisonDuration);
  onContact(e,result.damage);
 }
 return active()&&state.step<5;
}
