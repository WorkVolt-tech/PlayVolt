// Trusted server adapter for original elite and challenge definitions.
// Caller supplies target, damage, hazard and reinforcement lifecycle.
import {createAdaptiveAttacks,createChallengeAttacks,challengeAI} from '../game/combat/eliteEnemyRules.js';
export function createStoryEliteAttacks(env){
 const adaptive=createAdaptiveAttacks(env),byId=Object.assign(Object.create(null),adaptive.byId),sequences=new Map();
 function sequence(type,pattern,elite){
  const attacks=createChallengeAttacks(type,pattern,elite,env),key=attacks[0].attackId;
  if(sequences.has(key))return sequences.get(key);
  for(const a of attacks)byId[a.attackId]=a;
  sequences.set(key,attacks);return attacks;
 }
 return {byId,sequence,choose:(e,p)=>adaptive.choose(e,p),step:(e,dt,attacks,elite,base)=>challengeAI(e,dt,attacks,elite,base)};
}
