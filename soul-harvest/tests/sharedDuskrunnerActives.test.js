import test from 'node:test';
import assert from 'node:assert/strict';
import {createDuskrunnerActives} from '../src/game/combat/duskrunnerActiveRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
const STEP=1000/60;
const enemy=x=>({wx:x,y:80,w:20,h:40,hp:1000,dead:false,hitFlash:0,vx:0,vy:0,type:{armor:false}});
function fixture(id,tree,targets=[enemy(150)],platforms=[],type='sword',cls='duskrunner'){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp:100,maxHp:100,mp:100,maxMp:100,connected:true,iframes:0},kit={stats:{}},progress={cls,tree,equip:['c_'+id,null],soulInv:{}},hits=[],statuses=[];
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats,targets:()=>targets,hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},random:()=>.5,critChance:()=>0});
 const arts=createStoryWeaponArts({fighter,kit,moves:{type},terrain:{width:1000,ground:100,platforms},targets:()=>targets,ammoHit:()=>{},classSoul:()=>{}});
 const a=createDuskrunnerActives({player:fighter,fx:cr.fx,treeRank:id=>tree[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,attrScale:cr.attrScale,stats:()=>kit.stats,art:arts.art,hasTarget:arts.hasTarget,later:arts.schedule,addFx:arts.addFx,targets:()=>targets,weaponType:()=>type,platforms:()=>platforms,width:()=>1000,setStatus:(e,k,s)=>{statuses.push(k);e[k]=s;}});
 const slots=createStorySkillSlots({fighter,kit,progress,forms:createFormRules({classId:()=>cls,fighter:()=>fighter}),classRules:cr,effects:{supported:()=>false,cast:()=>false},classActives:a,spellPower:()=>10});
 const step=n=>{for(let i=0;i<n;i++){arts.tick(STEP);cr.tickClass(STEP);}};
 return {fighter,targets,hits,statuses,cr,slots,step};
}
test('Deadeye rank and focus, critical charges and expiry',()=>{
 const a=fixture('deadeye',{deadeye:4,focus:2});
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,84);assert.equal(a.slots.cooldowns[0],9000);assert.deepEqual(a.hits,[32]);assert.equal(a.cr.fx.deadeye.n,5);assert.equal(a.cr.classAttackSpeed(),.35);assert.equal(a.cr.classCritDmg(),.2);
 for(let i=0;i<5;i++)assert.equal(a.cr.forcedCrit(),true);
 assert.equal(a.cr.forcedCrit(),false);assert.equal(a.cr.fx.deadeye,null);
 const b=fixture('deadeye',{deadeye:1},[]);assert.equal(b.slots.cast(0),true);b.step(481);assert.equal(b.cr.fx.deadeye,null);
});
test('Venom Fan retains weapon hits and only one poison stack per cast',()=>{
 const a=fixture('fan',{fan:1,lingering:2},[enemy(150)],[],'daggers');
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,88);a.step(30);assert.deepEqual(a.hits,[10,10,10,10]);assert.deepEqual(a.statuses,['poison']);assert.equal(a.targets[0].poison.n,1);assert.equal(a.targets[0].poison.d,4);
 const b=fixture('fan',{fan:1},[]);assert.equal(b.slots.cast(0),false);assert.equal(b.fighter.mp,100);
});
test('Shade bounded dash, ward and delayed afterimage fixed at origin',()=>{
 const a=fixture('shade',{shade:1,afterimage:2},[enemy(150),enemy(300)]);
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.x,270);assert.equal(a.fighter.iframes,400);assert.deepEqual(a.hits,[12]);assert.equal(a.fighter.mp,90);
 a.step(6);assert.deepEqual(a.hits,[12,10]);a.fighter.y=200;a.step(25);assert.deepEqual(a.hits,[12,10,15]);
 const b=fixture('shade',{shade:1},[enemy(160)], [{kind:'solid',wx:140,y:20,w:20,h:100}]);assert.equal(b.slots.cast(0),true);assert.equal(b.fighter.x,129);assert.deepEqual(b.hits,[]);
 const q=fixture('shade',{shade:1});q.fighter.rootT=100;assert.equal(q.slots.cast(0),false);assert.equal(q.fighter.mp,100);
});
test('wrong class and disconnect reject pending strikes',()=>{
 const a=fixture('fan',{fan:1},[enemy(150)],[],'daggers','gravewarden');assert.equal(a.slots.supported(0),false);assert.equal(a.slots.cast(0),false);
 const b=fixture('shade',{shade:1,afterimage:3},[enemy(150),enemy(300)]);b.slots.cast(0);b.fighter.connected=false;b.step(40);assert.deepEqual(b.hits,[12]);
});
