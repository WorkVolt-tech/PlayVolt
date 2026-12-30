import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEnemyRuntime} from '../src/server/storyEnemyRuntime.js';
import {MAPS} from '../src/game/world/maps.js';
const p=(id,x=30,y=100)=>({id,map:'road1',x,y,h:34,hp:100,level:1,dir:1,onGround:true,connected:true});
const setup=(o={})=>{const party=[p('a'),p('b')],hits=[],kills=[];const r=createStoryEnemyRuntime('road1',{party,random:()=>.5,resolveDamage:(p,d)=>{hits.push({id:p.id,...d});return false},onDefeat:k=>kills.push(k),...o});return {r,party,hits,kills};};
test('campaign spawning and co-op scaling',()=>{
 const {r,party}=setup();assert.equal(r.entities.size,MAPS.road1.spawns.length);
 const e=[...r.entities.values()][0];assert.equal(e.partySize,2);assert.equal(e.hp,e.maxHp);
 party.forEach(p=>{p.x=e.wx;p.y=e.y;});const old=e.animT;r.tick(16);assert.equal(e.animT,old+1);
});
test('attack phase and checkpoint',()=>{
 const {r,party}=setup(),e=[...r.entities.values()].find(e=>e.typeId==='skeleton');
 party.forEach(p=>{p.x=e.wx+25;p.y=e.y;});e.begin(r.effects.deps.types.skeleton.attacks.slash);r.tick(16);
 assert.equal(e.state,'windup');assert.equal(e.stateT,16);
 const cp=r.snapshot();const r2=setup({party,checkpoint:cp}).r;assert.deepEqual(r2.snapshot(),cp);
});
test('death, respawn and no duplicate defeat event',()=>{
 const {r,party,kills}=setup(),e=[...r.entities.values()][0];assert.equal(r.damageEnemy(e.key,999999,e.wx),true);assert.equal(r.damageEnemy(e.key,999999,e.wx),false);assert.equal(kills.length,1);
 party.forEach(p=>{p.x=-2000;p.y=-2000;});for(let i=0;i<Math.ceil(e.respawnMs/50)+1;i++)r.tick(50);
 assert.ok(r.entities.has(e.key.replace(':0',':1')));assert.equal(kills.length,1);assert.equal(r.damageEnemy(e.key,999999,e.wx),false);
});
test('unsupported encounters and missing defense fail closed',()=>{
 const boss=Object.keys(MAPS).find(k=>MAPS[k].boss);
 assert.throws(()=>createStoryEnemyRuntime(boss,{party:[p('a')],resolveDamage:()=>{}}));
 assert.throws(()=>createStoryEnemyRuntime('road1',{party:[p('a')]}));
});
test('minion summon',()=>{
 const party=[{...p('a'),map:'keep1'}],r=createStoryEnemyRuntime('keep1',{party,random:()=>.5,resolveDamage:()=>{}});
 const e=[...r.entities.values()].find(e=>e.typeId==='necromancer');assert.ok(e);const before=r.entities.size;
 r.effects.deps.types.necromancer.attacks.summon.onStart(e);
 assert.equal(r.entities.size,before+2);const minions=[...r.entities.values()].filter(e=>e.minion);assert.equal(minions.length,2);assert.equal(minions[0].rise,450);assert.equal(minions[0].cool,900);
});
