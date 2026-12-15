import test from 'node:test';
import assert from 'node:assert/strict';
import {applyStoryReward,rewardReceiptKey,claimStoryStash} from '../src/server/storyRewardRules.js';
import {createStoryRewardService,resolveStoryDefeat} from '../src/server/storyRewards.js';
import {xpFor} from '../src/game/combat/storyCharacterRules.js';
const fresh=()=>({approved:true,userId:'test',revision:1,progress:{level:1,xp:0,journey:0,inv:Array.from({length:40},(_,i)=>({uid:'existing'+i})),flags:{},soulInv:{},abilities:[],defenses:['dash'],potions:{hp:4,mp:4},cls:'test'}});
const boss={map:'road3',key:'boss_road_warden:0',typeId:'roadwarden',generation:0,journey:0,xp:120,bossFlag:'road_warden',defense:'guard'};
const loot={gold:200,souls:['bone','bone'],items:[{uid:'bossitem'}],potions:{hp:2,mp:2}};
test('XP, AP, SP, one-time boss drops and full inventory are atomic across 10000 repeated deliveries',()=>{
 const receipt=rewardReceiptKey('session',boss);
 let record=applyStoryReward(fresh(),{receipt,event:boss,loot},xpFor);
 // 120 XP from level 1 reaches level 2 on the current curve (xpFor(1)=86, xpFor(2)=112); 5 AP and 1 SP per level
 assert.equal(record.progress.level,2);assert.equal(record.progress.ap,5);assert.equal(record.progress.sp,1);
 assert.equal(record.progress.gold,200);assert.equal(record.progress.soulInv.bone,2);
 assert.equal(record.progress.defenses.includes('guard'),true);assert.equal(record.progress.potions.hp,5);
 assert.equal(record.progress.inv.length,40);assert.equal(record.progress.rewardStash.length,1);
 for(let i=0;i<10000;i++)record=applyStoryReward(record,{receipt,event:boss,loot},xpFor);
 assert.equal(record.revision,2);assert.equal(record.progress.gold,200);
 const other=applyStoryReward(record,{receipt:rewardReceiptKey('second',boss),event:boss,loot},xpFor);
 assert.equal(other.progress.gold,200);assert.equal(other.progress.rewardStash.length,1);
 other.progress.inv.pop();
 const claimed=claimStoryStash(other);
 assert.equal(claimed.progress.inv.at(-1).uid,'bossitem');assert.equal(claimed.progress.rewardStash.length,0);
});
test('boss rewards are resolved from catalogue and invalid/minion defeats are rejected',()=>{
 const resolved=resolveStoryDefeat({...boss,defense:'blink',drop:['ability','glide']});
 assert.equal(resolved.defense,'guard');assert.deepEqual(resolved.signature,['weapon','twin_daggers']);
 assert.equal(resolveStoryDefeat({...boss,minion:true}),null);
 assert.equal(resolveStoryDefeat({...boss,typeId:'bat'}),null);
 assert.equal(resolveStoryDefeat({...boss,generation:1}),null);
 const ability=resolveStoryDefeat({map:Object.keys({})[0],generation:0,journey:0,xp:1});assert.equal(ability,null);
});
test('settlement retries return prior receipt; another journey cannot receive delayed rewards',async()=>{
 let record=fresh();
 const service=createStoryRewardService({store:{async transact(id,fn){const next=fn(JSON.parse(JSON.stringify(record)));record=next;return next;}},roll:()=>loot});
 const a=await service.settle({session:'session',userId:'test',event:boss});
 const b=await service.settle({session:'session',userId:'test',event:boss});
 assert.deepEqual(a,b);assert.equal(record.progress.gold,200);
 record.progress.journey=1;
 await assert.rejects(()=>service.settle({session:'second',userId:'test',event:boss}),/journey/);
 assert.equal(record.progress.gold,200);
});

import {MAX_PLAYER_LEVEL,normalizePlayerXP,awardPlayerXP} from '../src/game/combat/playerLevelRules.js';
test('level 100 cap applies to multi-level XP awards, restored saves and personal multiplayer loot',()=>{
 assert.equal(MAX_PLAYER_LEVEL,100);
 const p={level:98,xp:0,xpNext:xpFor(98)},levels=[];
 awardPlayerXP(p,1e9,level=>levels.push(level));
 assert.deepEqual(levels,[99,100]);assert.equal(p.level,100);assert.equal(p.xp,0);
 assert.equal(awardPlayerXP(p,1e9,()=>assert.fail('extra level reward')),0);
 assert.deepEqual(normalizePlayerXP(150,99999),{level:100,xp:0,xpNext:xpFor(100)});
 assert.equal(normalizePlayerXP(99,999999).xp,xpFor(99)-1);
 const r=fresh();Object.assign(r.progress,{level:99,xp:xpFor(99)-1,ap:0,sp:0});
 const next=applyStoryReward(r,{receipt:'cap-boss',event:boss,loot},xpFor);
 assert.equal(next.progress.level,100);assert.equal(next.progress.xp,0);assert.equal(next.progress.ap,5);assert.equal(next.progress.sp,1);
 const more=applyStoryReward(next,{receipt:'cap-ordinary',event:{...boss,bossFlag:null,region:'road'},loot:{gold:10,souls:['bone'],items:[]}},xpFor);
 assert.equal(more.progress.level,100);assert.equal(more.progress.xp,0);assert.equal(more.progress.ap,5);assert.equal(more.progress.sp,1);
 assert.equal(more.progress.gold,210);assert.equal(more.progress.soulInv.bone,3);
});

test('equipped instances leave backpack room for trusted reward and stash claims',()=>{
 const q=fresh();q.progress.inv[0].slot='weapon';q.progress.eq={weapon:'existing0'};q.progress.rewardStash=[{uid:'extra'}];
 const result=claimStoryStash(q);assert.equal(result.progress.inv.length,41);assert.equal(result.progress.rewardStash.length,0);assert.equal(result.progress.eq.weapon,'existing0');
});
