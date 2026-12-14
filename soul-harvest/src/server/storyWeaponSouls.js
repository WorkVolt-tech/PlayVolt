import {soulEffectView} from './storyAbilityVisuals.js';
// Original weapon soul execution without a renderer. Delayed closures are
// map-local and deliberately not exposed as checkpointable state yet.
import {createWeaponSoulEngine,weaponSoulReady} from '../game/loot/weaponSoulEngine.js';
import {createFormRules} from '../game/combat/formRules.js';
import {resolveFormQuake,resolveFormEcho,resolveFormShards} from '../game/combat/offensiveEffectRules.js';
import {knock} from '../game/combat/meleeRules.js';
export function createStoryWeaponSouls({fighter,kit,moves,targets,terrain,hitEnemy,setStatus,now,formOf,attributes,random=Math.random,visual=null}){
 if(!kit.stats.wsoul||!weaponSoulReady(moves.type,kit.stats.wsoul.id))throw Error('unsupported weapon soul');
 if(typeof now!=='function'||typeof hitEnemy!=='function'||typeof setStatus!=='function'||typeof targets!=='function')throw Error('trusted weapon soul context required');
 const effects=[],timers=[];
 const isCurrent=e=>targets().includes(e),living=()=>!fighter.dead&&fighter.connected!==false;
 const later=(ms,fn)=>timers.push({t:ms,fn});
 const formHit=(e,d)=>{if(!living()||!isCurrent(e)||e.dead||e.hidden)return;hitEnemy(e,Math.max(1,Math.round(d)));e.hitFlash=Math.max(e.hitFlash||0,90);};
 const {formPayload}=createFormRules({fighter:()=>fighter,later,
  quake:(x,y,d,R)=>resolveFormQuake(targets(),x,y,d,R,formHit,knock),
  shards:(x,y,d,n,skip)=>resolveFormShards(targets(),x,y,d,n,skip,{random,critChance:attributes.critChance,critMult:attributes.critMult,hit:formHit}),
  echoRing:(x,y,d,R)=>resolveFormEcho(targets(),x,y,d,R,formHit)});
 const engine=createWeaponSoulEngine({player:fighter,kit:()=>kit,moves:()=>moves,targets,platforms:()=>terrain.platforms,meleeDamage:attributes.meleeDamage,bloodMult:attributes.bloodMult,formOf,formPayload,enqueueFx:o=>{effects.push(o);return o;},later,knock,hitEnemy,setStatus,isCurrent,now,addPart:visual?.particle,floatTxt:visual?.text});
 function cancel(){effects.length=0;timers.length=0;}
 function validate(dt){if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid weapon soul step');if(!living()){cancel();return false;}return true;}
 function advanceTimers(dt){if(!validate(dt))return;for(let i=timers.length-1;i>=0;i--){const t=timers[i];if((t.t-=dt)<=0){timers.splice(i,1);t.fn();}}}
 function advanceEffects(dt){if(!validate(dt))return;for(let i=effects.length-1;i>=0;i--)if(!effects[i].update(dt))effects.splice(i,1);}
 return {visuals:()=>effects.slice(0,48).map(soulEffectView).filter(Boolean),classSoul:(e,d)=>{if(living()&&isCurrent(e))engine.classSoul(e,d);},soulShot:d=>living()?engine.soulShot(d):null,shotPayload:(s,e)=>{if(living())engine.shotPayload(s,e);},onFinisher:d=>{if(living())engine.onFinisher(d);},advanceTimers,advanceEffects,cancel,pending:()=>({effects:effects.length,timers:timers.length})};
}
