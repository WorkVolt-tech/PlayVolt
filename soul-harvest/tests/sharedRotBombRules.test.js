import test from 'node:test';
import assert from 'node:assert/strict';
import {rotBombContact,createRotBombCloud,stepRotBombCloud} from '../src/game/combat/rotBombRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{label:'Skeleton'}});
test('swept hurtbox contact precedes ground, walls stop projectile, descending platform intercepts',()=>{
 const e=enemy(80,60),m={r:9,hit:new Set()};
 const hit=rotBombContact(m,20,60,120,60,{targets:[e],platforms:[],ground:100,width:300});
 assert.equal(hit.target,e);assert.ok(hit.fraction>0&&hit.fraction<1);
 const wall=rotBombContact(m,20,60,120,60,{targets:[e],platforms:[{kind:'solid',wx:35,y:20,w:5,h:70}],ground:100,width:300});
 assert.equal(wall.target,null);assert.equal(wall.fraction,.15);
 const floor=rotBombContact(m,50,70,60,110,{targets:[],platforms:[],ground:100,width:300});assert.equal(floor.fraction,.7);
 const plat=rotBombContact(m,50,20,60,100,{targets:[],platforms:[{kind:'plat',wx:40,y:50,w:40,h:4}],ground:100,width:300});assert.equal(plat.fraction,.35);
});
test('cloud delivers six original 500ms pulses, excludes outside targets, cancellation prevents damage',()=>{
 const c=createRotBombCloud(100,80,38),a=enemy(110),b=enemy(200),hits=[],poisons=[];
 const deps={hit:(e,d)=>hits.push([e,d]),poison:(e,d)=>poisons.push([e,d])};
 for(let i=0;i<30;i++)stepRotBombCloud(c,100,[a,b],deps);
 assert.equal(hits.length,6);assert.ok(hits.every(([e,d])=>e===a&&d===8));assert.equal(poisons.length,6);
 assert.equal(stepRotBombCloud(c,100,[a],deps),false);assert.equal(hits.length,6);
 const r=createRotBombCloud(100,80,38);assert.equal(stepRotBombCloud(r,500,[a],{...deps,active:()=>false}),false);assert.equal(hits.length,6);
});
test('trusted Rot Bomb ground impact creates poison, preserves tick accumulator and cancels per seat',()=>{
 function fixture(){
  const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},targets=[],hits=[],poisons=[];
  const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:(e,k,s)=>{e[k]=s;poisons.push(s);},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
  const step=n=>{for(let i=0;i<n;i++){fighter.clock+=STEP;runner.tick(STEP);}};return {fighter,targets,hits,poisons,runner,step};
 }
 const a=fixture();assert.equal(a.runner.supported('rot'),true);assert.equal(a.runner.cast('rot',30,1),true);a.step(45);assert.equal(a.runner.pending().missiles,0);assert.equal(a.hits.length,0);
 const e=enemy(330);e.poison={t:2000,k:175,n:1,d:4};a.targets.push(e);a.step(40);assert.ok(a.hits.includes(8));assert.ok(a.poisons.length>0);assert.equal(a.poisons[0].k,175);
 const b=fixture();b.runner.cast('rot',30,1);b.step(45);b.targets.push(enemy(330));b.fighter.connected=false;b.step(100);assert.equal(b.hits.length,0);
});
