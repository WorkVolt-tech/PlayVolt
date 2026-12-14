import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldDeferEquipment,equipmentInbox,removeBagItem} from '../src/game/loot/rewardInbox.js';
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
