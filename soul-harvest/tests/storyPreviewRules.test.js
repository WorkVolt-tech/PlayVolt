import {drawMasteryCharge} from '../src/game/combat/masteryChargeVisuals.js';
import {drawStoryEffects} from '../src/game/combat/storyVisualRender.js';
import {drawClassBuffs,drawAscendedBuffs} from '../src/game/combat/classBuffVisuals.js';
import {STORY_TEST_CLASSES} from '../src/game/combat/storyTestClasses.js';
import {drawSpecialClassVisual} from '../src/game/combat/specialClassVisuals.js';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createLegendaryEffect,LEGENDARY_ACTIVE_IDS} from '../src/game/combat/legendaryActiveRules.js';
import {drawLegendaryVisual} from '../src/game/combat/legendaryVisuals.js';
import {legendaryView} from '../src/server/storyAbilityVisuals.js';
import {STORY_TEST_SOULS} from '../src/game/combat/storyTestSouls.js';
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

test('all 17 preview weapons publish actual attack poses and bounded cosmetic events',()=>{
 for(const weapon of STORY_PREVIEW_WEAPONS){
  const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
  const m=rules.create([{weapon,defense:'dash'},{weapon:'rusty_sword',defense:'guard'}]);
  let seq=0,attack=false,events=false,projectiles=false;
  for(let i=0;i<120;i++){
   if(i%6===0)rules.input(m,0,{seq:seq++,held:i<20?{}:{attack:true}});
   rules.tick(m);const f=rules.snapshot(m).fighters[0];
   if(f.atk){attack=true;assert.ok(Number.isFinite(f.atk.t));assert.ok(Number.isSafeInteger(f.atk.id));}
   if(f.visualEvents.length)events=true;
   assert.ok(f.visualEvents.length<=96);if(f.shots.length||f.visualEvents.some(e=>e.kind==='shot'))projectiles=true;
  }
  assert.ok(attack,weapon+' attack pose missing');
  assert.ok(events||projectiles,weapon+' visual stream missing');
 }
});
test('dash and glide preserve original particle and afterimage callbacks',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42,character:(id,build)=>{const c=createStoryPreviewCharacter(id,build);c.abilities.add('glide');c.progress.abilities.push('glide');return c;}});
 const m=rules.create([{weapon:'rusty_sword',defense:'dash'},{weapon:'rusty_sword',defense:'guard'}]);
 let seq=0,ghost=false,glide=false,glideParticle=false;
 for(let i=0;i<150;i++){
  if(i%6===0)rules.input(m,0,{seq:seq++,held:i<24?{}:i<36?{dash:true}:i<48?{}:{jump:true}});
  rules.tick(m);const f=rules.snapshot(m).fighters[0];
  ghost ||= f.visualEvents.some(e=>e.kind==='ghost');glide ||= f.gliding;glideParticle ||= f.visualEvents.some(e=>e.kind==='particle'&&['#ffffff','#bfe8ff'].includes(e.col));
 }
 assert.ok(ghost,'dash afterimages missing');assert.ok(glide,'glide state missing');assert.ok(glideParticle,'glide particles missing');
});

test('private test souls are allowlisted and reward-free; actual casts publish ability state',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42}),b={weapon:'rusty_sword',defense:'dash'};
 for(const testSoul of STORY_TEST_SOULS){const c=createStoryPreviewCharacter('seat-0',{...b,testSoul});assert.equal(c.progress.equip[0],testSoul);assert.equal(c.fighter.rewardEligible,false);}
 assert.throws(()=>rules.validate({...b,testSoul:'forged'}),/invalid/);
 for(const testSoul of ['legendary_soul_sun','legendary_soul_ash','legendary_soul_void','bone','fire']){
  const m=rules.create([{...b,testSoul},b]);let seen=false;
  for(let i=0;i<120;i++){if(i%6===0)rules.input(m,0,{seq:i,held:i===24?{skill1:true}:{}});rules.tick(m);
   const f=rules.snapshot(m).fighters[0],fx=f.abilityFX;
   if(testSoul.startsWith('legendary_'))seen ||= fx.legendary.some(o=>o.id===testSoul);
   else seen ||= fx.missiles.length>0;
   assert.ok(fx.missiles.length<=32&&fx.legendary.length<=12);
   assert.doesNotThrow(()=>JSON.stringify(fx));
  }
  assert.ok(seen,testSoul+' missing visual state');
 }
});
test('real staff summon publishes original model pose without leaking combat references',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42}),m=rules.create([{weapon:'gnarled_staff',defense:'dash',testSoul:'bone'},{weapon:'rusty_sword',defense:'guard'}]);let summon;
 for(let i=0;i<120;i++){if(i%6===0)rules.input(m,0,{seq:i,held:i>=24&&i<36?{up:true,attack:true}:{}});rules.tick(m);summon ||= rules.snapshot(m).fighters[0].abilityFX.summons[0];}
 assert.ok(summon,'staff summon missing');assert.equal(summon.id,'bone');assert.equal(typeof summon.tier,'number');assert.ok(summon.form.id);assert.equal(summon.target,undefined);
});

