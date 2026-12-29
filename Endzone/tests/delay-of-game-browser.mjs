// Step 74: Practice play clock (autoplay off) — at zero the offense is flagged for delay of game (5 yd, same down), no decline prompt,
// and the field moves to the new line of scrimmage. Waits out the real 20-second clock (~30 s).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4191,url=`http://127.0.0.1:${port}/tests/continuity-fixture.html${process.env.ENDZONE_RENDERER?'?renderer='+process.env.ENDZONE_RENDERER:''}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:390,height:844}});await p.route('https://**/*',r=>r.abort());await p.goto(url);
 await p.locator('[data-athlete]').first().waitFor();
 const status=()=>p.evaluate(()=>[...document.querySelectorAll('.practice-status')].map(e=>e.textContent).join(' || '));
 // Autoplay is on by default (the coach AI calls it); delay of game applies when the coach calls his own plays.
 await p.getByRole('button',{name:'Autoplay: on'}).click();
 assert.match(await status(),/Down 1 · To go 10( · [^|]*)?Ball 25 yd/);
 await p.waitForFunction(()=>document.body.textContent.includes('Delay of game · Home'),null,{timeout:30000});
 await p.waitForTimeout(1500);
 assert.match(await status(),/Down 1 · To go 15( · [^|]*)?Ball 20 yd/);
 assert.ok(!(await p.evaluate(()=>document.body.textContent.includes('Awaiting penalty decision'))),'no decline prompt for a pre-snap foul');
 assert.match(await status(),/Play clock: \d+s/);
 console.log('Delay-of-game browser fixture passed: flag at zero, 1st & 15 from the 20, clock restarted');
}finally{await browser?.close();server.kill();}
