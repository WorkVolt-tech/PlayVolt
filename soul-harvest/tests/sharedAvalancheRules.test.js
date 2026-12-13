import test from 'node:test';
import assert from 'node:assert/strict';
import {createAvalanche,stepAvalanche,advanceAvalancheWave} from '../src/game/combat/avalancheRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const floor=[{kind:'solid',wx:0,y:100,w:1000,h:80}];
const fighter=()=>({x:500,y:80,w:20,h:40,hp:100,maxHp:100,dir:1,connected:true,onGround:true,vy:0,clock:0});
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,onGround:true,type:{label:'Skeleton'}});
test('actual landing and warning before two swept waves; ground targets hit once',()=>{
 const p=fighter(),a=enemy(380),b=enemy(620),center=enemy(500),air={...enemy(550,30),onGround:false},boss={...enemy(660),isBoss:true},s=createAvalanche(p,55),hits=[];
 const deps={platforms:floor,width:1000,hit:(e,d)=>{hits.push([e,d]);e.hp-=d;},freeze:(e,t)=>e.frozen=t};
 assert.equal(p.vy,-9);assert.equal(p.onGround,false);
 for(let i=0;i<18;i++)stepAvalanche(s,STEP,p,[a,b,center,air,boss],deps);
 assert.equal(s.waves.length,0);assert.equal(hits.length,0);p.onGround=true;
 for(let i=0;i<9;i++)stepAvalanche(s,STEP,p,[a,b,center,air,boss],deps);
 assert.equal(s.waves.length,2);assert.equal(hits.length,0);
 for(let i=0;i<39;i++)stepAvalanche(s,STEP,p,[a,b,center,air,boss],deps);
 assert.equal(s.done,true);assert.equal(hits.length,4);assert.ok(hits.every(v=>v[1]===55));assert.equal(center.hp,945);assert.equal(a.frozen,1000);assert.equal(boss.frozen,undefined);assert.equal(air.hp,1000);
 assert.ok(Math.abs(s.waves[0].x-292)<1e-7);assert.ok(Math.abs(s.waves[1].x-708)<1e-7);
});
test('walls, ledges, timeout and disconnect stop effects',()=>{
 const w={x:100,y:100,dir:1,elapsed:0},platform=[{kind:'plat',wx:0,y:100,w:120,h:5}];
 assert.equal(advanceAvalancheWave(w,100,platform,1000).done,true);assert.ok(w.x<=120);
 const a={x:100,y:100,dir:1,elapsed:0};assert.equal(advanceAvalancheWave(a,100,[...floor,{kind:'solid',wx:115,y:20,w:10,h:80}],1000).done,true);assert.ok(a.x<115);
 const p=fighter(),s=createAvalanche(p,55);assert.equal(stepAvalanche(s,1501,p,[],{platforms:floor,hit:()=>{throw Error('unexpected hit');}}),false);
 const q=fighter(),t=createAvalanche(q,55);q.connected=false;assert.equal(stepAvalanche(t,STEP,q,[],{platforms:floor,hit:()=>{throw Error('unexpected hit');}}),false);
});
test('trusted creature scheduler launches waves after landing and cancels independently',()=>{
 const p=fighter(),a=enemy(380),b=enemy(620),hits=[],targets=[a,b];
 const runner=createStoryBaseEffects({fighter:p,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:floor},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 assert.equal(runner.supported('avalanche'),true);assert.equal(runner.cast('avalanche',30,1),true);
 for(let i=0;i<18;i++)runner.tick(STEP);assert.equal(hits.length,0);p.onGround=true;
 for(let i=0;i<60;i++)runner.tick(STEP);assert.deepEqual(hits,[55,55]);assert.equal(a.frozen,1000);
 assert.equal(runner.cast('avalanche',30,1),true);p.connected=false;runner.tick(STEP);assert.equal(runner.pending().effects,0);
});
