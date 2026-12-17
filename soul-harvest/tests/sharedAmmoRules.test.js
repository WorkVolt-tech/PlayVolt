import test from 'node:test';
import assert from 'node:assert/strict';
import * as r from '../src/game/combat/ammoRules.js';
const gun={type:'glock',trait:{mag:12,reload:900}},mg={type:'machinegun',trait:{mag:40,reload:1800,auto:true}};
test('empty magazines reload and fighter state is isolated',()=>{
 const a=r.createAmmo(),b=r.createAmmo();let reloads=0,completed=0;const start=()=>reloads++,done=()=>completed++;
 assert(r.canFire(a,gun,{}));assert.equal(a.left,12);assert.equal(b.left,0);
 for(let i=0;i<12;i++)assert(r.consumeRound(a,gun,{},false,false,start));
 assert.equal(a.left,0);assert.equal(reloads,1);assert.equal(a.reloadT,900);assert(!r.canFire(a,gun,{}));assert(!r.consumeRound(a,gun,{},false,false));
 r.stepAmmo(a,gun,{},900,start,done);assert.equal(a.left,12);assert.equal(completed,1);assert.equal(r.reloadPose(a),null);
});
test('partial reload interrupts without granting rounds; equipment bonuses are retained',()=>{
 const a=r.createAmmo();r.syncAmmo(a,gun,{});r.consumeRound(a,gun,{},false,false);
 r.stepAmmo(a,gun,{},2001);assert.equal(a.reloadT,900);assert(r.canFire(a,gun,{}));assert.equal(a.left,11);assert.equal(a.reloadT,0);
 r.syncAmmo(a,gun,{mag:50});assert.equal(a.left,17);assert.equal(a.mag,18);assert.equal(r.reloadTime(gun,{reload:25}),720);
});
test('machinegun storm and mastery free rounds',()=>{
 const a=r.createAmmo();r.syncAmmo(a,mg,{});a.left=0;a.reloadT=1000;
 assert(r.canFire(a,mg,{},4000));assert(r.consumeRound(a,mg,{},false,true));assert.equal(a.left,0);assert(r.autoFire(mg));
});
test('mana costs, discounts, free casts and weak shots',()=>{
 const p={mp:10},moves={trait:{mana:4}};
 assert.deepEqual(r.spendShotMana(p,moves,{manaCost:25},{heavy:true}),{weak:false,spent:true});assert.equal(p.mp,4);
 assert.deepEqual(r.spendShotMana(p,moves,{},{heavy:true}),{weak:true,spent:false});assert.equal(p.mp,4);
 assert.deepEqual(r.spendShotMana(p,moves,{},{free:true}),{weak:false,spent:false});
});
