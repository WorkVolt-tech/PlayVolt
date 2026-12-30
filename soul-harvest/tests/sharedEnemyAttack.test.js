import test from 'node:test';
import assert from 'node:assert/strict';
import {beginEnemyAttack,advanceEnemyAttack,enemyAttackProgress,traceEnemyBlade,enemyStrikeContacts,resolvePartyEnemyContacts,enemySwingAngle,comboLimit} from '../src/game/combat/enemyAttackRules.js';
const A={windup:420,active:140,recover:480,dmg:11,box:e=>({x:e.wx+20,y:e.y,w:40,h:34})};
const B={...A,windup:500,active:100,recover:300};
const E=(o={})=>({wx:0,y:0,w:20,h:62,dir:1,vx:3,vy:0,onGround:true,animT:0,state:'chase',stateT:0,comboRest:0,combatPhase:1,type:{rest:900,attacks:{A,B}},map:'road1',dmgMul:1,toPlayer:()=>({dist:30,dy:0}),face(){},begin(a){beginEnemyAttack(this,a)},get prog(){return enemyAttackProgress(this)},traceBlade(){traceEnemyBlade(this)},...o});
const p=(id,x=20,o={})=>({id,x,y:0,map:'road1',hp:100,connected:true,...o});
test('windup active recovery and cooldown preserve original step boundaries',()=>{
 const e=E(),events=[],a={...A,onWindup:()=>events.push('windup'),onStart:()=>events.push('start'),onEnd:()=>events.push('end')};
 e.begin(a);assert.equal(e.state,'windup');assert.equal(e.prog,0);
 advanceEnemyAttack(e,419);assert.equal(e.state,'windup');advanceEnemyAttack(e,1);assert.equal(e.state,'active');assert.equal(e.stateT,0);assert.deepEqual(events,['windup','start']);
 advanceEnemyAttack(e,139);assert.equal(e.state,'active');advanceEnemyAttack(e,1);assert.equal(e.state,'recover');assert.deepEqual(events,['windup','start','end']);
 advanceEnemyAttack(e,480,{random:()=>.5});assert.equal(e.state,'chase');assert.equal(e.atk,null);assert.equal(e.cool,900);
});
test('boss combo limits, phase speed, minimum windup and rest',()=>{
 assert.equal(comboLimit(1),2);assert.equal(comboLimit(2),3);assert.equal(comboLimit(3),4);assert.equal(comboLimit(3,true),2);
 const e=E({isBoss:true,phase3:true,combatPhase:3});e.begin(A);assert.equal(e.comboGoal,4);assert.equal(e.atk.windup,420*.82);
 e.state='recover';e.stateT=349;advanceEnemyAttack(e,1);assert.equal(e.state,'windup');assert.equal(e.comboCount,2);assert.equal(e.atk.original,B);
 e.comboCount=e.comboGoal;e.state='recover';e.stateT=300;advanceEnemyAttack(e,1);assert.equal(e.cool,1000);assert.equal(e.comboRest,1000);
 const f=E({mutationId:'berserker'});f.begin({...A,windup:100,recover:20});assert.equal(f.atk.windup,320);assert.equal(f.atk.recover,180);
});
test('landing attacks and clash callback retain old control flow',()=>{
 const e=E();e.begin({...A,untilLand:true});advanceEnemyAttack(e,420);advanceEnemyAttack(e,500);assert.equal(e.state,'active');
 const f=E();f.begin(A);advanceEnemyAttack(f,420);advanceEnemyAttack(f,140,{onActive:()=>true});assert.equal(f.state,'active');
});
test('per-seat strike attempts and independent subsequent strikes',()=>{
 const e=E(),hits=[];e.begin(A);e.state='active';
 const party=[p('a'),p('a'),p('b'),p('far',90),p('dead',20,{dead:true}),p('off',20,{connected:false}),p('other',20,{map:'other'})];
 const hit=(e,p,d)=>{hits.push([p.id,d]);return false;};
 resolvePartyEnemyContacts(e,e.atk,party,hit);assert.deepEqual(hits,[['a',11],['b',11]]);
 party[3].x=20;resolvePartyEnemyContacts(e,e.atk,party,hit);assert.deepEqual(hits,[['a',11],['b',11],['far',11]]);
 e.begin(A);resolvePartyEnemyContacts(e,e.atk,party,hit);assert.equal(hits.length,6);
});
test('real blade sweep, point blank fallback and strict box overlap',()=>{
 const e=E({type:{blade:{px:0,py:0,arm:10,len:24,rest:0,raise:0,follow:0}}});e.begin({...A,swing:true});e.state='active';e.stateT=0;e.traceBlade();
 assert.ok(e.blade.length>0);assert.equal(enemySwingAngle(e,0,0,0),0);
 assert.equal(enemyStrikeContacts(e,e.atk,{x:26,y:0,w:8,h:8}),true);
 assert.equal(enemyStrikeContacts(e,e.atk,{x:-30,y:0,w:8,h:8}),false);
 e.blade=null;e.stateT=36;assert.equal(enemyStrikeContacts(e,e.atk,{x:18,y:0,w:10,h:10}),true);
 assert.equal(enemyStrikeContacts(e,A,{x:49,y:0,w:18,h:34}),false);
});
