import test from 'node:test';
import assert from 'node:assert/strict';
import {ITEMS,DEFAULT_LOADOUT} from '../src/game/gear.js';
import {appearanceKey,resolvePeerKit} from '../src/game/partyAppearance.js';
test('each catalogue item resolves to its actual slot and base',()=>{
 for(const [slot,items] of Object.entries(ITEMS))for(const item of items){
  const p={...DEFAULT_LOADOUT.look,...DEFAULT_LOADOUT.gear,[slot]:item.id};
  assert.equal(resolvePeerKit(p).ids[slot],item.id);
 }
});
test('whip with element and infused soul retains both visuals',()=>{
 const p={...DEFAULT_LOADOUT.look,...DEFAULT_LOADOUT.gear,weapon:'thorn_whip',weaponVisual:{blade:'#ffb080',glow:'#ff7a2a',trail:['#ff7a2a','#ffffff'],look:{style:2,gem:'#ff7a2a',socketGem:'#ff7a2a',runes:6,runeCol:'#ffd08a',tier:4,rarCol:'#ffcc33',el:'fire',elCol:['#ff7a2a','#ffd08a'],soul:'#9a4aff',soulId:'shadow',elemPower:24,mix:{element:1.2,soul:.8}}}};
 const k=resolvePeerKit(p);
 assert.equal(k.gear.weapon.type,'whip');
 assert.equal(k.gear.weapon.look.el,'fire');
 assert.equal(k.gear.weapon.look.soulId,'shadow');
 assert.notEqual(appearanceKey(p),appearanceKey({...p,weaponVisual:{...p.weaponVisual,look:{...p.weaponVisual.look,runes:7}}}));
});
test('invalid appearance falls back safely and bounds effect count',()=>{
 const k=resolvePeerKit({weapon:'bad',weaponVisual:{look:{runes:1e8,el:'bogus'}}});
 assert.equal(k.ids.weapon,DEFAULT_LOADOUT.gear.weapon);
 assert.equal(k.gear.weapon.look.runes,10);
 assert.equal(k.gear.weapon.look.el,null);
});
