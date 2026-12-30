import test from 'node:test';import assert from 'node:assert/strict';
import {strideFoot,armSwing,fallBlend,brakeAmount,bodyTilt,stanceShare} from '../src/game/combat/locomotionPose.js';
import {airCarryPose} from '../src/game/combat/airCarryPose.js';
const TAU=Math.PI*2,N=720;
test('stride loops without a pop and never goes under the floor',()=>{for(const speed of [0,.5,1])for(let i=0;i<N;i++){
  const a=strideFoot(i/N*TAU,speed),b=strideFoot((i+1)/N*TAU,speed);
  assert.ok(a.every(Number.isFinite));assert.ok(a[1]<=19.001,'foot below floor');
  assert.ok(Math.abs(a[0]-b[0])<.5&&Math.abs(a[1]-b[1])<.5&&Math.abs(a[2]-b[2])<.05,`pop at ${speed}/${i}`);}});
test('planted running foot tracks the ground instead of skating',()=>{
  const travel=TAU/.085*stanceShare(1),foot=strideFoot(-Math.PI/2,1)[0]*2;
  assert.ok(foot/travel>.75&&foot/travel<1.25,`ratio ${foot/travel}`);});
test('near hand opposes the near leg',()=>{let dot=0;for(let i=0;i<N;i++){const p=i/N*TAU;dot+=armSwing(p)*strideFoot(p,1)[0];}assert.ok(dot<0);});
test('jump apex and carried weapon angle are continuous',()=>{assert.equal(fallBlend(-7),0);assert.equal(fallBlend(7),1);
  for(const type of ['sword','daggers','spear','wand'])for(let vy=-9;vy<9;vy+=.05){const at=v=>airCarryPose(type,{onGround:false,vy:v}).ang;assert.ok(Math.abs(at(vy)-at(vy+.05))<.1);}});
test('leans into a run, back when braking',()=>{assert.ok(bodyTilt({grounded:true,mix:1,lean:.16})>.1);assert.ok(bodyTilt({grounded:true,lean:.16,brake:1})<0);
  assert.equal(brakeAmount(3.7,1),0);assert.ok(brakeAmount(-3,1)>.9);});