test('all nine legendary original renderers accept public projections of actual effect state',()=>{
 const player={x:240,y:300,dir:1,w:22,h:36,hp:100,maxHp:100,dead:false},enemy={wx:290,y:300,w:24,h:40,hp:100000,dead:false,hidden:false,type:{label:'Skeleton'}};
 let draws=0;
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),String(k)+' contains nonfinite coordinate');draws++;}),set:(o,k,v)=>(o[k]=v,true)});
 const deps={player,visible:g=>g.enemies,zap:()=>{},surfaceAt:()=>350,groundAt:()=>true,pushOutSolids:()=>({wall:false}),platforms:[],worldWidth:2200,ground:350,bloodMult:()=>1};
 const render={ctx,worldToScreen:x=>x,cam:{x:0,y:0},VH:390,glow:()=>{},jagged:(x,y,x1,y1)=>[[x,y],[x1,y1]],strokePts:()=>{}};
 for(const id of LEGENDARY_ACTIVE_IDS){const e=createLegendaryEffect(id,{enemies:[enemy],spellPow:30,aimUp:false},1,deps);assert.ok(e,id+' cast failed');const start=draws;
  for(let i=0;i<55;i++){if(!e.update(1000/60))break;const row=legendaryView(id,e);assert.doesNotThrow(()=>JSON.stringify(row));drawLegendaryVisual(id,row.state,row.finished,player,render);}
  assert.ok(draws>start,id+' did not render');
 }
});
test('class weapon art projections cover original slash, thrust, ring, whip and ranged attacks',()=>{
 for(const type of ['sword','spear','whip','staff','bow','axe','glock']){
  const f={x:240,y:300,dir:1,connected:true,hp:100,dead:false},e={wx:280,y:300,w:24,h:36,hp:1000,dead:false,hidden:false,vx:0,vy:0,type:{armor:false,flying:false}};
  const arts=createStoryWeaponArts({fighter:f,kit:{stats:{}},moves:{type},terrain:{width:2200,ground:350},targets:()=>[e],ammoHit:()=>{},classSoul:()=>{},random:()=>.5});
  arts.art({mode:'strike',D:10,col:'#ffffff'},()=>1);arts.art({mode:'area',D:10,col:'#ffffff'},()=>1);let seen=false;
  for(let i=0;i<35;i++){arts.tick(1000/60);const v=arts.visuals();seen ||= v.arts.length>0||v.missiles.length>0;assert.doesNotThrow(()=>JSON.stringify(v));}
  assert.ok(seen,type+' missing class art projection');
 }
});

test('preview-only infusion and mastery fixtures are validated and never reward eligible',()=>{
 const b={weapon:'rusty_sword',defense:'dash',testWeaponSoul:'fire',testMastery:true};
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 assert.deepEqual(rules.validate(b),b);
 const c=createStoryPreviewCharacter('seat-0',b);
 assert.equal(c.kit.stats.wsoul.id,'fire');assert.equal(c.kit.stats.mastery.L,30);assert.equal(c.fighter.rewardEligible,false);
 assert.throws(()=>rules.validate({...b,testWeaponSoul:'echo_retainer'}),/invalid/);
 assert.throws(()=>rules.validate({...b,testMastery:100}),/invalid/);
 const m=rules.create([b,{weapon:'thorn_whip',defense:'guard'}]);
 let technique=false,notice=false,seq=0;
 for(let i=0;i<160;i++){
  if(i%6===0)rules.input(m,0,{seq:seq++,held:i>=12&&i<102?{attack:true}:{}});
  rules.tick(m);
  const f=rules.snapshot(m).fighters[0];
  technique ||= f.atk?.def?.id==='tech';
  notice ||= f.visualEvents.some(e=>e.kind==='text'&&e.label.length>0);
 }
 assert.ok(technique,'mastery technique/ultimate pose missing');assert.ok(notice,'mastery visual announcement missing');
});

