import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rescueCatalogue,creditCampaignRescues,createRescueOutbox,createCampaignRescuePoseReader} from '../src/game/partyCampaignRescues.js';
const mortimer={map:'crypt1',quest:'mortimer',journey:0},yorren={map:'frost1',quest:'yorren',journey:0};
const pose={map:'crypt1',x:950,y:550};
const p=(extra={})=>({journey:0,visited:new Set(['crypt1','frost1']),quests:{},broken:new Set(),inv:[],gold:24,...extra});
test('rescue catalogue reuses real cage geometry and original hit counts',()=>{
 const sql=readFileSync(new URL('../sql/preview-campaign-rescues.sql',import.meta.url),'utf8');
 const rows=[...sql.matchAll(/\('([^']+)','([^']+)',(\d+),(\d+),(\d+)\)/g)].map(m=>[...m.slice(1,3),...m.slice(3).map(Number)]);
 assert.deepEqual(rows,rescueCatalogue());assert.deepEqual(rows.map(r=>r[4]),[4,5]);
});
test('four independent states get only eligible rescued flags and no turn-in reward',()=>{
 const seats=[p({quests:{mortimer:'active'}}),p(),p({quests:{mortimer:'done'}}),p({journey:1})];
 assert.deepEqual(seats.map(x=>creditCampaignRescues(x,[mortimer]).length),[1,1,0,0]);
 assert.deepEqual(seats.map(x=>creditCampaignRescues(x,[mortimer]).length),[0,0,0,0]);
 assert.deepEqual(seats.map(x=>[x.broken.has('cage_mortimer'),x.gold,x.inv.length]),[[true,24,0],[true,24,0],[false,24,0],[false,24,0]]);
 assert.equal(seats[1].quests.mortimer,'active');assert.equal(creditCampaignRescues(seats[1],[yorren])[0].id,'cage_yorren');
});
test('wrong map/quest, unseen map, stale journey are ignored; existing solo rescue can enroll',()=>{
 const x=p({visited:new Set()});assert.deepEqual(creditCampaignRescues(x,[mortimer,{...yorren,map:'crypt1'},{...mortimer,quest:'aldric'},{...mortimer,journey:3}]),[]);
 x.visited.add('crypt1');x.broken.add('cage_mortimer');assert.equal(creditCampaignRescues(x,[mortimer]).length,1);assert.equal(x.quests.mortimer,'active');
});
test('outbox requires server room, original cage id, correct map and persistence before transmission',()=>{
 const box=createRescueOutbox();box.queue('crypt1','cage_mortimer',0);assert.equal(box.pending(pose),null);
 box.setRoom('one');box.queue('crypt1','secret_wall',0);box.queue('frost1','cage_mortimer',0);assert.equal(box.pending(pose),null);
 box.queue('crypt1','cage_mortimer',0);const entry=box.pending(pose);assert.equal(entry.ready,false);assert.equal(box.pending({...pose,dead:true}),null);
 box.markReady(entry);assert.equal(entry.ready,true);box.setRoom('two');assert.equal(box.pending(pose),null);
 box.queue('crypt1','cage_mortimer',0);box.acknowledge(entry);assert.ok(box.pending(pose));box.acknowledge(box.pending(pose));assert.equal(box.pending(pose),null);
});
test('new atomic pose reader preserves item receipts and sends only flushed proof; legacy strips rescue fields',async()=>{
 const calls=[];let time=0,missing=false;
 const read=createCampaignRescuePoseReader(async(name,args)=>{calls.push([name,args]);if(name.includes('rescue_pose')&&!missing)return {data:{campaignItems:[],campaignRescues:[mortimer],rescueAccepted:true}};
 if(name.includes('rescue_pose'))return {error:{code:'PGRST202'}};
 return {data:{party:'p',campaignItems:[{quest:'aldric'}],campaignRescues:[mortimer],rescueAccepted:true}};},{clock:()=>time});
 const pending={...mortimer,room:'p',ready:false};await read(pose,null,pending);assert.equal(calls[0][1].rescue_in,null);
 pending.ready=true;time=10;assert.equal((await read(pose,null,pending)).data.rescueAccepted,true);assert.deepEqual(calls[1][1].rescue_in,{...mortimer,room:'p'});
 missing=true;time=20;const result=await read(pose,null,pending);assert.equal(result.data.campaignRescues,undefined);assert.equal(result.data.rescueAccepted,undefined);assert.equal(result.data.campaignItems[0].quest,'aldric');
});
