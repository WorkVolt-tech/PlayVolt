import test from 'node:test';
import assert from 'node:assert/strict';
import {createPartyRoster,posePollInterval} from '../src/game/partyRoster.js';
const row=(id,x,map='haven')=>({id,name:id,pose:{map,x,y:0}});
test('mixed peers merge, no duplicate avatars, fallback and recovery',()=>{
 for(let i=0;i<10000;i++){
  const q=createPartyRoster(),now=i*1000;
  q.polling([row('a',1),row('b',2)],now);
  q.socket([{...row('a',3),seen:now},{...row('c',4,'crypt'),seen:now}],now);
  const rows=q.rows(now);
  assert.equal(rows.length,3);assert.equal(rows.find(r=>r.id==='a').pose.x,3);assert.ok(q.mixed(now));
  const seq=rows.find(r=>r.id==='b').seq;
  q.socket([{...row('a',4),seen:now+40}],now+40);
  assert.equal(q.rows(now+40).find(r=>r.id==='b').seq,seq);
  q.socket([],now+80);assert.equal(q.rows(now+80).find(r=>r.id==='a').transport,'rpc');
  q.socket([{...row('a',8),seen:now+150}],now+150);
  assert.equal(q.rows(now+150).find(r=>r.id==='a').transport,'ws');
  assert.equal(q.rows(now+3200).length,0);q.clear();
 }
});
test('adaptive poll cadence',()=>{
 assert.equal(posePollInterval({party:'p',ready:true,shared:false,mixed:true}),120);
 assert.equal(posePollInterval({party:'p',ready:true,shared:false,mixed:false}),1000);
 assert.equal(posePollInterval({party:'p',ready:false,shared:false,mixed:false}),80);
});