test('all 18 private class skill fixtures are server-owned, valid and reward-free',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 for(const n of STORY_TEST_CLASSES){
  const b={weapon:'rusty_sword',defense:'dash',testClassSkill:n.id};
  assert.deepEqual(rules.validate(b),b);
  const c=createStoryPreviewCharacter('seat-0',b);
  assert.equal(c.progress.equip[1],'c_'+n.id);assert.equal(c.fighter.rewardEligible,false);
 }
 assert.throws(()=>rules.validate({weapon:'rusty_sword',defense:'dash',testClassSkill:'prism'}),/invalid/);
});
test('specialized class casts transmit their actual render state and draw original visual geometry',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42}),base={weapon:'rusty_sword',defense:'dash'};
 const numeric=(...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),'nonfinite draw arg');draws++;};
 let draws=0;const ctx=new Proxy({canvas:{width:720,height:390},globalAlpha:1},{get:(o,k)=>o[k]??numeric,set:(o,k,v)=>(o[k]=v,true)});
 for(const [testClassSkill,kind] of [['shade','class_afterimage'],['reap','class_reap'],['crimson','class_crimson'],['singularity','class_singularity'],['timestop','class_timestop'],['beam','class_beam']]){
  const m=rules.create([{...base,testClassSkill},base]);let seen=false;const start=draws;
  for(let i=0;i<120;i++){
   if(i%6===0)rules.input(m,0,{seq:i,held:i===24?{skill2:true}:{}});
   rules.tick(m);const f=rules.snapshot(m).fighters[0];
   for(const o of f.abilityFX.specialClass){assert.equal(o.update,undefined);if(o.visualKind===kind)seen=true;drawSpecialClassVisual(o.visualKind,JSON.parse(JSON.stringify(o)),o.data,{ctx,player:f,worldToScreen:x=>x,glow:numeric});}
  }
  assert.ok(seen,testClassSkill+' missing visual state');assert.ok(draws>start,testClassSkill+' never drew');
 }
});

test('all five original persistent class buffs publish and render server-owned visual state',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42}),base={weapon:'rusty_sword',defense:'dash'};
 let draws=0;const numeric=(...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite));draws++;};
 const ctx=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??numeric,set:(o,k,v)=>(o[k]=v,true)});
 for(const [testClassSkill,key] of [['bastion','ward'],['deadeye','deadeye'],['spirits','spirits'],['eternal','eternal'],['thralls','thralls']]){
  const m=rules.create([{...base,testClassSkill},base]);let first=null,start=draws;
  for(let i=0;i<90;i++){if(i%6===0)rules.input(m,0,{seq:i,held:i===24?{skill2:true}:{}});rules.tick(m);const f=rules.snapshot(m).fighters[0],rows=f.abilityFX.classBuffs;
   for(const o of rows){assert.equal(o.d,undefined);assert.equal(o.last,undefined);assert.equal(o.cd,undefined);if(o.key===key){if(first===null)first=o.visualId;else assert.equal(o.visualId,first);}}
   const buffs=Object.fromEntries(rows.map(o=>[o.key,o])),deps={ctx,worldToScreen:x=>x,glow:numeric,drawBat:numeric};drawClassBuffs(buffs,f,deps);drawAscendedBuffs(buffs,f,deps);
  }
  assert.notEqual(first,null,testClassSkill+' did not publish buff');assert.ok(draws>start,testClassSkill+' did not render');
 }
});

