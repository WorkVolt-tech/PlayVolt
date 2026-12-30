import test from 'node:test';
import assert from 'node:assert/strict';
import {stepDefense,stepDash,SLIDE_MS,guardBlock,blinkTarget} from '../src/game/combat/defenseRules.js';
import {stepLedge,detectWallAndLedge,wallBeside} from '../src/game/combat/movementRules.js';
const fighter=(extra={})=>({x:100,y:150,w:22,h:36,dir:1,vx:0,vy:0,clock:1000,animT:1,onGround:true,airDash:true,dashCD:0,squash:0,mp:10,maxMp:60,...extra});
const activate=(f,move,terrain=[])=>stepDefense(f,16,move,0,1,true,true,true,false,false,terrain);
test('original dash and slide timing and air dash consumption',()=>{
 const f=fighter();activate(f,'dash');assert.equal(f.dashT,150);assert.equal(f.dashCD,600);assert.equal(f.dodgeT,300);
 stepDash(f,150);assert.equal(f.dashing,false);assert.equal(f.vx,3.6);
 const g=fighter();activate(g,'slide');assert.equal(g.dashT,SLIDE_MS);assert.equal(g.dodgeT,SLIDE_MS);assert.equal(g.sliding,true);assert.ok(g.dashCD>SLIDE_MS);
 const air=fighter({onGround:false});activate(air,'slide');assert.equal(air.airDash,false);assert.equal(air.dashT,110);assert.equal(air.dodgeT,220);
});
test('sidestep preserves facing and original cooldown',()=>{
 const f=fighter();activate(f,'sidestep');assert.equal(f.dir,1);assert.equal(f.vx,-5.2);assert.equal(f.vy,-3.2);assert.equal(f.dashCD,380);assert.equal(f.dodgeT,300);
});
test('blink cannot pass through solid wall',()=>{
 const wall={kind:'solid',wx:150,y:0,w:20,h:350};const f=fighter();
 assert.equal(blinkTarget(f,[wall],130),136);activate(f,'blink',[wall]);assert.equal(f.x,136);assert.equal(f.dashCD,950);
});
test('frontal guard, parry timing, and rear hit',()=>{
 const f=fighter();activate(f,'guard');let parries=0;
 assert.equal(guardBlock(f,50,90),-1);
 assert.equal(guardBlock(f,50,120,()=>parries++),0);assert.equal(parries,1);assert.equal(f.mp,16);assert.equal(f.iframes,250);
 assert.equal(guardBlock(f,50,120),10);
});
test('ledge auto-mantle and wall detection',()=>{
 const ledge={kind:'plat',wx:111,y:132,w:100,h:10};
 const f=fighter({onGround:false});detectWallAndLedge(f,16,false,true,[ledge],new Set(['ledge']));
 assert.equal(f.hang.p,ledge);assert.equal(f.hang.auto,true);
 assert.equal(stepLedge(f,16,false,true,false,false,false),true);assert.ok(f.climb);
 stepLedge(f,170,false,true,false,false,false);assert.equal(f.climb,null);assert.equal(f.onGround,true);
 const wall={kind:'solid',wx:111,y:0,w:30,h:300};
 const g=fighter({onGround:false,vy:4});assert.equal(wallBeside(g,[wall],1),true);
 detectWallAndLedge(g,16,false,true,[wall],new Set(['walljump']));assert.equal(g.cling,1);assert.equal(g.vy,0);
});
