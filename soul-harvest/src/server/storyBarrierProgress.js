import {MAPS,QUESTS} from '../game/world/maps.js';
import {awardPlayerXP} from '../game/combat/playerLevelRules.js';
import {xpFor} from '../game/combat/storyCharacterRules.js';
import {storyEncounterCatalogue} from '../game/world/encounterCatalogue.js';
// Only called by trusted session owner with simulated barrier state.
export function createStoryBarrierProgress({store}={}){
 if(typeof store?.transact!=='function')throw Error('trusted barrier store required');
 return {async settle({userId,map,journey,broken}){
  const c=storyEncounterCatalogue(map),known=new Set(c?.breakables.map(b=>b.id)||[]);
  if(!c||!Array.isArray(broken)||broken.some(id=>!known.has(id)&&!c.questCages.some(b=>b.id===id)))throw Error('unknown barrier');
  return store.transact(userId,r=>{
   if(r?.userId!==userId||!r.approved||r.progress.journey!==journey)throw Error('approved barrier journey mismatch');
   const next=[...new Set([...(r.progress.broken||[]),...broken])];
   const quests={...r.progress.quests};for(const cage of c.questCages)if(next.includes(cage.id)&&!quests[cage.id.slice(5)])quests[cage.id.slice(5)]='active';
   if(next.length===(r.progress.broken||[]).length&&JSON.stringify(quests)===JSON.stringify(r.progress.quests||{}))return r;
   return {...r,revision:r.revision+1,progress:{...r.progress,broken:next,quests}};
  });
 },async turnIn({userId,map,journey,qid}){
  const q=Object.hasOwn(QUESTS,qid)?QUESTS[qid]:null;if(q?.kind!=='free'||!MAPS[map]?.npcs?.some(n=>n.quest===qid))throw Error('unknown rescue quest');
  return store.transact(userId,r=>{
   if(r?.userId!==userId||!r.approved||r.progress.journey!==journey)throw Error('approved quest journey mismatch');
   const p=r.progress;if(p.quests?.[qid]==='done')return r;
   if(!p.broken?.includes('cage_'+qid)||p.quests?.[qid]!=='active')throw Error('rescue not completed');
   const next=JSON.parse(JSON.stringify(r)),n=next.progress;n.quests[qid]='done';n.gold=(n.gold||0)+(q.reward.gold||0);n.ap??=0;n.sp??=0;
   if(q.reward.xp)awardPlayerXP(n,q.reward.xp,()=>{n.ap+=5;if(n.cls)n.sp++;},xpFor);
   next.revision++;return next;
  });
 }};
}
