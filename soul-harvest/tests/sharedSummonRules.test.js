import test from 'node:test';
import assert from 'node:assert/strict';
import {createSummonRules} from '../src/game/combat/summonRules.js';
function fixture(cls=null,counts={bat:1,bone:1}){
 const progress={cls,summonXP:{}},platform={wx:0,y:100,w:1000,h:20,kind:'solid'};
 const p={x:100,y:82,h:36,dir:1,level:1,mp:100,hp:100,maxHp:100};
 const army=createSummonRules({weaponType:()=>'staff',stats:()=>({}),rankOf:id=>counts[id]||0,platforms:()=>[platform],worldWidth:()=>1000,mapHeight:()=>300,viewWidth:()=>400,isVisible:()=>true,resolveGroundCollision:(x,y,w,h)=>({y:Math.min(y,100-h/2),onGround:y+h/2>=100}),pushOutSolids:()=>({}),meleeDamage:d=>({dmg:d}),hitEnemy:(e,d)=>{e.hp=Math.max(0,e.hp-d);e.dead=e.hp===0;}});
 army.bindSoulProgress(progress,()=>{});
 return {army,p,progress,counts};
}
test('staff armies have independent commands, capacity and mana',()=>{
 const a=fixture(),b=fixture(); assert.equal(a.army.select('not-a-soul'),false);assert.equal(a.army.select('bat'),true);
 assert.equal(a.army.staffCast(a.p,{id:'up'}),true);assert.equal(a.p.mp,89);assert.equal(a.army.soldiers.length,1);assert.equal(b.army.soldiers.length,0);assert.equal(b.p.mp,100);
 a.army.commandSummons('Attack');assert.equal(a.army.mode,'Attack');assert.equal(b.army.mode,'Follow');
 assert.equal(a.army.staffCast(a.p,{id:'crouch'}),true);assert.equal(a.army.mode,'Follow');assert.equal(a.p.mp,89);assert.equal(a.army.soldiers[0].phase,'dissolve');
});
test('original class capacity, rank, training and upkeep rules',()=>{
 const a=fixture('soulweaver');assert.equal(a.army.soulCapacity(a.p),4);assert.equal(a.army.summonUpkeep(4),3);
 assert.equal(a.army.soulEvolution('bat').name,'Scout');a.progress.summonXP.bat=1e8;assert.equal(a.army.soulLevel('bat').level,30);assert.equal(a.army.soulEvolution('bat').name,'Phantom Reaper');
 assert.equal(a.army.staffCast(a.p,{id:'up'}),true);const soldier=a.army.soldiers[0];for(let i=0;i<100;i++)a.army.updateSummons(50,a.p,[]);assert.equal(a.p.mp,88.25);assert.equal(a.army.soldiers[0],soldier);
 a.p.dead=true;a.army.updateSummons(16,a.p,[]);assert.equal(a.army.soldiers.length,0);
});
test('low mana and lost ownership dismiss only the affected army',()=>{
 const a=fixture(),b=fixture();a.army.select('bat');b.army.select('bat');a.army.staffCast(a.p,{id:'up'});b.army.staffCast(b.p,{id:'up'});a.p.mp=0;
 for(let i=0;i<100;i++)a.army.updateSummons(50,a.p,[]);
 assert.equal(a.army.soldiers.length,0);assert.equal(b.army.soldiers.length,1);delete b.counts.bat;b.army.updateSummons(16,b.p,[]);assert.equal(b.army.soldiers.length,0);
});

test('soldier health is finite, damage persists through recall, and defeated soldiers free capacity',()=>{const {army,p}=fixture();army.select('bat');army.staffCast(p,{id:'up'});for(let i=0;i<15;i++)army.updateSummons(50,p,[]);const s=army.soldiers[0],hp=s.hp;assert.ok(hp>0);assert.equal(army.damageSoldier(s,10),true);assert.equal(s.hp,hp-10);army.commandSummons('Recall');for(let i=0;i<40;i++)army.updateSummons(50,p,[]);assert.equal(s.hp,hp-10);assert.equal(army.damageSoldier(s,1e6),true);assert.equal(army.soldiers.length,0);assert.equal(army.usedCapacity(),0);});
test('aggressive behavior is saved and stays active without camera recall',()=>{const {army,p,progress}=fixture();army.commandSummons('Attack');assert.equal(progress.summonMode,'Attack');army.select('bat');army.staffCast(p,{id:'up'});const e={wx:600,y:85,w:20,h:30,hp:10000,dead:false,type:{xp:8}};for(let i=0;i<500;i++)army.updateSummons(16.667,p,[e]);assert.ok(e.hp<10000);assert.equal(army.soldiers.length,1);});

test('defensive soldiers block nearby incoming hits at a cost and cannot repeatedly intercept',()=>{const {army,p}=fixture();army.commandSummons('Defend');army.select('bat');army.staffCast(p,{id:'up'});for(let i=0;i<15;i++)army.updateSummons(50,p,[]);const s=army.soldiers[0];s.x=p.x+20;s.y=p.y;const before=s.hp;assert.equal(army.protectOwner(p,20,p.x+100),7);assert.equal(s.hp,before-13);assert.ok(s.blockT>0);assert.equal(army.protectOwner(p,20,p.x+100),20);assert.equal(army.protectOwner(p,20,undefined),20);army.commandSummons('Follow');assert.equal(army.protectOwner(p,20,p.x+100),20);});
