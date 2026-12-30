import {summonView} from './storyAbilityVisuals.js';
// Internal staff army adapter. No client-supplied damage, rank, XP or viewport.
import {createSummonRules} from '../game/combat/summonRules.js';
import {rankForCount} from '../game/combat/soulRankRules.js';
import {resolveGroundCollision,pushOutSolids} from '../game/world/collisionRules.js';
// Use the original default 960×390 world view for authoritative recall.
// Device orientation and client camera coordinates cannot change combat.
const WIDTH=960,HEIGHT=390;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function createStorySummons({fighter,kit,progress,terrain,targets,hitEnemy,setStatus,meleeDamage,visual=null}){
 if(!fighter||kit?.gear?.weapon?.type!=='staff'||!progress?.soulInv||!Array.isArray(terrain?.platforms)||![terrain.width,terrain.height].every(Number.isFinite)||[targets,hitEnemy,setStatus,meleeDamage].some(f=>typeof f!=='function'))throw Error('trusted staff execution required');
 const active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 const current=e=>active()&&targets().includes(e)&&!e.dead&&!e.hidden;
 const army=createSummonRules({
  weaponType:()=>kit.gear.weapon.type,stats:()=>kit.stats,rankOf:id=>rankForCount(progress.soulInv[id]||0),
  platforms:()=>terrain.platforms,worldWidth:()=>terrain.width,mapHeight:()=>terrain.height,viewWidth:()=>WIDTH,
  isVisible:(s,p)=>{const x=clamp(p.x-WIDTH/2,0,Math.max(0,terrain.width-WIDTH)),y=clamp(p.y-HEIGHT/2,0,Math.max(0,terrain.height-HEIGHT));return s.x>=x-25&&s.x<=x+WIDTH+25&&s.y>=y-30&&s.y<=y+HEIGHT+30;},
  resolveGroundCollision:(...args)=>resolveGroundCollision(terrain.platforms,...args),pushOutSolids:s=>pushOutSolids(terrain.platforms,s),
  addPart:visual?.particle,floatTxt:visual?.text,meleeDamage,hitEnemy:(e,d)=>{if(current(e))hitEnemy(e,d);},setBleed:(e,s)=>{if(current(e))setStatus(e,'bleed',s);}
 });
 // Progress is the trusted in-memory character copy, not a durable ledger.
 army.bindSoulProgress(progress,null);
 const cancel=()=>army.clearSummons();
 return {army,cancel,damageSoldier:army.damageSoldier,combatTargets:()=>army.combatTargets().map(s=>Object.assign(Object.create(s),{id:'summon:'+fighter.id+':'+s.combatId,map:fighter.map,ownerSeat:fighter.id,summon:s,connected:fighter.connected,onGround:s.ground,crouching:false,atkBox:null})),visuals:()=>army.soldiers.slice(0,9).map(s=>summonView(s,army)),cast:d=>active()&&army.staffCast(fighter,d),rally:ultimate=>{if(active())army.rallySummons(fighter,ultimate===true);},
  select:id=>active()&&typeof id==='string'&&army.select(id),
  command:cmd=>{if(!active()||!['Follow','Attack','Defend','Recall','Dismiss'].includes(cmd))return false;if(cmd==='Dismiss')cancel();else army.commandSummons(cmd);return true;},
  setForm:id=>active()&&army.setReaverForm(id),
  tick:dt=>{if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid summon step');if(!active()){cancel();return;}army.updateSummons(dt,fighter,targets());}
 };
}
