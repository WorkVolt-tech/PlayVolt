// Internal quest settlement. Only simulated map interactions and confirmed defeats
// may call these functions; never expose account IDs or progress writes to clients.
import {MAPS,QUESTS,TRIALS} from '../game/world/maps.js';
import {STORY_ENEMY_STATS} from '../game/combat/enemyCatalogue.js';
import {awardPlayerXP} from '../game/combat/playerLevelRules.js';
import {xpFor} from '../game/combat/storyCharacterRules.js';
import {baseItem,rollItem} from '../game/loot/items.js';
import {BACKPACK_CAP,backpackCount} from '../game/loot/rewardInbox.js';
import {contact} from '../game/loot/soulCombatChecks.js';
import {approvedEquipmentLuck} from './storyCharacter.js';

export function creditStoryHunt(p,type){
 const t=STORY_ENEMY_STATS[type];
 if(!t)return;
 for(const [id,q] of Object.entries(QUESTS)){
  if(q.kind!=='hunt'||p.quests?.[id]!=='active'||![type,t.base,t.hurtId].includes(q.type))continue;
  p.qkills??={};p.qkills[id]=Math.min(q.count,(p.qkills[id]||0)+1);
 }
}
// Same adventure thresholds and rewards as the original story. Only unique
// catalogue relics count; each adventure is rewarded once per journey.
export function creditStoryAdventure(p,region){
 const t=TRIALS[region];if(!t||p.flags?.['trial_'+region]||p.level<t.level||(p.kills?.[region]||0)<t.kills)return;
 const count=new Set((p.relics||[]).filter(id=>{
  const [map,index,...rest]=String(id).split('#');
  return !rest.length&&/^\d+$/.test(index||'')&&Object.hasOwn(MAPS,map)&&MAPS[map].region===region&&MAPS[map].relics?.[Number(index)]&&id===map+'#'+Number(index);
 })).size;
 if(count<t.relics)return;
 p.flags??={};p.flags['trial_'+region]=true;p.gold=(p.gold||0)+t.gold;p.ap??=0;p.sp??=0;
 awardPlayerXP(p,Math.round(xpFor(t.level)*.6),()=>{p.ap+=5;if(p.cls)p.sp++;},xpFor);
}
const valid=(map,qid,action)=>{
 const m=Object.hasOwn(MAPS,map)?MAPS[map]:null,q=Object.hasOwn(QUESTS,qid)?QUESTS[qid]:null;
 if(!m)return null;
 if(action==='relic'){
  const index=Number(String(qid).split('#')[1]),r=m.relics?.[index];
  return r&&qid===map+'#'+index?{q:null,x:r[0],y:r[1]}:null;
 }
 if(!q)return null;
 if(action==='collect'&&q.kind==='find'){const item=m.qitems?.find(i=>i[2]===qid);return item?{q,x:item[0],y:item[1]}:null;}
 if(action==='accept'||action==='turnIn'){const n=m.npcs?.find(n=>n.quest===qid);return n?{q,x:n.x,y:n.y}:null;}
 return null;
};
const eligible=f=>f&&f.rewardEligible&&!f.guest&&f.connected!==false&&!f.dead&&f.hp>0;
export function authorizeStoryQuest({map,journey,qid,action,fighter,party,platforms}){
 const d=valid(map,qid,action);
 if(!d||!eligible(fighter)||fighter.map!==map||!Array.isArray(party)||!Array.isArray(platforms)||!Number.isInteger(journey)||journey<0||journey>7)return null;
 const {x,y}=d,near=f=>Math.abs(f.x-x)<=45&&Math.abs(f.y+f.h/2-y)<=60;
 if(!near(fighter)||platforms.some(p=>p.kind==='solid'&&!p.off&&contact(fighter.x,fighter.y,x,y-12,p.wx,p.y,p.wx+p.w,p.y+p.h)<1))return null;
 // Same encounter eligibility window as shared combat, not a global account grant.
 const eligibleSeats=party.filter(f=>eligible(f)&&f.map===map&&Math.abs(f.x-x)<900&&Math.abs(f.y-y)<520).map(f=>f.id);
 return {map,journey,qid,action,eligibleSeats};
}
export function createStoryQuestProgress({store,roll=rollItem}={}){
 if(typeof store?.transact!=='function')throw Error('trusted quest store required');
 return {async settle({userId,map,journey,qid,action}){
  const d=valid(map,qid,action);if(!d||!Number.isInteger(journey)||journey<0||journey>7)throw Error('unknown quest interaction');
  const q=d.q;let item,changed=false;
  const record=await store.transact(userId,r=>{
   changed=false;
   if(r?.userId!==userId||r.approved!==true||r.progress.journey!==journey)throw Error('approved quest journey mismatch');
   const p=r.progress,state=p.quests?.[qid];
   if(action==='relic'&&p.relics?.includes(qid))return r;
   if(action!=='relic'&&state==='done')return r;
   if(action==='accept'&&state==='active')return r;
   if(action==='collect'&&(state!=='active'||p.qitems?.includes(qid)))return r;
   if(action==='turnIn'){
    const ready=q.kind==='hunt'?(p.qkills?.[qid]||0)>=q.count:q.kind==='find'?p.qitems?.includes(qid):p.broken?.includes('cage_'+qid);
    if(state!=='active'||!ready)return r;
   }
   const next=JSON.parse(JSON.stringify(r)),n=next.progress;n.quests??={};n.qitems??=[];
   if(action==='relic'){n.relics??=[];n.relics.push(qid);creditStoryAdventure(n,MAPS[map].region);}
   if(action==='accept')n.quests[qid]='active';
   if(action==='collect')n.qitems.push(qid);
   if(action==='turnIn'){
    n.quests[qid]='done';const reward=q.reward;
    n.gold=(n.gold||0)+(reward.gold||0);n.ap??=0;n.sp??=0;
    if(reward.xp)awardPlayerXP(n,reward.xp,()=>{n.ap+=5;if(n.cls)n.sp++;},xpFor);
    n.bonusHp=(n.bonusHp||0)+(reward.maxHp||0);n.bonusMp=(n.bonusMp||0)+(reward.maxMp||0);
    if(reward.gear){
     if(!baseItem(...reward.gear))throw Error('unknown quest equipment');
     item??=roll(reward.gear[0],reward.gear[1],n.level,{floor:'rare',rollLuck:approvedEquipmentLuck(p).rollLuck});
     n.rewardStash??=[];if(n.inv.some(i=>i.uid===item.uid)||n.rewardStash.some(i=>i.uid===item.uid))throw Error('duplicate quest item');
     if(backpackCount(n.inv,n.eq)<BACKPACK_CAP)n.inv.push(item);else n.rewardStash.push(item);
    }
   }
   if(action==='turnIn')creditStoryAdventure(n,MAPS[map].region);
   changed=true;next.revision++;return next;
  });
  return {changed,state:record.progress.quests?.[qid]||'offer',revision:record.revision};
 }};
}
