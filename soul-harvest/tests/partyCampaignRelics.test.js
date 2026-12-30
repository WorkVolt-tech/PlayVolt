import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adventureRelicCatalogue,adventureRelicCount,creditCampaignRelics,createRelicOutbox,createCampaignRelicPoseReader} from '../src/game/partyCampaignRelics.js';
import {TRIALS} from '../src/game/world/maps.js';
const token={map:'road1',relic:'road1#0',region:'road',journey:0};
const pose={map:'road1',x:1275,y:174};
const p=(extra={})=>({journey:0,visited:new Set(['road1','road2']),relics:new Set(),kills:{road:1},flags:{},gold:24,...extra});
test('all 26 original relic coordinates, IDs and nine regional requirements match SQL',()=>{
 const sql=readFileSync(new URL('../sql/preview-campaign-relics.sql',import.meta.url),'utf8');
 const rows=[...sql.matchAll(/\('([^']+)','([^']+)','([^']+)',(\d+),(\d+)\)/g)].map(m=>[...m.slice(1,4),+m[4],+m[5]]);
 assert.deepEqual(rows,adventureRelicCatalogue());assert.equal(rows.length,26);
 for(const [region,t] of Object.entries(TRIALS))assert.equal(adventureRelicCount(rows.map(r=>r[1]),region),t.relics,region);
});
test('four independent states share only new matching-journey relics and not rewards',()=>{
 const seats=[p(),p({relics:new Set(['road2#0'])}),p({relics:new Set(['road1#0']),flags:{trial_road:true}}),p({journey:1})];
 assert.deepEqual(seats.map(x=>creditCampaignRelics(x,[token]).length),[1,1,0,0]);
 assert.deepEqual(seats.map(x=>creditCampaignRelics(x,[token]).length),[0,0,0,0]);
 assert.deepEqual(seats.map(x=>adventureRelicCount(x.relics,'road')),[1,2,1,0]);
 assert.deepEqual(seats.map(x=>[x.kills.road,x.gold,!!x.flags.trial_road]),[[1,24,false],[1,24,false],[1,24,true],[1,24,false]]);
});
test('invalid relic indices, mismatched map/region, unseen maps and stale journeys are excluded',()=>{
 const x=p({visited:new Set()});assert.deepEqual(creditCampaignRelics(x,[token]),[]);
 x.visited.add('road1');
 assert.deepEqual(creditCampaignRelics(x,[{...token,relic:'road1#99'},{...token,map:'road2'},{...token,region:'keep'},{...token,journey:1}]),[]);
 assert.equal(adventureRelicCount(['road1#0','road1#0','road1#99','road2#0','road1#00'],'road'),2);
});
test('completion outbox is room scoped, exact catalogue only, and requires flush before sending',()=>{
 const box=createRelicOutbox();box.queue('road1','road1#0',0);assert.equal(box.pending(pose),null);
 box.setRoom('one');box.queue('road1','road1#99',0);assert.equal(box.pending(pose),null);
 box.queue('road1','road1#0',0);const entry=box.pending(pose);assert.equal(entry.ready,false);
 assert.equal(box.pending({...pose,dead:true}),null);box.markReady(entry);assert.equal(entry.ready,true);
 box.setRoom('two');assert.equal(box.pending(pose),null);box.queue('road1','road1#0',0);box.acknowledge(entry);assert.ok(box.pending(pose));
 box.acknowledge(box.pending(pose));assert.equal(box.pending(pose),null);
});
test('new pose wrapper sends both flushed proofs and preserves older item/rescue fallback',async()=>{
 let time=0,missing=false;const calls=[];
 const read=createCampaignRelicPoseReader(async(name,args)=>{calls.push([name,args]);if(name.includes('relic_pose')&&!missing)return {data:{campaignItems:[],campaignRescues:[],campaignRelics:[token],relicAccepted:true}};
 if(name.includes('relic_pose'))return {error:{code:'PGRST202'}};
 return {data:{campaignItems:[],campaignRescues:[{quest:'mortimer'}],campaignRelics:[token],relicAccepted:true,rescueAccepted:true}};},{clock:()=>time});
 const relic={map:'road1',relic:'road1#0',journey:0,room:'p',ready:false};
 const rescue={map:'crypt1',quest:'mortimer',journey:0,room:'p',ready:true};
 await read(pose,null,rescue,relic);assert.equal(calls[0][1].relic_in,null);assert.equal(calls[0][1].rescue_in.quest,'mortimer');
 relic.ready=true;time=10;assert.equal((await read(pose,null,rescue,relic)).data.relicAccepted,true);assert.equal(calls[1][1].relic_in.relic,'road1#0');
 missing=true;time=20;const result=await read(pose,null,rescue,relic);assert.equal(result.data.campaignRelics,undefined);assert.equal(result.data.relicAccepted,undefined);assert.equal(result.data.campaignRescues[0].quest,'mortimer');assert.equal(result.data.rescueAccepted,true);
});
