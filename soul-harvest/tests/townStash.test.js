import test from 'node:test';
import assert from 'node:assert/strict';
import {transferStash,STASH_CAP,stashCapacity,depositableItems} from '../src/game/loot/townStash.js';
import {backpackCount} from '../src/game/loot/rewardInbox.js';
test('town chest preserves exact item and excludes equipped gear',()=>{
 const item={uid:'x',slot:'weapon',sockets:[{t:'fire',tier:1}],affixes:[{v:5}],rarity:'mythic'},worn={uid:'w',slot:'weapon'};
 const p={inv:[item,worn],eq:{weapon:'w'},stash:[]};
 assert.ok(transferStash(p,'w','deposit'));assert.equal(transferStash(p,'x','deposit'),'');
 assert.equal(p.stash[0],item);assert.equal(backpackCount(p.inv,p.eq),0);
 assert.equal(transferStash(p,'x','withdraw'),'');assert.equal(p.inv[1],item);assert.equal(p.stash.length,0);
});
test('full storage and full backpack reject moves without loss',()=>{
 const p={level:50,inv:Array.from({length:40},(_,i)=>({uid:'b'+i,slot:'weapon'})),eq:{},stash:Array.from({length:STASH_CAP},(_,i)=>({uid:'s'+i,slot:'weapon'}))};
 assert.ok(transferStash(p,'b0','deposit'));assert.ok(transferStash(p,'s0','withdraw'));assert.equal(p.inv.length,40);assert.equal(p.stash.length,100);
 p.stash.pop();assert.equal(transferStash(p,'b0','deposit'),'');assert.equal(transferStash(p,'s0','withdraw'),'');assert.equal(p.inv.length,40);assert.equal(p.stash.length,99);
});

test('storage capacity changes at level 50 and never deletes existing overflow',()=>{
 assert.equal(stashCapacity(1),50);assert.equal(stashCapacity(49),50);assert.equal(stashCapacity(50),100);assert.equal(stashCapacity(100),100);
 const p={inv:[{uid:'b',slot:'weapon'}],eq:{},stash:Array.from({length:51},(_,i)=>({uid:'s'+i,slot:'weapon'}))};
 assert.ok(transferStash(p,'b','deposit',49));assert.equal(p.stash.length,51);assert.equal(transferStash(p,'s0','withdraw',49),'');assert.equal(p.stash.length,50);
 assert.ok(transferStash(p,'b','deposit',49));assert.equal(transferStash(p,'b','deposit',50),'');assert.equal(p.stash.length,51);
});

test('storage deposit list excludes both active and saved set gear, without changing backpack count',()=>{const p={inv:[{uid:'active',slot:'weapon'},{uid:'saved',slot:'weapon'},{uid:'spare',slot:'weapon'}],eq:{weapon:'active'},equipmentLoadouts:{alternate:{weapon:'saved'}},stash:[]};assert.deepEqual(depositableItems(p).map(i=>i.uid),['spare']);assert.equal(backpackCount(p.inv,p.eq),2);assert.ok(transferStash(p,'saved','deposit',50));assert.equal(transferStash(p,'spare','deposit',50),'');assert.equal(transferStash(p,'spare','withdraw',50),'');});
