import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldDeferEquipment,equipmentInbox,removeBagItem,backpackCount,backpackItems,canUnequipToBag} from '../src/game/loot/rewardInbox.js';
test('full bag or open Armory defers gear without replacing salvaged slots',()=>{
 const items=Array.from({length:40},(_,i)=>({uid:'i'+i,slot:'weapon'})),flags={};
 assert.equal(shouldDeferEquipment(items.length,40),true);
 flags.bag_pending_reward={uid:'reward',slot:'weapon'};
 assert.equal(removeBagItem(items,{weapon:'i0'},'i0'),null);
 for(let i=1;i<=5;i++)assert.ok(removeBagItem(items,{weapon:'i0'},'i'+i));
 assert.equal(items.length,35);
 assert.equal(shouldDeferEquipment(items.length,40,true),true);
 assert.equal(equipmentInbox(flags).length,1);
 assert.equal(shouldDeferEquipment(items.length,40,false),false);
 assert.equal(removeBagItem(items,{},'i1'),null);
});
test('legacy reward queues remain outside the inventory',()=>{
 const item={uid:'x'};
 assert.equal(equipmentInbox({tower_pending_x:item,shared_signature_y:{uid:'y'},bag_pending_z:{uid:'z'},shared_loot_a:true,other:item}).length,3);
});

test('backpack excludes worn equipment; swaps never consume extra space',()=>{
 const items=Array.from({length:40},(_,i)=>({uid:'i'+i,slot:i<6?['weapon','head','chest','hands','feet','cloak'][i]:'weapon'}));
 const eq=Object.fromEntries(items.slice(0,6).map(i=>[i.slot,i.uid]));
 assert.equal(backpackCount(items,eq),34);assert.equal(backpackItems(items,eq).length,34);
 for(let i=40;i<46;i++)items.push({uid:'i'+i,slot:'weapon'});
 assert.equal(backpackCount(items,eq),40);assert.equal(canUnequipToBag(items,eq,'head'),false);
 eq.weapon='i6';assert.equal(backpackCount(items,eq),40);assert.ok(backpackItems(items,eq).some(i=>i.uid==='i0'));assert.ok(!backpackItems(items,eq).some(i=>i.uid==='i6'));
 removeBagItem(items,eq,'i7');assert.equal(backpackCount(items,eq),39);assert.equal(canUnequipToBag(items,eq,'head'),true);
 delete eq.head;assert.equal(backpackCount(items,eq),40);
});

import {planSalvage} from '../src/game/loot/rewardInbox.js';
test('bulk salvage deduplicates selections, returns sockets and protects both equipment sets',()=>{
 const p={eq:{weapon:'w'},equipmentLoadouts:{alternate:{weapon:'a'}},inv:[{uid:'w',slot:'weapon'},{uid:'a',slot:'weapon'},{uid:'b',sockets:[{t:'fire'}]},{uid:'c',sockets:[]}]};
 const value=()=>({dust:3,gold:10}),before=JSON.stringify(p);
 const plan=planSalvage(p,['b','b','c'],value);assert.equal(plan.count,2);assert.equal(plan.dust,6);assert.equal(plan.gold,20);assert.deepEqual(plan.gems,[{t:'fire'}]);
 for(const uid of ['w','a','missing'])assert.ok(planSalvage(p,['b',uid],value).error);
 assert.equal(JSON.stringify(p),before);
});
