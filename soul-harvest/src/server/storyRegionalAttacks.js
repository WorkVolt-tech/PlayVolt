// Trusted source identity for serializable regional delayed effects and shots.
import {createRegionalAttacks} from '../game/combat/regionalEnemyAttacks.js';
export function createStoryRegionalAttacks({target,shots,schedule,sourceKey}){
 const keyOf=e=>{const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing trusted source identity');return key;};
 return createRegionalAttacks({
  target,addPart:()=>{},
  emit:(e,o)=>shots.push({...o,sourceKey:keyOf(e)}),
  schedule:(ms,e,event)=>schedule(ms,{sourceKey:keyOf(e),event})
 });
}
