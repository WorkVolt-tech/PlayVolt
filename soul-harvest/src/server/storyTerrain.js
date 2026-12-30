import {createStoryBarrierState} from './storyBarriers.js';
import {createIcicles,markIce,advanceIcicles,advanceBog,snapshotIcicles,restoreIcicles} from '../game/world/environmentSurfaceRules.js';
import {createPendulums,applyWindAndUpdrafts,advancePendulums} from '../game/world/environmentForceRules.js';
import {createPhasePlatforms,createSinkingPads,advancePhasePlatforms,advanceSinkingPads,snapshotSinkingPads,restoreSinkingPads} from '../game/world/phasePlatformRules.js';
import {createMovingPlatforms,advanceMovingPlatforms} from '../game/world/movingPlatformRules.js';
// Trusted terrain with original moving platforms. Other dynamic geometry remains gated.
import * as collision from '../game/world/collisionRules.js';
import {storyEncounterCatalogue} from '../game/world/encounterCatalogue.js';
export function createStoryTerrain(mapId,clock=0,checkpoint=null,barrierProgress=null){
 const map=storyEncounterCatalogue(mapId);
 if(!map||map.special||(map.unsupportedDynamic&&!barrierProgress))throw Error('unsupported story terrain '+mapId);
 if(!Number.isFinite(clock)||clock<0)throw Error('invalid terrain clock');
 const platforms=map.terrain.map(p=>({...p}));
 if(barrierProgress&&clock>0&&!checkpoint?.barriers)throw Error('missing barrier checkpoint');
 const barriers=barrierProgress?createStoryBarrierState(map,platforms,barrierProgress,checkpoint?.barriers??null):null;
 const icicles=createIcicles(map.icicles,platforms,map.floor),movers=createMovingPlatforms(map.movers,platforms),phases=createPhasePlatforms(map.phases,platforms),sinkers=createSinkingPads(map.sinkers,platforms);
 const pendulums=createPendulums(map.pendulums),rot=Object.create(null);
 barriers?.finishGeometry();
 if(checkpoint?.icicles!==undefined)restoreIcicles(icicles,checkpoint.icicles);
 else if(clock>0&&icicles.length)throw Error('missing icicle checkpoint');
 if(checkpoint?.rot!==undefined){for(const [key,t] of Object.entries(checkpoint.rot)){if(!key.startsWith('seat:')||!Number.isFinite(t)||t<0||t>900)throw Error('invalid bog checkpoint');rot[key]=t;}}
 else if(clock>0&&map.bogs.length)throw Error('missing bog checkpoint');
 if(checkpoint!==null)restoreSinkingPads(sinkers,checkpoint.sinkers);
 else if(clock>0&&sinkers.length)throw Error('missing sinking pad checkpoint');
 // Preserve original initial base position, including nonzero phase, until the first update.
 if(clock>0){advanceMovingPlatforms(movers,clock);advancePhasePlatforms(phases,clock);advancePendulums(pendulums,clock);}
 return {
  map:mapId,platforms,barriers,movers,phases,sinkers,pendulums,winds:map.winds,updrafts:map.updrafts,icicles,bogs:map.bogs,ice:map.ice,
  advanceDynamic:(dt,clock,players,enemies,onHit)=>{applyWindAndUpdrafts(map.winds,map.updrafts,clock,players);advanceSinkingPads(sinkers,dt,players);advancePendulums(pendulums,clock,players,onHit);advancePhasePlatforms(phases,clock);advanceMovingPlatforms(movers,clock,players,enemies);},
  advanceSurfaces:(dt,players,onHit)=>{markIce(map.ice,players);advanceIcicles(icicles,dt,players,onHit);for(const p of players){if(p.dead||!(p.hp>0))continue;const key='seat:'+String(p.id);const t=advanceBog(map.bogs,dt,p,rot[key]||0);if(t!==undefined&&map.bogs.length)rot[key]=t;}},
  snapshot:()=>({sinkers:snapshotSinkingPads(sinkers),icicles:snapshotIcicles(icicles),rot:{...rot},...(barriers?{barriers:barriers.snapshot()}:{})}),advanceMovers:(clock,players,enemies)=>advanceMovingPlatforms(movers,clock,players,enemies),width:map.width,height:map.height,ground:map.floor,
  groundAt:(x,y)=>collision.groundAt(platforms,x,y),
  surfaceAt:(x,y)=>collision.surfaceAt(platforms,map.floor,x,y),
  resolveGroundCollision:(...args)=>collision.resolveGroundCollision(platforms,...args),
  pushOutSolids:(e,key,passesSpirit=false)=>collision.pushOutSolids(platforms,e,key,passesSpirit)
 };
}
