import test from 'node:test';
import assert from 'node:assert/strict';
import {createGravewardenActives} from '../src/game/combat/gravewardenActiveRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
const STEP=1000/60;
function fixture(id,tree={},cls='gravewarden',targets=[{wx:150,y:80,w:20,h:40,hp:1000,dead:false,hitFlash:0,vx:0,vy:0,type:{armor:false}}]){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp:50,maxHp:100,mp:100,maxMp:100,connected:true,iframes:0};
 const kit={stats:{}},progress={cls,tree,equip:['c_'+id,null],soulInv:{}},hits=[],statuses=[];
 const hitEnemy=(e,d)=>{hits.push(d);e.hp-=d;},setStatus=(e,k,s)=>{statuses.push(k);e[k]=s;};
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats,targets:()=>targets,hitEnemy,setStatus,random:()=>.5,critChance:()=>0});
 const arts=createStoryWeaponArts({fighter,kit,moves:{type:'sword'},terrain:{width:1000,ground:100},targets:()=>targets,ammoHit:()=>{},classSoul:()=>{}});
 const actives=createGravewardenActives({player:fighter,fx:cr.fx,treeRank:id=>progress.tree[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:arts.art,hasTarget:arts.hasTarget,later:arts.schedule,heal:n=>fighter.hp=Math.min(fighter.maxHp,fighter.hp+n),bloodMult:()=>1,setStatus});
 const forms=createFormRules({classId:()=>progress.cls,fighter:()=>fighter}),slots=createStorySkillSlots({fighter,kit,progress,forms,classRules:cr,effects:{supported:()=>false,cast:()=>false},classActives:actives,spellPower:()=>10});
 const step=n=>{for(let i=0;i<n;i++){arts.tick(STEP);cr.tickClass(STEP);}};
 return {fighter,targets,kit,progress,hits,statuses,cr,arts,slots,forms,step};
}
test('Sundering Slam original rank, aftershock cadence and validated slot cost',()=>{
 const a=fixture('slam',{slam:1,aftershock:2});
 assert.equal(a.slots.supported(0),true);assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,82);assert.equal(a.slots.cooldowns[0],4000);assert.equal(a.fighter.castForm,null);assert.equal(a.slots.cast(0),false);
 a.step(1);assert.deepEqual(a.hits,[45]);assert.equal(a.targets[0].stun,600);
 a.step(22);assert.deepEqual(a.hits,[45,27]);a.step(23);assert.deepEqual(a.hits,[45,27,27]);
});
test('Iron Bastion uses shared ward absorption and retaliation',()=>{
 const a=fixture('bastion',{bastion:1,retribution:2});assert.equal(a.slots.cast(0),true);
 assert.equal(a.cr.fx.ward.hp,40);assert.equal(a.cr.fx.ward.t,6000);assert.equal(a.fighter.mp,80);
 assert.equal(a.cr.wardAbsorb(20,150),0);assert.equal(a.cr.fx.ward.hp,20);assert.deepEqual(a.hits,[10,15]);
 a.step(361);assert.equal(a.cr.fx.ward,null);
});
test('Blood Rend heals and records owned bleed; failed casts spend nothing',()=>{
 const a=fixture('rend',{rend:1,veins:2});assert.equal(a.slots.cast(0),true);assert.deepEqual(a.hits,[34]);assert.equal(a.fighter.hp,60);assert.equal(a.fighter.mp,86);assert.deepEqual(a.statuses,['bleed']);assert.equal(a.targets[0].bleed.left,20);
 const b=fixture('rend',{rend:1},'gravewarden',[]);assert.equal(b.slots.cast(0),false);assert.equal(b.fighter.mp,100);assert.equal(b.slots.cooldowns[0],0);
});
test('reject wrong class, missing or invalid rank, unsupported node, insufficient MP; cancel delayed strikes',()=>{
 for(const [id,tree,cls] of [['slam',{slam:1},'duskrunner'],['slam',{},'gravewarden'],['slam',{slam:6},'gravewarden'],['brutality',{brutality:1},'gravewarden'],['deadeye',{deadeye:1},'duskrunner']]){
  const a=fixture(id,tree,cls);assert.equal(a.slots.supported(0),false);assert.equal(a.slots.cast(0),false);assert.equal(a.fighter.mp,100);
 }
 const a=fixture('slam',{slam:1,aftershock:1});a.fighter.mp=1;assert.equal(a.slots.cast(0),false);a.fighter.mp=100;assert.equal(a.slots.cast(0),true);a.step(1);a.fighter.connected=false;a.step(100);assert.deepEqual(a.hits,[45]);
});
