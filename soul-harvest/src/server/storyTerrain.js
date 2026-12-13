import {createPendulums,applyWindAndUpdrafts,advancePendulums} from '../game/world/environmentForceRules.js';
import {createPhasePlatforms,createSinkingPads,advancePhasePlatforms,advanceSinkingPads,snapshotSinkingPads,restoreSinkingPads} from '../game/world/phasePlatformRules.js';
import {createMovingPlatforms,advanceMovingPlatforms} from '../game/world/movingPlatformRules.js';
// Trusted terrain with original moving platforms. Other dynamic geometry remains gated.
import * as collision from '../game/world/collisionRules.js';
import {storyEncounterCatalogue} from '../game/world/encounterCatalogue.js';
export function createStoryTerrain(mapId,clock=0,checkpoint=null){
 const map=storyEncounterCatalogue(mapId);
 if(!map||map.special||map.unsupportedDynamic)throw Error('unsupported story terrain '+mapId);
 if(!Number.isFinite(clock)||clock<0)throw Error('invalid terrain clock');
 const platforms=map.terrain.map(p=>({...p})),movers=createMovingPlatforms(map.movers,platforms),phases=createPhasePlatforms(map.phases,platforms),sinkers=createSinkingPads(map.sinkers,platforms);
 const pendulums=createPendulums(map.pendulums);
 if(checkpoint!==null)restoreSinkingPads(sinkers,checkpoint.sinkers);
 else if(clock>0&&sinkers.length)throw Error('missing sinking pad checkpoint');
 // Preserve original initial base position, including nonzero phase, until the first update.
 if(clock>0){advanceMovingPlatforms(movers,clock);advancePhasePlatforms(phases,clock);advancePendulums(pendulums,clock);}
 return {
  map:mapId,platforms,movers,phases,sinkers,pendulums,winds:map.winds,updrafts:map.updrafts,
  advanceDynamic:(dt,clock,players,enemies,onHit)=>{applyWindAndUpdrafts(map.winds,map.updrafts,clock,players);advanceSinkingPads(sinkers,dt,players);advancePendulums(pendulums,clock,players,onHit);advancePhasePlatforms(phases,clock);advanceMovingPlatforms(movers,clock,players,enemies);},
  snapshot:()=>({sinkers:snapshotSinkingPads(sinkers)}),advanceMovers:(clock,players,enemies)=>advanceMovingPlatforms(movers,clock,players,enemies),width:map.width,height:map.height,ground:map.floor,
  groundAt:(x,y)=>collision.groundAt(platforms,x,y),
  surfaceAt:(x,y)=>collision.surfaceAt(platforms,map.floor,x,y),
  resolveGroundCollision:(...args)=>collision.resolveGroundCollision(platforms,...args),
  pushOutSolids:(e,key)=>collision.pushOutSolids(platforms,e,key,false)
 };
}
