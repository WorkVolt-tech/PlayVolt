// Only consume account-owned collection receipts; no peer objective or loot metadata.
import {MAPS,QUESTS} from './world/maps.js';
export function itemCatalogue(){
 const rows=[];
 for(const [map,m] of Object.entries(MAPS))for(const [x,y,id] of m.qitems||[]){
  if(QUESTS[id]?.kind!=='find')continue;
  const giver=Object.keys(MAPS).find(k=>MAPS[k].npcs?.some(n=>n.quest===id));
  if(giver)rows.push([map,id,giver,x,y]);
 }
 return rows;
}
const catalogue=itemCatalogue();
export function nearCampaignItem(pose){
 return !!pose&&!pose.dead&&catalogue.some(([map,,,x,y])=>pose.map===map&&Math.abs(pose.x-x)<45&&Math.abs(pose.y-(y-16))<60);
}
export function creditCampaignItems(p,rows){
 if(!p||!Array.isArray(rows)||!(p.qitems instanceof Set))return [];
 const visited=p.visited instanceof Set?p.visited:new Set(p.visited||[]);
 const changed=[];
 for(const r of rows.slice(0,16)){
  if(!r||r.journey!==(p.journey||0))continue;
  const rule=catalogue.find(([map,id])=>map===r.map&&id===r.quest);
  if(!rule||p.quests?.[r.quest]==='done'||p.qitems.has(r.quest))continue;
  if(p.quests?.[r.quest]!=='active'&&!visited.has(rule[2]))continue;
  p.quests??={};p.quests[r.quest]='active';p.qitems.add(r.quest);changed.push(r.quest);
 }
 return changed;
}
// Atomic pose+collection near an item; periodically fetch pending receipts on any map.
// Fall back to unchanged pose RPC on older DBs or transient errors, never synthesize credit.
export function createCampaignItemPoseReader(rpc,{clock=Date.now}={}){
 let next=0,retry=0;
 return async function read(pose,signal){
  const call=name=>{const req=rpc(name,{pose_in:pose||null});return signal&&typeof req.abortSignal==='function'?req.abortSignal(signal):req;};
  const now=clock();
  if(now>=retry&&(now>=next||nearCampaignItem(pose))){
   next=now+1800;
   try{
    const result=await call('soul_harvest_campaign_item_pose');
    if(!result.error&&Array.isArray(result.data?.campaignItems))return result;
    if(['PGRST202','42883'].includes(result.error?.code))retry=now+30000;
    else retry=now+1800;
   }catch{retry=now+1800;}
  }
  const result=await call('soul_harvest_sync_pose');
  // The legacy endpoint cannot convey owned receipts.
  if(result.data&&typeof result.data==='object'){const {campaignItems,...data}=result.data;return {...result,data};}
  return result;
 };
}
