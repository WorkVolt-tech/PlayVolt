import {soulEffectView} from './storyAbilityVisuals.js';
// Trusted internal projectile adapter. The map orchestrator owns its tick.
// No network endpoint accepts shot descriptors, ammo or damage from clients.
import {createRangedCombat} from '../game/combat/rangedCombatRules.js';
import {knock} from '../game/combat/meleeRules.js';
import {AMMO_KIND} from '../game/combat/rangedMoves.js';
export function createStoryRanged({fighter,kit,moves,targets,terrain,execution,visual=null,random=Math.random}){
 const required=['shotMarks','recordMachineRound','meleeDamage','critMult','bloodMult','spellPower','onWeaponHit','onMasteryHit','hitEnemy','setStatus','now','staffCast','wandAttunement'];
 if(!fighter||!kit||!moves||!terrain||!Array.isArray(terrain.platforms)||typeof targets!=='function'||!execution?.momentum||required.some(k=>typeof execution[k]!=='function'))throw Error('complete trusted ranged execution required');
 if(kit.stats.wsoul&&(!execution.soulShot||!execution.shotPayload))throw Error('trusted weapon soul execution required');
 const effects=[];
 const r=createRangedCombat({player:fighter,kit:()=>kit,moves:()=>moves,targets,platforms:()=>terrain.platforms,...execution,knock,random,addPart:visual?.particle,floatTxt:visual?.text,onShot:visual?.launched,reloadFx:visual?.reload,addFx:o=>{effects.push(o);return o;}});
 const active=()=>fighter.connected!==false&&!fighter.dead;
 function cancel(){r.wshots.length=0;effects.length=0;}
 function tick(dt){
  if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid ranged step');
  if(!active()){cancel();return;}
  r.updateWeaponShots(dt,targets());
  for(let i=effects.length-1;i>=0;i--)if(!effects[i].update(dt))effects.splice(i,1);
 }
 return {visuals:()=>effects.slice(0,16).map(soulEffectView).filter(Boolean),ammo:r.ammo,shots:r.wshots,ammoHit:(s,e,d)=>{if(active()&&targets().includes(e))r.ammoHit(s,e,d);},canFire:()=>active()&&r.canFire(),fire:d=>{if(active())r.fireShots(fighter,d);},pushShot:(...args)=>{if(active())r.pushShot(...args);},spearBolt:(x,y,vx,vy,d)=>{if(active())r.pushShot(x,y,vx,vy,{...AMMO_KIND.bolt,grav:.3,r:7},d,{});},tick,cancel,pending:()=>({shots:r.wshots.length,effects:effects.length})};
}
