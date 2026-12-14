import test from 'node:test';
import assert from 'node:assert/strict';
import {nextEnemyPose,sampleEnemyPose} from '../src/game/combat/enemyReplicaRules.js';
test('enemy replicas stay within confirmed positions and attack phase',()=>{
 let p=nextEnemyPose(null,{generation:1,x:0,y:0,state:'windup',stateT:0,animT:0,atk:{windup:150}},0);
 for(let i=1;i<10000;i++){
  const now=i*80;
  const n=nextEnemyPose(p,{generation:1,x:Math.sin(i/20)*100,y:Math.cos(i/20)*50,state:'windup',stateT:20,animT:i,atk:{windup:150}},now);
  for(const dt of [0,16,33,80,500]){
   const v=sampleEnemyPose(n,now+dt);
   assert.ok(Number.isFinite(v.x)&&v.x>=Math.min(n.fromX,n.x)-1e-8&&v.x<=Math.max(n.fromX,n.x)+1e-8);
   assert.ok(v.stateT<=150);
  }
  p=n;
 }
});
test('new generation and long network gap reset interpolation',()=>{
 const p=nextEnemyPose(null,{generation:1,x:0,y:0,state:'chase',stateT:0,animT:0},0);
 for(const [gen,now] of [[2,80],[1,500]]){
  const n=nextEnemyPose(p,{generation:gen,x:50,y:20,state:'chase',stateT:0,animT:0},now);
  assert.equal(n.duration,0);assert.equal(sampleEnemyPose(n,now).x,50);
 }
});

import {expectedEnemyKeys,confirmedEnemyRoster,replaceSharedActor,retainSharedActors} from '../src/game/combat/sharedEnemyRoster.js';
test('same room roster must include all catalogue slots including dead bosses and legendary hunts',()=>{
 const keys=expectedEnemyKeys({spawns:[{},{}],boss:{flag:'warden'},legendary:{flag:'legendary_ash'}});
 assert.deepEqual(keys,['s0','s1','boss_warden','boss_legendary_ash']);
 const row=(key,hp=100,generation=0)=>({key,hp,maxHp:100,x:150,y:200,generation});
 const rows=[row('s0'),row('s1',0),row('boss_warden',0),row('boss_legendary_ash')];
 assert.equal(confirmedEnemyRoster(keys,[]).complete,false);
 assert.deepEqual(confirmedEnemyRoster(keys,rows.slice(0,2)).missing,['boss_warden','boss_legendary_ash']);
 assert.equal(confirmedEnemyRoster(keys,rows).complete,true);
 assert.equal(confirmedEnemyRoster(keys,[...rows,row('s0')]).complete,false);
 assert.equal(confirmedEnemyRoster(keys,[...rows.slice(1),row('s0',101)]).complete,false);
 assert.equal(confirmedEnemyRoster(keys,[...rows,row('foreign')]).rows.size,4);
 assert.equal(confirmedEnemyRoster([],[]).complete,true);
 assert.equal(replaceSharedActor({dead:true,sharedManaged:true,sharedGeneration:0},row('s0',50,0)),true);
 assert.equal(replaceSharedActor({dead:false,sharedManaged:true,sharedGeneration:0},row('s0',50,1)),true);
 assert.equal(replaceSharedActor(null,row('s0',0)),false);
 assert.equal(replaceSharedActor({dead:false,sharedManaged:true,sharedGeneration:1},row('s0',50,1)),false);
 const a={partyKey:'s0'},b={partyKey:'s1'};
 assert.deepEqual(retainSharedActors([a,{},b,{partyKey:'s0'},{partyKey:'unknown'}],keys),[a,b]);
});
