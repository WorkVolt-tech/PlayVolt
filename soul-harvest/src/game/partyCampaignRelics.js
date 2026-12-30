// Shared collection of original adventure relics. No copied reward or kill count.
import {MAPS,TRIALS} from './world/maps.js';
import {nearCampaignItem} from './partyCampaignItems.js';
import {createCampaignRescuePoseReader} from './partyCampaignRescues.js';
import {createCampaignCompletionOutbox} from './partyCampaignOutbox.js';
export function adventureRelicCatalogue(){
 return Object.entries(MAPS).flatMap(([map,m])=>Object.hasOwn(TRIALS,m.region)?(m.relics||[]).map(([x,y],i)=>[map,map+'#'+i,m.region,x,y]):[]);
}
const catalogue=adventureRelicCatalogue();
const byId=new Map(catalogue.map(r=>[r[1],r]));
const lookup=(map,id)=>{const r=byId.get(id);return r?.[0]===map?r:null;};
function near(pose,r){return !!pose&&!!r&&!pose.dead&&pose.map===r[0]&&Math.abs(pose.x-r[3])<260&&Math.abs(pose.y-(r[4]-16))<180;}
export function adventureRelicCount(ids,region){
 return [...new Set(ids||[])].filter(id=>byId.get(id)?.[2]===region).length;
}
export function creditCampaignRelics(p,rows){
 if(!p||!(p.relics instanceof Set)||!Array.isArray(rows))return [];
 const visited=p.visited instanceof Set?p.visited:new Set(p.visited||[]);
 const changed=[];
 for(const r of rows.slice(0,catalogue.length)){
  if(!r||r.journey!==(p.journey||0)||p.relics.has(r.relic)||!visited.has(r.map))continue;
  const rule=lookup(r.map,r.relic);if(!rule||rule[2]!==r.region)continue;
  p.relics.add(r.relic);changed.push({id:r.relic,map:r.map,region:rule[2]});
 }
 return changed;
}
export const createRelicOutbox=()=>createCampaignCompletionOutbox({lookup,near,field:'relic'});
export const relicOutbox=createRelicOutbox();
export function createCampaignRelicPoseReader(rpc,{clock=Date.now}={}){
 const legacy=createCampaignRescuePoseReader(rpc,{clock});
 let next=0,retry=0;
 return async function read(pose,signal,rescue,relic){
  const proof=(e,field)=>e?.ready?{map:e.map,[field]:e[field],journey:e.journey,room:e.room}:null;
  const rescueProof=proof(rescue,'quest'),relicProof=proof(relic,'relic'),now=clock();
  if(now>=retry&&(now>=next||rescueProof||relicProof||nearCampaignItem(pose))){
   next=now+1800;
   try{
    const req=rpc('soul_harvest_campaign_relic_pose',{pose_in:pose||null,rescue_in:rescueProof,relic_in:relicProof});
    const result=await (signal&&typeof req.abortSignal==='function'?req.abortSignal(signal):req);
    if(!result.error&&Array.isArray(result.data?.campaignRelics)&&Array.isArray(result.data?.campaignRescues)&&Array.isArray(result.data?.campaignItems))return result;
    retry=now+(['PGRST202','42883'].includes(result.error?.code)?30000:1800);
   }catch{retry=now+1800;}
  }
  const result=await legacy(pose,signal,rescue);
  if(result.data&&typeof result.data==='object'){const {campaignRelics,relicAccepted,...data}=result.data;return {...result,data};}
  return result;
 };
}
