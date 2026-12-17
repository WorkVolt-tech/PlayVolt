// Winter's Collapse: fixed frost field followed by a wider shatter field.
// The mode adapter resolves defenses and the existing frozen damage multiplier.
export const RIME_TIMING=Object.freeze({reach:200,window:250,freezeDuration:850});
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export function createRimeCast({casterX,targetX,minX,maxX,total,groundY}){
 const x=clamp(clamp(targetX,casterX-RIME_TIMING.reach,casterX+RIME_TIMING.reach),minX,maxX);
 const budget=Math.max(0,Math.round(total)),frost=Math.round(budget*.4);
 return {x,y:groundY(x),elapsed:0,phases:[
  {kind:'frost',start:300,end:550,radius:48,height:65,damage:frost,spent:false,pulseAt:null},
  {kind:'shatter',start:850,end:1100,radius:65,height:85,damage:budget-frost,spent:false,pulseAt:null}
 ]};
}
export function stepRimeCast(state,dt,targets,{
 active=()=>true,heightAboveGround=e=>state.y-e.y,
 isFrozen=e=>e.frozen>0,hit,freeze,thaw,onPhase=()=>{},onContact=()=>{}
}){
 state.elapsed+=dt;
 if(!active())return false;
 for(const p of state.phases){
  if(!active())return false;
  if(p.spent||state.elapsed<p.start||state.elapsed>=p.end)continue;
  p.spent=true;p.pulseAt=state.elapsed;onPhase(p,state);
  for(const e of targets){
   if(!active())return false;
   if(e.dead||e.hidden||e.hp<=0||Math.abs(e.wx-state.x)>p.radius||Math.abs(heightAboveGround(e))>p.height||p.damage<=0)continue;
   const wasFrozen=isFrozen(e);
   // Pass raw phase damage: the shared hit resolver owns the frozen multiplier.
   const result=hit(e,p.damage);
   if(!result||result.damage<=0)continue;
   let shattered=false;
   if(!result.guarded&&!e.dead&&e.hp>0){
    if(p.kind==='frost')freeze(e,RIME_TIMING.freezeDuration);
    else if(wasFrozen){thaw(e);shattered=true;}
   }
   onContact(e,result.damage,p,shattered);
  }
 }
 return active()&&state.phases.some(p=>state.elapsed<p.end);
}
