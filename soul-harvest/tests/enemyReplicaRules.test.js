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
