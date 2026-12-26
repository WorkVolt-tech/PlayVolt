// Step 95: the Phaser field draws what the SVG field draws. Same fixture, same seed, before the first snap:
// the two renderings must match within one pixel (antialiasing and text rasterization tolerated) on 99% of pixels,
// at phone, landscape and desktop sizes. Then a play runs on Phaser with no errors at a frame rate close to the SVG field's.
// ENDZONE_SHOTS=dir saves the screenshots.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4195,base=`http://127.0.0.1:${port}/tests/continuity-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
const shot=async(size,renderer)=>{
 const p=await browser.newPage({viewport:size,deviceScaleFactor:2});const errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.route('https://**/*',r=>r.abort());await p.goto(`${base}?renderer=${renderer}`);
 await p.locator('[data-athlete]').first().waitFor();await p.waitForTimeout(2000);
 if(renderer==='phaser')assert.equal(await p.evaluate(()=>document.querySelector('.endzone-field')?.dataset.renderer),'phaser','Phaser field mounted');
 const png=await p.locator('.endzone-field').screenshot();
 // Where the athletes are, in screenshot pixels (only the SVG field has real athlete boxes).
 const box=renderer==='svg'?await p.evaluate(()=>{const f=document.querySelector('.endzone-field').getBoundingClientRect();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const g of document.querySelectorAll('[data-athlete]')){const r=g.getBoundingClientRect();x0=Math.min(x0,r.left);y0=Math.min(y0,r.top);x1=Math.max(x1,r.right);y1=Math.max(y1,r.bottom);}return [x0-f.left,y0-f.top,x1-f.left,y1-f.top].map(v=>Math.round(v*2));}):null;
 if(process.env.ENDZONE_SHOTS)await p.locator('.endzone-field').screenshot({path:`${process.env.ENDZONE_SHOTS}/field-${size.width}x${size.height}-${renderer}.png`});
 return {p,png,errors,box};
};
// Decode both screenshots in a page (no image library needed) and count differing pixels.
const diff=async(page,a,b,box)=>page.evaluate(async([a,b,box])=>{
 const load=async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=new OffscreenCanvas(i.width,i.height),x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,i.width,i.height);};
 const A=await load(a),B=await load(b);if(A.width!==B.width||A.height!==B.height)return {share:1,size:[A.width,A.height,B.width,B.height]};
 // A pixel differs when no pixel within one pixel of it in the other image is close in colour (antialiasing).
 const W=A.width,H=A.height,near=(P,x,y,Q)=>{const i=(y*W+x)*4;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;const j=(Y*W+X)*4;if(Math.abs(P.data[i]-Q.data[j])+Math.abs(P.data[i+1]-Q.data[j+1])+Math.abs(P.data[i+2]-Q.data[j+2])<=150)return true;}return false;};
 let n=0,m=0,inBox=0;const [bx0,by0,bx1,by1]=box;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const inside=x>=bx0&&x<bx1&&y>=by0&&y<by1;if(inside)inBox++;if(!near(A,x,y,B)||!near(B,x,y,A)){n++;if(inside)m++;}}
 return {share:n/(W*H),players:m/Math.max(1,inBox)};
},[a.toString('base64'),b.toString('base64'),box]);
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 for(const size of [{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
  const s=await shot(size,'svg'),f=await shot(size,'phaser');
  assert.deepEqual(f.errors,[],'no page errors on Phaser');
  const d=await diff(f.p,s.png,f.png,s.box);
  assert.ok(d.share<0.01,`${size.width}x${size.height}: Phaser and SVG differ on ${(d.share*100).toFixed(2)}% of pixels ${JSON.stringify(d.size??'')}`);
  // Around the players the art must match too: half a yard off moves most of the athletes' pixels.
  assert.ok(d.players<0.02,`${size.width}x${size.height}: around the players Phaser and SVG differ on ${(d.players*100).toFixed(2)}% of pixels`);
  console.log(`${size.width}x${size.height}: ${(d.share*100).toFixed(2)}% of pixels differ, ${(d.players*100).toFixed(2)}% around the players`);
  if(size.width===390){
   // A play on each renderer: drawn frames per second while it runs, on this machine. CI runners have no GPU,
   // so the bar is relative: Phaser must keep at least 75% of the SVG field's rate (or 30 frames/s).
   const fps=async page=>{await page.evaluate(()=>{window.__frames=0;const t=()=>{window.__frames++;requestAnimationFrame(t);};requestAnimationFrame(t);});
    const t0=Date.now();await page.getByRole('button',{name:'Run play',exact:true}).click();await page.waitForTimeout(4000);
    return await page.evaluate(()=>window.__frames)/((Date.now()-t0)/1000);};
   const svgFps=await fps(s.p),phaserFps=await fps(f.p);
   console.log(`play: Phaser ${phaserFps.toFixed(0)} frames/s, SVG ${svgFps.toFixed(0)} frames/s`);
   assert.ok(phaserFps>=Math.min(30,svgFps*.75),`Phaser play at ${phaserFps.toFixed(0)} frames/s vs SVG ${svgFps.toFixed(0)}`);
   assert.deepEqual(f.errors,[],'no page errors during the play');
  }
  await s.p.close();await f.p.close();
 }
 console.log('Phaser field browser fixture passed: matches the SVG field at phone, landscape and desktop sizes; plays smoothly');
}finally{await browser?.close();server.kill();}
