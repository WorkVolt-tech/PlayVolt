import test from 'node:test';
import assert from 'node:assert/strict';
import {createEnemyShot,advanceEnemyShot,stepEnemyShots,storyShotContacts,enemyShotCut,enemyShotHits} from '../src/game/combat/enemyProjectileRules.js';
import {stepStoryEnemyShots} from '../src/server/storyEnemyShots.js';
const terrain={surfaceAt:()=>100,ground:100,width:500};
const shot=(o={})=>({wx:50,y:50,vx:4,vy:0,r:6,life:20,dmg:12,...o});
const p=(id,x=54,y=50,o={})=>({id,x,y,hp:100,map:'a',connected:true,...o});
test('original launch, homing, spin and expiry',()=>{
 const s=createEnemyShot({wx:20,y:50},0,4,{dmg:9,life:3});
 assert.equal(s.wx,34);assert.equal(s.y,42);assert.equal(s.vx,4);assert.equal(s.dmg,9);
 const h=shot({homing:.035,spin:true});advanceEnemyShot(h,{x:50,y:0},terrain);
 assert.ok(h.vy<0);assert.ok(Math.abs(Math.hypot(h.vx,h.vy)-4)<1e-10);assert.equal(h.life,19);assert.equal(h.rot,h.vx*.08);
 const e=shot({wx:499});advanceEnemyShot(e,null,terrain);assert.equal(e.life,0);
});
test('original gravity landing, rollers and landing callback',()=>{
 const s=shot({y:92,vy:2,grav:.5,roll:true});advanceEnemyShot(s,null,terrain);
 assert.equal(s.y,94);assert.equal(s.vy,0);assert.equal(s.grav,0);assert.equal(s.life,19);
 const t=shot({y:92,vy:2,grav:.5}),lands=[];advanceEnemyShot(t,null,{...terrain,onLand:o=>lands.push(o.y)});
 assert.equal(t.life,0);assert.deepEqual(lands,[94]);
});
test('blade cut precedes body hit including last frame',()=>{
 const o=shot({life:1}),shots=[o],hits=[],cuts=[];
 stepEnemyShots(shots,{...terrain,target:()=>null,contacts:()=>[{atkBox:{pts:[54,50]},box:{x:54,y:50,w:18,h:34}}],onHit:()=>hits.push(1),onCut:()=>cuts.push(1)});
 assert.equal(shots.length,0);assert.deepEqual(hits,[]);assert.deepEqual(cuts,[1]);
 assert.equal(enemyShotCut(o,{wx:54,y:50,w:3,h:3}),true);
 assert.equal(enemyShotHits(o,{x:100,y:50,w:18,h:34}),false);
});
test('party contact uses stable single victim and ignores unavailable seats',()=>{
 const shots=[shot({elem:'ice'})],hits=[];
 const party=[p('b'),p('a'),p('dead',54,50,{dead:true}),p('offline',54,50,{connected:false}),p('else',54,50,{map:'b'}),p('a')];
 stepStoryEnemyShots(shots,'a',party,terrain,{onHit:(p,d,x,elem)=>hits.push([p.id,d,x,elem])});
 assert.deepEqual(hits,[['a',12,38,'ice']]);assert.equal(shots.length,0);
 assert.equal(storyShotContacts(shot(),'a',party).length,2);
});
test('party crouch, homing with no target and cut by another player',()=>{
 const contacts=storyShotContacts(shot(),'a',[p('c',54,50,{crouching:true})]);
 assert.deepEqual(contacts[0].box,{x:54,y:58,w:18,h:20});
 const shots=[shot({homing:.04})];stepStoryEnemyShots(shots,'a',[],terrain,{onHit:()=>{throw Error('no target')}});
 assert.equal(shots[0].wx,54);assert.equal(shots[0].vy,0);
 const hits=[],cuts=[],next=[shot()];stepStoryEnemyShots(next,'a',[p('a'),p('b',80,50,{atkBox:{pts:[54,50]}})],terrain,{onHit:()=>hits.push(1),onCut:(o,p)=>cuts.push(p.id)});
 assert.deepEqual(hits,[]);assert.deepEqual(cuts,['b']);assert.equal(next.length,0);
});
