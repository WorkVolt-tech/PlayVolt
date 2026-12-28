import test from 'node:test';
import assert from 'node:assert/strict';
import {UNIQUE_GEAR,selectGuardianUnique} from '../src/game/loot/uniqueGear.js';
import {ITEMS,resolveLoadout} from '../src/game/gear.js';
import {rollItem,validApprovedItem,itemName,itemCard,reforgeItem,enchantItem,endgamePlan,WORLD_BASES,SETS} from '../src/game/loot/items.js';
import {guardianFromMarble,guardianBaseChance} from '../src/game/loot/guardianSouls.js';
import {TOWER_NAMED_GUARDIANS,TOWER_BOSSES,towerRewardGuardian} from '../src/game/combat/sharedTowerRules.js';
test('20 named gear bases resolve and preserve identity outside ordinary and forge pools',()=>{
 assert.equal(Object.keys(UNIQUE_GEAR).length,20);
 for(const d of Object.values(UNIQUE_GEAR)){
  assert.equal(ITEMS[d.slot].filter(i=>i.id===d.id).length,1);
  assert.equal(resolveLoadout({gear:{[d.slot]:d.id}}).ids[d.slot],d.id);
  assert.ok(!Object.values(WORLD_BASES).flat().includes(d.id));
  assert.ok(!Object.values(SETS).some(s=>s.pieces.includes(d.id)));
  for(let k=0;k<40;k++){
   const i=rollItem(d.slot,d.id,80,{rollLuck:250});
   assert.equal(itemName(i),d.name);assert.equal(i.rarity,d.rarity);assert.equal(i.special,d.special);
   assert.ok(validApprovedItem(i),JSON.stringify(i));assert.equal(itemCard(i).name,d.name);
   if(d.element)assert.equal(i.elem.t,d.element);
   if(d.rarity==='mythic'){assert.equal(i.guardian,d.guardian);assert.equal(guardianFromMarble(i.sockets[0].soul),d.guardian);assert.equal(guardianBaseChance(i.sockets[0].procChance),i.sockets[0].procChance);}
   reforgeItem(i);if(d.element)enchantItem(i,'elem');
   assert.ok(validApprovedItem(i));assert.equal(endgamePlan(i,'mythicReforge','echo_blade',100),null);
  }
 }
});
test('30% boss rarity replacement pool has two legendaries and two mythics per guardian',()=>{
 for(const guardian of TOWER_NAMED_GUARDIANS){
  const a=Object.values(UNIQUE_GEAR).filter(d=>d.guardian===guardian);
  assert.equal(a.filter(d=>d.rarity==='legendary').length,2);assert.equal(a.filter(d=>d.rarity==='mythic').length,2);
  for(const rarity of ['legendary','mythic']){
   assert.equal(selectGuardianUnique(guardian,rarity,()=>.30),null);
   const d=selectGuardianUnique(guardian,rarity,()=>0);assert.equal(d.guardian,guardian);assert.equal(d.rarity,rarity);
  }
 }
 for(const [i,type] of TOWER_BOSSES.entries())assert.ok(TOWER_NAMED_GUARDIANS.includes(towerRewardGuardian(type,(i+1)*5)));
 assert.equal(selectGuardianUnique('warden','mythic',()=>0),null);
 assert.equal(selectGuardianUnique('archivist','rare',()=>0),null);
});

test('each armor slot has a named Legendary with an armor-compatible fixed effect',()=>{
 for(const slot of ['head','chest','hands','feet','cloak']){
  const d=Object.values(UNIQUE_GEAR).find(d=>d.slot===slot&&d.rarity==='legendary');assert.ok(d,slot);
  const pool=Object.values(UNIQUE_GEAR).filter(x=>x.guardian===d.guardian&&x.rarity==='legendary');
  const index=pool.indexOf(d);let calls=0;
  assert.equal(selectGuardianUnique(d.guardian,'legendary',()=>calls++===0?0:(index+.5)/pool.length).id,d.id);
  const item=rollItem(slot,d.id,80,{rollLuck:250});assert.equal(item.special,d.special);assert.ok(validApprovedItem(item));
 }
});
