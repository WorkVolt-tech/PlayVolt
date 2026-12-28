import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {elementBlade} from '../src/game/loot/elementBlade.js';import {elemBit,drawTravellingSpark} from '../src/game/combat/elemFx.js';import {airCarryPose} from '../src/game/combat/airCarryPose.js';
const EL_COL={fire:['#ff7a2a','#ffd08a'],ice:['#7fd4ff','#e8f8ff'],lightning:['#ffe04a','#fffbd0'],poison:['#7acc2a','#d8ff9a'],holy:['#ffe08a','#fff8e0'],dark:['#9a4aff','#e0c0ff'],blood:['#ff2a3a','#ffb0b8']};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),far=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]));
test('an element tints a weapon without repainting it',()=>{
  for(const [col] of Object.values(EL_COL)){const gun=elementBlade('#3a3e44',col,'glock'),blade=elementBlade('#c8ccd4',col,'sword');
    assert.match(gun,/^#[0-9a-f]{6}$/);assert.ok(far(gun,'#3a3e44')<far(gun,col)/3,'gun metal stays gun metal: '+gun);assert.notEqual(gun,'#3a3e44');
    assert.ok(far(blade,'#c8ccd4')<=far(blade,col)+2);}
  assert.equal(elementBlade(null,'#ff0000','glock'),'#ff0000');assert.equal(elementBlade('#3a3e44',null,'glock'),'#3a3e44');
});
function recorder(clay){const ops=[],c={clay,globalCompositeOperation:'source-over',globalAlpha:1};for(const k of ['save','restore','beginPath','moveTo','lineTo','arc','closePath'])c[k]=()=>{};for(const k of ['fill','stroke','fillRect'])c[k]=()=>ops.push([c.globalCompositeOperation,c.globalAlpha]);return {c,ops};}
test('held element effects stay on the light layer and respect their strength',()=>{
  for(const fx of ['poison','blood','dark']){
    const a=recorder(true),b=recorder(false),h=recorder(true);
    elemBit(a.c,fx,EL_COL[fx],0,0,.3,0,900);elemBit(b.c,fx,EL_COL[fx],0,0,.3,0,900);elemBit(h.c,fx,EL_COL[fx],0,0,.3,0,900,0,1,1,.5);
    assert.ok(a.ops.length&&a.ops.every(o=>o[0]==='lighter'),fx);assert.ok(b.ops.every(o=>o[0]==='source-over'),fx+' projectiles unchanged');
    assert.ok(Math.abs(h.ops[0][1]-a.ops[0][1]/2)<1e-9,fx+' strength');}
  const s=recorder(true);for(let t=0;t<900;t+=30)drawTravellingSpark(s.c,u=>[u*13,0],t);assert.ok(s.ops.length&&s.ops.every(o=>o[0]==='lighter'));
});
test('pistols are carried forward, not hanging like a stick',()=>{
  for(const type of ['glock','revolver'])for(const vy of [-8,0,9])for(const gliding of [false,true]){const p=airCarryPose(type,{onGround:false,vy,gliding});assert.ok(Math.abs(p.ang)<.7,type);assert.ok(p.hand[0]>8);}
  const src=fs.readFileSync(new URL('../src/game/combat/ranged.js',import.meta.url),'utf8');
  for(const [,a,b] of src.match(/PISTOL_GRIP = \{(.*?)\};/)[1].matchAll(/\[(-?[\d.]+), (-?[\d.]+)\]/g))assert.ok(+a<0&&+b>3,'the fist closes on the grip, below the barrel');
});
