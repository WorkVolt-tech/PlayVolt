import test from 'node:test';
import assert from 'node:assert/strict';
import {stylePixels} from '../src/game/core/pixelSprite.js';
const W=9,H=8,at=(x,y)=>(y*W+x)*4;
const figure=()=>{const d=new Uint8ClampedArray(W*H*4);for(let y=2;y<6;y++)for(let x=2;x<6;x++)d.set([90,40,70,255],at(x,y));d.set([255,200,80,60],at(7,3));return d;};
test('pixel sprites are hard-edged, outlined and repeatable',()=>{
  const a=figure(),b=figure(),r=stylePixels(a,W,H);stylePixels(b,W,H);
  assert.deepEqual(a,b,'the same pose always gives the same pixels');
  assert.deepEqual(r,{x:1,y:1,w:8,h:6});
  assert.equal(a[at(3,3)+3],255);assert.equal(a[at(1,3)+3],235,'outline beside the body');
  assert.ok(a[at(1,3)]<20&&a[at(1,3)+1]<20,'outline is dark');
  assert.equal(a[at(0,0)+3],0);assert.equal(a[at(7,3)+3],46,'glow stays see-through, with no outline');
});
test('hit flash brightens the body only, and an empty layer paints nothing',()=>{
  const plain=figure(),hit=figure();stylePixels(plain,W,H);stylePixels(hit,W,H,{flash:.8});
  assert.ok(hit[at(3,3)]>plain[at(3,3)]+80);assert.equal(hit[at(1,3)],plain[at(1,3)]);
  assert.equal(stylePixels(new Uint8ClampedArray(W*H*4),W,H),null);
});
