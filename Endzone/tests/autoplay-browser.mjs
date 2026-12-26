// Owner request 2026-12-23: plays are smart autoplay; the coach following the game can call his own.
// Practice with no input: the coach AI's call snaps by itself, play after play, with no athlete jumping between frames.
// Picking a play makes it the coach's call and gives him the full play clock.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4193,url=`http://127.0.0.1:${port}/tests/continuity-fixture.html${process.env.ENDZONE_RENDERER?'?renderer='+process.env.ENDZONE_RENDERER:''}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
const maxJump=s=>{let worst={d:0};for(let i=1;i<s.length;i++)for(const [id,[x,y]] of Object.entries(s[i].m)){const p=s[i-1].m[id];if(!p)continue;const d=Math.hypot(x-p[0],y-p[1]);if(d>worst.d)worst={d,id,i,dt:s[i].t-s[i-1].t};}return worst;};
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:390,height:844}});await p.route('https://**/*',r=>r.abort());await p.goto(url);
 await p.locator('[data-athlete]').first().waitFor();
 const text=()=>p.evaluate(()=>document.body.textContent);
 assert.match(await text(),/Autoplay: on/);assert.match(await text(),/AI call/);assert.match(await text(),/Snap in: [5-8]s/);
 await p.evaluate(()=>{window.samples.length=0;});
 // Two plays with no input at all.
 for(let k=1;k<=2;k++){
  await p.waitForFunction(()=>[...document.querySelectorAll('.practice-controls button')].some(b=>b.textContent==='Pause'),null,{timeout:15000});
  await p.waitForFunction(()=>[...document.querySelectorAll('.practice-controls button')].some(b=>b.textContent==='Next play'&&!b.disabled),null,{timeout:30000});
 }
 const s=await p.evaluate(()=>window.samples);const w=maxJump(s);
 assert.ok(s.length>100,'sampled frames '+s.length);
 assert.ok(w.d<Math.max(1.6,(w.dt??16)/1000*14),`athlete ${w.id} jumped ${w.d?.toFixed(2)} yd in ${w.dt?.toFixed(0)} ms`);
 // The coach steps in: his pick is his call, and he gets the full clock to make it.
 await p.waitForFunction(()=>/Snap in: \d+s/.test(document.body.textContent),null,{timeout:15000});
 await p.getByRole('button',{name:'Passing',exact:true}).first().click();await p.getByRole('button',{name:'Short pass',exact:true}).first().click();
 const browsing=+/Snap in: (\d+)s/.exec(await text())[1];assert.ok(browsing>=18,'browsing the playbook extends the clock: '+browsing);assert.match(await text(),/AI call/);
 await p.getByRole('button',{name:'Select · Short pass',exact:true}).first().click();
 const after=await text();assert.match(after,/Your call/);assert.match(after,/Selected : Short pass/);
 const left=+/Snap in: (\d+)s/.exec(after)[1];assert.ok(left>=18,'coach gets the full clock after picking: '+left);
 console.log('Autoplay browser fixture passed: two AI-called plays with no input, no teleports; a pick becomes the coach\u2019s call with the full clock');
}finally{await browser?.close();server.kill();}
