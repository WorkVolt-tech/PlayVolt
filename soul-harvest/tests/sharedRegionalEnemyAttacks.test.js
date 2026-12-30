import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegionalAttacks} from '../src/game/combat/regionalEnemyAttacks.js';
import {createStoryRegionalAttacks} from '../src/server/storyRegionalAttacks.js';
import {signatureAI,targetMetrics} from '../src/game/combat/enemyAIRules.js';
import {beginEnemyAttack} from '../src/game/combat/enemyAttackRules.js';
import {snapshotBaseAttack,restoreBaseAttack} from '../src/game/combat/baseEnemyAttacks.js';
const E=(o={})=>({wx:100,y:100,w:20,h:40,dir:1,vx:0,vy:0,onGround:true,dmgMul:1.5,type:{elem:'thorn'},face(){},...o});
const setup=()=>{const p={x:180,y:150,h:40,dir:1,vx:0,onGround:true},shots=[],scheduled=[],parts=[];const r=createRegionalAttacks({target:()=>p,emit:(e,o)=>shots.push(o),schedule:(ms,e,event)=>scheduled.push({ms,e,event}),addPart:(...a)=>parts.push(a)});return {...r,p,shots,scheduled,parts};};
test('every original regional signature is executable',()=>{
 const r=setup();assert.equal(Object.keys(r.signatures).length,26);
 for(const [id,s] of Object.entries(r.signatures)){const e=E({type:{elem:'ice'}});assert.equal(s.atk.attackId,'signature:'+id);assert.equal(r.byId[s.atk.attackId],s.atk);assert.equal(typeof s.when(e,targetMetrics(e,r.p)),'boolean');s.atk.onWindup?.(e);s.atk.windupMove?.(e);s.atk.onStart?.(e);s.atk.move?.(e);s.atk.onLand?.(e);}
 for(const t of r.scheduled)r.execute(t.e,JSON.parse(JSON.stringify(t.event)));
 assert.ok(r.shots.length>70);assert.ok(r.shots.every(o=>Number.isFinite(o.wx)&&Number.isFinite(o.y)&&Number.isFinite(o.dmg)));
});
test('delayed roots, tracked stream, locked beam and hail after death',()=>{
 const r=setup(),e=E();r.signatures.bramble_husk.atk.onStart(e);
 assert.deepEqual(r.scheduled.map(t=>t.ms),[0,90,180,270,360]);r.p.x=0;r.execute(e,r.scheduled[0].event);
 assert.equal(r.shots[0].wx,140);assert.equal(r.shots[0].dmg,17);
 r.signatures.void_wraith.atk.onStart(e);r.execute(e,r.scheduled[5].event);assert.ok(r.shots[1].vx<0);
 r.signatures.abyss_caller.atk.onWindup(e);r.signatures.abyss_caller.atk.onStart(e);r.p.x=300;r.execute(e,r.scheduled[10].event);assert.ok(r.shots[2].vx<0);
 r.signatures.frost_gargoyle.atk.onStart(e);e.dead=true;r.execute(e,r.scheduled[18].event);assert.equal(r.shots[3].wx,220);assert.equal(r.shots[3].y,-70);
 r.execute(e,r.scheduled[1].event);assert.equal(r.shots.length,4);
});
test('bile pool, marked ground pull and blink',()=>{
 const r=setup(),e=E();r.signatures.rot_walker.atk.onStart(e);assert.equal(r.shots.length,3);const s=r.shots[0];assert.equal(s.landEffect,'bilePool');assert.equal(s.dmg,12);r.land(e,{...s,wx:200,y:300});assert.equal(r.shots[3].y,296);assert.equal(r.shots[3].dmg,8);assert.equal(r.shots[3].life,150);
 const v=r.signatures.void_husk.atk;v.onWindup(e);assert.deepEqual(e.marks,[{x:180,y:166}]);r.p.x=200;v.windupMove(e);assert.equal(r.p.vx,-.35);v.onStart(e);assert.equal(r.shots[4].wx,180);
 r.signatures.void_bat.atk.onStart(e);assert.equal(e.wx,160);assert.equal(e.y,138);
});
test('trusted source-keyed events and attack recovery',()=>{
 const shots=[],queue=[],p={x:180,y:150,h:40,dir:1},r=createStoryRegionalAttacks({target:()=>p,shots,schedule:(ms,entry)=>queue.push({ms,...entry}),sourceKey:e=>e.key}),e=E({key:'s1:0'});
 r.signatures.bramble_husk.atk.onStart(e);const t=JSON.parse(JSON.stringify(queue[0]));assert.equal(t.sourceKey,'s1:0');r.execute(e,t.event);assert.equal(shots[0].sourceKey,'s1:0');assert.deepEqual(JSON.parse(JSON.stringify(shots[0])),shots[0]);
 const s=r.signatures.radiant_sentinel;beginEnemyAttack(e,s.atk);const cp=snapshotBaseAttack(e.atk,r.byId);assert.equal(restoreBaseAttack(cp,r.byId).original,s.atk);assert.equal(e.marks.length,3);
 const f=E({cool:0,begin(a){this.atk=a;}});signatureAI(f,16,s,()=>{},()=>targetMetrics(f,p));assert.equal(f.atk,s.atk);
});
