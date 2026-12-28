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
test('every head, chest, cloak, glove and boot item shows on the hero, and headgear is never hidden',async()=>{
  const hero=await import('../src/game/entities/heroBody.js'),{ITEMS,DEFAULT_LOADOUT,resolveLoadout}=await import('../src/game/gear.js');
  const draw=(slot,id)=>{const kit=resolveLoadout({look:DEFAULT_LOADOUT.look,gear:{...DEFAULT_LOADOUT.gear,head:'bare',[slot]:id}}),g=kit.gear,c=openClay(canvas(),()=>canvas(),3,1.5);c.scale(3,3);hero.dress(kit,false,0,0);
    if(g.cloak.color)hero.cape(c,-13,21,0);hero.leg(c,[2,4],[4,11],[2,19],g.feet.pants,g.feet,1,0);hero.torso(c,g.chest,0);hero.head(c,0,0,30,0);hero.arm(c,true,[3,-2],g.hands.color,false,false);hero.locks(c,0,0);
    const s=c.take();return s.x+','+s.y+','+s.w+','+s.h+':'+Buffer.from(s.img.data.buffer).toString('base64');};
  const bare=draw('head','bare');assert.equal(bare,draw('head','bare'),'same pose, same picture');
  for(const slot of ['head','chest','cloak','hands','feet']){const seen=new Map();
    for(const it of ITEMS[slot]){const s=draw(slot,it.id);if(slot==='head'&&it.id!=='bare')assert.notEqual(s,bare,it.id+' is visible');
      const twin=seen.get(s);if(twin)assert.deepEqual([it.color,it.trim,it.kind],[twin.color,twin.trim,twin.kind],it.id+' looks like '+twin.id);seen.set(s,it);}}
});
test('shoulder and elbow follow the hand smoothly, so no single armor frame jumps',async()=>{
  const {joints}=await import('../src/game/entities/heroBody.js'),move=(a,b)=>Math.max(...a.map((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1])));
  for(const near of [true,false])for(let y=-28;y<=8;y+=1)for(let x=-14,last=null;x<=22;x+=.02){const j=joints(near,[x,y]);
    if(last&&Math.hypot(x-j[0][0],y-j[0][1])>4)assert.ok(move(j,last)<.75,`${near?'weapon':'free'} arm jumps ${move(j,last).toFixed(2)} at ${x.toFixed(2)},${y}`);last=j;}
});
