// Step 114: post-match rewards — waits out a "pending" read, then shows the result, the XP line and the per-player list;
// French; no overflow at 320 and 360 px.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4195,url=`http://127.0.0.1:${port}/tests/match-rewards-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 for(const width of [320,360]){
  const p=await browser.newPage({viewport:{width,height:640},isMobile:true});await p.route('https://**/*',r=>r.abort());
  await p.goto(url);
  await p.getByText('Won 24–17 vs Midtown Monarchs').waitFor({timeout:8000});
  assert.equal(await p.evaluate(()=>window.calls),2,'retried once after "pending"');
  assert.deepEqual(await p.evaluate(()=>window.lastArgs),{p_match:'m1'});
  await p.getByText(/^Coach \+240 XP · Franchise \+210 XP · 30 players \+/).waitFor();
  await p.getByText('+$140,000 for your team').waitFor();
  await p.getByText('XP by player').click();
  assert.equal(await p.locator('.match-rewards-list li').count(),32);
  assert.match(await p.locator('.match-rewards-list li').first().innerText(),/QB · Kai Kim\s*70 snaps · \+200 XP/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width,'no horizontal scroll at '+width);
  await p.close();
 }
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());
 await f.goto(url+'?lang=fr');await f.getByText('Victoire 24–17 contre Midtown Monarchs').waitFor({timeout:8000});
 await f.getByText(/pour votre équipe$/).waitFor();await f.getByText(/^Entraîneur \+240 XP/).waitFor();await f.getByText('XP par joueur').waitFor();
 console.log('Match rewards browser fixture passed');
}finally{await browser?.close();server.kill();}
