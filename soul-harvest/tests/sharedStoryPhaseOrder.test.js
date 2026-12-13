import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEnemyRuntime} from '../src/server/storyEnemyRuntime.js';
const STEP=1000/60;
test('coordinator phase hooks execute once, hazards before upkeep, shots before attacks, terrain last',()=>{
 const party=[{id:'a',map:'road1',x:240,y:332,w:22,h:36,hp:100,level:1,dir:1,onGround:true,connected:true}];
 const r=createStoryEnemyRuntime('road1',{party,random:()=>.5,resolveDamage:()=>false});
 const order=[];
 for(const [name,owner,key] of [['hazards',r.effects,'stepHazards'],['shots',r.effects,'stepShots'],['terrain',r.terrain,'advanceDynamic'],['surfaces',r.terrain,'advanceSurfaces']]){
  const fn=owner[key];owner[key]=(...args)=>{order.push(name);return fn(...args);};
 }
 r.tick(STEP,party,{afterHazards:()=>order.push('upkeep'),afterShots:()=>order.push('attacks')});
 assert.deepEqual(order,['hazards','upkeep','shots','attacks','terrain','surfaces']);
 assert.equal(r.clock(),STEP);
 order.length=0;r.tick(STEP,party);assert.deepEqual(order,['hazards','shots','terrain','surfaces']);
});
