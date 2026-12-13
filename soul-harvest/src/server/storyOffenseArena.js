import {stepTargetEffects} from '../game/loot/gearEffectRules.js';
import {stepBleeds} from '../game/combat/classRules.js';
export function createStoryOffenseArena(enemyRuntime){
 if(!(enemyRuntime?.entities instanceof Map)||typeof enemyRuntime.damageEnemy!=='function'||typeof enemyRuntime.terrain?.map!=='string')throw Error('trusted enemy runtime required');
 const map=enemyRuntime.terrain.map,owners=new Map();
 const targets=()=>[...enemyRuntime.entities.values()].filter(e=>e.map===map);
 const owns=e=>e&&typeof e.key==='string'&&e.map===map&&enemyRuntime.entities.get(e.key)===e;
 const live=p=>p&&p.map===map&&p.connected!==false&&!p.dead&&p.hp>0;
 function apply(e,d,seat,sourceX,allowKill){
  if(!owns(e)||e.dead||e.hidden||!Number.isFinite(d)||d<=0||!Number.isFinite(sourceX))return false;
  const accepted=enemyRuntime.damageEnemy(e.key,d,sourceX);
  if(accepted&&e.dead&&e.hp===0&&allowKill){const owner=owners.get(seat);if(live(owner?.fighter))owner.onKill(e);}
  return accepted;
 }
 function bind(fighter,onKill){
  if(!fighter||typeof fighter.id!=='string'||fighter.map!==map||owners.has(fighter.id)||typeof onKill!=='function')throw Error('invalid offensive seat binding');
  const seat=fighter.id;owners.set(seat,{fighter,onKill});
  return {targets,now:()=>enemyRuntime.clock?enemyRuntime.clock():fighter.clock,hitEnemy:(e,d)=>live(fighter)&&apply(e,d,seat,fighter.x,true),
   setStatus:(e,k,s)=>{if(live(fighter)&&owns(e)&&!e.dead&&!e.hidden&&['burn','poison','bleed'].includes(k))e[k]={...s,ownerSeat:seat,sourceX:fighter.x};}};
 }
 function statusHit(e,d,s){
  const o=owners.get(s.ownerSeat),p=o?.fighter;
  const x=live(p)?p.x:s.sourceX;
  if(typeof s.ownerSeat==='string')apply(e,d,s.ownerSeat,x,true);
 }
 function validateStep(dt){if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid target effect tick');}
 function tickGearTargetEffects(dt){validateStep(dt);stepTargetEffects(targets(),dt,{hitEnemy:statusHit});}
 function tickBleeds(dt){validateStep(dt);stepBleeds(targets(),dt,{hitEnemy:statusHit});}
 function tickTargetEffects(dt){tickGearTargetEffects(dt);tickBleeds(dt);}
 return {bind,tickTargetEffects,tickGearTargetEffects,tickBleeds,targets};
}
