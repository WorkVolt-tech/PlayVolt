import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoulweaverActives} from '../src/game/combat/soulweaverActiveRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createFormRules} from '../src/game/combat/formRules.js';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,hitFlash:0,vx:0,vy:0,type:{armor:false}});
function fixture(id,tree,targets=[enemy(150)],cls='soulweaver'){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp:100,maxHp:100,mp:100,maxMp:100,connected:true,iframes:0},kit={stats:{}},progress={cls,tree,equip:['c_'+id,null],soulInv:{}},hits=[],statuses=[];
 const arts=createStoryWeaponArts({fighter,kit,moves:{type:'sword'},terrain:{width:1000,ground:100},targets:()=>targets,ammoHit:()=>{},classSoul:()=>{}});
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats,targets:()=>targets,hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},random:()=>.5,critChance:()=>0,canSpiritStrike:()=>arts.hasTarget('strike'),spiritStrike:(D,hit)=>arts.art({mode:'strike',D,col:'#bfe0ff',label:false,still:true},hit)});
 const a=createSoulweaverActives({player:fighter,fx:cr.fx,treeRank:id=>tree[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:arts.art,hasTarget:arts.hasTarget,later:arts.schedule,addFx:arts.addFx,targets:()=>targets,setStatus:(e,k,s)=>{statuses.push(k);e[k]=s;}});
 const slots=createStorySkillSlots({fighter,kit,progress,forms:createFormRules({classId:()=>cls,fighter:()=>fighter}),classRules:cr,effects:{supported:()=>false,cast:()=>false},classActives:a,spellPower:()=>10});
 const step=n=>{for(let i=0;i<n;i++){if(!fighter.connected||fighter.dead){arts.cancel();cr.fx.spirits=null;continue;}arts.tick(STEP);cr.tickClass(STEP);cr.tickSpirits(STEP);}};
 return {fighter,targets,hits,statuses,cr,slots,step,kit};
}
test('Cinder Comet preserves splash, owned burn and all Firestorm pulses',()=>{
 const a=fixture('comet',{comet:1,firestorm:1},[enemy(150),enemy(240)]);
 a.targets[1].wx=195;a.targets[1].y=130; // second target is in strike range; use single foe to verify pulse count below
 const b=fixture('comet',{comet:1,firestorm:1},[enemy(150)]);
 assert.equal(b.slots.cast(0),true);assert.equal(b.fighter.mp,76);assert.equal(b.slots.cooldowns[0],4500);assert.deepEqual(b.hits,[50]);assert.deepEqual(b.statuses,['burn']);assert.equal(b.targets[0].burn.d,3);assert.equal(b.targets[0].burn.t,2000);
 b.step(120);assert.deepEqual(b.hits,[50,8,8,8,8]);
 const q=fixture('comet',{comet:1},[enemy(205),enemy(245)]);
 assert.equal(q.slots.cast(0),true);assert.deepEqual(q.hits,[50,20]);
});
test('Glacial Prison freeze, boss immunity, Permafrost and removed target',()=>{
 const e=enemy(150),boss={...enemy(170),isBoss:true},a=fixture('prison',{prison:1,permafrost:2},[e,boss]);
 assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,80);assert.equal(e.frozen,1750);assert.equal(boss.frozen,undefined);assert.deepEqual(a.hits,[22,22]);
 a.targets.splice(1,1);a.step(124);assert.deepEqual(a.hits,[22,22,13]);
 const b=fixture('prison',{prison:1},[]);assert.equal(b.slots.cast(0),false);assert.equal(b.fighter.mp,100);
});
test('Wailing Spirits shared orbit, volleys, rank duration and independent cancellation',()=>{
 const a=fixture('spirits',{spirits:5,restless:2});assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.mp,78);assert.equal(a.cr.fx.spirits.n,5);assert.equal(a.cr.fx.spirits.life,12000);assert.equal(a.cr.fx.spirits.d,24);
 a.step(90);assert.ok(a.hits.includes(26));assert.ok(a.hits.includes(14));const n=a.hits.length;a.fighter.connected=false;a.step(120);assert.equal(a.cr.fx.spirits,null);assert.equal(a.hits.length,n);
 const b=fixture('spirits',{spirits:1},[]);b.slots.cast(0);b.step(480);assert.equal(b.cr.fx.spirits,null);
});
test('Lich Pact, Inferno Heart and failed casts preserve original resource plans',()=>{
 const a=fixture('comet',{comet:1,lich:1});a.fighter.mp=0;assert.equal(a.slots.cast(0),true);assert.equal(a.fighter.hp,64);
 const b=fixture('comet',{comet:1,inferno:1});b.cr.fx.casts=3;b.fighter.mp=0;assert.equal(b.slots.cast(0),true);assert.deepEqual(b.hits,[75]);assert.equal(b.cr.fx.casts,4);
 const q=fixture('comet',{comet:1},[]);assert.equal(q.slots.cast(0),false);assert.equal(q.fighter.mp,100);
 const d=fixture('comet',{comet:1,firestorm:1});d.slots.cast(0);d.fighter.connected=false;d.step(120);assert.deepEqual(d.hits,[50]);
 const wrong=fixture('spirits',{spirits:1},[],'gravewarden');assert.equal(wrong.slots.supported(0),false);
});
