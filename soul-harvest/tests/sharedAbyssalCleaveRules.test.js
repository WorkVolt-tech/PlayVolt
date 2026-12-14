import test from 'node:test';
import assert from 'node:assert/strict';
import {createAbyssalWave,stepAbyssalWave,ABYSSAL_TIMING} from '../src/game/combat/abyssalCleaveRules.js';
import {launchSoulMissile,soulEnemyAt} from '../src/game/combat/soulMissileRules.js';
import {shapeSoulMissiles} from '../src/game/combat/soulMissileFormRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{label:'Skeleton'}});
const wave=()=>({wx:100,y:80,vx:280/60,vy:0,r:22,dmg:53,life:850,hit:new Set()});
test('continuous contact, horizontal pull, one strike per target and 230-unit range',()=>{
 const m=wave(),s=createAbyssalWave(),a=enemy(120),hits=[];
 const deps={width:1000,move:(e,d)=>e.wx+=d,hit:(e,d)=>hits.push(d)};
 for(let i=0;i<8;i++)stepAbyssalWave(m,s,STEP,[a],deps);
 assert.equal(hits.length,0);assert.ok(a.wx>100);
 stepAbyssalWave(m,s,STEP,[a],deps);assert.deepEqual(hits,[53]);
 for(let i=0;i<60&&!s.done;i++)stepAbyssalWave(m,s,STEP,[a],deps);
 assert.equal(s.done,true);assert.equal(hits.length,1);assert.ok(Math.abs(m.wx-330)<1e-7);
});
test('guarded and boss pull, wall termination, contact reset and cancellation',()=>{
 const m=wave(),s=createAbyssalWave(),a=enemy(150),b=enemy(150),boss=enemy(150),hits=[];
 const deps={width:1000,move:(e,d)=>e.wx+=d,hit:(e,d)=>hits.push(d),guarded:e=>e===b,pullFactor:e=>e===boss?0:1};
 stepAbyssalWave(m,s,STEP,[a,b,boss],deps);assert.ok(a.wx<b.wx);assert.equal(boss.wx,150);
 a.y=200;stepAbyssalWave(m,s,STEP,[a,b,boss],deps);assert.equal(s.contact.has(a),false);
 assert.equal(stepAbyssalWave(m,s,STEP,[a,b,boss],{...deps,active:()=>false}),false);assert.equal(hits.length,0);
 const w=wave(),q=createAbyssalWave();assert.equal(stepAbyssalWave(w,q,STEP,[],{...deps,wall:()=>.5}),false);assert.ok(w.wx<105);
});
test('swift forms create independent wave state and retain impact hooks',()=>{
 const a=enemy(120),effects=[],hits=[],m={...wave(),gravityWave:{move:(e,d)=>e.wx+=d},pierce:true};
 const shaped=shapeSoulMissiles(m,{cast:{form:'swift',missiles:0},quake:()=>{},critChance:()=>0,critMult:()=>2,hitEnemy:()=>{},setPoison:()=>{},later:()=>{},echoRing:()=>{}});
 for(const x of shaped)launchSoulMissile(x,{player:{x:100,y:80,dir:1},targets:()=>[a],enemyAt:()=>null,zap:(e,d)=>hits.push(d),ground:()=>100,worldWidth:()=>1000,addFx:e=>effects.push(e)});
 assert.equal(effects.length,2);assert.ok(effects[0].waveState!==effects[1].waveState);assert.ok(effects[0].hit!==effects[1].hit);
 for(let i=0;i<60;i++)for(let j=effects.length-1;j>=0;j--)if(!effects[j].update(STEP))effects.splice(j,1);
 assert.ok(hits.length>0);assert.ok(hits.every(d=>d===24));
});
test('trusted story scheduler delivers delayed rank-scaled wave, cancels on disconnect',()=>{
 function fixture(){
 const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},e=enemy(130,76),targets=[e],hits=[];
 const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 const step=n=>{for(let i=0;i<n;i++)runner.tick(STEP);};return {fighter,e,targets,hits,runner,step};
 }
 const a=fixture();assert.equal(a.runner.supported('abyssal'),true);assert.equal(a.runner.cast('abyssal',30,1),true);a.step(8);assert.equal(a.hits.length,0);a.step(43);assert.deepEqual(a.hits,[53]);
 const b=fixture();b.runner.cast('abyssal',30,1);b.step(5);b.fighter.connected=false;b.step(60);assert.equal(b.hits.length,0);
});

test('Abyssal wave travel and contacts mirror horizontally',()=>{
 for(const dir of [-1,1]){
  const m={...wave(),wx:500,vx:dir*280/60},s=createAbyssalWave(),a=enemy(500+dir*30),hits=[];
  for(let i=0;i<60&&!s.done;i++)stepAbyssalWave(m,s,STEP,[a],{width:1000,move:(e,d)=>e.wx+=d,hit:(e,d)=>hits.push(d)});
  assert.ok(Math.abs(m.wx-(500+dir*230))<1e-7);assert.deepEqual(hits,[53]);
 }
});
