// Internal per-seat soul missile execution; trusted skill handlers supply descriptors.
// Legacy fixed-frame contact/ground rules are intentionally preserved until a deliberate shared collision audit.
import {launchSoulMissile,soulEnemyAt} from '../game/combat/soulMissileRules.js';
import {shapeSoulMissiles} from '../game/combat/soulMissileFormRules.js';
export function createStorySoulMissiles({fighter,terrain,targets,forms,zap,hitEnemy,setStatus,quake,echoRing,critChance,critMult,random=Math.random}){
 if(!fighter||!terrain||!forms?.cast||![terrain.ground,terrain.width].every(Number.isFinite)||[targets,zap,hitEnemy,setStatus,quake,echoRing,critChance,critMult].some(fn=>typeof fn!=='function'))throw Error('trusted soul missile execution required');
 const effects=[],timers=[],active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 const current=e=>active()&&targets().includes(e)&&!e.dead&&!e.hidden;
 const later=(ms,fn)=>timers.push({t:ms,fn});
 function launch(o){
  if(!active())return;
  const list=shapeSoulMissiles(o,{cast:forms.cast,quake,critChance,critMult,random,hitEnemy:(e,d)=>{if(current(e))hitEnemy(e,d);},setPoison:(e,s)=>{if(current(e))setStatus(e,'poison',s);},later,echoRing});
  for(const m of list)launchSoulMissile(m,{player:fighter,targets:()=>targets().filter(current),enemyAt:(x,y,r,skip)=>soulEnemyAt(targets().filter(current),x,y,r,skip),zap:(e,d,col)=>{if(current(e))zap(e,d,col);},ground:()=>terrain.ground,worldWidth:()=>terrain.width,addFx:o=>{effects.push(o);return o;}});
  return list[0];
 }
 function cancel(){effects.length=0;timers.length=0;}
 function tick(dt){
  if(!Number.isFinite(dt)||Math.abs(dt-1000/60)>1e-7)throw Error('invalid fixed soul missile step');
  if(!active()){cancel();return;}
  for(let i=timers.length-1;i>=0;i--)if((timers[i].t-=dt)<=0)timers.splice(i,1)[0].fn();
  for(let i=effects.length-1;i>=0;i--)if(!effects[i].update(dt))effects.splice(i,1);
 }
 return {launch,tick,cancel,missiles:effects,pending:()=>({missiles:effects.length,timers:timers.length})};
}
