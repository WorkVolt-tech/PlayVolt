import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhasePlatforms,createSinkingPads,advancePhasePlatforms,advanceSinkingPads,snapshotSinkingPads,restoreSinkingPads} from '../src/game/world/phasePlatformRules.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import {MAPS} from '../src/game/world/maps.js';
const rider=(x=120,y=180)=>({x,y,w:20,h:40,onGround:true});
test('phase ledges preserve original initial state, warning boundaries and collision',()=>{
 const p=[],s=createPhasePlatforms([[100,200,80,0],[300,200,80,1]],p);
 assert.equal(s[0],p[0]);assert.equal(s[1].off,undefined);
 for(const [clock,off,warn] of [[0,false,false],[1250,false,false],[1251,false,true],[1699,false,true],[1700,true,false],[2951,true,false],[3400,false,false]]){
  advancePhasePlatforms(s,clock);assert.equal(s[0].off,off);assert.equal(s[0].warn,warn);assert.equal(s[1].off,!off);
 }
 const t=createStoryTerrain('sanc1'),m=t.phases[0];assert.equal(t.phases.length,MAPS.sanc1.phase.length);
 t.advanceDynamic(16,1700,[],[]);assert.equal(m.off,true);
 const restored=createStoryTerrain('sanc1',1700,t.snapshot());assert.deepEqual(t.platforms,restored.platforms);
 assert.equal(t.groundAt(m.wx+m.w/2,m.y),false);
});
test('multiple riders activate one pad timer; enemies do not activate it',()=>{
 const p=[],s=createSinkingPads([[100,200,80]],p),a=rider(),b=rider(160),c=rider(190),events=[];
 advanceSinkingPads(s,450,[a,b,c]);assert.equal(s[0].t,450);assert.equal(p[0].y,200);
 advanceSinkingPads(s,16,[a,b,c]);assert.equal(p[0].y,201.2);assert.equal(a.y,181.2);assert.equal(b.y,181.2);assert.equal(c.y,180);
 for(let i=0;i<33;i++)advanceSinkingPads(s,16,[],x=>events.push(x));
 assert.equal(p[0].off,true);assert.equal(s[0].gone,2600);assert.equal(events.length,1);
 advanceSinkingPads(s,2599,[]);assert.equal(p[0].off,true);
 advanceSinkingPads(s,1,[]);assert.equal(p[0].off,false);assert.equal(p[0].y,200);assert.equal(s[0].t,0);
});
test('pad state survives checkpoint while occupied, submerged and restored',()=>{
 const t=createStoryTerrain('swamp3'),s=t.sinkers[0],a=rider(s.p.wx+35,s.p.y-20);
 assert.equal(t.sinkers.length,MAPS.swamp3.sinkers.length);
 for(let i=1;i<=32;i++)t.advanceDynamic(16,i*16,[a],[]);
 const c=JSON.parse(JSON.stringify(t.snapshot())),r=createStoryTerrain('swamp3',512,c),b={...a};
 assert.deepEqual(r.platforms,t.platforms);
 for(let i=33;i<240;i++){t.advanceDynamic(16,i*16,[a],[]);r.advanceDynamic(16,i*16,[b],[]);assert.deepEqual(r.snapshot(),t.snapshot());assert.deepEqual(a,b);}
 assert.deepEqual(r.platforms,t.platforms);
 assert.throws(()=>createStoryTerrain('swamp3',512),/checkpoint/);
 const invalid=JSON.parse(JSON.stringify(c));invalid.sinkers[0].y+=500;
 assert.throws(()=>createStoryTerrain('swamp3',512,invalid),/state/);
});
test('strict pad edges and original persistent sink after rider leaves',()=>{
 const p=[],s=createSinkingPads([[100,200,80]],p);
 advanceSinkingPads(s,16,[rider(90),rider(190),rider(120,182.5)]);assert.equal(s[0].t,0);
 advanceSinkingPads(s,16,[rider(120,182.49)]);assert.equal(s[0].t,16);
 advanceSinkingPads(s,450,[]);assert.equal(s[0].t,466);assert.equal(p[0].y,201.2);
 const snap=snapshotSinkingPads(s),q=[],u=createSinkingPads([[100,200,80]],q);restoreSinkingPads(u,snap);assert.deepEqual(snapshotSinkingPads(u),snap);
});
