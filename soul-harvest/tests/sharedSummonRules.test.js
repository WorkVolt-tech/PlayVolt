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
