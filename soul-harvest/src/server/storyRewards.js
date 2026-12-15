import {soulDropChance} from '../game/loot/soulDropRules.js';
import {equipmentDropChance} from '../game/loot/equipmentDropRules.js';
import {approvedEquipmentLuck} from './storyCharacter.js';
// Server-only reward service. A persisted session outbox is the sole event source.
import {MAPS} from '../game/world/maps.js';
import {storySpawnDescriptor} from '../game/world/encounterCatalogue.js';
import {STORY_ENEMY_STATS,BOSS_SOULS} from '../game/combat/enemyCatalogue.js';
import {WORLD_BASES,baseItem,rollItem,rollGem,regionalSetDrop} from '../game/loot/items.js';
import {SOUL} from '../game/combat/souls.js';
import {xpFor} from '../game/combat/storyCharacterRules.js';
import {rewardReceiptKey,applyStoryReward,claimStoryStash} from './storyRewardRules.js';
export function resolveStoryDefeat(event){
 const m=Object.hasOwn(MAPS,event?.map)?MAPS[event.map]:null;
 if(!m||!Number.isInteger(event.journey)||event.journey<0||event.journey>7||event.minion||!Number.isSafeInteger(event.generation)||event.generation<0||!Number.isInteger(event.xp)||event.xp<1||event.xp>175000)return null;
 const key=event.key, suffix=':'+event.generation;
 if(typeof key!=='string'||!key.endsWith(suffix))return null;
 const slot=key.slice(0,-suffix.length),boss=m.boss;
 if(boss&&slot==='boss_'+boss.flag&&event.typeId===boss.t&&!boss.lair&&!boss.cursed&&!boss.legendary){
  return {map:event.map,key,generation:event.generation,journey:event.journey,xp:event.xp,level:m.lvl,region:m.region,typeId:boss.t,bossFlag:boss.flag,ability:boss.drop?.[0]==='ability'?boss.drop[1]:null,signature:boss.drop?.[0]!=='ability'?boss.drop:null,defense:boss.defense||null,secret:!!boss.secret,ending:!!boss.ending};
 }
 const h=m.legendary;
 if(h&&slot==='boss_'+h.flag&&event.typeId===h.t)return {map:event.map,key,generation:event.generation,journey:event.journey,xp:event.xp,level:m.lvl,region:m.region,typeId:h.t,bossFlag:h.flag,hunt:{soul:h.soul,reward:h.reward}};
 const i=/^s(\d+)$/.exec(slot);if(!i)return null;
 const d=storySpawnDescriptor(event.map,Number(i[1]));if(!d||d.type!==event.typeId)return null;
 return {map:event.map,key,generation:event.generation,journey:event.journey,xp:event.xp,level:m.lvl,region:m.region,typeId:d.type,elite:d.elite};
}
function rollRewards(e,random,progress){
 const {luck,rollLuck}=approvedEquipmentLuck(progress);
 const boss=!!e.bossFlag,lv=e.level,t=STORY_ENEMY_STATS[e.typeId],souls=[],items=[];
 if(e.secret)return {gold:1800,souls:[],items:[]};
 if(e.hunt){const first=!progress.flags[e.bossFlag],items=[];if(!progress.flags[e.bossFlag+'_reward'])items.push(rollItem('weapon',e.hunt.reward,lv+2,{rarity:'legendary',rollLuck}));return {gold:250+lv*25,souls:Array(first?5:10).fill(e.hunt.soul),items};}
 if(boss){for(const s of BOSS_SOULS[e.typeId]||['blood','drain'])if(SOUL[s])souls.push(s,s);}
 else if(t){if(t.soul&&random()<soulDropChance({elite:e.elite,tower:e.region==='tower',luck:rollLuck}))souls.push(t.soul.id);if(t.soul2&&random()<soulDropChance({elite:e.elite,tower:e.region==='tower',luck:rollLuck,secondary:true}))souls.push(t.soul2.id);}
 let gold=Math.round((3+lv*1.6)*(e.elite?4:1)*(boss?12:1)*(.7+random()*.6));
 if(boss&&e.signature&&baseItem(...e.signature))items.push(rollItem(e.signature[0],e.signature[1],lv,{floor:'rare',luck,rollLuck}));
 if(!boss&&random()<equipmentDropChance({elite:e.elite,luck})){const set=regionalSetDrop(e.region,lv,luck,e.elite?'uncommon':'common'),slots=Object.keys(WORLD_BASES),slot=set?.slot||slots[Math.floor(random()*slots.length)],bases=WORLD_BASES[slot];items.push(rollItem(slot,set?.base||bases[Math.floor(random()*bases.length)],lv,set?{rarity:set.rarity,setId:set.setId,rollLuck}:{floor:e.elite?'uncommon':'common',luck,rollLuck}));}
 return {gold,souls,items,gem:random()<(boss?1:e.elite?.25:.015)?rollGem(lv):null,potions:{hp:boss?2:random()<.1?1:0,mp:boss?2:random()<.13?1:0}};
}
export function createStoryRewardService({store,random=Math.random,roll=rollRewards,clock=Date.now}={}){
 if(typeof store?.transact!=='function'||typeof random!=='function'||typeof roll!=='function')throw Error('trusted reward store required');
 return {
  async settle({session,userId,event}){
   if(typeof userId!=='string'||!userId||userId.length>128)throw Error('approved account required');
   const e=resolveStoryDefeat(event);if(!e)return {ignored:true};
   const receipt=rewardReceiptKey(session,e);
   // Roll once from the first trusted transaction snapshot; retry with the same loot.
   // A committed receipt always wins and never causes another roll.
   const day=Math.floor(clock()/86400000);
   if(!Number.isSafeInteger(day)||day<0)throw Error('invalid reward clock');
   const resolved=e.hunt?{...e,huntDay:day}:e;
   let loot;
   const next=await store.transact(userId,record=>{
    if(record?.userId!==userId||record.approved!==true)throw Error('approved character unavailable');
    if(Object.hasOwn(record.receipts||{},receipt))return record;
    if(record.progress.journey!==e.journey)throw Error('reward journey mismatch');
    loot??=roll(e,random,record.progress);
    return applyStoryReward(record,{receipt,event:resolved,loot},xpFor);
   });
   return next.receipts[receipt];
  },
  // Internal account action: claim an earned secret-boss Mythic exactly once.
  async claimSecretMythic(userId,flag){
   const rewards={secret_echo:['head','mythic_circlet','immortal_resolve'],secret_glass:['cloak','mythic_mantle','phantom_veil'],secret_star:['chest','mythic_plate','immortal_resolve']};
   if(typeof userId!=='string'||!Object.hasOwn(rewards,flag))throw Error('invalid secret reward');
   let item;
   return store.transact(userId,record=>{
    if(record?.userId!==userId||record.approved!==true)throw Error('approved account required');
    const p=record.progress,key='mythic_claim_'+flag;if(!p.flags[flag])throw Error('secret boss not defeated');if(p.flags[key])return record;
    const [slot,base,special]=rewards[flag],{rollLuck}=approvedEquipmentLuck(p);
    if(!item){item=rollItem(slot,base,Math.max(1,Math.min(23,p.level)),{rarity:'mythic',rollLuck});item.special=special;}
    const next=JSON.parse(JSON.stringify(record)),q=next.progress;q.rewardStash??=[];
    q.rewardStash.push(item);q.flags[key]=true;next.revision++;return next;
   });
  },
  async claimStash(userId){return store.transact(userId,r=>{if(r?.userId!==userId)throw Error('account mismatch');return claimStoryStash(r);});}
 };
}
