import test from 'node:test';
import assert from 'node:assert/strict';
import {walkEnemy,patrolEnemy,driftEnemy,climbEnemy,moveEnemy,separateGroundEnemies} from '../src/game/combat/enemyMovementRules.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import * as collision from '../src/game/world/collisionRules.js';
import {MAPS} from '../src/game/world/maps.js';
import {storyEncounterCatalogue} from '../src/game/world/encounterCatalogue.js';
const platforms=[{kind:'solid',wx:0,y:100,w:100,h:30},{kind:'solid',wx:150,y:100,w:100,h:30},{kind:'plat',wx:20,y:40,w:60,h:8}];
const T={width:250,height:150,ground:100,groundAt:(x,y)=>collision.groundAt(platforms,x,y),resolveGroundCollision:(...a)=>collision.resolveGroundCollision(platforms,...a),pushOutSolids:(e,k)=>collision.pushOutSolids(platforms,e,k)};
const E=(o={})=>({wx:50,y:90,w:20,h:20,vx:2,vy:0,dir:1,onGround:true,jumpCD:0,knockT:0,type:{speed:2},animT:12,...o});
test('original walk, ledge protection and knockback',()=>{
 const a=E({slowT:10});walkEnemy(a,2);assert.equal(a.vx,1.1);
 const b=E({wx:95,vx:2});moveEnemy(b,16,T);assert.equal(b.wx,95);assert.equal(b.vx,0);assert.equal(b.onGround,true);
 const c=E({wx:95,knockT:200,vx:15});moveEnemy(c,16,T);assert.equal(c.wx,110);assert.equal(c.knockT,184);
 const d=E({wx:120,y:240,onGround:false});moveEnemy(d,16,T);assert.equal(d.dead,true);assert.equal(d.fell,true);assert.equal(d.deathT,0);
});
test('ground collision, one-way platform and landing callback',()=>{
 const land=[],a=E({y:27,onGround:false,vx:0,vy:4,atk:{onLand:e=>land.push(e.y)}});
 moveEnemy(a,16,T);assert.equal(a.y,30);assert.equal(a.onGround,true);assert.equal(a.vy,0);assert.deepEqual(land,[30]);
 const b=E({y:55,onGround:false,vy:-18,vx:0});moveEnemy(b,16,T);assert.equal(b.onGround,false);assert.equal(b.y,37.5);
 const c=E({wx:2,y:70,onGround:false,vx:-4});moveEnemy(c,16,T);assert.equal(c.wx,10);
});
test('patrol turns, flyer bounds and idle drift',()=>{
 const a=E({wx:95,patrolDir:1});patrolEnemy(a,T,()=>.9);assert.equal(a.patrolDir,-1);assert.equal(a.vx,-1.1);
 const b=E({type:{speed:2,flying:true},y:10,vx:2,vy:-5});moveEnemy(b,16,T);assert.equal(b.y,20);assert.equal(b.vx,1.8);assert.equal(b.vy,-4.5);
 const c=E({type:{speed:2,flying:true},vx:0,vy:0});driftEnemy(c,()=>.9);assert.equal(c.homeX,50);assert.equal(c.patrolDir,1);assert.equal(c.vx,.12);
});
test('original climb conditions and nonstacking',()=>{
 const a=E();assert.equal(climbEnemy(a,{x:65,y:30,onGround:true}),true);assert.equal(a.vy,-10.8);assert.equal(a.vx,2.4);assert.equal(a.jumpCD,1400);
 assert.equal(climbEnemy(a,{x:65,y:30,onGround:true}),false);
 assert.equal(climbEnemy(E(),{x:65,y:30,onGround:false}),false);
 const b=E({wx:50,isBoss:true}),c=E({wx:55});separateGroundEnemies([b,c]);assert.equal(b.wx,50);assert.ok(c.wx>55);
});
test('static story geometry matches catalogue and rejects unsupported maps',()=>{
 let count=0,blocked=0;
 for(const id of Object.keys(MAPS)){
  const c=storyEncounterCatalogue(id);
  if(c.special||c.unsupportedDynamic){assert.throws(()=>createStoryTerrain(id));blocked++;continue;}
  const t=createStoryTerrain(id);assert.equal(t.width,c.width);assert.equal(t.height,c.height);assert.equal(t.ground,c.floor);assert.deepEqual(t.platforms.slice(0,c.terrain.length),c.terrain);assert.equal(t.movers.length,c.movers.length);assert.equal(t.phases.length,c.phases.length);assert.equal(t.sinkers.length,c.sinkers.length);
  assert.equal(t.surfaceAt(0,0),collision.surfaceAt(c.terrain,c.floor,0,0));count++;
 }
 assert.ok(count>0);assert.ok(blocked>0);assert.throws(()=>createStoryTerrain('not_a_map'));
});
