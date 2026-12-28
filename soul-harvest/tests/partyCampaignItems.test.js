import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemCatalogue,nearCampaignItem,creditCampaignItems,createCampaignItemPoseReader} from '../src/game/partyCampaignItems.js';
const bead={map:'wood1',quest:'aldric',journey:0},spring={map:'clock3',quest:'tink',journey:0};
const p=(extra={})=>({journey:0,visited:new Set(['road1','clock1']),quests:{},qitems:new Set(),gold:12,inv:[{uid:'personal'}],...extra});
test('all find-item coordinates and giver maps match staged SQL',()=>{
 const sql=readFileSync(new URL('../sql/preview-campaign-items.sql',import.meta.url),'utf8');
 const rows=[...sql.matchAll(/\('([^']+)','([^']+)','([^']+)',(\d+),(\d+)\)/g)].map(m=>[...m.slice(1,4),+m[4],+m[5]]);
 assert.deepEqual(rows,itemCatalogue());assert.equal(rows.length,2);
 assert.equal(nearCampaignItem({map:'wood1',x:2010,y:404}),true);
 assert.equal(nearCampaignItem({map:'wood1',x:2010,y:404,dead:true}),false);
 assert.equal(nearCampaignItem({map:'wood1',x:2210,y:404}),false);
});
test('four independent recipients, membership receipt is idempotent and no inventory reward',()=>{
 const seats=[p({quests:{aldric:'active'}}),p(),p({quests:{aldric:'done'}}),p({journey:1})];
 assert.deepEqual(seats.map(x=>creditCampaignItems(x,[bead])),[['aldric'],['aldric'],[],[]]);
 assert.deepEqual(seats.map(x=>creditCampaignItems(x,[bead])),[[],[],[],[]]);
 assert.deepEqual(seats.map(x=>[x.qitems.size,x.gold,x.inv.length]),[[1,12,1],[1,12,1],[0,12,1],[0,12,1]]);
 assert.deepEqual(creditCampaignItems(seats[1],[spring]),['tink']);
});
test('unvisited giver, incorrect map, unknown item and stale journey cannot enroll',()=>{
 const x=p({visited:new Set()});
 assert.deepEqual(creditCampaignItems(x,[bead,{...spring,map:'wood1'},{...bead,quest:'ober'},{...bead,journey:7}]),[]);
 x.quests.aldric='active';assert.deepEqual(creditCampaignItems(x,[bead]),['aldric']);
});
test('atomic pose reader periodically fetches durable receipts; near-item polls bypass interval',async()=>{
 let time=0;const calls=[];
 const read=createCampaignItemPoseReader(async(name,args)=>{calls.push([name,args]);return {data:{party:'p',peers:[],...(name.includes('campaign_item')?{campaignItems:[bead]}:{campaignItems:[spring]})}};},{clock:()=>time});
 assert.deepEqual((await read({map:'road1'})).data.campaignItems,[bead]);time=10;
 assert.equal((await read({map:'road1'})).data.campaignItems,undefined);
 assert.deepEqual((await read({map:'wood1',x:2010,y:404})).data.campaignItems,[bead]);
 assert.equal(calls.length,3);
});
test('old or transient DB falls back to normal poses, without accepting forged legacy claims',async()=>{
 let time=0;const calls=[];
 const read=createCampaignItemPoseReader(async name=>{calls.push(name);return name.includes('campaign_item')?{error:{code:'PGRST202'}}:{data:{party:'p',campaignItems:[bead]}};},{clock:()=>time});
 assert.equal((await read(null)).data.campaignItems,undefined);time=100;await read(null);assert.equal(calls.filter(s=>s.includes('campaign_item')).length,1);
 time=30001;await read(null);assert.equal(calls.filter(s=>s.includes('campaign_item')).length,2);
});
