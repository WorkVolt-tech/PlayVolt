// Step 113: Trophy room — ZoneBowl and league titles with finals and rings; voided final; athlete ring line;
// empty room; French; no overflow at 320 and 360 px.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4193,url=`http://127.0.0.1:${port}/tests/trophy-room-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 for(const width of [320,360]){
  const p=await browser.newPage({viewport:{width,height:640},isMobile:true});await p.route('https://**/*',r=>r.abort());
  await p.goto(url);await p.getByText('Trophy room · 2').click();
  await p.getByText('2 title(s) · ZoneBowl 1 · Leagues 1 · Coach rings 2').waitFor();
  const items=p.locator('.trophy-item');assert.equal(await items.count(),2);
  assert.equal(await items.nth(0).getAttribute('data-kind'),'league','newest first');
  await p.getByText('League title · Friday Night League With A Long Name',{exact:true}).waitFor();
  await p.getByText('Final voided, title to the higher seed vs Comets C').waitFor();
  await p.getByText('ZoneBowl · Elite',{exact:true}).waitFor();await p.getByText('Final 31–24 vs Golden Coast Sharks').waitFor();
  assert.equal(await p.getByText('33 rings awarded').count(),2);
  assert.equal(await p.locator('svg.trophy-cup').count(),2);
  await p.getByText(/Championship rings: 1 · League title · Friday Night League With A Long Name 2026 \(Bears B\)/).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width,'no horizontal scroll at '+width);
  await p.close();
 }
 const e=await browser.newPage({viewport:{width:360,height:640}});await e.route('https://**/*',r=>r.abort());
 await e.goto(url+'?empty');await e.getByText('Trophy room',{exact:true}).click();await e.getByText('No titles yet. Win a ZoneBowl season or a league.').waitFor();
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());
 await f.goto(url+'?lang=fr');await f.getByText('Salle des trophées · 2').click();await f.getByText('Titre de ligue · Friday Night League With A Long Name',{exact:true}).waitFor();
 await f.getByText('Finale 31–24 contre Golden Coast Sharks').waitFor();
 assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth)<=360);
 console.log('Trophy room browser fixture passed');
}finally{await browser?.close();server.kill();}
