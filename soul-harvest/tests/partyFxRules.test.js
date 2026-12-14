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
import {sanitizeArt,sanitizeArtList,ART_LIMIT} from '../src/game/partyArtRules.js';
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
test('all seven class weapon-art primitives remain safe and drawable',()=>{
 const base={id:1,x:100,y:200,t:30,ms:320,col:'#ffbb55',dir:1,R:70,w:5,a0:-1,a1:1,flat:.4,len:200,x0:100,y0:200,x1:250,y1:210};
 const kinds=['slash','thrust','ring','tracer','whip','pinwheel','nova'];
 const calls=[];const c=new Proxy({}, {get:(o,k)=>o[k]||((...v)=>{assert.ok(v.every(Number.isFinite));calls.push(k);})});
 for(const [i,kind] of kinds.entries()){const art=sanitizeArt({...base,id:i,kind});assert.ok(art,kind);drawConfirmedArt(c,art);}
 assert.ok(calls.includes('ellipse'));assert.ok(calls.includes('quadraticCurveTo'));assert.ok(calls.includes('lineTo'));
 assert.equal(sanitizeArt({...base,kind:'slash',R:Infinity}),null);
 assert.equal(sanitizeArt({...base,kind:'unknown'}),null);
 assert.equal(sanitizeArtList(Array.from({length:30},(_,id)=>({...base,kind:'ring',id}))).length,ART_LIMIT);
});
