import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryMapRuntime} from '../src/server/storyMapRuntime.js';
import {createStoryCharacterLoader} from '../src/server/storyCharacter.js';
import {STORY_STEP} from '../src/server/storyPlayerRuntime.js';
const load=createStoryCharacterLoader({readApprovedCharacter:async()=>null});
async function guest(id,x=240){return {character:await load({id,guest:true,userId:null}),spawn:{x,y:332}};}
test('real Crossroads map combines two guest runtimes and one shared enemy registry',async()=>{
 const seats=[await guest('b',260),await guest('a',240)];
 const map=createStoryMapRuntime('road1',{seats,random:()=>.5});
 const first=map.snapshot();assert.deepEqual(first.players.map(p=>p.id),['a','b']);assert.ok(first.enemies.length>0);
 assert.equal(map.submit('a',{seq:0,held:{right:true}}),true);
 assert.equal(map.submit('a',{seq:0,held:{right:true}}),false);
 assert.equal(map.submit('b',{seq:0,held:{damage:true}}),false);
 assert.equal(map.submit('no-seat',{seq:0,held:{right:true}}),false);
 for(let i=0;i<12;i++)assert.equal(map.tick().advanced,true);
 const next=map.snapshot();assert.equal(next.frame,12);assert.equal(next.players[0].ack,0);assert.ok(next.players[0].x>first.players[0].x);
 assert.equal(map.setConnected('a',false),true);assert.equal(map.setConnected('b',false),true);assert.equal(map.tick().advanced,false);assert.equal(map.snapshot().frame,12);
 assert.equal(map.setConnected('b',true),true);assert.equal(map.tick().advanced,true);assert.equal(map.snapshot().frame,13);
 const cp=JSON.parse(JSON.stringify(map.checkpoint()));assert.equal(cp.resumable,false);assert.equal(cp.enemy.map,'road1');assert.equal(cp.view.frame,13);assert.equal(cp.enemy.now,cp.view.clock);
});
test('reject duplicate roster, mixed journey and invalid step',async()=>{
 const a=await guest('a'),b=await guest('b');
 assert.throws(()=>createStoryMapRuntime('road1',{seats:[a,a]}),/seat/);
 b.character.progress.journey=1;assert.throws(()=>createStoryMapRuntime('road1',{seats:[a,b]}),/journey/);
 b.character.progress.journey=0;const map=createStoryMapRuntime('road1',{seats:[a,b]});
 assert.throws(()=>map.tick(50),/fixed map step/);assert.equal(map.snapshot().frame,0);
});

test('approved account and guest coexist with separate authoritative inputs and real skill damage',async()=>{
 const g=await guest('guest',650);
 const starter=(await guest('template')).character.progress;
 const progress={...starter,soulInv:{bat:1},equip:['bat',null]};
 const loadAccount=createStoryCharacterLoader({readApprovedCharacter:async id=>({approved:true,userId:id,progress})});
 const account={character:await loadAccount({id:'account',guest:false,userId:'test-account'}),spawn:{x:650,y:332}};
 const map=createStoryMapRuntime('road1',{seats:[g,account],random:()=>.5}),first=map.snapshot();
 assert.equal(first.players[0].guest,false);assert.equal(first.players[1].guest,true);
 assert.equal(Object.hasOwn(first.players[0],'userId'),false);
 assert.equal(map.submit('account',{seq:0,held:{skill1:true}}),true);
 assert.equal(map.submit('guest',{seq:0,held:{left:true}}),true);
 map.tick();const cast=map.snapshot();assert.ok(cast.players[0].mp<first.players[0].mp);assert.ok(cast.players[0].cooldowns[0]>0);
 for(let i=1;i<60;i++)map.tick();
 const now=map.snapshot();assert.ok(now.players[1].x<first.players[1].x);
 assert.ok(now.enemies.some(e=>e.hp<first.enemies.find(x=>x.key===e.key)?.hp),'real bat cast must damage a shared target');
});
