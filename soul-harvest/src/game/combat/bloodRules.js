// Sable Flurry: four separate directional slashes, with a shared damage budget.
// Provisional timings for the previously unfinished active. Mode supplies trusted
// damage, eligibility, interruption, terrain and defense resolution.
export const BLOOD_TIMING=Object.freeze({windup:220,spacing:140,window:120,reach:145,height:65});
export function createBloodCast({dir,total}){
 const budget=Math.max(0,Math.round(total)),base=Math.floor(budget/4),rem=budget%4;
 return {dir:dir<0?-1:1,elapsed:0,phases:Array.from({length:4},(_,i)=>{
  const start=BLOOD_TIMING.windup+i*BLOOD_TIMING.spacing;
  return {start,end:start+BLOOD_TIMING.window,damage:base+(i<rem?1:0),spent:false,pulseAt:null,x:null,y:null};
 })};
}
export function stepBloodCast(state,dt,fighter,targets,{active=()=>!fighter.dead&&fighter.hp>0,eligible=e=>e!==fighter&&!e.dead&&!e.hidden&&e.hp>0,clearPath=()=>true,hit,onSlash=()=>{},onContact=()=>{}}){
 state.elapsed+=dt;
 if(!active())return false;
 for(const p of state.phases){
  if(!active())return false;
  if(p.spent||state.elapsed<p.start||state.elapsed>=p.end)continue;
  p.spent=true;p.pulseAt=state.elapsed;p.x=fighter.x;p.y=fighter.y;
  onSlash(p,state);
  for(const e of targets){
   if(!active())return false;
   const forward=(e.wx-p.x)*state.dir;
   if(!eligible(e)||forward<0||forward>BLOOD_TIMING.reach||Math.abs(e.y-p.y)>BLOOD_TIMING.height||!clearPath(p.x,p.y,e.wx,e.y)||p.damage<=0)continue;
   const result=hit(e,p.damage);
   if(result?.damage>0)onContact(e,result.damage,p);
  }
 }
 return active()&&state.phases.some(p=>state.elapsed<p.end);
}
