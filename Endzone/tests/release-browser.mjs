// Step 107: Release player — the coach sees the severance first, confirms, the stale amount is refused, a locked roster
// explains why, French, no overflow at 360 px.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4190,url=`http://127.0.0.1:${port}/tests/release-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});await p.route('https://**/*',r=>r.abort());
 await p.goto(url);await p.getByRole('button',{name:'Release player'}).click();
 await p.getByText(/^Severance to pay: US\$3,600,000 \(3 guaranteed season\(s\)\)/).waitFor();
 assert.equal(await p.evaluate(()=>window.releaseFixture.calls.length),0,'nothing happens before Confirm');
 await p.evaluate(()=>{window.releaseFixture.failNext='STALE_QUOTE';});
 await p.getByRole('button',{name:/^Confirm/}).click();await p.getByText('The amount changed; check again.').waitFor();
 await p.getByRole('button',{name:'Release player'}).click();await p.getByRole('button',{name:/^Confirm/}).click();
 await p.getByText('Released: Player A · severance US$3,600,000').waitFor();
 assert.deepEqual(await p.evaluate(()=>window.releaseFixture.calls.map(c=>[c.p_contract,c.p_severance])),[['c1',360000000],['c1',360000000]]);
 assert.equal(await p.evaluate(()=>window.changes),1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360);
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());await f.goto(url+'?lang=fr');
 await f.evaluate(()=>{window.releaseFixture.allowed=false;});await f.getByRole('button',{name:'Libérer le joueur'}).click();
 await f.getByText('Impossible pendant un match.').waitFor();assert.equal(await f.getByRole('button',{name:/^Confirmer/}).count(),0);
 assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth)<=360);
 console.log('Release browser fixture passed');
}finally{await browser?.close();server.kill();}
