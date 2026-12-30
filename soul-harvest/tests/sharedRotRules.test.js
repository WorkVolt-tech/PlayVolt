import test from 'node:test';
import assert from 'node:assert/strict';
import {rotPulseDamage,rotRadius,createRotCast,stepRotCast} from '../src/game/combat/rotRules.js';
const cast=(targetX=200)=>createRotCast({casterX:100,targetX,minX:24,maxX:576,total:29,groundY:()=>100});
test('Rot retains damage budget, targeting clamp and expanding radius',()=>{
 assert.deepEqual(rotPulseDamage(29),[6,6,6,6,5]);
 for(const n of [0,1,2,3,17,145,999])assert.equal(rotPulseDamage(n).reduce((a,b)=>a+b,0),n);
 assert.equal(cast(800).x,400);assert.equal(cast(-100).x,24);
 assert.equal(rotRadius(449),35);assert.equal(rotRadius(1450),65);assert.equal(rotRadius(2450),95);assert.equal(rotRadius(4000),95);
});
test('warning, five independent pulses and expanding contact checks',()=>{
 const state=cast(),e={wx:200,y:100,hp:100},edge={wx:290,y:100,hp:100},high={wx:200,y:54,hp:100};
 let poisons=0,pulses=0;
 const step=dt=>stepRotCast(state,dt,[e,edge,high],{hit:(t,d)=>{t.hp-=d;return {damage:d,guarded:false};},poison:(t,d)=>{assert.equal(d,4000);poisons++;},onPulse:()=>pulses++});
 assert.equal(step(449),true);assert.equal(e.hp,100);
 assert.equal(step(1),true);assert.equal(e.hp,94);assert.equal(edge.hp,100);
 step(499);assert.equal(e.hp,94);step(1);assert.equal(e.hp,88);step(500);step(500);
 assert.equal(step(500),false);assert.equal(e.hp,71);assert.equal(edge.hp,95);assert.equal(high.hp,100);assert.equal(pulses,5);assert.equal(poisons,6);
});
test('blocked or guarded hits cannot poison; misses consume pulses',()=>{
 const s=cast(),e={wx:200,y:100,hp:100};let p=0;
 stepRotCast(s,450,[e],{hit:()=>({damage:0,guarded:false}),poison:()=>p++});
 stepRotCast(s,500,[e],{hit:()=>({damage:2,guarded:true}),poison:()=>p++});
 assert.equal(p,0);e.wx=500;stepRotCast(s,500,[e],{hit:()=>{throw Error('out of range');}});
 assert.equal(s.step,3);
 assert.equal(stepRotCast(cast(),3250,[e],{hit:()=>{throw Error('expired');}}),false);
 assert.equal(stepRotCast(cast(),450,[e],{active:()=>false,hit:()=>{throw Error('inactive');}}),false);
});
