// Fallen Judgment: two independently timed directional beams anchored at cast origin.
// Trusted mode configuration supplies damage, direction and optional story aim.
export const SUN_TIMING=Object.freeze({reach:350,window:250});
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export function createSunCast({casterX,casterY,dir,minX,maxX,total,slope=0}){
 const direction=dir<0?-1:1,x=clamp(casterX+direction*SUN_TIMING.reach,minX,maxX);
 const budget=Math.max(0,Math.round(total)),first=Math.round(budget*11/31);
 return {x0:casterX,y0:casterY,x1:x,y1:casterY+Math.abs(x-casterX)*slope,elapsed:0,phases:[
  {start:250,end:500,height:24,damage:first,spent:false,pulseAt:null},
  {start:750,end:1000,height:45,damage:budget-first,spent:false,pulseAt:null}
 ]};
}
export function stepSunCast(state,dt,targets,{active=()=>true,hit,onPhase=()=>{},onContact=()=>{}}){
 state.elapsed+=dt;
 if(!active())return false;
 for(const p of state.phases){
  if(!active())return false;
  if(p.spent||state.elapsed<p.start||state.elapsed>=p.end)continue;
  p.spent=true;p.pulseAt=state.elapsed;onPhase(p,state);
  for(const e of targets){
   if(!active())return false;
   if(e.dead||e.hidden||e.hp<=0||e.wx<Math.min(state.x0,state.x1)||e.wx>Math.max(state.x0,state.x1)||p.damage<=0)continue;
   const t=state.x1===state.x0?0:(e.wx-state.x0)/(state.x1-state.x0);
   if(Math.abs(e.y-(state.y0+(state.y1-state.y0)*t))>p.height)continue;
   const result=hit(e,p.damage);
   if(result?.damage>0)onContact(e,result.damage,p);
  }
 }
 return active()&&state.phases.some(p=>state.elapsed<p.end);
}
