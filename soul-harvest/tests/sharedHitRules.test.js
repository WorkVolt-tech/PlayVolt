import test from 'node:test';
import assert from 'node:assert/strict';
import {createAttributeRules} from '../src/game/combat/attributeRules.js';
import {takeDamage,afflict,stepStatus,tickDefenseTimers,tickResources} from '../src/game/combat/hitRules.js';
import {guardBlock} from '../src/game/combat/defenseRules.js';
const context=(attrs={},stats={},blood=false)=>({attrs,kit:{stats,gear:{weapon:{blood}}}});
const fighter=(extra={})=>({hp:100,maxHp:100,mp:10,maxMp:60,x:100,y:150,dir:1,vx:0,vy:0,onGround:true,iframes:0,dodgeT:0,dashCD:0,stunT:0,clock:1000,...extra});
test('attribute scaling, armor, penetration and critical hits preserve original formulas',()=>{
 const a=createAttributeRules(context({str:15,dex:5,vit:15},{def:60}),{random:()=>.5});
 assert.equal(a.physMult('sword'),1.2);assert.equal(a.damageTaken(100),45);
 assert.deepEqual(a.meleeDamage(100,{isBoss:true},'sword'),{dmg:108,crit:false});
 const baseline=createAttributeRules(context(),{random:()=>.5});
 assert.equal(baseline.meleeDamage(100,{isBoss:true},'axe').dmg,100);
 const crit=createAttributeRules(context(),{forcedCrit:()=>true,random:()=>.5});
 assert.deepEqual(crit.meleeDamage(100,{},'sword'),{dmg:160,crit:true});
});
test('fighter attributes and random rolls are independent',()=>{
 const a=createAttributeRules(context({str:20}),{random:()=>.5}),b=createAttributeRules(context(),{random:()=>.5});
 assert.equal(a.meleeDamage(100,{},'sword').dmg,130);assert.equal(b.meleeDamage(100,{},'sword').dmg,100);
});
test('perfect dodge rewards only once, with no damage',()=>{
 const f=fighter({dodgeT:300,stepT:250,dashCD:380});let dodges=0;
 takeDamage(f,30,120,{onDodge:()=>dodges++});takeDamage(f,30,120,{onDodge:()=>dodges++});
 assert.equal(f.hp,100);assert.equal(f.mp,15);assert.equal(f.dashCD,0);assert.equal(dodges,1);
});
test('incoming damage, knockback, interruption and i-frames',()=>{
 const f=fighter({atk:{def:{id:'s1',a1:100},t:50}});
 takeDamage(f,20,120);assert.equal(f.hp,80);assert.equal(f.vx,-5.5);assert.equal(f.vy,-3.5);assert.equal(f.atk,null);assert.equal(f.iframes,800);
 takeDamage(f,20,120);assert.equal(f.hp,80);tickDefenseTimers(f,800);takeDamage(f,20,120);assert.equal(f.hp,60);
 const tank=fighter({atk:{def:{id:'G1',a1:100},t:50}});takeDamage(tank,10,120,{hasArmor:()=>true});assert.equal(tank.atk.def.id,'G1');
});
test('parry and defensive hooks retain original evaluation order',()=>{
 const f=fighter({guarding:true,guardStart:950});takeDamage(f,30,120,{guardBlock});assert.equal(f.hp,100);assert.equal(f.mp,16);
 const g=fighter();const calls=[];takeDamage(g,20,120,{damageTaken:d=>(calls.push('armor'),d-5),guardHit:d=>(calls.push('gear'),d-3),wardAbsorb:d=>(calls.push('ward'),d-2)});
 assert.deepEqual(calls,['armor','gear','ward']);assert.equal(g.hp,90);
});
test('elemental effects, nonlethal DOT and Wraith resource timers',()=>{
 const f=fighter({hp:2,mp:10});afflict(f,'ice');assert.equal(f.chillT,1500);afflict(f,'lightning');assert.equal(f.stunT,250);
 afflict(f,'void');assert.equal(f.mp,2);afflict(f,'venom');stepStatus(f,600);assert.equal(f.hp,1);assert.equal(f.chillT,900);
 f.wraith=true;f.wraithT=100;tickResources(f,1000);assert.equal(f.wraith,false);assert.equal(f.mp,8);assert.equal(f.iframes,50);
});
