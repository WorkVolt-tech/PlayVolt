// Owner report 2026-12-26: the field flickered while scrolling on a phone. Resizing a canvas clears it, and the
// field resized many times a second as the address bar slid (its height was in dvh). This fixture resizes a
// phone viewport like a sliding address bar and checks, just before each paint, that the Phaser field is drawn;
// then that the field picture is rasterized again at the final size once resizing stops.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4194,base=`http://127.0.0.1:${port}/tests/continuity-fixture.html?renderer=phaser`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://**/*',r=>r.abort());await p.goto(base);
 await p.locator('[data-athlete]').first().waitFor();await p.waitForTimeout(1500);
 // A ResizeObserver added after Phaser's runs after its resize handler: what the next paint would show.
 await p.evaluate(()=>{window.__blank=[];const host=document.querySelector('.endzone-field');
  new ResizeObserver(()=>{const c=host.querySelector('canvas');if(!c)return;const x=c.getContext('2d');let empty=0;
   for(let i=1;i<10;i++)for(let j=1;j<10;j++)if(x.getImageData(Math.floor(c.width*i/10),Math.floor(c.height*j/10),1,1).data[3]<200)empty++;
   window.__blank.push(empty/81);}).observe(host);});
 for(let k=0;k<3;k++){for(let h=844;h>=760;h-=6){await p.setViewportSize({width:390,height:h});await p.waitForTimeout(16);}for(let h=760;h<=844;h+=6){await p.setViewportSize({width:390,height:h});await p.waitForTimeout(16);}}
 await p.setViewportSize({width:390,height:790});await p.waitForTimeout(800);
 const blank=await p.evaluate(()=>window.__blank);
 assert.ok(blank.length>20,`the field resized only ${blank.length} times`);
 assert.equal(blank.filter(e=>e>.3).length,0,`blank field before paint on ${blank.filter(e=>e>.3).length} of ${blank.length} resizes`);
 const settled=await p.evaluate(()=>{const g=window.__endzoneField,sc=g.scene.scenes[0],keys=Object.keys(g.textures.list).filter(k=>k.startsWith('ez-backdrop-'));
  return {keys,zoom:sc.cameras.main.zoom};});
 assert.equal(settled.keys.length,1,`one field picture kept, found ${settled.keys}`);
 assert.equal(Number(settled.keys[0].split('-')[2]),Math.min(40,Math.round(settled.zoom*4)/4),'field picture rasterized at the final size');
 assert.deepEqual(errors,[]);
 console.log(`Phaser resize browser fixture passed: ${blank.length} resizes, never blank before paint; field picture re-rasterized at the final size`);
}finally{await browser?.close();server.kill();}
