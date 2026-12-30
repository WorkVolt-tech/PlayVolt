import test from 'node:test';
import assert from 'node:assert/strict';
import {gravePulseDamage,createGraveCast,stepGraveCast} from '../src/game/combat/graveRules.js';
const fighter=()=>({x:100,y:100,hp:40,maxHp:100});
const target=(wx=200,y=100,hp=100)=>({wx,y,hp});
const hit=(e,d)=>e.hp=Math.max(0,e.hp-d);
test('refined Grave pulse timing and damage budget',()=>{
 assert.deepEqual(gravePulseDamage(26),[8,8,10]);
 assert.equal(gravePulseDamage(145).reduce((a,b)=>a+b,0),145);
 const f=fighter(),e=target(),out=target(351),high=target(200,146),s=createGraveCast(26);
 const step=dt=>stepGraveCast(s,dt,f,[e,out,high],{hit});
 assert.equal(step(199),true);assert.equal(e.hp,100);
 assert.equal(step(1),true);assert.equal(e.hp,92);assert.equal(f.hp,44);
 step(299);assert.equal(e.hp,92);step(1);assert.equal(e.hp,84);
 assert.equal(step(300),false);assert.equal(e.hp,74);assert.equal(f.hp,53);
 assert.equal(out.hp,100);assert.equal(high.hp,100);
});
test('actual damage healing, overkill, missed pulses, interruption and expiry',()=>{
 const f=fighter(),e=target(200,100,3),s=createGraveCast(26);
 stepGraveCast(s,200,f,[e],{hit});assert.equal(e.hp,0);assert.equal(f.hp,41);
 const g=fighter(),o=target(),t=createGraveCast(26);
 stepGraveCast(t,200,g,[o],{hit:()=>{}});assert.equal(g.hp,40);
 g.x=-200;stepGraveCast(t,300,g,[o],{hit});assert.equal(o.hp,100);assert.equal(t.step,2);
 g.x=100;stepGraveCast(t,300,g,[o],{hit});assert.equal(o.hp,90);assert.equal(g.hp,45);
 assert.equal(stepGraveCast(createGraveCast(26),200,g,[o],{hit,canCast:()=>false}),false);
 assert.equal(stepGraveCast(createGraveCast(26),1301,g,[o],{hit}),false);assert.equal(o.hp,90);
});
