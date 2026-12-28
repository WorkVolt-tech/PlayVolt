import test from 'node:test';
import assert from 'node:assert/strict';
import {openClay,rampOf} from '../src/game/core/clay.js';
import * as bosses from '../src/game/entities/gothicBosses.js';
// A stand-in canvas: the figures must paint without ever reading a real one back.
const canvas=()=>{const m={a:1,b:0,c:0,d:1,e:80,f:80};return new Proxy({canvas:{width:160,height:160},getTransform:()=>m},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>{o[k]=v;return true;}});};
globalThis.document??={createElement:()=>({width:0,height:0,getContext:()=>({canvas:{width:0,height:0},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
const pose={animT:14,vx:1,dir:1,h:60,w:40,size:1,onGround:true,state:'chase',prog:0,atk:null,type:{}};
const paint=f=>{const c=openClay(canvas(),()=>canvas());f(c);return c.take();};
test('every gothic boss paints a figure, identically for the same pose',()=>{
  for(const id of ['roadwarden','gravekeeper','artificer','rimetroll','mirrorknight','clockwork','frostwraith','seraph','devourer','echoScribe','echoWisp']){
    const a=paint(c=>bosses[id](c,pose)),b=paint(c=>bosses[id](c,pose));
    assert.ok(a&&a.w>20&&a.h>30,id+' is painted');assert.deepEqual(a.img.data,b.img.data,id+' repeats');
  }
});
test('glows go to the light layer, so a figure keeps the direct route',()=>{
  let lit=0;const c=openClay(canvas(),()=>{lit++;return canvas();});
  c.shape([[-9,-9],[9,-9],[9,9],[-9,9]],rampOf('#7a2036'));c.drawImage({},0,0,4,4);
  assert.equal(lit,1);assert.ok(c.take());
});
