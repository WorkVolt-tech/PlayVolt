// Frostfire Tempest: six alternating bolts; explicit story and normalized duel budgets.
export const TEMPEST_TIMING=Object.freeze({count:6,interval:90,life:1400,burn:3000,freeze:850});
export const TEMPEST_DUEL_DAMAGE=Object.freeze([6,6,6,6,6,5]);
export function tempestVolley(power,k,mode='story'){
 return Array.from({length:TEMPEST_TIMING.count},(_,i)=>{
  const fire=i%2===0;
  return {element:fire?'fire':'ice',delay:i*TEMPEST_TIMING.interval,speed:fire?8:9,vy:[0,-1,1,-2,2,0][i],r:fire?7:8,damage:mode==='duel'?TEMPEST_DUEL_DAMAGE[i]:Math.max(1,Math.round(((fire?30:14)+power)*k*.8))};
 });
}
export function applyTempestImpact(e,element,damage,{eligible=e=>!e.dead&&!e.hidden&&e.hp>0,setBurn=(e,s)=>{e.burn=s;},guarded=()=>false}={}){
 if(!e||damage<=0||!eligible(e)||guarded(e))return false;
 if(element==='fire'){
  const old=e.burn;
  setBurn(e,{t:TEMPEST_TIMING.burn,d:Math.max(1,Math.round(damage*.05)),k:old?.t>0?old.k||0:0});
 }else if(element==='ice'&&!e.isBoss)e.frozen=Math.max(e.frozen||0,TEMPEST_TIMING.freeze);
 else return false;
 return true;
}
