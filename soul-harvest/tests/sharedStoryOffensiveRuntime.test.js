import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryPlayerRuntime} from '../src/server/storyPlayerRuntime.js';
import {createStoryOffenseArena} from '../src/server/storyOffenseArena.js';
import {createAttributeRules} from '../src/game/combat/attributeRules.js';
function setup(){
 const e={key:'e:0',map:'fixture',wx:240,y:200,w:20,h:62,size:1,dir:-1,hp:100,maxHp:100,dead:false,stun:0,vx:0,vy:0,type:{hurtId:'skeleton',label:'Skeleton'}};
 const terrain={map:'fixture',width:600,height:400,ground:300,platforms:[]},entities=new Map([[e.key,e]]),hits=[];
 const arena=createStoryOffenseArena({terrain,entities,damageEnemy:(key,d,x)=>{const t=entities.get(key);if(!t||t.dead)return false;hits.push([key,d,x]);t.hp=Math.max(0,t.hp-d);t.dead=t.hp===0;return true;}});
 function make(id,extra={}){
  const kit={gear:{weapon:{type:'sword'}},ids:{feet:'old_boots'},stats:{dmgMult:1,dmg:0,spell:0,mastery:{L:1},elem:{fire:10},ls:10,specials:['soul_feast'],...extra}};
  const progress={attrs:{str:5,dex:5,int:5,luk:5,vit:5},journey:0,tree:{},cls:null};
  const fighter={id,level:1,w:22,h:36,hp:60,maxHp:100,mp:30,maxMp:60,clock:0,animT:0,vx:0,vy:0,dir:1,onGround:true,dead:false,iframes:0,dodgeT:0,dashCD:0,dashT:0,dashing:false,potions:{hp:2,mp:1}};
  const character={fighter,kit,progress,attributes:createAttributeRules({attrs:progress.attrs,kit}),abilities:new Set(),defense:'dash'};
  return createStoryPlayerRuntime({character,terrain,spawn:{x:200,y:200},regionLevel:1,offenseArena:arena,random:()=>.5});
 }
 return {e,arena,hits,make};
}
test('concrete player runtime connects original damage and kill effects to arena',()=>{
 const {e,arena,hits,make}=setup(),a=make('a'),b=make('b');
 assert.equal(a.submit({seq:0,held:{attack:true}}),true);
 assert.equal(a.submit({seq:1,held:{attack:true},damage:9999}),false);
 // This is internal test fixture state, not a submitted client hitbox.
 const box={wx:e.wx,y:e.y,w:40,h:50,dmg:20,kb:3,hit:new Set()};
 a.fighter.atkBox=box;
 assert.equal(a.resolveMelee(),true);assert.equal(a.resolveMelee(),false);
 assert.deepEqual(hits,[['e:0',20,200],['e:0',10,200]]);
 assert.equal(e.burn.ownerSeat,'a');assert.equal(a.fighter.hp,62);assert.equal(b.fighter.hp,60);
 e.hp=5;for(let i=0;i<10;i++)arena.tickTargetEffects(50);
 assert.equal(e.dead,true);assert.equal(a.fighter.hp,66);assert.equal(b.fighter.hp,60);
});
test('supported weapon souls and original melee mastery initialize; unknown souls fail closed',()=>{
 const {make}=setup();
 assert.throws(()=>make('a',{wsoul:{id:'unknown',rank:2}}),/weapon soul/);
 assert.ok(make('d',{wsoul:{id:'fire',rank:2}}));
 assert.ok(make('b',{mastery:{L:15}}));
 assert.ok(make('c'));
});
