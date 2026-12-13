import test from 'node:test';
import assert from 'node:assert/strict';
import {createIcicles,markIce,advanceIcicles,advanceBog,snapshotIcicles,restoreIcicles} from '../src/game/world/environmentSurfaceRules.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import {MAPS} from '../src/game/world/maps.js';
import {stepRun} from '../src/game/combat/movementRules.js';
const P=(o={})=>({id:'a',x:100,y:180,w:20,h:40,hp:100,iframes:0,onGround:true,vx:0,...o});
test('original ice and bog contact, footwear and nonlethal rot',()=>{
 const p=P(),g=[[0,200,200]];
 markIce(g,[p]);assert.equal(p.ice,3);
 let t=advanceBog(g,900,p,0);assert.equal(t,900);assert.equal(p.mire,3);assert.equal(p.hp,100);
 t=advanceBog(g,16,p,t);assert.equal(t,0);assert.equal(p.hp,97);
 p.hp=2;t=advanceBog(g,901,p,t);assert.equal(p.hp,1);
 p.iframes=100;p.hp=10;advanceBog(g,901,p,t);assert.equal(p.hp,10);
 const q=P({x:0});markIce(g,[q]);assert.equal(q.ice,undefined);assert.equal(advanceBog(g,16,q,100),100);
 const moves={trait:{}},kit={stats:{speed:0},ids:{feet:'rime_boots'}};p.vx=0;p.iframes=0;stepRun(p,16,false,true,kit,moves,0);assert.equal(p.vx,.75);
 p.vx=0;kit.ids.feet='ordinary';stepRun(p,16,false,true,kit,moves,0);assert.equal(p.vx,.09);
 p.ice=0;p.vx=2;stepRun(p,16,false,true,kit,moves,0);assert.equal(p.vx,3.7*.55);
 kit.ids.feet='mire_treads';p.vx=2;stepRun(p,16,false,true,kit,moves,0);assert.equal(p.vx,2.75);
});
test('original icicle activation, fall, single impact and regrowth',()=>{
 const c=createIcicles([[100,50]],[{kind:'solid',wx:0,y:300,w:200}],500),p=P({y:120}),q=P({id:'b',x:100,y:120}),hits=[];
 assert.equal(c[0].land,300);
 advanceIcicles(c,16,[p]);assert.equal(c[0].state,'shake');
 advanceIcicles(c,380,[p]);assert.equal(c[0].state,'shake');advanceIcicles(c,1,[p]);assert.equal(c[0].state,'fall');
 for(let i=0;i<40&&c[0].state==='fall';i++)advanceIcicles(c,16,[q,p],(o,d,x)=>hits.push([o.id,d,x]));
 assert.deepEqual(hits,[['a',16,100]]);assert.equal(c[0].state,'gone');assert.equal(c[0].t,-6000);
 advanceIcicles(c,6000,[]);assert.equal(c[0].state,'hang');assert.equal(c[0].y,50);assert.equal(c[0].t,-400);
});
test('actual frost terrain checkpoint resumes icicles without replaying damage',()=>{
 const t=createStoryTerrain('frost2'),c=t.icicles[0],p=P({x:c.x,y:c.y+100});assert.equal(t.icicles.length,MAPS.frost2.icicles.length);
 for(let i=0;i<30;i++)t.advanceSurfaces(16,[p],()=>{});
 const cp=JSON.parse(JSON.stringify(t.snapshot())),r=createStoryTerrain('frost2',480,cp);assert.deepEqual(r.icicles,t.icicles);
 const h1=[],h2=[];for(let i=0;i<420;i++){t.advanceSurfaces(16,[p],(_,d,x)=>h1.push([d,x]));r.advanceSurfaces(16,[p],(_,d,x)=>h2.push([d,x]));assert.deepEqual(r.snapshot(),t.snapshot());}
 assert.deepEqual(h1,h2);assert.throws(()=>createStoryTerrain('frost2',480),/checkpoint/);
});
test('bog clocks are per seat and persist across stepping away and checkpoint',()=>{
 const t=createStoryTerrain('swamp3'),g=t.bogs[0],p=P({x:g[0]+20,y:g[1]-20}),q=P({id:'b',x:g[0]-20,y:g[1]-20});
 t.advanceSurfaces(600,[p,q]);q.x=p.x;t.advanceSurfaces(310,[p,q]);assert.equal(p.hp,97);assert.equal(q.hp,100);
 const r=createStoryTerrain('swamp3',910,JSON.parse(JSON.stringify(t.snapshot())));
 r.advanceSurfaces(600,[p,q]);assert.equal(p.hp,97);assert.equal(q.hp,97);
 assert.equal(r.snapshot().rot['seat:a'],600);assert.equal(r.snapshot().rot['seat:b'],0);
 assert.throws(()=>createStoryTerrain('swamp2'),/unsupported/);
});
