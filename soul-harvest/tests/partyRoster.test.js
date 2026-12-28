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

import {roomOverview,cleanObjective} from '../src/game/partyCampaignView.js';
test('campaign room shows cross-map members and follows authenticated host transfer',()=>{
 const members=[{id:'a',name:'A',online:true},{id:'b',name:'B',online:true},{id:'c',name:'C',online:false}];
 const objective=n=>({main:{n,title:'Chapter '+n,goal:'Hunt',inventory:{gold:100000}},quests:[{id:'aldric',name:'Lost Beads',state:'active',progress:'Find beads'},{id:'done',state:'done'}]});
 const self={map:'road1',objective:objective(1)},peers=[{id:'b',pose:{map:'wood1',objective:objective(2)}},{id:'outsider',pose:{map:'haven',objective:objective(99)}}];
 const before=roomOverview({id:'party',host_id:'a',members},peers,'a',self);
 assert.equal(before.host.map,'road1');assert.equal(before.host.objective.main.n,1);
 assert.equal(before.members.find(m=>m.id==='b').map,'wood1');assert.equal(before.members.find(m=>m.id==='c').map,null);
 assert.equal(before.members.some(m=>m.id==='outsider'),false);
 assert.equal(before.host.objective.quests.length,1);assert.equal(before.host.objective.main.inventory,undefined);
 const after=roomOverview({id:'party',host_id:'b',members:members.slice(1)},peers,'c',null);
 assert.equal(after.host.id,'b');assert.equal(after.host.objective.main.n,2);
 assert.equal(cleanObjective({main:{n:NaN}}),null);
});

test('four-seat roster rejects departed players and late packets without losing confirmed cross-map peers',()=>{
 const q=createPartyRoster(),now=1000;
 // Local player a; b/c/d are the three other authenticated seats.
 q.setMembers(['b','c','d']);
 q.polling([row('b',1),row('c',2)],now);
 q.socket([row('b',3),row('d',4,'crypt')],now);
 assert.deepEqual(q.rows(now).map(r=>r.id).sort(),['b','c','d']);
 // d leaves; an old socket packet and an old RPC response cannot resurrect d.
 q.setMembers(['b','c']);
 assert.deepEqual(q.rows(now).map(r=>r.id).sort(),['b','c']);
 q.socket([row('b',5),row('d',999,'crypt')],now+10);
 q.polling([row('c',6),row('d',999)],now+20);
 assert.deepEqual(q.rows(now+20).map(r=>r.id).sort(),['b','c']);
 // A replacement appears only once after the confirmed membership update.
 q.setMembers(['b','c','e']);
 q.socket([row('b',7),row('e',8,'road1')],now+30);
 assert.deepEqual(q.rows(now+30).map(r=>r.id).sort(),['b','c','e']);
 // Temporary network loss clears poses, not membership. A new room resets it.
 q.clear();q.socket([row('d',9)],now+40);assert.equal(q.rows(now+40).length,0);
 q.clear();q.setMembers(null);q.polling([row('f',10)],now+50);
 assert.deepEqual(q.rows(now+50).map(r=>r.id),['f']);
});
