// Trusted server adapter for late boss definitions and recoverable timer payloads.
// The map runtime must dispatch these timers and preserve offset wave origins.
import {createLateBossAttacks} from '../game/combat/lateBossAttacks.js';
import {BOSS_STATS,STORY_ENEMY_STATS} from '../game/combat/enemyCatalogue.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
export function createStoryLateBosses({target,terrain,shots,sourceKey,schedule,spawnMinion,minionCount,shockwave,groundHazard,hazard,random=Math.random}){
 for(const fn of [target,sourceKey,schedule,spawnMinion,minionCount,shockwave,groundHazard,hazard])if(typeof fn!=='function')throw Error('missing trusted late boss adapter');
 const keyOf=e=>{const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing trusted boss source');return key;};
 const rules=createLateBossAttacks({
  target,random,width:()=>terrain.width,surfaceAt:(x,y)=>terrain.surfaceAt(x,y),addPart:()=>{},shake:()=>{},
  minionCount,type:id=>STORY_ENEMY_STATS[id],summon:(id,x,y)=>spawnMinion(id,x,y,{hpOverride:Math.round(STORY_ENEMY_STATS[id].hp*.6),alertT:30,cool:700}),
  shockwave,groundHazard,hazard,
  schedule:(ms,e,event)=>schedule(ms,{sourceKey:keyOf(e),event}),
  shoot:(e,ang,speed,opts)=>shots.push({...createEnemyShot(e,ang,speed,opts),sourceKey:keyOf(e)})
 });
 return {...rules,types:Object.fromEntries(Object.entries(rules.groups).map(([id,t])=>[id,{...BOSS_STATS[id],...t}]))};
}
