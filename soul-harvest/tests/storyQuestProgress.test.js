import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,QUESTS,TRIALS} from '../src/game/world/maps.js';
import {createStoryQuestProgress,authorizeStoryQuest,creditStoryHunt,creditStoryAdventure} from '../src/server/storyQuestProgress.js';
import {createStoryPreviewCharacter} from '../src/server/storyCharacter.js';
import {applyStoryReward} from '../src/server/storyRewardRules.js';
import {xpFor} from '../src/game/combat/storyCharacterRules.js';
const npc=qid=>Object.keys(MAPS).find(m=>MAPS[m].npcs?.some(n=>n.quest===qid));
const find=qid=>Object.keys(MAPS).find(m=>MAPS[m].qitems?.some(n=>n[2]===qid));
const fresh=id=>({userId:id,approved:true,revision:1,progress:createStoryPreviewCharacter('seat-0').progress});
function fixture(){
 const records=new Map(['a','b','c','d'].map(id=>[id,fresh(id)]));
 const service=createStoryQuestProgress({store:{async transact(id,fn){assert.ok(records.has(id));const next=fn(structuredClone(records.get(id)));records.set(id,next);return next;}}});
 return {records,service};
}
test('four independent accounts share find quest without duplicating personal gear or gold',async()=>{
 const {records,service}=fixture(),qid='aldric';
 for(const userId of records.keys()){
  const n={userId,journey:0,qid,map:npc(qid)};
  await service.settle({...n,action:'accept'});
  await service.settle({...n,action:'turnIn'});
  assert.equal(records.get(userId).progress.quests[qid],'active');
  await service.settle({...n,map:find(qid),action:'collect'});
  await service.settle({...n,map:find(qid),action:'collect'});
  await service.settle({...n,action:'turnIn'});const first=structuredClone(records.get(userId));
  await service.settle({...n,action:'turnIn'});await service.settle({...n,action:'accept'});
  assert.deepEqual(records.get(userId),first);
  assert.equal(first.progress.gold,QUESTS[qid].reward.gold);
  assert.equal(first.progress.inv.filter(i=>i.base==='pilgrim_hood').length,1);
  assert.deepEqual(first.progress.qitems,[qid]);assert.equal(first.progress.quests[qid],'done');
 }
});
test('confirmed kill receipts cap active hunt and do not affect completed/inactive quests',()=>{
 const record=fresh('a');record.progress.quests={lumen:'active',echo_scout:'done'};record.progress.qkills={lumen:7};
 const event={typeId:'echo_wisp',region:'echo',xp:1},loot={gold:0,souls:[],items:[]};
 const first=applyStoryReward(record,{receipt:'one',event,loot},xpFor);
 assert.equal(first.progress.qkills.lumen,8);assert.equal(first.progress.qkills.echo_scout,undefined);
 const retry=applyStoryReward(first,{receipt:'one',event,loot},xpFor);assert.equal(retry,first);
 creditStoryHunt(first.progress,'echo_wisp');assert.equal(first.progress.qkills.lumen,8);
});
test('shared relic and adventure are idempotent and reject unknown catalogue items and journeys',async()=>{
 const {records,service}=fixture(),r=records.get('a'),t=TRIALS.road;
 r.progress.level=t.level;r.progress.kills={road:t.kills};r.progress.relics=['fake#0'];
 const relics=Object.entries(MAPS).filter(([_,m])=>m.region==='road').flatMap(([map,m])=>(m.relics||[]).map((_,i)=>({map,qid:map+'#'+i})));
 for(const relic of relics.slice(0,t.relics))await service.settle({userId:'a',journey:0,action:'relic',...relic});
 const p=records.get('a').progress;assert.equal(p.flags.trial_road,true);assert.equal(p.gold,t.gold);
 const before=structuredClone(p);creditStoryAdventure(p,'road');assert.deepEqual(p,before);
 await assert.rejects(service.settle({userId:'a',journey:0,action:'relic',map:relics[0].map,qid:'fake#0'}));
 await assert.rejects(service.settle({userId:'a',journey:1,action:'relic',...relics[0]}));
});
test('only nearby living account seats receive interaction credit; guests never receive account credit',()=>{
 const map=npc('aldric'),n=MAPS[map].npcs.find(n=>n.quest==='aldric');
 const make=(id,offset=0,extra={})=>({id,map,x:n.x+offset,y:n.y-18,h:36,hp:100,connected:true,guest:false,rewardEligible:true,...extra});
 const a=make('a'),b=make('b',150),c=make('c',900),d=make('d',0,{guest:true,rewardEligible:false});
 const args={map,journey:0,qid:'aldric',action:'accept',fighter:a,party:[a,b,c,d],platforms:[]};
 assert.deepEqual(authorizeStoryQuest(args).eligibleSeats,['a','b']);
 assert.equal(authorizeStoryQuest({...args,fighter:b}),null);
 assert.equal(authorizeStoryQuest({...args,fighter:d}),null);
 assert.equal(authorizeStoryQuest({...args,qid:'tink'}),null);
 assert.deepEqual(authorizeStoryQuest({...args,party:[a,{...b,connected:false}]}).eligibleSeats,['a']);
});

