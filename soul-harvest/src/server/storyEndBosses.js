// Trusted adapter; inherited attacks reuse the exact registered base definitions.
import {createEndBossAttacks} from '../game/combat/endBossAttacks.js';
import {BOSS_STATS} from '../game/combat/enemyCatalogue.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
export function createStoryEndBosses({target,terrain,shots,sourceKey,schedule,shockwave,groundHazard,force,gravekeeper,random=Math.random}){
 for(const fn of [target,sourceKey,schedule,shockwave,groundHazard,force])if(typeof fn!=='function')throw Error('missing trusted end boss adapter');
 const keyOf=e=>{const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing trusted boss source');return key;};
 const rules=createEndBossAttacks({
  target,random,surfaceAt:(x,y)=>terrain.surfaceAt(x,y),addPart:()=>{},shockwave,groundHazard,force,
  schedule:(ms,e,event)=>schedule(ms,{sourceKey:keyOf(e),event}),
  shoot:(e,ang,speed,opts)=>shots.push({...createEnemyShot(e,ang,speed,opts),sourceKey:keyOf(e)})
 },gravekeeper);
 return {...rules,types:Object.fromEntries(Object.entries(rules.groups).map(([id,t])=>[id,{...BOSS_STATS[id],...t}]))};
}
