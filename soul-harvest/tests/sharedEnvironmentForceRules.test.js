import test from 'node:test';
import assert from 'node:assert/strict';
import {createPendulums,applyWindAndUpdrafts,advancePendulums} from '../src/game/world/environmentForceRules.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import {storyEncounterCatalogue} from '../src/game/world/encounterCatalogue.js';
import {MAPS} from '../src/game/world/maps.js';
const P=(x=100,y=200,o={})=>({x,y,vx:0,vy:0,onGround:true,...o});
test('wind respects grounded scaling, strict boundaries and dash/hang/climb immunity',()=>{
 const wind=[[0,200,1,4,4000]],a=P(),b=P(100,200,{onGround:false}),c=P(100,200,{dashing:true}),d=P(100,200,{hang:true}),e=P(100,200,{climb:true}),f=P(0),g=P(200);
 assert.equal(applyWindAndUpdrafts(wind,[],1000,[a,b,c,d,e,f,g]),1);
 assert.deepEqual([a.x,b.x,c.x,d.x,e.x,f.x,g.x],[103,104,100,100,100,0,200]);
 applyWindAndUpdrafts(wind,[],3000,[a,b]);assert.deepEqual([a.x,b.x],[103,104]);
});
test('updraft applies independently and preserves original vertical cap',()=>{
 const col=[[20,100,100,250]],a=P(),b=P(100,200,{vy:-6}),c=P(100,200,{hang:true}),d=P(120,200),e=P(100,100),f=P(100,350);
 applyWindAndUpdrafts([],col,0,[a,b,c,d,e,f]);
 assert.equal(a.vy,-1.8);assert.equal(a.onGround,false);assert.equal(b.vy,-6.5);
 for(const p of [c,d,e,f])assert.deepEqual([p.vy,p.onGround],[0,true]);
});
test('pendulum damage uses original source position and contact for each living seat',()=>{
 const p=createPendulums([[100,100,100,4000]]),a=P(100,200),b=P(125,229),c=P(126,200),d=P(100,230),e=P(100,200,{dead:true}),hits=[];
 assert.deepEqual([p[0].bx,p[0].by],[100,200]);
 advancePendulums(p,0,[a,b,c,d,e],(o,dmg,x,pd)=>hits.push([o,dmg,x,pd]));
 assert.deepEqual(hits.map(h=>h.slice(0,3)),[[a,18,100],[b,18,100]]);assert.equal(hits[0][3],p[0]);
 advancePendulums(p,1000);assert.equal(p[0].a,1.05);assert.equal(p[0].bx,100+Math.sin(1.05)*100);
});
test('actual map data and deterministic checkpoint restore without replaying contacts',()=>{
 const t=createStoryTerrain('sanc3');assert.deepEqual(t.updrafts,MAPS.sanc3.updrafts);const [x,y,w,h]=t.updrafts[0],p=P(x+w/2,y+h/2);
 t.advanceDynamic(16,16,[p],[]);assert.equal(p.vy,-1.8);assert.equal(p.onGround,false);
 const f=createStoryTerrain('frost3');assert.deepEqual(f.winds,MAPS.frost3.winds);
 const r=createStoryTerrain('frost3',900,f.snapshot());assert.deepEqual(r.winds,f.winds);
 const c=storyEncounterCatalogue('clock3');assert.deepEqual(c.pendulums,MAPS.clock3.pendulums);assert.equal(c.unsupportedDynamic,true);
 assert.throws(()=>createStoryTerrain('clock3'),/unsupported/);
});
