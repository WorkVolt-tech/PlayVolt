// Shared hunt enrollment is derived from owned server receipts, never peer poses.
import {MAPS,QUESTS} from './world/maps.js';
import {storySpawnDescriptor} from './world/encounterCatalogue.js';
import {STORY_ENEMY_STATS} from './combat/enemyCatalogue.js';
const hunts=Object.entries(QUESTS).filter(([,q])=>q.kind==='hunt');
const giverMaps=Object.fromEntries(hunts.map(([id])=>[id,Object.keys(MAPS).find(map=>MAPS[map].npcs?.some(n=>n.quest===id))]));
const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function huntCatalogue(){
 const rows=[];
 for(const [map,m] of Object.entries(MAPS)){
  if(m.mode||m.curse||m.dailyBoss)continue;
  for(let i=0;i<(m.spawns||[]).length;i++){
   const d=storySpawnDescriptor(map,i),t=STORY_ENEMY_STATS[d.type];
   for(const [id,q] of hunts)if([d.type,t?.base,t?.hurtId].includes(q.type))rows.push([map,d.key,id,giverMaps[id]]);
  }
 }
 return rows;
}
export function creditOrdinaryHunt(progress,claim){
 const match=/^s(\d+)$/.exec(claim?.enemy||''),map=Object.hasOwn(MAPS,claim?.map)?MAPS[claim.map]:null;
 if(!progress||!uuid(claim?.id)||!match||!map)return null;
 const d=storySpawnDescriptor(claim.map,Number(match[1]));if(!d)return null;
 const key='shared_progress_'+claim.id;
 progress.flags??={};if(progress.flags[key])return [];
 const t=STORY_ENEMY_STATS[d.type],ctx=claim.campaignHunt;
 const enrolled=ctx?.journey===(progress.journey||0)&&Array.isArray(ctx.quests)?new Set(ctx.quests):new Set();
 const visited=progress.visited instanceof Set?progress.visited:new Set(progress.visited||[]);
 progress.quests??={};progress.qkills??={};
 const credits=[];
 for(const [id,q] of hunts){
  if(![d.type,t?.base,t?.hurtId].includes(q.type)||progress.quests[id]==='done')continue;
  let joined=false;
  if(progress.quests[id]!=='active'){
   if(!enrolled.has(id)||(!visited.has(giverMaps[id])&&claim.map!==giverMaps[id]))continue;
   progress.quests[id]='active';joined=true;
  }
  const count=Math.min(q.count,(progress.qkills[id]||0)+1);progress.qkills[id]=count;
  credits.push({id,joined,count,total:q.count});
 }
 progress.flags[key]=true;return credits;
}
// The separate RPC owns the context. Never read campaign data from loot_meta
// or a peer snapshot. An old deployment has no RPC: preserve legacy hunt credit.
export function createCampaignClaimReader(rpc,{clock=Date.now}={}){
 let retryAt=0;
 return async function read(claims,signal){
  const list=(Array.isArray(claims)?claims:[]).slice(0,500).filter(c=>c&&typeof c==='object'&&!Array.isArray(c)).map(({campaignHunt,...c})=>c);
  const ids=[...new Set(list.filter(c=>uuid(c.id)&&/^s\d+$/.test(c.enemy||'')).map(c=>c.id))];
  if(!ids.length||clock()<retryAt)return list;
  const request=rpc('soul_harvest_campaign_hunt_claims',{ids});
  const {data,error}=await (signal&&typeof request.abortSignal==='function'?request.abortSignal(signal):request);
  if(error){
   if(['PGRST202','42883'].includes(error.code)){retryAt=clock()+30000;return list;}
   throw Error('Shared hunt receipts unavailable');
  }
  if(!Array.isArray(data))throw Error('Invalid shared hunt receipt response');
  const allowed=new Set(ids),contexts=new Map();
  for(const row of data){
   const ctx=row?.context;
   if(!allowed.has(row?.id)||!Number.isInteger(ctx?.journey)||ctx.journey<0||ctx.journey>7||!Array.isArray(ctx.quests))continue;
   contexts.set(row.id,{journey:ctx.journey,quests:[...new Set(ctx.quests.filter(id=>Object.hasOwn(giverMaps,id)))]});
  }
  return list.map(c=>contexts.has(c.id)?{...c,campaignHunt:contexts.get(c.id)}:c);
 };
}
