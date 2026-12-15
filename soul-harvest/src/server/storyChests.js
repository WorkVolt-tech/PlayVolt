// Trusted treasure interaction and durable, per-account, per-journey settlement.
import {MAPS} from '../game/world/maps.js';
import {contact} from '../game/loot/soulCombatChecks.js';
import {baseItem,rollItem} from '../game/loot/items.js';
import {approvedEquipmentLuck} from './storyCharacter.js';
import {BACKPACK_CAP,backpackCount} from '../game/loot/rewardInbox.js';
export function chestDefinition(map,id){
 const m=Object.hasOwn(MAPS,map)?MAPS[map]:null;
 const c=m?.chests?.find(c=>c.id===id);
 return c?{...c,level:m.lvl}:null;
}
export const chestClaimKey=(journey,map,id)=>JSON.stringify([journey,map,id]);
export function authorizeChest({map,id,fighter,platforms,journey}){
 const c=chestDefinition(map,id);
 if(!c||!fighter||fighter.map!==map||fighter.guest||!fighter.rewardEligible||fighter.connected===false||fighter.dead||!(fighter.hp>0)||!Number.isInteger(journey)||journey<0||journey>7||!Array.isArray(platforms)||![fighter.x,fighter.y,fighter.h].every(Number.isFinite))return null;
 if(Math.abs(fighter.x-c.x)>34||Math.abs(fighter.y+fighter.h/2-c.y)>45)return null;
 // Do not allow interaction through a solid wall or unopened seal.
 const y=c.y-12;
 if(platforms.some(p=>p.kind==='solid'&&!p.off&&contact(fighter.x,fighter.y,c.x,y,p.wx,p.y,p.wx+p.w,p.y+p.h)<1))return null;
 return {map,id,journey};
}
export function createStoryChestService({store,roll=rollItem}={}){
 if(typeof store?.transact!=='function')throw Error('trusted chest store required');
 return {async settle({userId,event}){
  const c=chestDefinition(event?.map,event?.id),j=event?.journey;
  if(!c||!Number.isInteger(j)||j<0||j>7||typeof userId!=='string'||!userId)throw Error('invalid trusted chest event');
  const key=chestClaimKey(j,event.map,event.id);let item;
  const next=await store.transact(userId,record=>{
   if(record?.userId!==userId||record.approved!==true||record.progress.journey!==j)throw Error('approved character or journey mismatch');
   const p=record.progress;if(Object.hasOwn(p.chestClaims||{},key))return record;
   const n=JSON.parse(JSON.stringify(record)),q=n.progress;q.chestClaims??={};q.rewardStash??=[];q.gold??=0;
   // Existing approved legacy opened-chest list is honored if migrated by a trusted provider.
   const legacy=Array.isArray(p.chests)&&p.chests.includes(c.id);
   if(!legacy){
    if(c.gear&&c.gear[0]!=='ability'){
     if(!baseItem(...c.gear))throw Error('unknown chest equipment');
     item??=roll(c.gear[0],c.gear[1],c.level,{rarity:c.rarity||'uncommon',rollLuck:approvedEquipmentLuck(p).rollLuck});
     if(q.inv.some(i=>i.uid===item.uid)||q.rewardStash.some(i=>i.uid===item.uid))throw Error('duplicate treasure item');
     if(backpackCount(q.inv,q.eq)<BACKPACK_CAP)q.inv.push(item);else q.rewardStash.push(item);
    }
    q.gold+=c.gold||0;
    if(c.defense&&!q.defenses.includes(c.defense))q.defenses.push(c.defense);
    if(c.gear?.[0]==='ability'&&!q.abilities.includes(c.gear[1]))q.abilities.push(c.gear[1]);
   }
   q.chestClaims[key]={gold:legacy?0:c.gold||0,item:legacy?null:item?.uid||null,legacy};n.revision++;return n;
  });
  return next.progress.chestClaims[key];
 }};
}
