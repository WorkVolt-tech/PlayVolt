// Original ground hazard placement and shared contact clock for trusted story maps.
import {createHazard,groundHazardOptions,advanceHazard,storyHazardContacts} from '../game/combat/hazardRules.js';
export function createStoryHazards({map,terrain,hazards,target,sourceKey}){
 function groundHazard(e,x,style,h,opts={}){
  const p=target(e);if(!p&&opts.fromY==null)return;
  const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing hazard source');
  hazards.push(createHazard({...groundHazardOptions(terrain.surfaceAt,p?.y??opts.fromY,x,style,h,opts),sourceKey:key}));
 }
 function tick(dt,party,onHit){
  // Preserve original reverse iteration and per-seat contacts.
  for(let i=hazards.length-1;i>=0;i--){
   const h=hazards[i];
   if(advanceHazard(h,dt,storyHazardContacts(h,map,party),{onHit:(c,h)=>onHit(c.player,h.dmg,h.x,h)}))hazards.splice(i,1);
  }
 }
 return {groundHazard,tick};
}
