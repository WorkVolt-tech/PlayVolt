// Trusted server adapter; attack definitions and effects still need headless extraction.
import {enemyTarget} from '../game/combat/enemyRules.js';
import {enemyAI,signatureAI,targetMetrics} from '../game/combat/enemyAIRules.js';
export function stepStoryEnemyAI(e,dt,party,deps){
 const target=enemyTarget(e,party,e.isBoss?{range:Infinity,height:Infinity}:undefined);
 if(!target)return null;
 const kind=e.typeId||e.type?.hurtId;
 const key=Object.hasOwn(enemyAI,kind)?kind:e.type?.base;
 if(!Object.hasOwn(enemyAI,key))throw Error('unsupported shared enemy AI '+kind);
 const base=(e,dt)=>enemyAI[key](e,dt,target,deps);
 const sig=deps.signatures?.[kind];
 if(sig)signatureAI(e,dt,sig,base,()=>targetMetrics(e,target));
 else base(e,dt);
 return target.id;
}
