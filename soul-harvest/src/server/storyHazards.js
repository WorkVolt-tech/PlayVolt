// Original ground hazard placement and shared contact clock for trusted story maps.
import {createHazard,groundHazardOptions,advanceHazard,storyHazardContacts} from '../game/combat/hazardRules.js';
export function createStoryHazards({map,terrain,hazards,target,sourceKey}){
 function hazard(e,options){
  const key=sourceKey(e);if(typeof key!=='string'||!key)throw Error('missing hazard source');
  hazards.push(createHazard({...options,sourceKey:key}));
 }
 function groundHazard(e,x,style,h,opts={}){
  const p=target(e);if(!p&&opts.fromY==null)return;
  hazard(e,groundHazardOptions(terrain.surfaceAt,p?.y??opts.fromY,x,style,h,opts));
 }
 function tick(dt,party,onHit){
  // Preserve original reverse iteration and per-seat contacts.
  for(let i=hazards.length-1;i>=0;i--){
   const h=hazards[i];
   if(advanceHazard(h,dt,storyHazardContacts(h,map,party),{onHit:(c,h)=>onHit(c.player,h.dmg,h.x,h)}))hazards.splice(i,1);
  }
 }
 return {hazard,groundHazard,tick};
}
