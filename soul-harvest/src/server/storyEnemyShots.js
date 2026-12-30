// Server-only enemy projectile adapter, to be called by the authoritative map tick.
import {stepEnemyShots,storyShotContacts} from '../game/combat/enemyProjectileRules.js';
export function stepStoryEnemyShots(shots,map,party,terrain,{onHit,onCut=()=>{},onLand}){
 stepEnemyShots(shots,{
  target:o=>storyShotContacts(o,map,party)[0]?.player,
  contacts:o=>storyShotContacts(o,map,party),
  surfaceAt:terrain.surfaceAt,ground:terrain.ground,width:terrain.width,
  onLand,onCut:(o,c)=>onCut(o,c.player),
  onHit:(o,c)=>onHit(c.player,o.dmg,o.wx-o.vx*4,o.elem,o)
 });
}
