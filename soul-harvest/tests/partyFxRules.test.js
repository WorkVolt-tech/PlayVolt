import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeFx,sanitizeFxList,interpolateFx,eventRemaining,FX_LIMIT} from '../src/game/partyFxRules.js';
const sample=[1,'arrow',0,0,12,0,4,'#ffcc00',1000,0,0];
test('projectile motion stays between confirmed samples',()=>{
 for(let i=0;i<10000;i++){
  const b=[...sample];b[2]=i;
  assert.equal(interpolateFx([sample],[b],.25)[0][2],i*.25);
 }
});
test('cosmetic packets are bounded and malformed fields cannot create unbounded effects',()=>{
 assert.equal(sanitizeFxList(Array.from({length:100},(_,i)=>[i,...sample.slice(1)])).length,FX_LIMIT);
 assert.equal(sanitizeFx([1,'bullet',Infinity,0]),null);
 assert.equal(sanitizeFx([1,'bullet',0,0,0,0,99999,'bad',99999])[6],480);
 assert.equal(eventRemaining(sample,1200),0);
});
test('projectiles disappear at the matching snapshot, not prematurely',()=>{
 assert.equal(interpolateFx([sample],[],.2).length,1);
 assert.equal(interpolateFx([sample],[],.8).length,0);
});

import {createPlungePlayback,drawPlungeShock} from '../src/game/combat/plungeVisual.js';
import {sanitizeArt,sanitizeArtList,ART_LIMIT,pickArts} from '../src/game/partyArtRules.js';
import {drawConfirmedArt} from '../src/game/combat/artVisuals.js';
test('landing survives a missed snapshot, plays once and expires without duplicate impact',()=>{
 const p=createPlungePlayback(),impact={kind:'plunge',id:'sender:1',x:200,y:300,age:400};
 p.accept([impact],1000,120);assert.equal(p.sample(1000)[0].life,320);
 p.accept([impact],1100,30);assert.equal(p.sample(1100).length,1);assert.equal(p.sample(1100)[0].life,220);
 p.accept([impact],1400);assert.equal(p.sample(1400).length,0);
 p.accept([{...impact,id:'old',age:1100},{...impact,id:'bad',x:Infinity}],1500);
 assert.equal(p.sample(1500).length,0);
 p.accept([{...impact,id:'sender:2',age:0}],1500);assert.equal(p.sample(1500).length,1);
});
test('local and remote stomp share original expanding shockwave geometry',()=>{
 const calls=[];const c={save(){},restore(){},beginPath(){},stroke(){},ellipse(...v){calls.push(v);}};
 drawPlungeShock(c,100,250,320);drawPlungeShock(c,100,250,160);drawPlungeShock(c,100,250,0);
 assert.equal(c.strokeStyle,'#ffbb55');assert.deepEqual(calls.map(v=>v.slice(0,4)),[[100,250,20,6],[100,250,65,13]]);
});
test('all class weapon-art primitives remain safe and drawable',()=>{
 const base={id:1,x:100,y:200,t:30,ms:320,col:'#ffbb55',dir:1,R:70,w:5,a0:-1,a1:1,flat:.4,len:200,seed:1.5,x0:100,y0:200,x1:250,y1:210};
 const kinds=['slash','thrust','ring','tracer','whip','pinwheel','nova','spark'];
 const calls=[];const c=new Proxy({}, {get:(o,k)=>o[k]||((...v)=>{assert.ok(v.every(Number.isFinite));calls.push(k);})});
 for(const [i,kind] of kinds.entries()){const art=sanitizeArt({...base,id:i,kind});assert.ok(art,kind);drawConfirmedArt(c,art);}
 assert.ok(calls.includes('ellipse'));assert.ok(calls.includes('quadraticCurveTo'));assert.ok(calls.includes('lineTo'));
 assert.equal(sanitizeArt({...base,kind:'slash',R:Infinity}),null);
 assert.equal(sanitizeArt({...base,kind:'unknown'}),null);
 assert.equal(sanitizeArtList(Array.from({length:30},(_,id)=>({...base,kind:'ring',id}))).length,ART_LIMIT);
});

test('slash is visible on its first frame and sparks never displace skill shapes',()=>{
 const strokes=[];const c=new Proxy({}, {get:(o,k)=>o[k]||((...v)=>{if(k==='arc')strokes.push(v);})});
 for(const dir of [-1,1])drawConfirmedArt(c,{kind:'slash',x:100,y:200,t:0,ms:240,col:'#ffbb55',dir,R:70,w:5,a0:-1,a1:1});
 assert.ok(strokes.some(v=>v[2]===70&&v[4]-v[3]>.1));
 const rows=[...Array.from({length:12},(_,id)=>({id,kind:'spark'})),{id:20,kind:'slash'},{id:21,kind:'ring'}],picked=pickArts(rows);
 assert.equal(picked.length,ART_LIMIT);assert.deepEqual(picked.slice(0,2).map(o=>o.kind),['slash','ring']);
});

