import test from 'node:test';
import assert from 'node:assert/strict';
import {createSnapshotClock,sendDecision} from '../src/game/partyTiming.js';
test('30 minute session: reject repeated 450ms backlog, bound clock history',()=>{
 const c=createSnapshotClock();let accepted=0,dropped=0,last=-Infinity;
 for(let i=0;i<54000;i++){
  const stamp=100000+i*1000/30,burst=i%900>=300&&i%900<320;
  const v=c.accept(stamp,stamp+120020+(i%7)*2+(burst?450:0),'session1');
  if(burst)assert.equal(v,null);
  if(v){assert.ok(v.time>last);last=v.time;accepted++;}else dropped++;
  assert.ok(c.size()<=13);
 }
 assert.equal(accepted,52800);assert.equal(dropped,1200);
 assert.ok(c.accept(1,2000000,'session2'));
});
test('backpressure: skip stale poses, reconnect on persistent congestion',()=>{
 const first=sendDecision(9000,100,null);
 assert.equal(first.send,false);
 assert.equal(sendDecision(9000,1001,first.blockedSince).reconnect,true);
 assert.deepEqual(sendDecision(0,1100,first.blockedSince),{send:true,blockedSince:null,reconnect:false});
});
