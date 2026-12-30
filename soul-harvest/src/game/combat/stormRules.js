// Thunderlock Surge: the refined three independent full-height lightning columns.
// Explicit mode damage budget, world bounds, eligible targets and hit resolution.
export const STORM_TIMING=Object.freeze({windup:350,spacing:260,window:220,radius:28,reach:300,offset:48});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function createStormCast({casterX,targetX,minX,maxX,total}){
 const low=Math.max(minX,casterX-STORM_TIMING.reach),high=Math.min(maxX,casterX+STORM_TIMING.reach);
 const center=clamp(targetX,low,high),budget=Math.max(0,Math.round(total));
 let paid=0;
 const columns=[0,-STORM_TIMING.offset,STORM_TIMING.offset].map((offset,i)=>{
  const start=STORM_TIMING.windup+i*STORM_TIMING.spacing;
  const cumulative=Math.round(budget*(i+1)/3),damage=cumulative-paid;paid=cumulative;
  return {x:clamp(center+offset,low,high),start,end:start+STORM_TIMING.window,damage,spent:false,pulseAt:null};
 });
 return {elapsed:0,columns};
}
export function stepStormCast(state,dt,targets,{active=()=>true,hit,onStrike=()=>{},onContact=()=>{}}){
 state.elapsed+=dt;
 if(!active())return false;
 for(const c of state.columns){
  if(!active())return false;
  if(c.spent||state.elapsed<c.start||state.elapsed>=c.end)continue;
  c.spent=true;c.pulseAt=state.elapsed;onStrike(c);
  for(const e of targets){
   if(!active())return false;
   if(e.dead||e.hidden||e.hp<=0||Math.abs(e.wx-c.x)>STORM_TIMING.radius||c.damage<=0)continue;
   // No automatic stun or status. The trusted hit resolver applies defenses.
   const result=hit(e,c.damage);
   if(result?.damage>0)onContact(e,result.damage,c);
  }
 }
 return active()&&state.columns.some(c=>state.elapsed<c.end);
}
