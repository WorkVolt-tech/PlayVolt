import test from 'node:test';
import assert from 'node:assert/strict';
import {createAshCast,stepAshCast,refreshAshBurn} from '../src/game/combat/ashRules.js';
import {enemyContact,wallContact} from '../src/game/loot/soulCombatChecks.js';
const cast=(o={})=>createAshCast({x:100,y:100,dir:1,total:30,...o});
const target=(wx=200)=>({wx,y:100,w:30,h:100,hp:100,type:{}});
const hooks={contact:(e,ax,ay,bx,by)=>enemyContact(e,ax,ay,bx,by,7,7),hit:(e,d)=>{e.hp-=d;return {damage:d,guarded:false};},burn:(e,ms,d)=>{e.burn=refreshAshBurn(e.burn,ms,d);}};
test('five staggered bolts preserve spread, aim and damage budget',()=>{
 const s=cast();assert.equal(s.bolts.length,5);
 assert.deepEqual(s.bolts.map(p=>p.damage),[6,6,6,6,6]);
 assert.deepEqual(s.bolts.map(p=>p.launch),[0,100,200,300,400]);
 assert.deepEqual(s.bolts.map(p=>Math.round(p.vy)),[-48,-24,0,24,48]);
 for(const total of [0,1,2,17,31,145,999])assert.equal(cast({total}).bolts.reduce((a,b)=>a+b.damage,0),total);
 assert.ok(cast({dir:-1}).bolts.every(p=>p.vx<0));assert.ok(cast({aimUp:true}).bolts.every(p=>p.vy<0));
});
test('launch timing and swept contact, one hit per bolt',()=>{
 const s=cast(),e=target(),behind=target(300);
 stepAshCast(s,99,[e,behind],hooks);assert.ok(Math.abs(s.bolts[0].x-137.62)<1e-7);
 assert.equal(s.bolts[1].launched,false);stepAshCast(s,1,[e,behind],hooks);
 assert.equal(s.bolts[1].launched,true);assert.equal(s.bolts[1].x,100);
 for(let i=0;i<12;i++)stepAshCast(s,100,[e,behind],hooks);
 assert.equal(e.hp,70);assert.equal(behind.hp,100);assert.deepEqual(e.burn,{t:3000,d:6,n:1,k:0});
 assert.ok(s.bolts.every(p=>p.spent));
});
test('walls, expiry, defense and non-stacking burn refresh',()=>{
 const e=target(),s=cast(),barrier=[{kind:'solid',wx:140,y:0,w:10,h:200}];
 stepAshCast(s,1000,[e],{...hooks,wall:(ax,ay,bx,by)=>wallContact(barrier,ax,ay,bx,by)});
 assert.equal(e.hp,100);assert.ok(s.bolts.every(p=>p.spent));
 const expiry=cast();stepAshCast(expiry,1500,[],hooks);assert.ok(expiry.bolts.every(p=>p.spent));assert.ok(Math.abs(expiry.bolts[2].x-440)<1e-7);
 assert.deepEqual(refreshAshBurn({t:2500,d:8,n:3,k:325},3000,4),{t:3000,d:8,n:1,k:325});
 assert.deepEqual(refreshAshBurn({t:4000,d:1,k:75},3000,5),{t:4000,d:5,n:1,k:75});
 stepAshCast(cast(),1000,[e],{...hooks,hit:()=>({damage:2,guarded:true}),burn:()=>assert.fail('guarded hit burned')});
 assert.equal(stepAshCast(cast(),100,[e],{...hooks,active:()=>false}),false);
});
