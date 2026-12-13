// Trusted static map terrain adapter. Dynamic platforms/barriers have separate lifecycle.
import * as collision from '../game/world/collisionRules.js';
import {storyEncounterCatalogue} from '../game/world/encounterCatalogue.js';
export function createStoryTerrain(mapId){
 const map=storyEncounterCatalogue(mapId);
 if(!map||map.special||map.dynamic)throw Error('unsupported static story terrain '+mapId);
 const platforms=map.terrain.map(p=>({...p}));
 return {
  map:mapId,platforms,width:map.width,height:map.height,ground:map.floor,
  groundAt:(x,y)=>collision.groundAt(platforms,x,y),
  surfaceAt:(x,y)=>collision.surfaceAt(platforms,map.floor,x,y),
  resolveGroundCollision:(...args)=>collision.resolveGroundCollision(platforms,...args),
  pushOutSolids:(e,key)=>collision.pushOutSolids(platforms,e,key,false)
 };
}
