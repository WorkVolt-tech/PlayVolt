import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoidSwarmRift,stepVoidSwarmRift,moveVoidSwarmTarget} from '../src/game/combat/voidSwarmRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{label:'Skeleton'}});
test('fixed rift pulls at 45/s, guard quarters pull, no early damage and one burst',()=>{
 const r=createVoidSwarmRift({x:100,y:80,damage:19}),a=enemy(140),b=enemy(60),out=enemy(170),boss={...enemy(140),isBoss:true},hits=[];
 const deps={guarded:e=>e===b,pullFactor:e=>e.isBoss?0:1,move:(e,d)=>e.wx+=d,hit:(e,d)=>hits.push([e,d])};
 for(let i=0;i<10;i++)assert.equal(stepVoidSwarmRift(r,50,[a,b,out,boss],deps),true);
 assert.equal(hits.length,0);assert.equal(a.wx,117.5);assert.equal(b.wx,65.625);assert.equal(out.wx,170);assert.equal(boss.wx,140);
 assert.equal(stepVoidSwarmRift(r,50,[a,b,out,boss],deps),false);
 assert.equal(hits.length,3);assert.ok(hits.every(x=>x[1]===19));assert.equal(stepVoidSwarmRift(r,50,[a,b],deps),false);assert.equal(hits.length,3);
});
test('eligibility and cancellation prevent burst; terrain movement stops at wall',()=>{
 const a=enemy(105),r=createVoidSwarmRift({x:100,y:80,damage:19});let hits=0;
 const deps={active:()=>false,move:()=>{},hit:()=>hits++};assert.equal(stepVoidSwarmRift(r,550,[a],deps),false);assert.equal(hits,0);
 const b=enemy(20);moveVoidSwarmTarget(b,50,100,(o)=>{if(o.wx>=30){o.wx=30;return {wall:1};}return {};});assert.equal(b.wx,30);
});
test('real trusted story cast seeds delayed rift, preserves rank budget and cancels on disconnect',()=>{
 function fixture(){
  const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},e=enemy(140),targets=[e],hits=[];
  const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
  const step=n=>{for(let i=0;i<n;i++){fighter.clock+=STEP;runner.tick(STEP);}};return {fighter,e,targets,hits,runner,step};
 }
 const a=fixture();assert.equal(a.runner.supported('voidbat'),true);assert.equal(a.runner.cast('voidbat',30,1),true);a.step(30);assert.equal(a.hits.length,0);a.step(30);assert.deepEqual(a.hits,[42]);
 const b=fixture();b.runner.cast('voidbat',30,1);b.step(30);b.fighter.connected=false;b.step(40);assert.equal(b.hits.length,0);
 const d=fixture();d.runner.cast('voidbat',30,1);d.targets.length=0;d.step(70);assert.equal(d.hits.length,0);
});
