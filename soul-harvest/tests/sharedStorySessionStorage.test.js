import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryCharacterLoader} from '../src/server/storyCharacter.js';
import {createStorySessionStorage,createMemoryStorySessionStore} from '../src/server/storySessionStorage.js';
const load=createStoryCharacterLoader({readApprovedCharacter:()=>null});
async function seats(){return [{character:await load({id:'a',guest:true}),spawn:{x:240,y:332}},{character:await load({id:'b',guest:true}),spawn:{x:260,y:332}}];}
function fixture(){let now=1000;const clock=()=>now,store=createMemoryStorySessionStore({clock}),service=createStorySessionStorage({store,clock,leaseMs:1000});return {service,store,clock,advance:n=>now+=n};}
test('atomic create/save/close and resume preserve accepted input and exact frame',async()=>{
 const {service}=fixture();
 const a=await service.create({id:'room',owner:'server1',map:'road1',seats:await seats(),seed:123});
 a.submit('a',{seq:0,held:{right:true}});for(let i=0;i<12;i++)a.tick();
 const before=a.snapshot(),saved=await a.save();assert.equal(saved.revision,2);assert.equal(saved.frame,12);
 const done=await a.close();assert.equal(done.closed,true);assert.throws(()=>a.tick(),/ownership unavailable/);
 const b=await service.resume({id:'room',owner:'server2',seats:await seats()});
 assert.deepEqual(b.snapshot(),before);assert.equal(b.ownership().epoch,2);assert.equal(b.submit('a',{seq:0,held:{}}),false);
 assert.equal(b.tick().frame,13);assert.equal((await b.save()).revision,5);
});
test('exclusive create and resume, lease expiry fences stale handles',async()=>{
 const f=fixture(),s1=await seats(),s2=await seats();
 const r=await Promise.allSettled([f.service.create({id:'room',owner:'s1',map:'road1',seats:s1,seed:7}),f.service.create({id:'room',owner:'s2',map:'road1',seats:s2,seed:8})]);
 assert.equal(r.filter(x=>x.status==='fulfilled').length,1);
 const a=r.find(x=>x.status==='fulfilled').value;
 await assert.rejects(f.service.resume({id:'room',owner:'s3',seats:await seats()}),/already owned/);
 a.tick();await a.save();a.tick();f.advance(1000);
 assert.throws(()=>a.tick(),/ownership unavailable/);await assert.rejects(a.save(),/ownership unavailable/);
 const fresh=await seats(),fresh2=await seats();
 const claims=await Promise.allSettled([f.service.resume({id:'room',owner:'s3',seats:fresh}),f.service.resume({id:'room',owner:'s4',seats:fresh2})]);
 assert.equal(claims.filter(x=>x.status==='fulfilled').length,1);
 const b=claims.find(x=>x.status==='fulfilled').value;assert.equal(b.snapshot().frame,1);assert.equal(b.ownership().epoch,2);
});
test('failed checkpoint transaction faults handle and preserves last committed recovery',async()=>{
 const f=fixture();let fail=false;
 const store={transact(id,fn){if(fail)throw Error('storage offline');return f.store.transact(id,fn);}};
 const service=createStorySessionStorage({store,clock:f.clock,leaseMs:1000});
 const a=await service.create({id:'room',owner:'s1',map:'road1',seats:await seats(),seed:9});a.tick();
 fail=true;await assert.rejects(a.save(),/storage offline/);assert.throws(()=>a.tick(),/ownership unavailable/);
 fail=false;f.advance(1000);const b=await service.resume({id:'room',owner:'s2',seats:await seats()});assert.equal(b.snapshot().frame,0);
});
test('replay mismatch cannot replace checkpoint and a later valid owner can recover',async()=>{
 const f=fixture(),a=await f.service.create({id:'room',owner:'s1',map:'road1',seats:await seats(),seed:2});
 a.tick();await a.close();const wrong=await seats();wrong[0].spawn.x++;
 await assert.rejects(f.service.resume({id:'room',owner:'s2',seats:wrong}),/roster mismatch|seat identity or journey mismatch/);
 await assert.rejects(f.service.resume({id:'room',owner:'s3',seats:await seats()}),/already owned/);
 f.advance(1000);const b=await f.service.resume({id:'room',owner:'s3',seats:await seats()});assert.equal(b.snapshot().frame,1);assert.equal(b.ownership().epoch,3);
});
