import test from 'node:test';
import assert from 'node:assert/strict';
import {createSunCast,stepSunCast} from '../src/game/combat/sunRules.js';
const cast=(options={})=>createSunCast({casterX:100,casterY:100,dir:1,minX:24,maxX:576,total:31,...options});
const hooks={hit:(e,d)=>{e.hp-=d;return {damage:d};}};
test('Sun preserves independent beam timings and damage budget',()=>{
 const s=cast();assert.deepEqual(s.phases.map(p=>p.start),[250,750]);assert.deepEqual(s.phases.map(p=>p.end),[500,1000]);
 assert.deepEqual(s.phases.map(p=>p.damage),[11,20]);assert.deepEqual(s.phases.map(p=>p.height),[24,45]);
 assert.equal(s.x1,450);assert.equal(cast({dir:-1}).x1,24);assert.equal(cast({casterX:500}).x1,576);
 for(const total of [0,1,2,17,145,999])assert.equal(cast({total}).phases.reduce((a,b)=>a+b.damage,0),total);
});
test('second beam is wider, fixed origin and one resolution per phase',()=>{
 const s=cast(),e={wx:200,y:100,hp:100},wide={wx:300,y:140,hp:100},behind={wx:99,y:100,hp:100},far={wx:451,y:100,hp:100},hidden={wx:200,y:100,hp:100,hidden:true};
 let phases=0,contacts=0;const step=dt=>stepSunCast(s,dt,[e,wide,behind,far,hidden],{...hooks,onPhase:()=>phases++,onContact:()=>contacts++});
 assert.equal(step(249),true);assert.equal(e.hp,100);step(1);assert.equal(e.hp,89);assert.equal(wide.hp,100);
 step(200);assert.equal(e.hp,89);step(300);assert.equal(e.hp,69);assert.equal(wide.hp,80);
 assert.equal(behind.hp,100);assert.equal(far.hp,100);assert.equal(hidden.hp,100);assert.equal(phases,2);assert.equal(contacts,3);assert.equal(step(250),false);
});
test('upward aim, missed windows and blocked contacts',()=>{
 const s=cast({slope:-.5}),air={wx:200,y:50,hp:100},ground={wx:200,y:100,hp:100};
 assert.equal(s.y1,-75);stepSunCast(s,250,[air,ground],hooks);assert.equal(air.hp,89);assert.equal(ground.hp,100);
 const m=cast();stepSunCast(m,500,[ground],hooks);assert.equal(m.phases[0].spent,false);
 let contacts=0;stepSunCast(m,250,[ground],{hit:()=>({damage:0}),onContact:()=>contacts++});assert.equal(contacts,0);
 assert.equal(stepSunCast(cast(),250,[ground],{...hooks,active:()=>false}),false);
});
