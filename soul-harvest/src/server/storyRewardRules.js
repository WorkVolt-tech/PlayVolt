// Trusted internal reward transaction. Never expose this as a browser RPC.
import {creditStoryHunt,creditStoryAdventure} from './storyQuestProgress.js';
import {awardPlayerXP} from '../game/combat/playerLevelRules.js';
import {BACKPACK_CAP,backpackCount} from '../game/loot/rewardInbox.js';
export const INVENTORY_CAP=BACKPACK_CAP;
const copy=o=>JSON.parse(JSON.stringify(o));
const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=160;
export function rewardReceiptKey(session,event){
 if(!id(session)||!id(event?.map)||!id(event?.key)||!integer(event.generation))throw Error('invalid trusted reward identity');
 return JSON.stringify([session,event.map,event.key,event.generation]);
}
export function applyStoryReward(record,{receipt,event,loot},xpFor,{apPerLevel=5,spPerLevel=1}={}){
 if(!record||record.approved!==true||!id(record.userId)||!integer(record.revision,1)||!record.progress||(typeof receipt!=='string'||!receipt||receipt.length>512)||!integer(event.xp,1)||event.xp>175000||!integer(loot.gold)||!Array.isArray(loot.souls)||!Array.isArray(loot.items))throw Error('invalid trusted reward');
 const key=receipt;
 if(Object.hasOwn(record.receipts||{},key))return record;
 const next=copy(record),p=next.progress;
 if(!integer(p.level,1)||!integer(p.xp)||!Array.isArray(p.inv)||!p.flags||!p.soulInv||!Array.isArray(p.abilities)||!Array.isArray(p.defenses)||!p.potions)throw Error('invalid approved progress');
 next.receipts??={};p.rewardStash??=[];p.gems??=[];p.ap??=0;p.sp??=0;p.gold??=0;p.kills??={};
 const boss=event.bossFlag;
 const hunt=event.hunt?boss+'_soul_'+event.huntDay:null;
 const first=hunt?!p.flags[hunt]:!boss||!p.flags[boss];
 if(first){
  awardPlayerXP(p,event.xp,()=>{p.ap+=apPerLevel;if(p.cls)p.sp+=spPerLevel;},xpFor);
  p.gold+=loot.gold;
  for(const s of loot.souls)p.soulInv[s]=(p.soulInv[s]||0)+1;
  for(const item of loot.items){if(!id(item.uid)||p.inv.some(i=>i.uid===item.uid)||p.rewardStash.some(i=>i.uid===item.uid))throw Error('duplicate item identity');if(backpackCount(p.inv,p.eq)<INVENTORY_CAP)p.inv.push(item);else p.rewardStash.push(item);}
  if(loot.gem)p.gems.push(loot.gem);
  for(const k of ['hp','mp'])p.potions[k]=Math.min(5,(p.potions[k]||0)+(loot.potions?.[k]||0));
  if(hunt){p.flags[hunt]=true;if(loot.items.length)p.flags[boss+'_reward']=true;}
  if(boss){p.flags[boss]=true;if(event.ability&&!p.abilities.includes(event.ability))p.abilities.push(event.ability);if(event.defense&&!p.defenses.includes(event.defense))p.defenses.push(event.defense);}
  else if(event.region){p.kills[event.region]=(p.kills[event.region]||0)+1;creditStoryHunt(p,event.typeId);}
  if(event.region)creditStoryAdventure(p,event.region);
  if(event.ending&&p.journey){p.flags['journey_complete_'+p.journey]=true;p.gold+=1000*p.journey;}
 }
 next.revision++;next.receipts[key]={xp:first?event.xp:0,gold:first?loot.gold:0,items:first?loot.items.map(i=>i.uid):[],boss:boss||null,duplicateBoss:!first,revision:next.revision};
 return next;
}
export function claimStoryStash(record){
 if(!record?.approved||!Array.isArray(record.progress?.inv))throw Error('invalid approved progress');
 const next=copy(record),p=next.progress;const count=Math.max(0,Math.min(INVENTORY_CAP-backpackCount(p.inv,p.eq),p.rewardStash?.length||0));
 if(!count)return record;p.inv.push(...p.rewardStash.splice(0,count));next.revision++;return next;
}
