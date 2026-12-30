// Trusted server definitions for the first three regional bosses.
// Register alongside the base and elite registries before any boss checkpoint.
import {createEarlyBossAttacks} from '../game/combat/earlyBossAttacks.js';
import {BOSS_STATS,STORY_ENEMY_STATS} from '../game/combat/enemyCatalogue.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
export function createStoryEarlyBosses({target,shots,sourceKey,spawnMinion,minionCount,shockwave,groundHazard,random=Math.random}){
 const rules=createEarlyBossAttacks({
  target,random,addPart:()=>{},shake:()=>{},shockwave,minionCount,groundHazard,
  type:id=>STORY_ENEMY_STATS[id],
  summon:(id,x,y)=>spawnMinion(id,x,y,{hpOverride:Math.round(STORY_ENEMY_STATS[id].hp*.6),alertT:30,cool:700}),
  shoot:(e,ang,speed,opts)=>{
   const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing trusted boss source');
   shots.push({...createEnemyShot(e,ang,speed,opts),sourceKey:key});
  }
 });
 const types=Object.fromEntries(Object.entries(rules.groups).map(([id,t])=>[id,{...BOSS_STATS[id],...t}]));
 return {...rules,types};
}
