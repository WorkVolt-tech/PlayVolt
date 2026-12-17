import test from 'node:test';
import assert from 'node:assert/strict';
import {createVisualBudget,visualLimits,compactAlive,inView,createPixelCache} from '../src/game/core/visualBudget.js';
test('quality responds to sustained frame pressure and recovers',()=>{
 const b=createVisualBudget();
 for(let i=0;i<300;i++)b.sample(16.67);
 assert.equal(b.tier(),0);
 for(let i=0;i<300;i++)b.sample(35);
 assert.equal(b.tier(),2);
 assert.equal(visualLimits(2).particles,240);
 for(let i=0;i<800;i++)b.sample(16.67);
 assert.equal(b.tier(),0);
});
test('glow cache stays bounded through 10000 texture insertions',()=>{
 const c=createPixelCache();
 for(let i=0;i<10000;i++){
  c.set('glow'+i,{},(i%127+2)**2*16);
  assert.ok(c.pixels<=3000000);assert.ok(c.size<=96);
 }
 c.clear();assert.equal(c.pixels,0);assert.equal(c.size,0);
});
test('stable linear compaction and vertical view culling',()=>{
 const rows=Array.from({length:10000},(_,i)=>({i,life:i%2}));
 compactAlive(rows,x=>x.life>0);
 assert.equal(rows.length,5000);assert.ok(rows.every((v,i)=>v.i===i*2+1));
 assert.equal(inView(20,900,{x:0,y:0},960,390,80),false);
 assert.equal(inView(20,900,{x:0,y:800},960,390,80),true);
});
