// Internal melee adapter. All effect execution and target ownership come
// from trusted caller; no client hitboxes, rolls, or targets are accepted.
import {beginAttack,bufferAttack,tickCombo,tickAttackBuffer,endPlunge} from '../game/combat/attackRules.js';
import {blades,refreshWhip,moveExt} from '../game/combat/bladeRules.js';
import {HERO_BLADE_GEOMETRY,whipWorldPose} from '../game/combat/heroCombatGeometry.js';
import {stepWeaponAttack,stepCombatBodyPose} from '../game/combat/weaponAttackFrame.js';
import {resolveMeleeContacts} from '../game/combat/meleeRules.js';
const required=['speed','chargeUpdate','onFinisher','reachBonus','meleeDamage','backstabBonus','stunBonus','hitEnemy','onWeaponHit','onMasteryHit','onPlungeLand'];
export function createStoryMelee({fighter:f,kit,moves,targets,execution,ranged=null,visual=null}){
 if(moves.ranged&&!ranged)throw Error('ranged execution not integrated');
 if(typeof targets!=='function'||!execution||required.some(k=>typeof execution[k]!=='function'))throw Error('complete trusted melee execution required');
 Object.assign(f,{combo:0,comboT:0,comboStep:0,buffer:0,queued:0,lean:0,runPhase:0,crouchAmt:0});
 // Whip grip uses the exact same thrust calculation as the original player.
 Object.defineProperty(f,'moveExt',{value:moveExt,configurable:true});
 let whipFrame=null;
 function upkeep(dt,input,edges,ok){
  whipFrame=null;tickCombo(f,dt);tickAttackBuffer(f,dt);
  execution.chargeUpdate(dt,!!input.attack,moves.type==='staff'&&(!!input.up||!!input.down||f.atk?.def.shot?.kind==='summon'),!ok||!!edges.dash||!!edges.jump);
  if(edges.attack&&ok)bufferAttack(f);
 }
 function advance(dt,input,down,ok){
  whipFrame=stepWeaponAttack(f,dt,{speed:execution.speed(),down,ok,attackHeld:input.attack,autoFire:()=>!!moves.trait.auto,start:()=>beginAttack(f,moves,input,down,()=>!moves.ranged||ranged.canFire()),fireShot:(p,d)=>{if(!ranged)throw Error('ranged attack not integrated');ranged.fire(d);},onFinisher:execution.onFinisher,particle:visual?.particle,getBlades:()=>blades(f,moves.type,execution.reachBonus,HERO_BLADE_GEOMETRY,whipWorldPose)})||whipFrame;
 }
 function finishPose(){stepCombatBodyPose(f);refreshWhip(f,whipFrame,whipWorldPose);whipFrame=null;}
 function resolve(){if(f.dead||f.connected===false)return false;return resolveMeleeContacts(f,targets(),{moves,stats:kit.stats,...execution,onHit:(e,d,crit)=>{visual?.particle(e.wx,e.y,crit?'#fff0a0':'#ffcc88',crit?12:7,3);visual?.text(e.wx,e.y-32,'-'+d,crit?'#ffffff':'#ffcc44');}});}
 function plungeLand(){endPlunge(f);execution.onPlungeLand(f);}
 return {upkeep,advance,finishPose,resolve,plungeLand};
}
