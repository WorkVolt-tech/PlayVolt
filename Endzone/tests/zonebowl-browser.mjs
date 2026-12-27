// Step 109: ZoneBowl season panel — start a season, play your game of the open round, standings with the top 4,
// this round's games, a refusal explained, the champion, French, no overflow at 360 px.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4192,url=`http://127.0.0.1:${port}/tests/zonebowl-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});await p.route('https://**/*',r=>r.abort());
 await p.goto(url);await p.getByRole('button',{name:'ZoneBowl season'}).click();
 await p.getByText('Your team: tier 3/10 · ZoneBowl titles: 0').waitFor();
 const sel=p.locator('.zb-league select');
 assert.equal(await sel.inputValue(),'3','suggests the league with your tier');
 assert.equal(await sel.locator('option').count(),6);
 assert.equal(await sel.locator('option[value="1"]').evaluate(o=>o.disabled),true,'a league too weak for you is greyed out');
 assert.equal(await sel.locator('option[value="6"]').innerText(),'Elite · tier 8 · rewards ×3');
 await sel.selectOption('5');
 await p.getByRole('button',{name:'Start a season'}).click();
 await p.getByText('Platinum · Week 3 of 7').waitFor();
 assert.equal(await p.evaluate(()=>window.zbFixture.calls.find(c=>c[0]==='endzone_zb_start')[1].p_league),5);
 assert.equal(await p.locator('.zb-table tbody tr').count(),8);
 assert.equal(await p.locator('.zb-table tr.zb-in').count(),4,'top 4 marked');
 assert.ok((await p.locator('.zb-table tr.zb-you').innerText()).startsWith('1'),'you in the table');
 await p.getByText('This round').click();
 await p.getByText('Riverside Mudcats vs Northgate Wolves · in progress').waitFor();
 await p.getByText('Silver Creek Stallions vs Valley Forge Minutemen · 17–14').waitFor();
 await p.evaluate(()=>{window.zbFixture.failNext='CPU_MATCH_OPEN';});
 await p.locator('[data-zb-next]').getByRole('button',{name:'Play'}).click();
 await p.getByText('Finish your open computer match first.').waitFor();
 assert.equal(await p.evaluate(()=>window.zbFixture.matches.length),0);
 await p.locator('[data-zb-next]').getByRole('button',{name:'Play'}).click();
 await p.waitForFunction(()=>window.zbFixture.matches.length===1);
 assert.deepEqual(await p.evaluate(()=>window.zbFixture.matches[0]),{invitationId:'cm-f3',homeTeam:'Team B',awayTeam:'Harbor City Ironclads'});
 assert.equal(await p.evaluate(()=>window.zbFixture.calls.filter(c=>c[0]==='endzone_zb_play').at(-1)[1].p_fixture),'f3');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360);
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());await f.goto(url+'?lang=fr');
 await f.evaluate(()=>{window.zbFixture.state='complete';});
 await f.getByRole('button',{name:'Saison ZoneBowl'}).click();
 await f.getByText('🏆 Vous avez gagné le ZoneBowl !').waitFor();
 await f.getByText('Titres ZoneBowl : 1').waitFor();
 await f.getByText(/^Champion : 2[\s\u00a0\u202f]000[\s\u00a0\u202f]000/).waitFor();
 await f.getByText('Trophées : 1 · Bagues : 1').click();
 await f.getByText(/31–24 contre Prairie Thunder/).waitFor();
 await f.getByRole('button',{name:'Nouvelle saison'}).waitFor();
 assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth)<=360);
 console.log('ZoneBowl browser fixture passed');
}finally{await browser?.close();server.kill();}
