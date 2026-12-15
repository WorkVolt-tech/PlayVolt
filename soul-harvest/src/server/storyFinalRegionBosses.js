// Trusted server adapter for original final-region boss definitions.
import {createFinalRegionAttacks} from '../game/combat/finalRegionAttacks.js';
import {BOSS_STATS,STORY_ENEMY_STATS} from '../game/combat/enemyCatalogue.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
export function createStoryFinalRegionBosses({target,terrain,shots,sourceKey,schedule,spawnMinion,minionCount,shockwave,groundHazard,hazard,cameraY,random=Math.random}){
 for(const fn of [target,sourceKey,schedule,spawnMinion,minionCount,shockwave,groundHazard,hazard,cameraY])if(typeof fn!=='function')throw Error('missing trusted final region adapter');
 const keyOf=e=>{const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing trusted boss source');return key;};
 const rules=createFinalRegionAttacks({
  target,random,width:()=>terrain.width,surfaceAt:(x,y)=>terrain.surfaceAt(x,y),cameraY,addPart:()=>{},shake:()=>{},
  minionCount,summon:(id,x,y)=>spawnMinion(id,x,y,{hpOverride:Math.round(STORY_ENEMY_STATS[id].hp*.6),alertT:30,cool:700}),
  shockwave,groundHazard,hazard,
  schedule:(ms,e,event)=>schedule(ms,{sourceKey:keyOf(e),event}),
  shoot:(e,ang,speed,opts)=>shots.push({...createEnemyShot(e,ang,speed,opts),sourceKey:keyOf(e)})
 });
 return {...rules,types:Object.fromEntries(Object.entries(rules.groups).map(([id,t])=>[id,{...BOSS_STATS[id],...t}]))};
}
