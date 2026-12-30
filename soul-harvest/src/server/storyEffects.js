import {createStoryEndBosses} from './storyEndBosses.js';
import {createStoryFinalRegionBosses} from './storyFinalRegionBosses.js';
import {createStoryLateBosses} from './storyLateBosses.js';
import {createStoryMidBosses} from './storyMidBosses.js';
import {verticalViewAnchor} from '../game/core/viewRules.js';
import {createStoryEarlyBosses} from './storyEarlyBosses.js';
import {createStoryEliteAttacks} from './storyEliteAttacks.js';
import {createStoryHazards} from './storyHazards.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
// Trusted map-scoped enemy effects. No client-supplied damage or scheduled events.
// Caller owns authoritative players, enemy generations, terrain and defense.
import {createStoryBaseAttacks} from './storyBaseAttacks.js';
import {createStoryRegionalAttacks} from './storyRegionalAttacks.js';
import {stepStoryEnemyShots} from './storyEnemyShots.js';
import {climbEnemy} from '../game/combat/enemyMovementRules.js';
import {snapshotBaseAttack,restoreBaseAttack} from '../game/combat/baseEnemyAttacks.js';
export function newStoryEffectState(){return {now:0,nextSeq:0,queue:[],shots:[],hazards:[]};}
export function createStoryEffects({map,terrain,state=newStoryEffectState(),target,sourceKey,getSource,spawnMinion,minionCount,shockwave,spawnReinforcement=()=>{throw Error('missing reinforcement adapter')},reinforcementCount=()=>0,bossPattern=null,bossPatterns=[],spawnTurret=()=>{throw Error('missing turret adapter')},turretCount=()=>0,reel=()=>{throw Error('missing reel adapter')},force=()=>{throw Error('missing force adapter')},random=Math.random}){
 if(!Number.isFinite(state.now)||state.now<0||!Number.isSafeInteger(state.nextSeq)||state.nextSeq<0||!Array.isArray(state.queue)||!Array.isArray(state.shots))throw Error('invalid trusted effect state');
 if(typeof target!=='function'||typeof sourceKey!=='function'||typeof getSource!=='function')throw Error('missing trusted enemy adapters');
 const source=key=>{
  const e=getSource(key);
  if(!e||sourceKey(e)!==key||e.map!==map)throw Error('missing trusted source generation '+key);
  return e;
 };
 const schedule=(ms,{sourceKey:key,event})=>{
  if(!Number.isFinite(ms)||ms<0)throw Error('invalid effect delay');
  source(key);
  state.queue.push({due:state.now+ms,seq:state.nextSeq++,sourceKey:key,event:{...event}});
 };
 const base=createStoryBaseAttacks({target,terrain,shots:state.shots,spawnMinion,minionCount,shockwave});
 const regional=createStoryRegionalAttacks({target,shots:state.shots,schedule,sourceKey});
 const byId=Object.assign(Object.create(null),base.byId,regional.byId);
 for(const [id,sig] of Object.entries(regional.signatures)){
  if(!Object.hasOwn(base.types,id))throw Error('missing regional type '+id);
  base.types[id].signature=sig.atk;
 }
 state.hazards??=[];if(!Array.isArray(state.hazards))throw Error('invalid hazard state');
 const hazards=createStoryHazards({map,terrain,hazards:state.hazards,target,sourceKey});
 const elite=createStoryEliteAttacks({target,width:()=>terrain.width,groundHazard:hazards.groundHazard,shoot:(e,ang,speed,opts)=>state.shots.push(createEnemyShot(e,ang,speed,opts)),spawnReinforcement,reinforcementCount});
 // Register every supported style before restoring a checkpoint.
 for(const type of Object.values(base.types))elite.sequence(type,null,true);
 Object.assign(byId,elite.byId);
 const early=createStoryEarlyBosses({target,shots:state.shots,sourceKey,spawnMinion,minionCount,shockwave,groundHazard:hazards.groundHazard,random});
 Object.assign(byId,early.byId);
 const mid=createStoryMidBosses({target,shots:state.shots,sourceKey,spawnTurret,turretCount,shockwave,groundHazard:hazards.groundHazard,hazard:hazards.hazard,surfaceAt:(x,y)=>terrain.surfaceAt(x,y),cameraY:e=>verticalViewAnchor(target(e)?.y??e.y,terrain.height??390),reel,random});
 Object.assign(byId,mid.byId);
 const late=createStoryLateBosses({target,terrain,shots:state.shots,sourceKey,schedule,spawnMinion,minionCount,shockwave,groundHazard:hazards.groundHazard,hazard:hazards.hazard,random});
 Object.assign(byId,late.byId);
 const finalRegion=createStoryFinalRegionBosses({target,terrain,shots:state.shots,sourceKey,schedule,spawnMinion,minionCount,shockwave,groundHazard:hazards.groundHazard,hazard:hazards.hazard,cameraY:e=>verticalViewAnchor(target(e)?.y??e.y,terrain.height??390),random});
 Object.assign(byId,finalRegion.byId);
 const end=createStoryEndBosses({target,terrain,shots:state.shots,sourceKey,schedule,shockwave,groundHazard:hazards.groundHazard,force,gravekeeper:early.types.gravekeeper,random});
 Object.assign(byId,end.byId);
 const types={...base.types,...early.types,...mid.types,...late.types,...finalRegion.types,...end.types};
 // Register map-owned boss challenge definitions before restoring an active attack.
 for(const pattern of [...bossPatterns,...(bossPattern?[bossPattern]:[])]){
  if(!Object.hasOwn(types,pattern.typeId))throw Error('unsupported boss type');
  elite.sequence(types[pattern.typeId],pattern.pattern,false);
  Object.assign(byId,elite.byId);
 }
 const deps={...base,types,byId,signatures:regional.signatures,climb:climbEnemy,minionCount,random,elite,early,mid,late,finalRegion,end};
 function advanceTimers(dt){
  if(!Number.isFinite(dt)||dt<0)throw Error('invalid effect time');
  state.now+=dt;
  // Deterministic due-time/sequence order for headless ticks. Events scheduled
  // during dispatch wait until the next tick.
  const ready=state.queue.filter(t=>t.due<=state.now).sort((a,b)=>a.due-b.due||a.seq-b.seq);
  for(const t of ready){
   const e=source(t.sourceKey);
   // Do not retarget a departed map. Target-dependent delayed effects
   // expire when no eligible target remains; fixed-location events still run.
   if(['seraphFeather','devourBarrage'].includes(t.event.kind))end.execute(e,t.event);
   else if(t.event.kind==='clockworkSaw')finalRegion.execute(e,t.event);
   else if(['mirrorPhantom','thornFollowup'].includes(t.event.kind))late.execute(e,t.event);
   else if(!(['darkStream','hail'].includes(t.event.kind)&&!target(e)))regional.execute(e,t.event);
   state.queue.splice(state.queue.indexOf(t),1);
  }
 }
 function stepShots(party,{onHit,onCut}){
  stepStoryEnemyShots(state.shots,map,party,terrain,{onHit,onCut,onLand:o=>{
   if(o.landEffect){const e=source(o.sourceKey);if(o.landEffect==='bilePool')regional.land(e,o);else if(o.landEffect==='bogmother:lob')finalRegion.land(e,o);else if(['toadking:spit','artificer:bomb','rimetroll:boulder'].includes(o.landEffect))mid.land(e,o);else early.land(e,o);}
  }});
 }
 return {state,deps,advanceTimers,stepShots,stepHazards:hazards.tick,saveAttack:a=>snapshotBaseAttack(a,byId),restoreAttack:s=>restoreBaseAttack(s,byId)};
}
