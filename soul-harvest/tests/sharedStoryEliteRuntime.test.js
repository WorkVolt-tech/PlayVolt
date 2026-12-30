import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryHazards} from '../src/server/storyHazards.js';
import {groundHazardOptions} from '../src/game/combat/hazardRules.js';
import {createStoryEnemyRuntime} from '../src/server/storyEnemyRuntime.js';
import {eliteMutationAt} from '../src/game/combat/eliteEnemyRules.js';
test('ground placement and independent per-seat hazard damage survive JSON',()=>{
 const p={id:'a',map:'crypt1',x:120,y:83,hp:100},q={...p,id:'b'},terrain={surfaceAt:(x,y)=>y<100?100:200},e={key:'s1:0'},hazards=[],hits=[];
 const s=createStoryHazards({map:'crypt1',terrain,hazards,target:()=>p,sourceKey:e=>e.key});
 s.groundHazard(e,120,'bones',65,{warn:500,active:270,dmg:9,w:38});assert.equal(hazards[0].floor,100);assert.equal(hazards[0].top,35);
 s.tick(499,[p,q],()=>{throw Error('early hit')});s.tick(1,[p,q],(p,d)=>hits.push([p.id,d]));assert.deepEqual(hits,[['a',9],['b',9]]);
 const restored=JSON.parse(JSON.stringify(hazards)),r=createStoryHazards({map:'crypt1',terrain,hazards:restored,target:()=>p,sourceKey:e=>e.key});
 r.tick(16,[p,q],()=>{throw Error('duplicate hit')});r.tick(1200,[p,q],()=>{});assert.equal(restored.length,0);
 assert.equal(groundHazardOptions(terrain.surfaceAt,83,120,'bones',65,{fromY:150}).floor,200);
});
test('original elite map, challenge restore, reinforcement ownership',()=>{
 const map='crypt1',party=[{id:'a',map,x:2250,y:545,h:34,hp:100,level:20,dir:1,onGround:true,clock:0}],opts={party,random:()=>.5,resolveDamage:()=>false};
 const r=createStoryEnemyRuntime(map,opts),e=[...r.entities.values()].find(e=>e.elite);
 assert.ok(e);assert.equal(e.mutationId,eliteMutationAt(e.homeX,e.homeY,e.level).id);
 const attack=r.effects.deps.elite.sequence(e.type,null,true)[0];e.begin(attack);
 const cp=r.snapshot(),r2=createStoryEnemyRuntime(map,{...opts,checkpoint:cp}),restored=r2.entities.get(e.key);
 assert.equal(restored.atk.attackId,attack.attackId);assert.equal(restored.mutationId,e.mutationId);
 r2.effects.deps.byId['adaptive:summon'].onStart(restored);
 const minion=[...r2.entities.values()].find(m=>m.mutationOwnerKey===e.key);
 assert.ok(minion);assert.equal(minion.challengeElite,true);assert.equal(minion.rise,0);assert.equal(minion.elite,undefined);
 restored.atk.onStart(restored);assert.equal(r2.effects.state.hazards.length,3);
});
