// Internal only: requires a trusted progression context. No client wall IDs,
// hitboxes, ability ownership or flags are accepted by a network endpoint.
import {createBreakables,addSeals,addSpiritBarriers,removeOpenedSeals,removeBreakablePiece,strikeBreakables,advanceBarrierShake,dashBreakables} from '../game/world/barrierRules.js';
export function createStoryBarrierState(map,platforms,progress,checkpoint=null){
 if(!progress||!(progress.broken instanceof Set)||!progress.flags||typeof progress.flags!=='object')throw Error('trusted barrier progression required');
 const known=[...map.breakables,...map.questCages],ids=new Set(known.map(b=>b.id)),broken=new Set(known.filter(b=>progress.broken.has(b.id)).map(b=>b.id)),flags=Object.assign(Object.create(null),progress.flags);
 if(checkpoint){
  if(!Array.isArray(checkpoint.broken)||!Array.isArray(checkpoint.walls)||!Array.isArray(checkpoint.opened))throw Error('invalid barrier checkpoint');
  for(const id of checkpoint.broken){if(!ids.has(id))throw Error('unknown broken barrier');broken.add(id);}
  for(const flag of checkpoint.opened){if(!map.seals.some(row=>row[4]===flag))throw Error('unknown opened seal');flags[flag]=true;}
 }
 const walls=createBreakables(map.breakables,platforms,broken);
 addSeals(map.seals,platforms,flags);
 function finishGeometry(){
  addSpiritBarriers(map.spirit,platforms);
  walls.push(...createBreakables(map.questCages,platforms,broken));
  if(checkpoint){
   const seen=new Set();
   for(const s of checkpoint.walls){
    const b=walls.find(b=>b.id===s.id);
    if(!b||seen.has(s.id)||!Number.isInteger(s.left)||s.left<1||s.left>(b.hp||1)||!Number.isFinite(s.shakeT)||s.shakeT>140||s.shakeT< -50)throw Error('invalid wall checkpoint');
    seen.add(s.id);b.left=s.left;if(s.shakeT!==0)b.shakeT=s.shakeT;
   }
   if(seen.size!==walls.length)throw Error('missing wall checkpoint');
  }
 }
 function destroy(b,onBreak){
  if(broken.has(b.id))return;
  broken.add(b.id);removeBreakablePiece(platforms,b);onBreak(b.id);
 }
 // Call with authoritative combat state only; caller owns per-attack contact Set.
 function strike(ab,onBreak=()=>{}){strikeBreakables(walls,ab,{onBreak:b=>destroy(b,onBreak)});}
 function dash(p,hasBreaker,onBreak=()=>{}){dashBreakables(walls,p,hasBreaker,b=>destroy(b,onBreak));}
 function unlock(trustedFlags){for(const row of map.seals)if(trustedFlags[row[4]])flags[row[4]]=true;removeOpenedSeals(platforms,flags);}
 function snapshot(){return {broken:[...broken].sort(),walls:walls.filter(b=>b.left>0).map(b=>({id:b.id,left:b.left,shakeT:b.shakeT||0})),opened:[...new Set(map.seals.filter(row=>flags[row[4]]).map(row=>row[4]))].sort()};}
 return {walls,finishGeometry,strike,dash,unlock,advance:dt=>advanceBarrierShake(walls,dt),snapshot};
}
