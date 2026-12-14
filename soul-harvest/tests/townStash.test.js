import test from 'node:test';
import assert from 'node:assert/strict';
import {transferStash,STASH_CAP} from '../src/game/loot/townStash.js';
import {backpackCount} from '../src/game/loot/rewardInbox.js';
test('town chest preserves exact item and excludes equipped gear',()=>{
 const item={uid:'x',slot:'weapon',sockets:[{t:'fire',tier:1}],affixes:[{v:5}],rarity:'mythic'},worn={uid:'w',slot:'weapon'};
 const p={inv:[item,worn],eq:{weapon:'w'},stash:[]};
 assert.ok(transferStash(p,'w','deposit'));assert.equal(transferStash(p,'x','deposit'),'');
 assert.equal(p.stash[0],item);assert.equal(backpackCount(p.inv,p.eq),0);
 assert.equal(transferStash(p,'x','withdraw'),'');assert.equal(p.inv[1],item);assert.equal(p.stash.length,0);
});
test('full storage and full backpack reject moves without loss',()=>{
 const p={inv:Array.from({length:40},(_,i)=>({uid:'b'+i,slot:'weapon'})),eq:{},stash:Array.from({length:STASH_CAP},(_,i)=>({uid:'s'+i,slot:'weapon'}))};
 assert.ok(transferStash(p,'b0','deposit'));assert.ok(transferStash(p,'s0','withdraw'));assert.equal(p.inv.length,40);assert.equal(p.stash.length,100);
 p.stash.pop();assert.equal(transferStash(p,'b0','deposit'),'');assert.equal(transferStash(p,'s0','withdraw'),'');assert.equal(p.inv.length,40);assert.equal(p.stash.length,99);
});
