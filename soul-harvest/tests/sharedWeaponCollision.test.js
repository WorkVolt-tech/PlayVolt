import test from 'node:test';
import assert from 'node:assert/strict';
import {moveAngle,moveExt,blades,traceAttack} from '../src/game/combat/bladeRules.js';
import {stepProjectiles} from '../src/game/combat/projectileRules.js';
const geometry={LIFT:9,HIT_ARM:15,HIT_FAR_ARM:14.4,OFF_DAGGER:17,SHOULDER:{x:2.2,y:-10.6},FAR_SHOULDER:{x:-3.6,y:-12.2}};
test('original blade timing, trajectory, active window and hit identity',()=>{
 const d={id:'s1',from:-2,to:1,a0:100,a1:200,dmg:20,blade:34,thrust:10};
 const a={def:d,t:150,prev:{},hit:new Set()},f={atk:a,x:100,y:100,dir:1};
 const get=()=>blades(f,'sword',()=>1,geometry,()=>{throw Error('unexpected whip');});
 assert.equal(moveAngle(d,0),-2);assert.equal(moveAngle(d,200),1);assert.equal(moveExt(d,200),10);
 assert.equal(get().length,1);traceAttack(f,a,120,get);assert.equal(f.atkBox.dmg,20);assert.equal(f.atkBox.hit,a.hit);assert.ok(f.atkBox.pts.length);
 a.t=250;traceAttack(f,a,220,get);assert.equal(f.atkBox,null);
});
test('fast projectile hits swept target but never through intervening wall',()=>{
 const shot=()=>({x:0,y:50,vx:100,vy:0,r:2,grav:0,life:4,left:1,hit:new Set(),trail:[],kind:'bullet'});
 const enemy={wx:70,y:50,w:20,h:20,type:{}};let hits=0;
 const hooks={strike:()=>hits++,orbBurst:()=>{}};
 let shots=[shot()];stepProjectiles(shots,[enemy],[{kind:'solid',wx:40,y:0,w:10,h:100}],hooks);assert.equal(hits,0);assert.equal(shots.length,0);
 shots=[shot()];stepProjectiles(shots,[enemy],[],hooks);assert.equal(hits,1);assert.equal(shots.length,0);
 shots=[{...shot(),vx:10}];stepProjectiles(shots,[],[],hooks);assert.equal(shots[0].x,10);assert.equal(shots[0].life,3);
});
