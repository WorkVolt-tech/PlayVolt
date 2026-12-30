// Shared Spark Ring orbit and independent per-spark cooldowns.
// Story and duel retain explicit geometry and damage balance.
export const SPARK_RING_TIMING=Object.freeze({duration:6000,count:4,angularSpeed:.006,cooldown:1800});
export const SPARK_RING_STORY=Object.freeze({rx:56,ry:34,offsetY:-6,contactRadius:8});
export const SPARK_RING_DUEL=Object.freeze({rx:65,ry:30,offsetY:0,damage:3,contactX:18,contactY:24});
export function createSparkRing(damage){
 return {elapsed:0,damage,readyAt:Array(SPARK_RING_TIMING.count).fill(0),done:false};
}
export function sparkPosition(player,elapsed,i,profile=SPARK_RING_STORY){
 const angle=elapsed*SPARK_RING_TIMING.angularSpeed+i*Math.PI/2;
 return [player.x+Math.cos(angle)*profile.rx,player.y+profile.offsetY+Math.sin(angle)*profile.ry];
}
export function stepSparkRing(state,dt,player,targets,{active=()=>!player.dead&&player.hp>0&&player.connected!==false,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,hit,onContact=()=>{},profile=SPARK_RING_STORY,contact=(e,x,y)=>Math.abs(e.wx-x)<e.w/2+profile.contactRadius&&Math.abs(e.y-y)<e.h/2+profile.contactRadius}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid Spark Ring step');
 if(state.done||!active())return false;
 state.elapsed+=dt;
 if(state.elapsed>=SPARK_RING_TIMING.duration-1e-7){state.done=true;return false;}
 for(let i=0;i<SPARK_RING_TIMING.count;i++){
  if(!active())return false;
  if(state.readyAt[i]>state.elapsed+1e-7)continue;
  const [x,y]=sparkPosition(player,state.elapsed,i,profile);
  // An individual spark has one charge, not a separate charge for every enemy.
  const target=targets.filter(e=>eligible(e)&&contact(e,x,y)).sort((a,b)=>Math.hypot(a.wx-x,a.y-y)-Math.hypot(b.wx-x,b.y-y))[0];
  if(!target)continue;
  state.readyAt[i]=state.elapsed+SPARK_RING_TIMING.cooldown;
  const result=hit(target,state.damage,i);
  onContact(target,i,result);
 }
 return true;
}
