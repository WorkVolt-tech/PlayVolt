import test from 'node:test';
import assert from 'node:assert/strict';
import {createBloodsovereignActives} from '../src/game/combat/bloodsovereignActiveRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
const STEP=1000/60;
const enemy=x=>({wx:x,y:80,w:20,h:36,hp:10000,dead:false,hitFlash:0,vx:0,vy:0,type:{armor:false}});
function fixture(id,tree,targets=[enemy(150)],hp=50){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp,maxHp:100,mp:100,maxMp:100,level:50,connected:true,iframes:0},kit={stats:{}},progress={cls:'bloodsovereign',tree,equip:['c_'+id,null],soulInv:{},flags:{}},hits=[],statuses=[];
 const arts=createStoryWeaponArts({fighter,kit,moves:{type:'sword'},terrain:{width:1000,ground:100},targets:()=>targets,ammoHit:()=>{},classSoul:()=>{}});
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats,targets:()=>targets,hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},random:()=>.5,critChance:()=>0,updateAscended:dt=>a.tick(dt)});
 const a=createBloodsovereignActives({player:fighter,fx:cr.fx,treeRank:id=>tree[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:arts.art,addFx:arts.addFx,targets:()=>targets,heal:n=>fighter.hp=Math.min(fighter.maxHp,fighter.hp+n),setStatus:(e,k,s)=>{statuses.push(k);e[k]=s;}});
 const slots=createStorySkillSlots({fighter,kit,progress,forms:createFormRules({classId:()=>progress.cls,fighter:()=>fighter}),classRules:cr,effects:{supported:()=>false,cast:()=>false},classActives:a.handlers,spellPower:()=>10});
 const step=n=>{for(let i=0;i<n;i++){if(!fighter.connected||fighter.dead){arts.cancel();a.cancel();continue;}cr.tickClass(STEP);arts.tick(STEP);}};
 return {fighter,targets,hits,statuses,cr,a,slots,step};
}
test('Crimson Tide strike, one wave contact and independent overlapping Torrent pools',()=>{
 const a=fixture('crimson',{crimson:1});assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,80);assert.equal(a.slots.cooldowns[0],3000);assert.deepEqual(a.hits,[30]);a.step(45);assert.deepEqual(a.hits,[30,60]);assert.equal(a.fighter.hp,68);
 const b=fixture('crimson',{crimson:1,torrent:1});b.slots.cast(0);b.step(240);assert.deepEqual(b.hits,[30,60,...Array(12).fill(9)]);
});
test('Transfusion heal, overflow ward, shared damage buff and expiry',()=>{
 const a=fixture('transfuse',{transfuse:1,overflow:1},[],95);assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.hp,100);assert.equal(a.fighter.mp,84);assert.equal(a.cr.fx.ward.hp,25);assert.equal(a.cr.fx.ward.t,8000);assert.equal(a.cr.classDamageMult(),1.4);a.step(361);assert.equal(a.cr.classDamageMult(),1);a.step(120);assert.equal(a.cr.fx.ward,null);
 const b=fixture('transfuse',{transfuse:2,overflow:1},[],50);b.slots.cast(0);assert.equal(b.fighter.hp,85);assert.equal(b.cr.fx.ward,null);
});
test('Blood Thralls stagger, Brood, owned bleed and health-dependent lifetime',()=>{
 const a=fixture('thralls',{thralls:1,brood:2,bloodlord:1},[enemy(150)],80);assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,72);assert.equal(a.a.state.thralls.n,5);assert.equal(a.a.state.thralls.t,12000);a.step(1);assert.deepEqual(a.hits,[16]);assert.equal(a.fighter.hp,81);assert.deepEqual(a.statuses,['bleed']);assert.equal(a.targets[0].bleed.left,6);a.step(60);assert.equal(a.a.state.thralls.t,12000);assert.ok(a.hits.length>=5);
 const b=fixture('thralls',{thralls:1},[]);b.slots.cast(0);b.step(721);assert.equal(b.a.state.thralls,null);
 const c=fixture('thralls',{thralls:1,bloodlord:1},[],40);c.slots.cast(0);c.step(60);assert.ok(c.a.state.thralls.t<12000);c.fighter.connected=false;c.step(1);assert.equal(c.a.state.thralls,null);
});
test('disconnect cancels wave and pools; missing targets never get thrall damage',()=>{
 const a=fixture('crimson',{crimson:1,torrent:3});a.slots.cast(0);a.fighter.connected=false;a.step(240);assert.deepEqual(a.hits,[30]);
 const b=fixture('thralls',{thralls:1,bloodlord:1});b.slots.cast(0);b.targets.length=0;b.step(60);assert.deepEqual(b.hits,[]);assert.deepEqual(b.statuses,[]);
});
