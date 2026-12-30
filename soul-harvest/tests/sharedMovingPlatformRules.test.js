import test from 'node:test';
import assert from 'node:assert/strict';
import {createMovingPlatforms,advanceMovingPlatforms} from '../src/game/world/movingPlatformRules.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import {MAPS} from '../src/game/world/maps.js';
import {storyEncounterCatalogue} from '../src/game/world/encounterCatalogue.js';
const player=(o={})=>({x:120,y:180,w:20,h:40,onGround:true,...o});
const enemy=(o={})=>({wx:120,y:180,w:20,h:40,onGround:true,type:{flying:false},...o});
test('original mover construction, rider eligibility and collision geometry',()=>{
 const p=[],m=createMovingPlatforms([[100,200,80,60,-40,4000]],p);
 assert.equal(m[0].p,p[0]);assert.equal(p[0].spin,-1);assert.equal(p[0].h,14);
 const a=player(),b=player({x:150}),c=player({hang:true}),d=player({climb:true}),f=player({onGround:false}),g=enemy(),h=enemy({type:{flying:true}}),i=enemy({dead:true});
 advanceMovingPlatforms(m,2000,[a,b,c,d,f],[g,h,i]);
 assert.deepEqual([p[0].wx,p[0].y],[160,160]);
 assert.deepEqual([a.x,a.y,b.x,b.y,g.wx,g.y],[180,140,210,140,180,140]);
 for(const o of [c,d,f])assert.deepEqual([o.x,o.y],[120,180]);
 for(const o of [h,i])assert.deepEqual([o.wx,o.y],[120,180]);
 advanceMovingPlatforms(m,4000,[a,b],[g]);assert.deepEqual([a.x,a.y,b.x,b.y,g.wx,g.y],[120,180,150,180,120,180]);
});
test('clock1/clock2 original definitions and collision use the moving surface',()=>{
 for(const map of ['clock1','clock2']){
  const c=storyEncounterCatalogue(map),t=createStoryTerrain(map);
  assert.equal(t.movers.length,MAPS[map].movers.length);
  assert.equal(t.platforms.length,c.terrain.length+c.movers.length);
  for(const mv of t.movers)assert.deepEqual([mv.p.wx,mv.p.y],[mv.x,mv.y]);
  t.advanceMovers(1900,[],[]);
  const m=t.movers[0],x=m.p.wx+m.p.w/2,y=m.p.y;
  assert.equal(t.groundAt(x,y),true);
  const restored=createStoryTerrain(map,1900);assert.deepEqual(restored.platforms,t.platforms);
  const a=player({x,y:y-20}),b={...a};
  t.advanceMovers(1950,[a],[]);restored.advanceMovers(1950,[b],[]);
  assert.deepEqual(a,b);assert.deepEqual(restored.platforms,t.platforms);
 }
});
test('strict edge and height tolerance; phase offset begins from original base',()=>{
 const p=[],m=createMovingPlatforms([[100,200,80,80,0,4000,.5]],p);
 const a=player({x:90}),b=player({x:190}),c=player({y:182.5}),d=player({y:182.49});
 advanceMovingPlatforms(m,0,[a,b,c,d],[]);
 assert.equal(p[0].wx,180);assert.equal(a.x,90);assert.equal(b.x,190);assert.equal(c.x,120);assert.equal(d.x,200);
});
test('unsupported dynamic barriers still fail closed',()=>{
 for(const map of Object.keys(MAPS).filter(id=>storyEncounterCatalogue(id).unsupportedDynamic))assert.throws(()=>createStoryTerrain(map),/unsupported/);
 assert.throws(()=>createStoryTerrain('clock2',-1),/clock/);
});