test('mastery charge, technique and ultimate visuals cover all 17 original weapon categories',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 let draws=0;const numeric=(...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),'invalid visual coordinate');draws++;};
 const ctx=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??numeric,set:(o,k,v)=>(o[k]=v,true)});
 for(const weapon of STORY_PREVIEW_WEAPONS){
  for(const stage of ['technique','ultimate']){
   const b={weapon,defense:'guard',testMastery:true,...(weapon==='gnarled_staff'?{testSoul:'bone'}:{})};
   const m=rules.create([b,{weapon:'rusty_sword',defense:'guard'}]);
   const machine=weapon==='rattler_mg',start=weapon==='gnarled_staff'?66:24,release=machine?300:start+(stage==='technique'?30:90);
   let charged=false,activated=false,seen=false,seq=0;
   for(let i=0;i<release+100;i++){
    if(i%6===0)rules.input(m,0,{seq:seq++,held:weapon==='gnarled_staff'&&i<12?{up:true,attack:true}:i>=start&&i<release?{attack:true}:{}});
    rules.tick(m);const f=rules.snapshot(m).fighters[0],c=f.abilityFX.masteryCharge;
    assert.equal(c.level,30);charged ||= c.hold>=80;
    if(machine)activated ||= stage==='technique'?c.momentum.overdrive:c.momentum.storm>0;
    else activated ||= f.visualEvents.some(e=>e.kind==='mastery'&&e.stage===stage);
    if(i%3===0){drawMasteryCharge(f,c.type,c.level,c,c.momentum,{ctx,worldToScreen:x=>x});drawStoryEffects(ctx,{tick:m.tick,fighters:[f],visualEvents:f.visualEvents},{x:0,y:0},2200,390);}
    seen ||= f.visualEvents.some(e=>['mastery','muzzle','shot','ghost'].includes(e.kind));
   }
   assert.ok(charged,weapon+' charge missing');assert.ok(activated,weapon+' '+stage+' missing');assert.ok(seen,weapon+' visual missing');
  }
 }
 assert.ok(draws>0);
});

test('three-minute four-seat accelerated runtime bounds network packets and recovery while coalescing catch-up',()=>{
 let serial=0,saved,packets=0,bytes=0,rawBytes=0,maxBytes=0,prevTick=-1,lastWire,commits=0;
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 const room=createPreviewRoom({mode:'story',storyRules:rules,token:()=>String(++serial).padStart(32,'0'),persist:v=>{saved=v;commits++;}});
 const peers=Array.from({length:4},(_,i)=>({send(){},sendSerialized(wire){if(i===0){lastWire=wire;const m=JSON.parse(wire).state.match;if(!m)return;assert.ok(m.tick>=prevTick);prevTick=m.tick;packets++;bytes+=wire.length;maxBytes=Math.max(maxBytes,wire.length);rawBytes+=JSON.stringify({type:'state',state:room.publicState()}).length;}else assert.equal(wire,lastWire);}}));
 const weapons=['rusty_sword','thorn_whip','hunter_bow','ember_wand'],skills=['bastion','eternal','thralls','beam'];
 for(let i=0;i<4;i++)assert.ok(room.receive(peers[i],{type:'join',name:'P'+i,build:{weapon:weapons[i],defense:'guard',testMastery:true,testClassSkill:skills[i]},...(i===0?{partySize:4}:{})}));
 for(let t=0;t<10800;t+=5){
  if(t%15===0)for(let i=0;i<4;i++)assert.ok(room.receive(peers[i],{type:'input',seq:t/15,held:{attack:t%120<90,skill2:t%600===0,...(t<120?{left:true}:{})}}));
  const before=packets;room.tickBatch(5);assert.ok(packets-before<=1);
  if(room.phase()!=='playing')break;
 }
 const final=room.publicState().match;
 assert.equal(final.tick,10800,'three minutes of actual simulation');
 assert.ok(packets<=2161);assert.ok(maxBytes<65536);assert.ok(bytes<rawBytes);assert.ok(JSON.stringify(saved).length<1900000);
 assert.ok(commits>=30);
 console.log('STORY_ENDURANCE '+JSON.stringify({ticks:final.tick,packets,averageWireChars:Math.round(bytes/packets),averageRawChars:Math.round(rawBytes/packets),maxBytes,checkpoints:commits,checkpointChars:JSON.stringify(saved).length}));
});

test('jumping while holding Attack keeps the charge on the authority',()=>{
 const rules=createStoryPreviewRules({map:'road1',seed:()=>42});
 const m=rules.create([{weapon:'rusty_sword',defense:'dash',testMastery:true},{weapon:'rusty_sword',defense:'guard'}]);
 let seq=0,last=0,air=false,fired=false;
 for(let i=0;i<150;i++){
  if(i%6===0)rules.input(m,0,{seq:seq++,held:i>=24&&i<72?{attack:true,...(i>=36&&i<48?{jump:true}:{})}:{}});
  rules.tick(m);const f=rules.snapshot(m).fighters[0],h=f.abilityFX.masteryCharge.hold;
  if(i>30&&i<72){assert.ok(h>last,'charge lost at tick '+i);air||=!f.onGround;}last=h;
  fired||=f.visualEvents.some(e=>e.kind==='mastery'&&e.stage==='technique');
 }
 assert.ok(air);assert.ok(fired);
});
