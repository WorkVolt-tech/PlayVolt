// Shared attack registry for trusted server-side base enemies.
// Do not enable unsupported signature/other boss/elite-adaptive effects.
import {createBaseEnemyAttacks} from '../game/combat/baseEnemyAttacks.js';
import {STORY_ENEMY_STATS} from '../game/combat/enemyCatalogue.js';
import {createEnemyShot} from '../game/combat/enemyProjectileRules.js';
export function createStoryBaseAttacks({target,terrain,shots,spawnMinion,minionCount,shockwave}){
 const registry=createBaseEnemyAttacks({
  target,platforms:()=>terrain.platforms,ground:()=>terrain.ground,
  shoot:(e,ang,speed,opts)=>shots.push(createEnemyShot(e,ang,speed,opts)),
  shockwave,spawnMinion,minionCount,type:id=>STORY_ENEMY_STATS[id],
  addPart:()=>{},shake:()=>{}
 });
 const types=Object.fromEntries(Object.entries(STORY_ENEMY_STATS).filter(([id,t])=>Object.hasOwn(registry.groups,id)||Object.hasOwn(registry.groups,t.base)).map(([id,t])=>[id,{...t,attacks:registry.groups[id]||registry.groups[t.base]}]));
 return {types,byId:registry.byId,wardenAttacks:registry.groups.warden,echoVolley:registry.groups.frontier.volley,echoRush:registry.groups.frontier.rush};
}
