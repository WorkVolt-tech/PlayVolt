import {storyEncounterCatalogue} from '../game/world/encounterCatalogue.js';
// Only called by trusted session owner with simulated barrier state.
export function createStoryBarrierProgress({store}={}){
 if(typeof store?.transact!=='function')throw Error('trusted barrier store required');
 return {async settle({userId,map,journey,broken}){
  const c=storyEncounterCatalogue(map),known=new Set(c?.breakables.map(b=>b.id)||[]);
  if(!c||!Array.isArray(broken)||broken.some(id=>!known.has(id)&&!c.questCages.some(b=>b.id===id)))throw Error('unknown barrier');
  return store.transact(userId,r=>{
   if(r?.userId!==userId||!r.approved||r.progress.journey!==journey)throw Error('approved barrier journey mismatch');
   const next=[...new Set([...(r.progress.broken||[]),...broken.filter(id=>known.has(id))])];
   if(next.length===(r.progress.broken||[]).length)return r;
   return {...r,revision:r.revision+1,progress:{...r.progress,broken:next}};
  });
 }};
}
