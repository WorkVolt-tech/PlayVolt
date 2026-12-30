import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/game/world/maps.js';
import {createStoryEncounters} from '../src/server/storyEncounters.js';
import {resolveStoryDefeat} from '../src/server/storyRewards.js';
import {applyStoryReward} from '../src/server/storyRewardRules.js';
import {xpFor} from '../src/game/combat/storyCharacterRules.js';
test('all hunt and secret descriptors use trusted map definitions',()=>{
 for(const [map,m] of Object.entries(MAPS)){
  const h=m.legendary|| (m.boss?.secret?m.boss:null);if(!h)continue;
  const c=createStoryEncounters(map,{party:[{id:'p',map,hp:100,level:35}]});const d=m.legendary?c.hunt:c.boss;
  assert.equal(d.type,h.t);assert.equal(d.key,'boss_'+h.flag);
  const event={map,key:d.key+':0',generation:0,typeId:h.t,xp:100,journey:0};
  assert.ok(resolveStoryDefeat(event));assert.equal(resolveStoryDefeat({...event,typeId:'bat'}),null);
 }
});
test('hunt rewards deduplicate across sessions by UTC day',()=>{
 const r={approved:true,userId:'u',revision:1,progress:{level:1,xp:0,inv:[],flags:{},soulInv:{},abilities:[],defenses:[],potions:{}}};
 const event={bossFlag:'legendary_ash',hunt:{},huntDay:100,xp:10};const loot={gold:250,souls:['legendary_soul_ash'],items:[{uid:'unique'}]};
 const a=applyStoryReward(r,{receipt:'a',event,loot},xpFor);const b=applyStoryReward(a,{receipt:'b',event,loot},xpFor);
 assert.equal(b.progress.gold,250);assert.equal(b.progress.inv.length,1);assert.equal(b.progress.flags.legendary_ash_reward,true);
 const c=applyStoryReward(b,{receipt:'c',event:{...event,huntDay:101},loot:{...loot,items:[]}},xpFor);assert.equal(c.progress.gold,500);
});
