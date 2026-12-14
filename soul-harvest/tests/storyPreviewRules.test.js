import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryPreviewRules} from '../src/server/storyPreviewRules.js';
import {createStoryPreviewCharacter,STORY_PREVIEW_WEAPONS} from '../src/server/storyCharacter.js';
import {createPreviewRoom} from '../src/server/previewRoom.js';
test('every preview weapon uses the original story character catalogue without rewards',()=>{
 for(const weapon of STORY_PREVIEW_WEAPONS){
  const c=createStoryPreviewCharacter('seat-0',{weapon,defense:'guard'});
  assert.equal(c.kit.ids.weapon,weapon);assert.equal(c.fighter.guest,true);
  assert.equal(c.fighter.rewardEligible,false);assert.equal(c.fighter.userId,null);
  assert.ok(c.fighter.maxHp>0);
 }
});
test('original Crossroads enemies, terrain and stats through private room adapter',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 const builds=[{weapon:'thorn_whip',defense:'dash'},{weapon:'hunter_bow',defense:'guard'}];
 assert.throws(()=>rules.validate({...builds[0],damage:100000}),/invalid/);
 assert.throws(()=>createStoryPreviewRules({map:'unknown'}),/unsupported/);
 const m=rules.create(builds),start=rules.snapshot(m);
 assert.equal(start.map,'road1');assert.equal(start.width,2200);assert.equal(start.enemies.length,6);
 assert.equal(start.fighters[0].weapon,'thorn_whip');
 assert.equal(rules.input(m,0,{seq:0,held:{right:true}}),true);
 assert.equal(rules.input(m,0,{seq:0,held:{right:true}}),false);
 for(let i=0;i<12;i++)rules.tick(m);
 assert.ok(rules.snapshot(m).fighters[0].x>start.fighters[0].x);
 const restored=rules.restore(rules.checkpoint(m));
 assert.deepEqual(rules.snapshot(restored),rules.snapshot(m));
});
test('story room forwards authenticated seat input and pauses on disconnect',()=>{
 let serial=0;
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 const room=createPreviewRoom({mode:'story',storyRules:rules,token:()=>String(++serial).padStart(32,'0')});
 const a={send:()=>{}},b={send:()=>{}};
 assert.ok(room.receive(a,{type:'join',name:'A',build:{weapon:'rusty_sword',defense:'dash'}}));
 assert.ok(room.receive(b,{type:'join',name:'B',build:{weapon:'thorn_whip',defense:'guard'}}));
 assert.ok(room.receive(a,{type:'input',seq:0,held:{right:true}}));
 room.tick();const frame=room.publicState().match.tick;
 room.disconnect(a);for(let i=0;i<30;i++)room.tick();
 assert.equal(room.publicState().match.tick,frame);
});

 test('story visual snapshots contain terrain and original enemy poses without simulation objects',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 const match=rules.create([{weapon:'rusty_sword',defense:'dash'},{weapon:'thorn_whip',defense:'guard'}]);
 const s=rules.snapshot(match);assert.ok(s.terrain.length>0);assert.ok(s.enemies.length>0);
 for(const e of s.enemies){assert.ok(Number.isFinite(e.animT));assert.ok(Number.isFinite(e.w)&&e.w>0);assert.ok(Number.isFinite(e.h)&&e.h>0);assert.equal(Object.hasOwn(e,'type'),false);}
 assert.ok(Array.isArray(s.enemyShots)&&Array.isArray(s.hazards));assert.ok(s.enemyShots.length<=96&&s.hazards.length<=64);
 assert.doesNotThrow(()=>JSON.stringify(s));
 });

test('four-seat story room preserves roster and authority through disconnect and replay',()=>{
 let serial=0,saved;const rules=createStoryPreviewRules({map:'road1',seed:()=>42}),room=createPreviewRoom({mode:'story',storyRules:rules,token:()=>String(++serial).padStart(32,'0'),persist:v=>saved=v});
 const peers=Array.from({length:4},()=>({send:()=>{}}));
 const builds=['rusty_sword','thorn_whip','hunter_bow','ember_wand'].map(weapon=>({weapon,defense:'dash'}));
 for(let i=0;i<4;i++){assert.ok(room.receive(peers[i],{type:'join',name:'P'+i,build:builds[i],...(i===0?{partySize:4}:{})}));if(i<3)assert.equal(room.phase(),'waiting');}
 assert.equal(room.phase(),'playing');assert.equal(room.publicState().match.fighters.length,4);
 assert.equal(room.receive({send:()=>{}},{type:'join',name:'Extra',build:builds[0]}),false);
 for(let i=0;i<4;i++)assert.ok(room.receive(peers[i],{type:'input',seq:0,held:{right:true}}));
 for(let i=0;i<60;i++)room.tick();
 room.disconnect(peers[3]);const tick=room.publicState().match.tick;
 for(let i=0;i<60*25;i++)room.tick();assert.equal(room.publicState().match.tick,tick);
 const credential=saved.seats[3].credential,newPeer={send:()=>{}};
 assert.ok(room.receive(newPeer,{type:'resume',credential}));room.tick();assert.equal(room.publicState().match.tick,tick+1);
 const cp=room.checkpoint(),restored=createPreviewRoom({mode:'story',storyRules:rules,restore:cp,token:()=>String(++serial).padStart(32,'0')});
 assert.equal(restored.publicState().seats.length,4);assert.equal(restored.publicState().match.tick,tick+1);
});
