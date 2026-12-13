// Trusted map-scoped enemy effects. No client-supplied damage or scheduled events.
// Caller owns authoritative players, enemy generations, terrain and defense.
import {createStoryBaseAttacks} from './storyBaseAttacks.js';
import {createStoryRegionalAttacks} from './storyRegionalAttacks.js';
import {stepStoryEnemyShots} from './storyEnemyShots.js';
import {climbEnemy} from '../game/combat/enemyMovementRules.js';
import {snapshotBaseAttack,restoreBaseAttack} from '../game/combat/baseEnemyAttacks.js';
export function newStoryEffectState(){return {now:0,nextSeq:0,queue:[],shots:[]};}
export function createStoryEffects({map,terrain,state=newStoryEffectState(),target,sourceKey,getSource,spawnMinion,minionCount,shockwave,random=Math.random}){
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
 const deps={...base,byId,signatures:regional.signatures,climb:climbEnemy,minionCount,random};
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
   if(!(['darkStream','hail'].includes(t.event.kind)&&!target(e)))regional.execute(e,t.event);
   state.queue.splice(state.queue.indexOf(t),1);
  }
 }
 function stepShots(party,{onHit,onCut}){
  stepStoryEnemyShots(state.shots,map,party,terrain,{onHit,onCut,onLand:o=>{
   if(o.landEffect)regional.land(source(o.sourceKey),o);
  }});
 }
 return {state,deps,advanceTimers,stepShots,saveAttack:a=>snapshotBaseAttack(a,byId),restoreAttack:s=>restoreBaseAttack(s,byId)};
}
