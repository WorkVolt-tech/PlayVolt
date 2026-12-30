import test from 'node:test';
import assert from 'node:assert/strict';
import {stepRun,stepJump,stepGravity,integrateMovement,finishLanding,preparePlatformDrop} from '../src/game/combat/movementRules.js';
import {resolveGroundCollision,pushOutSolids,solidUnder} from '../src/game/world/collisionRules.js';
const floor={kind:'solid',wx:0,y:350,w:600,h:40};
const ledge={kind:'plat',wx:50,y:200,w:120,h:10};
const fighter=(extra={})=>({x:100,y:332,w:22,h:36,vx:0,vy:0,dir:1,onGround:true,airJumps:1,airDash:true,jumpBuf:0,coyote:0,...extra});
const kit={stats:{speed:0},ids:{feet:'none'}},moves={trait:{}};
test('original acceleration and ice braking',()=>{
 const f=fighter();stepRun(f,16,true,false,kit,moves,0);assert.equal(f.vx,-.75);
 f.ice=1;stepRun(f,16,false,false,kit,moves,0);assert.ok(Math.abs(f.vx+.66)<1e-9);
});
test('ground jump, air jump and short hop',()=>{
 const f=fighter({jumpBuf:130});stepJump(f,false,false,false,new Set());assert.equal(f.vy,-10.5);assert.equal(f.onGround,false);
 stepGravity(f,16,false,false,new Set());assert.ok(Math.abs(f.vy+9.35)<1e-9);
 f.jumpBuf=130;stepJump(f,false,false,false,new Set());assert.equal(f.vy,-9.5);assert.equal(f.airJumps,0);
});
test('fall lands on original ground and restores movement resources',()=>{
 const f=fighter({y:328,vy:6,onGround:false,airJumps:0,airDash:false});const r=integrateMovement(f,[floor],600,false);
 assert.equal(f.y,332);assert.equal(f.vy,0);assert.equal(f.onGround,true);
 finishLanding(f,[floor],600,390,350,r.wasGround,r.fallV);
 assert.equal(f.airJumps,1);assert.equal(f.airDash,true);assert.equal(f.coyote,100);
});
test('one-way drop preserves solid floor and ignores selected platform',()=>{
 const f=fighter({y:182,clock:1000,lastDownTap:800});
 const r=preparePlatformDrop(f,[floor,ledge],true);assert.equal(r.onPlatform,true);assert.equal(f.dropPlat,ledge);assert.equal(f.onGround,false);assert.equal(f.dropHold,true);
 assert.equal(resolveGroundCollision([ledge],100,185,22,36,4,()=>true).onGround,false);
 assert.equal(resolveGroundCollision([floor],100,334,22,36,4,()=>true).onGround,true);
});
test('solid side and spirit barrier behavior',()=>{
 const wall={kind:'solid',wx:150,y:0,w:20,h:350,spirit:true};
 const a=fighter({x:145,y:150,vx:5}),b=fighter({x:145,y:150,vx:5});
 assert.equal(pushOutSolids([wall],a,'x',false).wall,1);assert.equal(a.x,139);
 assert.equal(pushOutSolids([wall],b,'x',true).wall,0);assert.equal(b.x,145);
 assert.equal(solidUnder([floor],100,350),true);
});
test('pit recovery and plunge callback are per-fighter',()=>{
 const f=fighter({y:500,onGround:false,safe:{x:130,y:332}});let damage=0;
 finishLanding(f,[floor],600,390,350,false,12,d=>damage+=d);
 assert.equal(f.x,130);assert.equal(f.y,328);assert.equal(damage,15);
 const other=fighter({plunging:true});let landed=0;finishLanding(other,[floor],600,390,350,false,14,()=>{},()=>landed++);
 assert.equal(landed,1);assert.equal(other.x,100);
});
