import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoulreaverActives} from '../src/game/combat/soulreaverActiveRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
const STEP=1000/60;
const enemy=x=>({wx:x,y:80,w:20,h:40,hp:10000,dead:false,hitFlash:0,vx:0,vy:0,type:{armor:false}});
function fixture(id,tree,targets=[enemy(150)],level=50,flags={}){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp:50,maxHp:100,mp:100,maxMp:100,level,connected:true,iframes:0},kit={stats:{}},progress={cls:'soulreaver',tree,equip:['c_'+id,null],soulInv:{},flags},hits=[];
 const arts=createStoryWeaponArts({fighter,kit,moves:{type:'sword'},terrain:{width:1000,ground:100},targets:()=>targets,ammoHit:()=>{},classSoul:()=>{}});
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats,targets:()=>targets,hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},random:()=>.5,critChance:()=>0,updateAscended:dt=>a.tick(dt)});
 const a=createSoulreaverActives({player:fighter,treeRank:id=>tree[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:arts.art,later:arts.schedule,addFx:arts.addFx,targets:()=>targets,heal:n=>fighter.hp=Math.min(fighter.maxHp,fighter.hp+n)});
 const slots=createStorySkillSlots({fighter,kit,progress,forms:createFormRules({classId:()=>progress.cls,fighter:()=>fighter}),classRules:cr,effects:{supported:()=>false,cast:()=>false},classActives:a.handlers,spellPower:()=>10});
 const step=n=>{for(let i=0;i<n;i++){if(!fighter.connected||fighter.dead){arts.cancel();a.cancel();continue;}cr.tickClass(STEP);arts.tick(STEP);}};
 return {fighter,targets,hits,cr,a,slots,step};
}
test('Soul Reap original twin sweeps, healing and local soul counter',()=>{
 const a=fixture('reap',{reap:1,twinreap:2});
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,78);assert.equal(a.slots.cooldowns[0],3500);assert.equal(a.fighter.castForm,null);
 a.step(1);assert.deepEqual(a.hits,[70]);assert.equal(a.fighter.hp,53);assert.equal(a.fighter.souls,1);
 a.step(20);assert.deepEqual(a.hits,[70,53]);assert.equal(a.fighter.hp,56);assert.equal(a.fighter.souls,2);
});
test('Eternal Guard duration, exact aura pulses, Radiance and seat isolation',()=>{
 const a=fixture('eternal',{eternal:1,radiance:1}),b=fixture('eternal',{eternal:1},[enemy(150)]);
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,74);assert.equal(a.fighter.iframes,2500);assert.equal(a.a.state.eternal.t,2500);
 a.step(150);assert.deepEqual(a.hits,Array(8).fill(14));assert.equal(a.fighter.hp,82);assert.equal(a.a.state.eternal,null);assert.equal(b.a.state.eternal,null);
 b.slots.cast(0);b.fighter.connected=false;b.step(180);assert.equal(b.a.state.eternal,null);assert.deepEqual(b.hits,[]);
});
test('Soul Storm original 10+4 per enhancement, stale target and disconnect',()=>{
 const a=fixture('storm',{storm:1,tempest:1});assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,70);assert.equal(a.slots.cooldowns[0],6000);a.step(100);assert.deepEqual(a.hits,Array(14).fill(26));
 const b=fixture('storm',{storm:1},[]);assert.equal(b.slots.cast(0),false);assert.equal(b.fighter.mp,100);
 const c=fixture('storm',{storm:1});c.slots.cast(0);c.step(2);c.targets.length=0;c.step(100);assert.deepEqual(c.hits,[]);
 const d=fixture('storm',{storm:1});d.slots.cast(0);d.step(2);d.fighter.connected=false;d.step(100);assert.deepEqual(d.hits,[]);
});
test('ascended slot requires level 50 without regular-class history',()=>{
 for(const a of [fixture('reap',{reap:1},[enemy(150)],49),fixture('reap',{reap:1},[enemy(150)],50,{hadClass:true})]){assert.equal(a.slots.supported(0),false);assert.equal(a.slots.cast(0),false);assert.equal(a.fighter.mp,100);}
});
