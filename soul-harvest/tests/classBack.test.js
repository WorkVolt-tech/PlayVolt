import test from 'node:test';
import assert from 'node:assert/strict';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
const {CLASSES}=createClassCatalogue();
import {CLASS_BACKS,classBack,classBackOf} from '../src/game/entities/classBack.js';
import {appearanceKey,resolvePeerKit} from '../src/game/partyAppearance.js';
import {DEFAULT_LOADOUT} from '../src/game/gear.js';
const record=(cls,pose)=>{const out=[],c=new Proxy({},{get:(_,k)=>(...a)=>{out.push([k,JSON.stringify(a)]);}});
  if(cls==='soulweaver'||cls==='voidlord')globalThis.document||={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true})})};
  classBack(c,cls,pose);return JSON.stringify(out);};
test('every class has its own back piece, and no class has none',()=>{
  assert.deepEqual([...CLASS_BACKS].sort(),Object.keys(CLASSES).sort());
  const plain=CLASS_BACKS.filter(id=>!['soulweaver','voidlord'].includes(id)),pics=plain.map(id=>record(id,{animT:12}));
  assert.equal(new Set(pics).size,plain.length);
  for(const id of plain){assert.equal(record(id,{animT:12}),record(id,{animT:12}),'same pose, same picture');assert.notEqual(record(id,{animT:12}),record(id,{animT:40}),'it moves');}
  assert.equal(record(null,{}),'[]');assert.equal(record('constructor',{}),'[]');
});
test('another player sees the class, and a class change redraws them',()=>{
  const p={...DEFAULT_LOADOUT.look,...DEFAULT_LOADOUT.gear,cls:'soulreaver'};
  assert.equal(resolvePeerKit(p).cls,'soulreaver');assert.equal(resolvePeerKit({...p,cls:'<bad>'}).cls,null);assert.equal(resolvePeerKit({...p,cls:undefined}).cls,null);
  assert.notEqual(appearanceKey(p),appearanceKey({...p,cls:'voidlord'}));assert.equal(classBackOf('toString'),null);
});
