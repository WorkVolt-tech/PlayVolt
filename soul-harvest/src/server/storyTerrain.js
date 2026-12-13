import {createMovingPlatforms,advanceMovingPlatforms} from '../game/world/movingPlatformRules.js';
// Trusted terrain with original moving platforms. Other dynamic geometry remains gated.
import * as collision from '../game/world/collisionRules.js';
import {storyEncounterCatalogue} from '../game/world/encounterCatalogue.js';
export function createStoryTerrain(mapId,clock=0){
 const map=storyEncounterCatalogue(mapId);
 if(!map||map.special||map.unsupportedDynamic)throw Error('unsupported story terrain '+mapId);
 if(!Number.isFinite(clock)||clock<0)throw Error('invalid terrain clock');
 const platforms=map.terrain.map(p=>({...p})),movers=createMovingPlatforms(map.movers,platforms);
 // Preserve original initial base position, including nonzero phase, until the first update.
 if(clock>0)advanceMovingPlatforms(movers,clock);
 return {
  map:mapId,platforms,movers,advanceMovers:(clock,players,enemies)=>advanceMovingPlatforms(movers,clock,players,enemies),width:map.width,height:map.height,ground:map.floor,
  groundAt:(x,y)=>collision.groundAt(platforms,x,y),
  surfaceAt:(x,y)=>collision.surfaceAt(platforms,map.floor,x,y),
  resolveGroundCollision:(...args)=>collision.resolveGroundCollision(platforms,...args),
  pushOutSolids:(e,key)=>collision.pushOutSolids(platforms,e,key,false)
 };
}
