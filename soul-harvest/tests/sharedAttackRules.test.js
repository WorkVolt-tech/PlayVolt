import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMoves,MOVESETS} from '../src/game/entities/movesets.js';
import {RANGED} from '../src/game/combat/rangedMoves.js';
import {selectAttack,advanceAttackTime,releaseDueShots,chainAt,tickCombo,tickAttackBuffer,bufferAttack,beginAttack,finishAttack,continueAttack,stepPlunge,endPlunge} from '../src/game/combat/attackRules.js';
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

test('original attack buffer, queued press and combo expiration',()=>{
 const m=kit('sword'),f={...fighter(true),buffer:0,queued:0};
 bufferAttack(f);assert.equal(f.buffer,240);
 assert.equal(beginAttack(f,m,{},false,()=>true),'attack');
 assert.equal(f.atk.def.id,'s1');assert.equal(f.comboT,f.atk.def.dur+380);
 bufferAttack(f);bufferAttack(f);assert.equal(f.queued,1);
 f.atk.t=chainAt(f.atk.def);finishAttack(f,f.atk,()=>beginAttack(f,m,{},false,()=>true));
 assert.equal(f.atk.def.id,'s2');assert.equal(f.queued,0);assert.equal(f.buffer,chainAt(f.atk.def)+160);
 tickAttackBuffer(f,f.buffer+1);assert.equal(f.queued,0);tickCombo(f,f.comboT+1);assert.equal(f.comboStep,0);
});
test('original plunge and staff recall preserve separate fighter state',()=>{
 const f={...fighter(false),vx:10,flip:1,x:100,y:50,buffer:240};
 assert.equal(beginAttack(f,kit('sword'),{},true,()=>{throw Error('plunge must not consume ammo')}),'plunge');
 assert.equal(f.vx,3);assert.equal(f.flip,0);stepPlunge(f,{dmgMult:1,dmg:0});
 assert.ok(Math.abs(f.vx-2.4)<1e-9);assert.equal(f.vy,14);assert.equal(f.atkBox.dmg,24);assert.equal(f.atkBox.hit,f.atk.hit);
 endPlunge(f);assert.equal(f.atk,null);assert.equal(f.plunging,false);
 const other={...fighter(false),buffer:240};
 assert.equal(beginAttack(other,kit('staff'),{},true,()=>true),'attack');assert.equal(other.atk.def.id,'crouch');
});
test('blocked ammo, burst recovery and held machinegun retain original flow',()=>{
 const f={...fighter(true),buffer:240};
 assert.equal(beginAttack(f,kit('glock'),{},false,()=>false),'blocked');assert.equal(f.atk,undefined);assert.equal(f.buffer,0);
 const m=kit('rifle');beginAttack(f,m,{},false,()=>true);bufferAttack(f);
 f.atk.t=chainAt(f.atk.def);let calls=0;finishAttack(f,f.atk,()=>calls++);assert.equal(calls,0);
 f.atk.t=f.atk.def.dur;finishAttack(f,f.atk,()=>calls++);assert.equal(f.atk,null);
 f.buffer=0;continueAttack(f,true,true,()=>true,()=>calls++);assert.equal(calls,1);assert.equal(f.buffer,1);
});

test('staff air bolt is level without forward input, downward only while moving forward',()=>{const m=kit('staff');for(const dir of [-1,1]){const f={...fighter(false),dir},forward=dir===1?'right':'left',back=dir===1?'left':'right';assert.equal(selectAttack(f,m,{},false).aim,0);assert.equal(selectAttack(f,m,{[forward]:true},false).aim,m.air.aim);assert.equal(selectAttack(f,m,{[back]:true},false).aim,0);assert.equal(selectAttack(f,m,{left:true,right:true},false).aim,0);assert.equal(selectAttack(f,m,{up:true},false).id,'up');}});