import {createVisualPlayback,captureVisualEvents,emitVisual,withPlayerVisuals,recordParticle,validateVisual} from '../src/game/combat/visualEvents.js';
import {stepJump} from '../src/game/combat/movementRules.js';
import {stepDefense} from '../src/game/combat/defenseRules.js';
test('source movement rings survive particle spam and local capture excludes receiver replay',()=>{
 const start=performance.now();emitVisual('airjump',100,200,'#bb88ff');
 recordParticle(10,10,'#111111',1,1);assert.ok(!captureVisualEvents().some(e=>e[4]==='#111111'));
 withPlayerVisuals(()=>{for(let i=0;i<200;i++)recordParticle(10,20,'#aabbcc',4,2);});
 const rows=captureVisualEvents();assert.ok(rows.length<=24);assert.ok(rows.some(e=>e[1]==='airjump'));assert.ok(rows.some(e=>e[1]==='particle'));
 const calls=[];const ctx={save(){},restore(){},beginPath(){},arc(){},fill(){},stroke(){},ellipse(...a){calls.push(a);}};
 const p=createVisualPlayback();p.accept(rows,start+10);p.draw(ctx,start+25,0,0);assert.equal(calls.length,1);
 p.accept(rows,start+30);calls.length=0;p.draw(ctx,start+35,0,0);assert.equal(calls.length,1);
 calls.length=0;p.draw(ctx,start+800,0,0);assert.equal(calls.length,0);
 assert.equal(validateVisual([1,'dash',Infinity,0,'#ffffff',1,1,1,0]),null);
});
test('movement hooks emit source position for jump, double jump and defense modes',()=>{
 const events=[],emit=(...a)=>events.push(a),particle=()=>{};
 const f={x:100,y:200,dir:1,onGround:true,jumpBuf:100,coyote:0,airJumps:1};
 stepJump(f,false,false,false,new Set(),particle,emit);
 assert.equal(events.at(-1)[0],'jump');
 f.jumpBuf=100;stepJump(f,false,false,false,new Set(),particle,emit);assert.equal(events.at(-1)[0],'airjump');
 for(const mode of ['dash','slide','blink','sidestep']){
  const p={x:100,y:200,dir:1,onGround:true,airDash:true,dashCD:0,vx:0,vy:0,w:22,h:36};
  stepDefense(p,16,mode,0,1,true,true,true,false,true,[],particle,()=>{},()=>{},emit);
  assert.equal(events.at(-1)[0],mode);
 }
});

import {sanitizeAbilityFX,boundPartyPose,SOUL_VISUALS,WEAPON_VISUALS,CLASS_VISUALS} from '../src/game/partyAbilityRules.js';
test('detailed visual snapshots admit the real renderer kinds, reject unknown dispatch and bound packet size',()=>{
 const row=(visualKind,id)=>({visualKind,visualId:id,t:30,x:100,y:200,data:{x:100,y:200,R:40,ms:320,col:'#ffbb55'}});
 for(const [key,kinds] of [['soulEffects',SOUL_VISUALS],['weaponEffects',WEAPON_VISUALS],['specialClass',CLASS_VISUALS]]){
  for(const k of kinds)assert.equal(sanitizeAbilityFX({[key]:[row(k,1)]})[key][0].visualKind,k);
  assert.equal(sanitizeAbilityFX({[key]:[row('malicious',1)]})[key],undefined);
 }
 const p=boundPartyPose({weapon:'rusty_sword',weaponVisual:{look:{el:'fire'}},actions:[{kind:'plunge'}],visualEvents:[[1,'dash',100,200,'#a8c5ff',1,1,1,0]],abilityFX:{soulEffects:Array.from({length:20},(_,i)=>({...row('fire1',i),data:{trail:Array.from({length:32},()=>[100,200]),x:10,y:20}}))},fx:Array.from({length:24},(_,i)=>[i,'orb',100,200,1,2,3,'#abcdef',400,0,0]),arts:[]},3500);
 assert.ok(JSON.stringify(p).length<=3500);assert.equal(p.weaponVisual.look.el,'fire');assert.equal(p.visualEvents[0][1],'dash');assert.equal(p.actions[0].kind,'plunge');
 assert.equal(sanitizeAbilityFX({classBuffs:[{key:'spirits',n:1e9,t:300,life:600}]}) .classBuffs[0].n,16);
});
