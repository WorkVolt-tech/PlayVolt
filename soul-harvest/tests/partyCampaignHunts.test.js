import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {huntCatalogue,creditOrdinaryHunt,createCampaignClaimReader} from '../src/game/partyCampaignHunts.js';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const claim=(n,extra={})=>({id:id(n),map:'keep1',enemy:'s2',xp:10,...extra});
const player=(extra={})=>({journey:0,visited:new Set(['keep1']),flags:{},quests:{},qkills:{},...extra});
test('all SQL hunt rows match the current quest and enemy catalogue',()=>{
 const sql=readFileSync(new URL('../sql/preview-campaign-hunt.sql',import.meta.url),'utf8');
 const rows=[...sql.matchAll(/^    \('([^']+)','([^']+)','([^']+)','([^']+)'\),?$/gm)].map(m=>m.slice(1));
 assert.deepEqual(rows,huntCatalogue());assert.equal(new Set(rows.map(r=>r[2])).size,5);
 assert.ok(sql.includes('c.user_id=u and not c.acknowledged'));
 assert.ok(sql.includes('new.campaign_hunt:=null'));
});
test('four members receive separate progress only from authenticated host context',()=>{
 const states=[player({quests:{ober:'active'},qkills:{ober:2}}),player(),player({quests:{ober:'done'},qkills:{ober:6}}),player({journey:1})];
 const results=states.map((p,i)=>creditOrdinaryHunt(p,claim(i+1,{campaignHunt:{journey:0,quests:['ober','hagga']}})));
 assert.deepEqual(states.map(p=>p.qkills.ober),[3,1,6,undefined]);
 assert.equal(states[1].quests.ober,'active');assert.equal(results[1][0].joined,true);
 assert.ok(states.every(p=>!p.quests.hagga));
 creditOrdinaryHunt(states[1],claim(2,{campaignHunt:{journey:0,quests:['ober']}}));
 assert.equal(states[1].qkills.ober,1);
});
test('legacy personal hunts work; completed, unrelated, unseen or wrong-map quests never enroll',()=>{
 const p=player({quests:{ober:'active'},qkills:{ober:5}});
 assert.equal(creditOrdinaryHunt(p,claim(8))[0].count,6);
 assert.equal(creditOrdinaryHunt(p,claim(9))[0].count,6);
 const outsider=player({visited:new Set(['road1'])});
 const other=huntCatalogue().find(row=>row[2]==='ober'&&row[0]!=='keep1');
 assert.deepEqual(creditOrdinaryHunt(outsider,claim(10,{map:other[0],enemy:other[1],campaignHunt:{journey:0,quests:['ober']}})),[]);
 assert.equal(outsider.quests.ober,undefined);
 assert.equal(creditOrdinaryHunt(p,claim(11,{enemy:'s999'})),null);
});
test('RPC context binds only requested receipt, strips forged payload and deduplicates catalogue quests',async()=>{
 let seen;
 const read=createCampaignClaimReader(async(name,args)=>{seen={name,args};return {data:[{id:id(1),context:{journey:0,quests:['ober','ober','invalid']}},{id:id(99),context:{journey:0,quests:['ober']}}]};});
 const rows=await read([claim(1,{campaignHunt:{journey:7,quests:['hagga']}}),claim(2,{campaignHunt:{journey:0,quests:['ober']},loot:{campaignHunt:{journey:0,quests:['ober']}}})]);
 assert.equal(seen.name,'soul_harvest_campaign_hunt_claims');assert.deepEqual(seen.args.ids,[id(1),id(2)]);
 assert.deepEqual(rows[0].campaignHunt,{journey:0,quests:['ober']});assert.equal(rows[1].campaignHunt,undefined);
 const p=player();creditOrdinaryHunt(p,rows[1]);assert.equal(p.quests.ober,undefined);
});
test('old database fallback preserves personal progression; transient errors defer claim rather than acknowledging it',async()=>{
 let now=0,calls=0;
 const read=createCampaignClaimReader(async()=>{calls++;return {error:{code:'PGRST202'}};},{clock:()=>now});
 assert.equal((await read([claim(1)]))[0].campaignHunt,undefined);await read([claim(2)]);assert.equal(calls,1);
 now=30001;await read([claim(2)]);assert.equal(calls,2);
 const offline=createCampaignClaimReader(async()=>({error:{code:'500'}}));await assert.rejects(offline([claim(1)]),/unavailable/);
});
