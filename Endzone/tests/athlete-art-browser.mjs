// Step 95: the Canvas vector art pack draws the same athlete as the SVG field in every pose found in real plays
// (upright, jumps, QB throwing stages, carried ball, move scales, prone tackles, dive catches, forward dives,
// the touchdown celebration).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4196,page=d=>`http://127.0.0.1:${port}/tests/athlete-art-fixture.html?density=${d}`,url=page(24);
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 // On-screen size (24 px per yard) and a close-up (64) where the gradient shading is many pixels wide.
 for(const density of [24,64]){
 const p=await browser.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(page(density));await p.waitForFunction(()=>window.__result,null,{timeout:240000});
 const rows=await p.evaluate(()=>window.__result);assert.deepEqual(errors,[]);
 const kinds=new Set(rows.map(r=>r.kind));
 for(const k of ['upright','prone','dive-catch','carrier-dive'])assert.ok(kinds.has(k),`no ${k} athlete found to compare`);
 assert.ok(rows.some(r=>r.key.startsWith('celebration')),'no touchdown celebration found to compare');
 rows.sort((a,b)=>b.share-a.share);
 console.log(`${density} px/yd: ${rows.length} poses; worst:`,rows.slice(0,4).map(r=>`${r.key} ${(r.share*100).toFixed(2)}% of ${r.ink} px`).join(', '));
 for(const r of rows)assert.ok(r.ink>density*density*1.4,`${r.key}: only ${r.ink} pixels drawn`);
 for(const r of rows)assert.ok(r.share<0.02,`${density} px/yd, ${r.key}: ${(r.share*100).toFixed(2)}% of the athlete's pixels differ`);
 await p.close();
 }
 console.log('Athlete art browser fixture passed: the Canvas art pack matches the SVG athletes in every sampled pose');
}finally{await browser?.close();server.kill();}
