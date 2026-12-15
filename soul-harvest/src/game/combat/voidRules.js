// Emperor's Eclipse: fixed singularity, increasing horizontal attraction and one collapse.
// Mode adapters own opponent eligibility, dodge/ward, guard, collision and damage resolution.
export const VOID_TIMING=Object.freeze({duration:1500,window:250,reach:200,pullRadius:110,collapseRadius:65,height:70,minSpeed:65,maxSpeed:170});
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function createVoidCast({casterX,casterY,targetX,minX,maxX,total}){
 const x=clamp(clamp(targetX,casterX-VOID_TIMING.reach,casterX+VOID_TIMING.reach),minX,maxX);
 return {x,y:casterY,elapsed:0,damage:Math.max(0,Math.round(total)),spent:false,collapseAt:null};
}
export function voidPullSpeed(elapsed){
 return VOID_TIMING.minSpeed+(VOID_TIMING.maxSpeed-VOID_TIMING.minSpeed)*clamp(elapsed/VOID_TIMING.duration,0,1);
}
export function stepVoidCast(state,dt,targets,{
 active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,guarded=()=>false,pullFactor=()=>1,
 move,hit,onCollapse=()=>{},onContact=()=>{}
}){
 state.elapsed+=dt;
 if(!active()||state.elapsed>VOID_TIMING.duration+VOID_TIMING.window)return false;
 const inside=(e,r)=>eligible(e)&&Math.abs(e.wx-state.x)<=r&&Math.abs(e.y-state.y)<=VOID_TIMING.height;
 if(state.elapsed<VOID_TIMING.duration){
  for(const e of targets){
   if(!active())return false;
   if(!inside(e,VOID_TIMING.pullRadius))continue;
   const dx=state.x-e.wx;
   const distance=Math.sign(dx)*Math.min(Math.abs(dx),voidPullSpeed(state.elapsed)*dt/1000)*(guarded(e)?.25:1)*clamp(pullFactor(e),0,1);
   if(distance)move(e,distance);
  }
 }else if(!state.spent){
  state.spent=true;state.collapseAt=state.elapsed;onCollapse(state);
  for(const e of targets){
   if(!active())return false;
   if(!inside(e,VOID_TIMING.collapseRadius)||state.damage<=0)continue;
   const result=hit(e,state.damage);
   if(result?.damage>0)onContact(e,result.damage);
  }
 }
 return active()&&state.elapsed<VOID_TIMING.duration+VOID_TIMING.window;
}
