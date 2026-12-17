import test from 'node:test';
import assert from 'node:assert/strict';
import {createDamageOutbox,makeDamageHit} from '../src/game/combat/damageOutbox.js';
test('stable UUIDs under retries, no acknowledgement until success',()=>{
 const q=createDamageOutbox(),ledger=new Set();let hp=100000;
 for(let i=0;i<10000;i++){
  assert.ok(q.add('p','m',makeDamageHit({partyKey:'s1',sharedGeneration:1},3,'hit'+i)));
  if(i%25!==24)continue;
  const batch=q.batch('p','m');
  for(let retry=0;retry<3;retry++){
   assert.deepEqual(q.batch('p','m'),batch);
   for(const hit of batch)if(!ledger.has(hit.id)){ledger.add(hit.id);hp-=hit.damage;}
  }
  q.acknowledge('p','m',batch);
 }
 assert.equal(hp,70000);assert.equal(ledger.size,10000);assert.equal(q.size(),0);
});
test('map-scoped retries, generation preserved, bounded queue, party reset',()=>{
 const q=createDamageOutbox({limit:2,batchSize:1});
 const a=makeDamageHit({partyKey:'s1',sharedGeneration:3},4,'a'),b=makeDamageHit({partyKey:'s1',sharedGeneration:4},5,'b');
 assert.ok(q.add('p','m',a));assert.ok(q.add('p','n',b));
 assert.equal(q.add('p','n',{id:'c',damage:1}),false);
 assert.deepEqual(q.batch('p','n'),[b]);assert.deepEqual(q.batch('p','m'),[a]);
 q.acknowledge('p','n',[a]);assert.equal(q.size(),2);
 q.acknowledge('p','n',[b]);assert.equal(q.size(),1);
 q.retainParty('other');assert.equal(q.size(),0);
});
