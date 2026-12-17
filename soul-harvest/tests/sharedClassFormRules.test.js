import test from 'node:test';
import assert from 'node:assert/strict';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules,stepBleeds} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
const catalogue=createClassCatalogue();
const fighter=()=>({hp:40,maxHp:100,mp:60,maxMp:60,x:100,y:100,dir:1,iframes:0});
const make=f=>createClassRules({catalogue,progress:()=>({cls:'gravewarden',tree:{slam:2,brutality:2,tide:1,unbreakable:1,oath:1}}),fighter:()=>f,family:()=>'melee',random:()=>.9});
test('original six classes, ninety nodes, rank and passive bonuses',()=>{
 assert.equal(Object.keys(catalogue.CLASSES).length,6);assert.equal(Object.keys(catalogue.NODE).length,90);
 const r=make(fighter()),kit={stats:{attr:{},elem:{}},gear:{weapon:{type:'sword'}}};
 assert.equal(r.skillDmg('slam'),57);r.applyTree(kit);assert.equal(kit.stats.dmgPct,18);assert.equal(kit.stats.stagger,15);
 assert.equal(r.classDamageMult({}),1.2);assert.equal(r.lsMult(),2);
});
test('casts, wards and death protection are isolated per fighter',()=>{
 const f=fighter(),g=fighter(),r=make(f),other=make(g);
 const plan=r.castPlan({mp:18,cls:true});assert.equal(plan.ok,true);plan.pay();assert.equal(f.mp,42);assert.equal(g.mp,60);
 assert.equal(r.fx.casts,1);assert.equal(other.fx.casts,0);
 r.fx.ward={hp:30,max:30,t:6000};assert.equal(r.wardAbsorb(40,120),10);assert.equal(r.fx.ward,null);
 assert.equal(r.cheatDeath(),true);assert.equal(f.hp,1);assert.equal(f.iframes,2000);assert.equal(r.cheatDeath(),false);
 assert.equal(other.fx.unbreakCD,0);r.tickClass(90000);assert.equal(r.cheatDeath(),true);
});
test('class skill damage and per-target bleed tick',()=>{
 const r=make(fighter()),e={wx:120,y:100,hp:100,maxHp:100,hitFlash:0,type:{},hit(d){this.hp-=d;},bleed:{left:30,t:3000,k:0}};
 assert.equal(r.skillHit(e,20,'slam'),24);assert.equal(e.hp,76);stepBleeds([e],500);assert.equal(e.hp,71);
});
test('original soulreaver rotation and swift state are independent',()=>{
 const a=createFormRules({classId:()=>'soulreaver',fighter}),b=createFormRules({classId:()=>'soulreaver',fighter});
 assert.equal(a.formOf(),'heavy');assert.equal(a.beginCast(true),'swift');assert.equal(b.formOf(),'heavy');assert.equal(a.endCast().form,'swift');
 assert.equal(a.beginCast(true),'spectral');assert.equal(a.beginCast(true),'heavy');
 a.afterCast('swift',100);assert.equal(a.formHaste(),.2);assert.equal(a.formCrit(),true);assert.equal(a.formCrit(),true);assert.equal(a.formCrit(),false);assert.equal(b.formCrit(),false);
 a.updateForms(1500);assert.equal(a.formHaste(),0);let damage=0;a.formPayload((x,y,e,d)=>damage=d,0,0,null,100,'heavy',false);assert.equal(damage,125);assert.equal(a.formSpellPow(10,0,0),50);
});
