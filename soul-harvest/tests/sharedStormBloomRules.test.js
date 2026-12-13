import test from 'node:test';
import assert from 'node:assert/strict';
import {createStormBloom,stepStormBloom,stormBloomDamage,constrainStormBloomRoot} from '../src/game/combat/stormBloomRules.js';
import {createBaseSoulEffects,FUSION_READY_IDS} from '../src/game/combat/baseSoulRules.js';
import {moveEnemy} from '../src/game/combat/enemyMovementRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const floor=[{kind:'solid',wx:0,y:100,w:1000,h:80}];
const p=()=>({x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true});
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,vx:0,vy:0,onGround:true,type:{label:'Skeleton'}});
test('three fixed zones, staggered activation, per-zone damage and root',()=>{
 const s=createStormBloom(p(),30,1,{platforms:floor,width:1000,ground:100});
 assert.deepEqual(s.zones.map(z=>z.x),[155,215,275]);assert.deepEqual(s.zones.map(z=>z.start),[350,550,750]);
 assert.deepEqual(stormBloomDamage(30,1),[94,90,85]);assert.equal(stormBloomDamage(30,1,'duel').reduce((a,b)=>a+b),33);
 const a=enemy(155),b=enemy(215),c={...enemy(275),isBoss:true},hits=[];
 const deps={hit:(e,d)=>{hits.push(d);e.hp-=d;}};
 for(let i=0;i<20;i++)stepStormBloom(s,STEP,[a,b,c],deps);assert.equal(hits.length,0);
 stepStormBloom(s,STEP,[a,b,c],deps);assert.deepEqual(hits,[94]);assert.equal(a.stormRootT,1400);
 for(let i=0;i<50;i++)stepStormBloom(s,STEP,[a,b,c],deps);
 assert.deepEqual(hits,[94,90,85]);assert.equal(c.stormRootT,undefined);assert.equal(s.done,true);
});
test('pits, removed terrain, guarded/blocked hits and cancellation',()=>{
 const s=createStormBloom(p(),30,1,{platforms:[{kind:'plat',wx:140,y:100,w:30,h:5}],width:1000,ground:100});
 assert.deepEqual(s.zones.map(z=>z.valid),[true,false,false]);
 const e=enemy(155);let hits=0;
 stepStormBloom(s,350,[e],{supported:()=>false,hit:()=>hits++});assert.equal(hits,0);
 const q=createStormBloom(p(),30,1,{platforms:floor,width:1000,ground:100});
 stepStormBloom(q,350,[e],{hit:()=>hits++});assert.equal(e.stormRootT,undefined);
 assert.equal(stepStormBloom(q,200,[e],{active:()=>false,hit:()=>hits++}),false);assert.equal(hits,1);
});
test('shared enemy movement respects root and restores movement after expiry',()=>{
 const e={...enemy(155),stormRootT:100,vx:4,vy:-3};
 const terrain={groundAt:()=>true,resolveGroundCollision:(x,y,w,h,vy)=>({y:80,vy:0,onGround:true}),pushOutSolids:()=>{},width:1000,height:390,ground:100};
 moveEnemy(e,50,terrain);assert.equal(e.wx,155);assert.equal(e.stormRootT,50);assert.equal(e.vy,0);
 e.vx=4;moveEnemy(e,50,terrain);assert.equal(e.wx,155);assert.equal(e.stormRootT,0);
 e.vx=4;moveEnemy(e,STEP,terrain);assert.equal(e.wx,159);
});
test('actual shared fusion handler and cancellation',()=>{
 const f=p(),e=enemy(155),effects=[],hits=[],h=createBaseSoulEffects({player:f,game:{enemies:[e]},addFx:x=>effects.push(x),zap:(e,d)=>{hits.push(d);e.hp-=d;},burst:()=>{},platforms:()=>floor,GROUND:100,WORLD_W:1000});
 assert.equal(FUSION_READY_IDS.length,3);assert.equal(h.fusion_storm({spellPow:30},1),undefined);
 for(let i=0;i<21;i++)effects[0].update(STEP);assert.deepEqual(hits,[94]);assert.equal(e.stormRootT,1400);
 f.connected=false;assert.equal(effects[0].update(STEP),false);
});
test('trusted slot executes final fusion and cancels future zones',()=>{
 const f=p(),a=enemy(155),b=enemy(215),hits=[];
 const r=createStoryBaseEffects({fighter:f,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:floor},targets:()=>[a,b],forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 assert.equal(r.supported('fusion_storm'),true);assert.equal(r.cast('fusion_storm',30,1),true);for(let i=0;i<21;i++)r.tick(STEP);
 assert.deepEqual(hits,[94]);f.connected=false;for(let i=0;i<60;i++)r.tick(STEP);assert.deepEqual(hits,[94]);
});
