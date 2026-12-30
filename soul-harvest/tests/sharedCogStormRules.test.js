import test from 'node:test';
import assert from 'node:assert/strict';
import {createCogFlight,stepCogFlight,COG_TIMING} from '../src/game/combat/cogStormRules.js';
import {launchSoulMissile} from '../src/game/combat/soulMissileRules.js';
import {shapeSoulMissiles} from '../src/game/combat/soulMissileFormRules.js';
import {createBaseSoulEffects} from '../src/game/combat/baseSoulRules.js';
const STEP=1000/60;
const shot=()=>({wx:100,y:80,vx:7,vy:-2,r:8,dmg:40,gravity:780/3600,life:3000,hit:new Set()});
const enemy=(x,y)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{}});
const floor=[{kind:'solid',wx:0,y:100,w:2000,h:80}];
test('two ground rebounds, never a third, projectile continues after first contact',()=>{
 const m=shot(),s=createCogFlight(),a=enemy(120,70),b=enemy(160,70),hits=[],bounces=[];
 const deps={platforms:floor,ground:100,width:2000,hit:(e,d)=>hits.push([e,d]),onBounce:(m,s)=>bounces.push(s.bounces)};
 for(let i=0;i<240&&!s.done;i++)stepCogFlight(m,s,STEP,[a,b],deps);
 assert.equal(s.done,true);assert.deepEqual(bounces,[1,2]);assert.equal(hits.length,1);assert.equal(hits[0][0],a);assert.equal(hits[0][1],40);assert.ok(s.travelled>60);
});
test('range cap, walls, no invisible floor across pits, cancel',()=>{
 const m={...shot(),vx:20,vy:0,gravity:0},s=createCogFlight();
 for(let i=0;i<120&&!s.done;i++)stepCogFlight(m,s,STEP,[],{platforms:floor,ground:100,width:2000,hit:()=>{}});
 assert.equal(s.done,true);assert.ok(Math.abs(s.travelled-650)<1e-7);assert.ok(Math.abs(m.wx-750)<1e-7);
 const q=shot(),t=createCogFlight();for(let i=0;i<60&&!t.done;i++)stepCogFlight(q,t,STEP,[],{platforms:[...floor,{kind:'solid',wx:145,y:20,w:10,h:80}],ground:100,width:2000,hit:()=>{}});
 assert.equal(t.done,true);assert.ok(q.wx<=137+1e-7);assert.equal(t.bounces,0);
 const z={...shot(),wx:200,vy:2},u=createCogFlight();for(let i=0;i<20;i++)stepCogFlight(z,u,STEP,[],{platforms:[{kind:'solid',wx:0,y:100,w:120,h:80}],ground:100,width:2000,hit:()=>{}});
 assert.equal(u.bounces,0);assert.ok(z.y>100);
 assert.equal(stepCogFlight(z,u,STEP,[],{active:()=>false,hit:()=>{throw Error('inactive');}}),false);
});
test('actual shared base handler launches four staggered cogs; Swift copies have independent flight state',()=>{
 const player={x:100,y:80,dir:1,hp:100},out=[],noop=()=>{};
 const deps={player,missile:m=>out.push(m),aim:(vx,vy)=>({vx,vy}),addPart:noop,platforms:()=>floor};
 createBaseSoulEffects(deps).gear({spellPow:30},1);
 assert.equal(out.length,4);assert.deepEqual(out.map(m=>m.delay),[0,90,180,270]);assert.ok(out.every(m=>m.dmg===40));
 const shaped=shapeSoulMissiles(out[0],{cast:{form:'swift',missiles:0},quake:noop,critChance:()=>0,critMult:()=>2,hitEnemy:noop,setPoison:noop,later:noop,echoRing:noop});
 const effects=[];
 for(const m of shaped)launchSoulMissile(m,{player,targets:()=>[],enemyAt:()=>null,zap:noop,ground:()=>100,worldWidth:()=>2000,addFx:m=>effects.push(m)});
 assert.equal(effects.length,2);assert.ok(effects[0].cogState!==effects[1].cogState);assert.ok(effects[0].hit!==effects[1].hit);
 for(let i=0;i<120;i++)for(let j=effects.length-1;j>=0;j--)if(!effects[j].update(STEP))effects.splice(j,1);
 assert.ok(shaped.every(m=>m.cogState.bounces<=2));
});