import {initializeCharacter} from '../src/server/storyCharacter.js';
import {createStorySessionStorage,createMemoryStorySessionStore} from '../src/server/storySessionStorage.js';
test('mixed four-seat map persists quest interactions across interrupted account settlement',async()=>{
 const {records,service}=fixture(),map=npc('aldric'),n=MAPS[map].npcs.find(n=>n.quest==='aldric');
 const seats=()=>['a','b','c','guest'].map((id,i)=>({spawn:{x:n.x+i*5,y:n.y-20},character:initializeCharacter({id,userId:id==='guest'?null:id,guest:id==='guest'},fresh(id).progress)}));
 let now=0,fail=true;
 const store=createMemoryStorySessionStore({clock:()=>now});
 const sessions=createStorySessionStorage({store,clock:()=>now,leaseMs:1000,rewards:{async settle(){throw Error('unexpected defeat');}},quests:{async settle(event){if(fail&&event.userId==='b')throw Error('interrupted settlement');return service.settle(event);}}});
 const first=await sessions.create({id:'quest-room',owner:'worker-one',map,seats:seats(),seed:42});
 assert.equal(first.snapshot().players.filter(p=>p.guest).length,1);
 assert.equal(await first.questAction('guest','aldric','accept'),null);
 await assert.rejects(first.questAction('a','aldric','accept'),/interrupted settlement/);
 assert.equal(records.get('a').progress.quests.aldric,'active');
 assert.equal(records.get('b').progress.quests,undefined);
 fail=false;now=1001;
 const recovered=await sessions.resume({id:'quest-room',owner:'worker-two',seats:seats()});
 await recovered.flushRewards();
 for(const id of ['a','b','c']){assert.equal(records.get(id).progress.quests.aldric,'active');assert.equal(records.get(id).revision,2);}
 assert.equal(records.get('d').progress.quests,undefined);assert.equal(records.has('guest'),false);
 await recovered.close();
});

test('every side quest retains catalogue-specific reward, readiness and repeat behavior',async()=>{
 for(const [qid,q] of Object.entries(QUESTS)){
  const {records,service}=fixture(),userId='a',map=npc(qid),args={userId,journey:0,qid,map};
  await service.settle({...args,action:'accept'});
  await service.settle({...args,action:'turnIn'});assert.equal(records.get(userId).progress.quests[qid],'active');
  if(q.kind==='find')await service.settle({...args,map:find(qid),action:'collect'});
  else if(q.kind==='hunt'){const p=records.get(userId).progress;for(let i=0;i<q.count;i++)creditStoryHunt(p,q.type);assert.equal(p.qkills[qid],q.count);}
  else records.get(userId).progress.broken.push('cage_'+qid);
  await service.settle({...args,action:'turnIn'});
  const settled=structuredClone(records.get(userId));
  assert.equal(settled.progress.quests[qid],'done',qid);assert.equal(settled.progress.gold,q.reward.gold||0);
  assert.equal(settled.progress.bonusHp,q.reward.maxHp||0);assert.equal(settled.progress.bonusMp,q.reward.maxMp||0);
  if(q.reward.gear)assert.equal(settled.progress.inv.filter(i=>i.base===q.reward.gear[1]).length,1);
  await service.settle({...args,action:'turnIn'});assert.deepEqual(records.get(userId),settled);
 }
});
