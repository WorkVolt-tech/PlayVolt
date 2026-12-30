// Ancient Rootburst: five sequential ground eruptions with one shared damage budget.
// Timings/geometry provisional; normalized damage and root duration from existing profile.
export const THORN_TIMING=Object.freeze({count:5,reach:200,spacing:40,windup:220,gap:140,window:120,radius:26,height:60,rootDuration:1400});
export function createThornCast({x,footY,dir,minX,maxX,total,surface}){
 const budget=Math.max(0,Math.round(total)),base=Math.floor(budget/5),rem=budget%5,sign=dir<0?-1:1;
 return {elapsed:0,dir:sign,phases:Array.from({length:5},(_,i)=>{
  const at=x+sign*THORN_TIMING.spacing*(i+1),start=THORN_TIMING.windup+i*THORN_TIMING.gap;
  const y=at>=minX&&at<=maxX?surface(at,footY):null;
  return {x:at,y,valid:Number.isFinite(y),start,end:start+THORN_TIMING.window,damage:base+(i<rem?1:0),spent:false,pulseAt:null};
 })};
}
export function stepThornCast(state,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,feet=e=>e.y,hit,root=()=>{},onErupt=()=>{},onContact=()=>{}}){
 state.elapsed+=dt;
 if(!active())return false;
 for(const p of state.phases){
  if(!active())return false;
  if(!p.valid||p.spent||state.elapsed<p.start||state.elapsed>=p.end)continue;
  p.spent=true;p.pulseAt=state.elapsed;onErupt(p);
  for(const e of targets){
   if(!active())return false;
   const height=p.y-feet(e);
   if(!eligible(e)||Math.abs(e.wx-p.x)>THORN_TIMING.radius||height<-4||height>THORN_TIMING.height||p.damage<=0)continue;
   const result=hit(e,p.damage);
   if(!result||result.damage<=0)continue;
   if(!result.guarded&&!e.dead&&e.hp>0)root(e,THORN_TIMING.rootDuration);
   onContact(e,result.damage,p);
  }
 }
 return active()&&state.phases.some(p=>p.valid&&state.elapsed<p.end);
}
