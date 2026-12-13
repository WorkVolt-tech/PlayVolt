// Trusted server adapter. Runtime must supply the struck-seat reel, camera-independent
// ceiling policy, turret lifecycle, and hazards before enabling these boss maps.
import {createMidBossAttacks} from '../game/combat/midBossAttacks.js';
import {BOSS_STATS} from '../game/combat/enemyCatalogue.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
export function createStoryMidBosses({target,shots,sourceKey,spawnTurret,turretCount,shockwave,groundHazard,hazard,surfaceAt,cameraY,reel,random=Math.random}){
 for(const fn of [target,sourceKey,spawnTurret,turretCount,shockwave,groundHazard,hazard,surfaceAt,cameraY,reel])if(typeof fn!=='function')throw Error('missing trusted mid boss adapter');
 const rules=createMidBossAttacks({target,random,addPart:()=>{},shake:()=>{},shockwave,groundHazard,hazard,surfaceAt,cameraY,reel,turretCount,spawnTurret,
  shoot:(e,ang,speed,opts,origin=e)=>{
   const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing trusted boss source');
   shots.push({...createEnemyShot(origin,ang,speed,opts),sourceKey:key});
  }
 });
 return {...rules,types:Object.fromEntries(Object.entries(rules.groups).map(([id,t])=>[id,{...BOSS_STATS[id],...t}]))};
}
