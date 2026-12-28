// Completion receipts only; original cage hit counts and solo behavior stay intact.
import {MAPS,QUESTS} from './world/maps.js';
import {questCageDefinitions} from './world/barrierRules.js';
import {nearCampaignItem,createCampaignItemPoseReader} from './partyCampaignItems.js';
export function rescueCatalogue(){
 return Object.entries(MAPS).flatMap(([map,m])=>questCageDefinitions(m.npcs,QUESTS).map(b=>[map,b.id.slice(5),b.x+b.w/2,b.y+b.h,b.hp]));
}
const catalogue=rescueCatalogue();
const lookup=(map,id)=>catalogue.find(([m,q])=>m===map&&q===id);
function near(pose,rule){return !!pose&&!pose.dead&&pose.map===rule[0]&&Math.abs(pose.x-rule[2])<260&&Math.abs(pose.y-(rule[3]-29))<180;}
export function creditCampaignRescues(p,rows){
 if(!p||!(p.broken instanceof Set)||!Array.isArray(rows))return [];
 const visited=p.visited instanceof Set?p.visited:new Set(p.visited||[]);
 const changed=[];
 for(const r of rows.slice(0,16)){
  if(!r||r.journey!==(p.journey||0)||!lookup(r.map,r.quest)||p.quests?.[r.quest]==='done')continue;
  if(p.quests?.[r.quest]!=='active'&&!visited.has(r.map))continue;
  const id='cage_'+r.quest;
  if(p.broken.has(id)&&p.quests?.[r.quest]==='active')continue;
  p.quests??={};p.quests[r.quest]='active';p.broken.add(id);changed.push({quest:r.quest,map:r.map,id});
 }
 return changed;
}
// In-memory outbox is scoped to the server-confirmed room. Only original local
// cage destruction queues a proof, never a received remote completion.
export function createRescueOutbox(){
 let room=null;const entries=new Map();
 return {
  setRoom(id){if(id!==room){entries.clear();room=id;}},
  queue(map,barrier,journey){const quest=barrier?.startsWith('cage_')&&barrier.slice(5);if(!room||!lookup(map,quest)||!Number.isInteger(journey)||journey<0||journey>7)return;
   entries.set(quest,{map,quest,journey,room,ready:false});
  },
  pending(pose){return [...entries.values()].find(e=>near(pose,lookup(e.map,e.quest)))||null;},
  markReady(entry){if(entries.get(entry.quest)===entry)entry.ready=true;},
  acknowledge(entry){if(entries.get(entry.quest)===entry)entries.delete(entry.quest);}
 };
}
export const rescueOutbox=createRescueOutbox();
export function createCampaignRescuePoseReader(rpc,{clock=Date.now}={}){
 const legacy=createCampaignItemPoseReader(rpc,{clock});
 let next=0,retry=0;
 return async function read(pose,signal,pending){
  const now=clock(),proof=pending?.ready?{map:pending.map,quest:pending.quest,journey:pending.journey,room:pending.room}:null;
  if(now>=retry&&(now>=next||proof||nearCampaignItem(pose))){
   next=now+1800;
   try{
    const req=rpc('soul_harvest_campaign_rescue_pose',{pose_in:pose||null,rescue_in:proof});
    const result=await (signal&&typeof req.abortSignal==='function'?req.abortSignal(signal):req);
    if(!result.error&&Array.isArray(result.data?.campaignRescues)&&Array.isArray(result.data?.campaignItems))return result;
    retry=now+(['PGRST202','42883'].includes(result.error?.code)?30000:1800);
   }catch{retry=now+1800;}
  }
  const result=await legacy(pose,signal);
  if(result.data&&typeof result.data==='object'){const {campaignRescues,rescueAccepted,...data}=result.data;return {...result,data};}
  return result;
 };
}
