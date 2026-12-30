import test from 'node:test';
import assert from 'node:assert/strict';
import {SPARK_RING_TIMING,createSparkRing,sparkPosition,stepSparkRing} from '../src/game/combat/sparkRingRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{label:'Skeleton'}});
test('four independent orbit positions, per-spark cooldowns and expiry',()=>{
 const p={x:100,y:80,hp:100},s=createSparkRing(15),hits=[];
 assert.deepEqual(sparkPosition(p,0,0),[156,74]);
 const a=sparkPosition(p,0,1);assert.ok(Math.abs(a[0]-100)<1e-8);assert.equal(a[1],108);
 const e=enemy(100);const deps={contact:()=>true,hit:(e,d,i)=>hits.push([d,i])};
 assert.equal(stepSparkRing(s,STEP,p,[e],deps),true);assert.equal(hits.length,4);
 assert.deepEqual(hits.map(h=>h[1]),[0,1,2,3]);assert.ok(s.readyAt.every(t=>Math.abs(t-STEP-1800)<1e-8));
 for(let i=0;i<107;i++)stepSparkRing(s,STEP,p,[e],deps);assert.equal(hits.length,4);
 stepSparkRing(s,STEP,p,[e],deps);assert.equal(hits.length,8);
 for(let i=0;i<300;i++)stepSparkRing(s,STEP,p,[e],deps);
 assert.equal(s.done,true);assert.equal(hits.length,16);assert.equal(stepSparkRing(s,STEP,p,[e],deps),false);
});
test('charge is consumed by blocked contact, not by missing target; one target per spark',()=>{
 const p={x:100,y:80,hp:100},s=createSparkRing(15),a=enemy(100),b=enemy(100),hits=[];
 stepSparkRing(s,STEP,p,[a,b],{contact:()=>true,eligible:e=>e!==a,hit:(e,d,i)=>{hits.push(e);return false;}});
 assert.equal(hits.length,4);assert.ok(hits.every(e=>e===b));assert.ok(s.readyAt.every(t=>t>1800));
 const empty=createSparkRing(15);stepSparkRing(empty,STEP,p,[],{hit:()=>{throw Error('unexpected hit');}});assert.deepEqual(empty.readyAt,[0,0,0,0]);
 const inactive=createSparkRing(15);assert.equal(stepSparkRing(inactive,STEP,{...p,connected:false},[b],{hit:()=>{throw Error('inactive hit');}}),false);
});
test('trusted Spark Ring follows caster, retains story damage, cancels independently',()=>{
 function fixture(){
  const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},e={...enemy(156,74),w:8,h:8},targets=[e],hits=[];
  const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
  const step=n=>{for(let i=0;i<n;i++){fighter.clock+=STEP;runner.tick(STEP);}};return {fighter,e,targets,hits,runner,step};
 }
 const a=fixture(),b=fixture();assert.equal(a.runner.supported('spark'),true);assert.equal(a.runner.cast('spark',30,1),true);a.step(1);assert.deepEqual(a.hits,[15]);b.step(20);assert.equal(b.hits.length,0);
 a.fighter.x=500;a.step(100);assert.equal(a.hits.length,1);
 a.fighter.connected=false;a.step(500);assert.equal(a.hits.length,1);assert.equal(a.runner.pending().effects,0);
});
