import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMoves,MOVESETS} from '../src/game/entities/movesets.js';
import {RANGED} from '../src/game/combat/rangedMoves.js';
import {selectAttack,advanceAttackTime,releaseDueShots,chainAt} from '../src/game/combat/attackRules.js';
const kit=type=>buildMoves({type},{dmgMult:1,dmg:0});
const fighter=onGround=>({onGround,comboStep:0,combo:0});
test('all original 17 weapon families load without browser globals',()=>{
 const types=[...Object.keys(MOVESETS),...Object.keys(RANGED)];
 assert.equal(types.length,17);
 for(const type of types){const m=kit(type);assert.equal(m.type,type);assert.ok(m.combo.length&&m.up&&m.air&&m.crouch);}
});
test('original direction selection',()=>{
 for(const type of [...Object.keys(MOVESETS),...Object.keys(RANGED)]){
 const m=kit(type);
 assert.equal(selectAttack(fighter(true),m,{up:true},false).id,'up');
 assert.equal(selectAttack(fighter(true),m,{},true).id,'crouch');
 assert.equal(selectAttack(fighter(false),m,{},false).id,'air');
 }
 const m=kit('bow');
 assert.equal(selectAttack(fighter(false),m,{},false).aim,0);
 assert.equal(selectAttack(fighter(false),m,{right:true},false).aim,m.air.aim);
 assert.equal(kit('staff').up.shot.kind,'summon');
 assert.equal(selectAttack(fighter(false),kit('staff'),{down:true},true).id,'crouch');
});
test('original combo progression and whip alternating styles',()=>{
 const f=fighter(true),m=kit('sword');
 assert.deepEqual(Array.from({length:4},()=>selectAttack(f,m,{},false).id),['s1','s2','s3','s1']);
 const w=fighter(true),whip=kit('whip');
 assert.equal(selectAttack(w,whip,{},false).whipStyle,'underhand');
 assert.equal(selectAttack(w,whip,{},false).whipStyle,'overhand');
 assert.equal(selectAttack(fighter(false),whip,{},false).whipStyle,'helicopter');
});
test('attack timeline and scheduled rifle burst',()=>{
 const def=kit('rifle').combo[0],a={def,t:0,hit:new Set()};let fired=0;
 assert.equal(advanceAttackTime(a,49,1),0);releaseDueShots(a,()=>fired++);assert.equal(fired,0);
 advanceAttackTime(a,1,1);releaseDueShots(a,()=>fired++);assert.equal(fired,1);
 advanceAttackTime(a,140,1);releaseDueShots(a,()=>fired++);assert.equal(fired,3);
 releaseDueShots(a,()=>fired++);assert.equal(fired,3);
});
test('separate fighters do not share combo state or mutate original air move',()=>{
 const m=kit('bow'),a=fighter(true),b=fighter(true),aim=m.air.aim;
 selectAttack(a,m,{},false);assert.equal(b.comboStep,0);
 selectAttack(fighter(false),m,{},false);assert.equal(m.air.aim,aim);
});
