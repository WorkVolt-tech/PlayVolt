import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryOffenseArena} from '../src/server/storyOffenseArena.js';
import {resolvePartyEnemyContacts,advanceEnemyAttack} from '../src/game/combat/enemyAttackRules.js';
import {createStoryPlayerRuntime} from '../src/server/storyPlayerRuntime.js';
import {createStoryCharacterLoader} from '../src/server/storyCharacter.js';
const STEP=1000/60;
const fighter=(id,x=100)=>({id,map:'fixture',x,y:200,w:22,h:36,hp:100,connected:true,dir:1});
const enemy=(key,x=150)=>({key,map:'fixture',wx:x,y:200,w:20,h:40,hp:1000,maxHp:1000,dir:-1,dead:false,type:{armor:false}});
function arenaFixture(){
 const a=fighter('a'),b=fighter('b',120),e=enemy('e:0'),entities=new Map([[e.key,e]]),hits=[],kills=[];
 const arena=createStoryOffenseArena({terrain:{map:'fixture'},entities,damageEnemy:(key,d,x)=>{const t=entities.get(key);if(t.dead)return false;hits.push([d,x]);t.hp=Math.max(0,t.hp-d);t.dead=t.hp===0;return true;}});
 return {a,b,e,entities,hits,kills,arena,A:arena.bind(a,()=>kills.push('a')),B:arena.bind(b,()=>kills.push('b'))};
}
test('real 60Hz burn poison and bleed complete exact lifetime/budget, once each',()=>{
 const {A,B,arena,e,hits}=arenaFixture();
 A.setStatus(e,'burn',{t:2000,d:5,k:0});B.setStatus(e,'poison',{t:3000,d:3,n:2,k:0});A.setStatus(e,'bleed',{t:2500,left:17,k:0});
 for(let i=0;i<180;i++)arena.tickTargetEffects(STEP);
 assert.equal(e.hp,1000-20-36-17);assert.equal(e.burn,null);assert.equal(e.poison,null);assert.equal(e.bleed,null);
 assert.equal(hits.filter(h=>h[1]===120).length,6);
});
test('status overwrite ownership, stale generation and disconnected owner cannot earn kill hook',()=>{
 const {A,B,arena,a,b,e,entities,hits,kills}=arenaFixture();
 A.setStatus(e,'burn',{t:2000,d:5,k:0});B.setStatus(e,'burn',{t:2000,d:7,k:0});b.connected=false;e.hp=7;
 for(let i=0;i<30;i++)arena.tickGearTargetEffects(STEP);
 assert.equal(e.dead,true);assert.deepEqual(hits,[[7,120]]);assert.deepEqual(kills,[]);
 const q=enemy('e:1');entities.delete(e.key);entities.set(q.key,q);A.setStatus(e,'poison',{t:2000,d:90,k:0});
 for(let i=0;i<60;i++)arena.tickTargetEffects(STEP);assert.equal(q.hp,1000);
});
test('parry cancellation stops current attack and suppresses stale onEnd',()=>{
 let ends=0;const atk={active:10,box:()=>({x:100,y:200,w:100,h:80}),dmg:20,onEnd:()=>ends++};
 const e={...enemy('e:0'),atk,state:'active',stateT:0,dmgMul:1,traceBlade:()=>{}},a=fighter('a'),b=fighter('b'),hits=[];
 advanceEnemyAttack(e,STEP,{onActive:(e,atk)=>resolvePartyEnemyContacts(e,atk,[a,b],(e,p)=>{hits.push(p.id);e.atk=null;e.state='chase';return false;})});
 assert.deepEqual(hits,['a']);assert.equal(e.state,'chase');assert.equal(e.atk,null);assert.equal(ends,0);
});
test('real defense routes parry to known attacker, not a closer unrelated enemy',async()=>{
 const guest=await createStoryCharacterLoader({readApprovedCharacter:()=>null})({id:'template',guest:true});
 const progress={...guest.progress,defenses:['dash','guard'],defense:'guard'};
 const character=await createStoryCharacterLoader({readApprovedCharacter:id=>({approved:true,userId:id,progress})})({id:'a',guest:false,userId:'u'});
 const e=enemy('attacker',150),q=enemy('decoy',150);e.y=210;
 const terrain={map:'fixture',width:1000,height:400,ground:300,platforms:[]},entities=new Map([[q.key,q],[e.key,e]]);
 const arena=createStoryOffenseArena({terrain,entities,damageEnemy:()=>false});
 const r=createStoryPlayerRuntime({character,terrain,spawn:{x:100,y:200},regionLevel:1,offenseArena:arena,random:()=>.5}),f=r.fighter;
 f.dir=1;f.guarding=true;f.guardStart=f.clock;f.mp=20;const hp=f.hp;
 r.resolveDamage({damage:20,sourceX:150,enemy:e,kind:'melee',element:'fire'});
 assert.equal(f.hp,hp);assert.equal(f.mp,26);assert.equal(e.stun,900);assert.equal(q.stun,undefined);assert.equal(f.dot??null,null);
});
