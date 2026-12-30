import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoidlordActives} from '../src/game/combat/voidlordActiveRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:10000,dead:false,hitFlash:0,vx:0,vy:0,type:{armor:false}});
function fixture(id,tree,targets=[enemy(150)],platforms=[]){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp:50,maxHp:100,mp:70,maxMp:100,level:50,connected:true,iframes:0,vx:4},kit={stats:{}},progress={cls:'voidlord',tree,equip:['c_'+id,null],soulInv:{},flags:{}},hits=[],effects=[];
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats,targets:()=>targets,hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},random:()=>.5,critChance:()=>0});
 const a=createVoidlordActives({player:fighter,treeRank:id=>tree[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,targets:()=>targets,addFx:o=>effects.push(o),heal:n=>fighter.hp=Math.min(fighter.maxHp,fighter.hp+n),platforms:()=>platforms,width:()=>1000});
 const slots=createStorySkillSlots({fighter,kit,progress,forms:createFormRules({classId:()=>progress.cls,fighter:()=>fighter}),classRules:cr,effects:{supported:()=>false,cast:()=>false},classActives:a,spellPower:()=>10});
 const step=n=>{for(let i=0;i<n;i++)for(let j=effects.length-1;j>=0;j--)if(!effects[j].update(STEP))effects.splice(j,1);};
 return {fighter,targets,hits,cr,slots,step};
}
test('Singularity fixed center, nine warning pulses and single collapse',()=>{
 const a=fixture('singularity',{singularity:1,collapse:1});
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,40);assert.equal(a.slots.cooldowns[0],7000);
 a.step(119);assert.deepEqual(a.hits,Array(9).fill(3));a.step(1);assert.deepEqual(a.hits,[...Array(9).fill(3),96]);a.step(20);assert.equal(a.hits.length,10);
});
test('Singularity pull respects walls and boss immunity',()=>{
 const far=enemy(260),boss={...enemy(230),isBoss:true},a=fixture('singularity',{singularity:1},[enemy(150),far,boss],[{kind:'solid',wx:200,y:20,w:20,h:120}]);
 a.slots.cast(0);a.step(119);assert.equal(far.wx,230);assert.equal(boss.wx,230);
 const b=fixture('singularity',{singularity:1},[enemy(150),enemy(250)]);b.slots.cast(0);b.step(119);assert.ok(b.targets[1].wx<=158.1);
});
test('Time Stop preserves normal freeze, boss slow and Rewind resources',()=>{
 const boss={...enemy(200),isBoss:true},a=fixture('timestop',{timestop:1,rewind:2},[enemy(150),boss,enemy(850)]);
 assert.equal(a.slots.cast(0),true);assert.equal(a.targets[0].frozen,2750);assert.equal(boss.frozen,undefined);assert.equal(boss.slowT,2750);assert.equal(a.targets[2].frozen,undefined);assert.equal(a.fighter.hp,75);assert.equal(a.fighter.mp,60);assert.equal(a.slots.cooldowns[0],25000);
});
test('Annihilation ten pulses, Prism, Oblivion and cancellation',()=>{
 const a=fixture('beam',{beam:1});assert.equal(a.slots.cast(0),true);a.step(72);assert.deepEqual(a.hits,Array(10).fill(14));assert.equal(a.fighter.mp,38);assert.equal(a.slots.cooldowns[0],5000);assert.ok(a.fighter.vx<.01);
 const b=fixture('beam',{beam:1,prism:1});b.slots.cast(0);b.step(72);assert.deepEqual(b.hits,Array.from({length:10},()=>[14,7,7]).flat());
 const c=fixture('beam',{beam:1,oblivion:1});c.cr.fx.casts=4;c.slots.cast(0);c.step(72);assert.deepEqual(c.hits,Array(10).fill(42));
 const d=fixture('beam',{beam:1});d.slots.cast(0);d.step(8);d.fighter.connected=false;d.step(80);assert.deepEqual(d.hits,[14]);
 const e=fixture('beam',{beam:1});e.slots.cast(0);e.targets.length=0;e.step(80);assert.deepEqual(e.hits,[]);
});
