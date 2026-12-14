import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeFx,sanitizeFxList,interpolateFx,eventRemaining,FX_LIMIT} from '../src/game/partyFxRules.js';
const sample=[1,'arrow',0,0,12,0,4,'#ffcc00',1000,0,0];
test('projectile motion stays between confirmed samples',()=>{
 for(let i=0;i<10000;i++){
  const b=[...sample];b[2]=i;
  assert.equal(interpolateFx([sample],[b],.25)[0][2],i*.25);
 }
});
test('cosmetic packets are bounded and malformed fields cannot create unbounded effects',()=>{
 assert.equal(sanitizeFxList(Array.from({length:100},(_,i)=>[i,...sample.slice(1)])).length,FX_LIMIT);
 assert.equal(sanitizeFx([1,'bullet',Infinity,0]),null);
 assert.equal(sanitizeFx([1,'bullet',0,0,0,0,99999,'bad',99999])[6],480);
 assert.equal(eventRemaining(sample,1200),0);
});
test('projectiles disappear at the matching snapshot, not prematurely',()=>{
 assert.equal(interpolateFx([sample],[],.2).length,1);
 assert.equal(interpolateFx([sample],[],.8).length,0);
});
