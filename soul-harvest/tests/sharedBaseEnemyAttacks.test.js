import test from 'node:test';
import assert from 'node:assert/strict';
import {createBaseEnemyAttacks,snapshotBaseAttack,restoreBaseAttack} from '../src/game/combat/baseEnemyAttacks.js';
import {createStoryBaseAttacks} from '../src/server/storyBaseAttacks.js';
import {beginEnemyAttack} from '../src/game/combat/enemyAttackRules.js';
const E=(o={})=>({wx:50,y:70,w:20,h:20,dir:1,vx:0,vy:0,animT:3,casts:0,type:{},toPlayer:()=>({dx:30,dy:40}),face(){},strikeBox:(reach,h,oy)=>({x:50+reach/2,y:70+oy,w:reach,h}),...o});
const setup=()=>{const shots=[],minions=[],waves=[],parts=[],shakes=[],target=()=>({x:80,y:110}),env={target,platforms:()=>[],ground:()=>100,shoot:(...a)=>shots.push(a),shockwave:(...a)=>waves.push(a),spawnMinion:(...a)=>minions.push(a),minionCount:()=>0,type:()=>({h:62}),addPart:(...a)=>parts.push(a),shake:n=>shakes.push(n)};return {...createBaseEnemyAttacks(env),shots,minions,waves,parts,shakes};};
test('original attack timings, dive, phase, cleave and charge',()=>{
 const r=setup(),g=r.groups,e=E();assert.equal(Object.keys(r.byId).length,14);
 assert.equal(g.skeleton.slash.windup,420);g.skeleton.slash.onStart(e);assert.equal(e.vx,3);
 g.skeleton.lunge.onStart(e);assert.equal(e.vx,6.5);
 g.bat.dive.onStart(e);g.bat.dive.move(e);assert.equal(e.vx,4.5);assert.equal(e.vy,6);g.bat.dive.recoverMove(e);assert.equal(e.vy,-2.5);
 g.ghost.phase.onStart(e);g.ghost.phase.move(e);assert.equal(e.vx,4.8);assert.equal(e.vy,6.4);
 g.blood_knight.cleave.onEnd(e);assert.deepEqual(r.shakes,[5]);g.blood_knight.charge.move(e);assert.equal(e.vx,7.2);
});
test('original caster summon and orb',()=>{
 const r=setup(),e=E({type:{minion:'rot_walker',elem:'venom',pal:{orb:'green'}}});
 r.groups.necromancer.orb.onStart(e);assert.equal(e.casts,1);assert.equal(r.shots[0][2],3.4);assert.equal(r.shots[0][3].elem,'venom');assert.equal(r.shots[0][3].col,'green');
 r.groups.necromancer.summon.onStart(e);assert.equal(e.casts,2);assert.deepEqual(r.minions,[['rot_walker',16,49,{hpOverride:32,alertT:30,cool:900}],['rot_walker',84,49,{hpOverride:32,alertT:30,cool:900}]]);
});
test('original slams, Warden phases and Frontier projectiles',()=>{
 const r=setup(),e=E({y:90,vy:5,state:'active'});r.groups.gargoyle.slam.move(e);assert.equal(e.y,90);assert.equal(e.state,'recover');assert.equal(r.waves[0][1],90);
 e.phase2=true;r.groups.warden.bolts.onStart(e);assert.equal(r.shots.length,7);assert.equal(r.minions.length,2);assert.equal(r.minions[0][0],'bat');
 e.state='active';r.groups.warden.leap.onLand(e);assert.equal(e.state,'recover');assert.equal(r.waves[1][1],130);
 r.groups.frontier.volley.onStart(e);assert.equal(r.shots.length,10);r.groups.frontier.rush.move(e);assert.equal(e.vx,8);
});
test('trusted registry restores exact phase adjusted attack without running windup again',()=>{
 const r=setup(),e=E({isBoss:true,phase3:true,combatPhase:3,comboRest:0});beginEnemyAttack(e,r.groups.warden.reap);
 const s=JSON.parse(JSON.stringify(snapshotBaseAttack(e.atk,r.byId))),a=restoreBaseAttack(s,r.byId);assert.equal(a.original,r.groups.warden.reap);assert.equal(a.windup,e.atk.windup);assert.equal(a.onStart,e.atk.onStart);assert.throws(()=>restoreBaseAttack({id:'unknown',windup:400,recover:400},r.byId));
 assert.throws(()=>snapshotBaseAttack({attackId:'warden:reap',original:{}},r.byId));
});
test('headless server creates original projectile and shares inherited attacks',()=>{
 const shots=[],r=createStoryBaseAttacks({target:()=>({x:80,y:110}),terrain:{platforms:[],ground:100},shots,spawnMinion:()=>{},minionCount:()=>0,shockwave:()=>{}});
 const e=E({type:r.types.rot_walker});assert.equal(r.types.rot_walker.attacks,r.types.skeleton.attacks);assert.equal(r.types.roadwarden,undefined);
 r.types.necromancer.attacks.orb.onStart(e);assert.equal(shots.length,1);assert.equal(shots[0].dmg,13);assert.equal(shots[0].homing,.035);
});
