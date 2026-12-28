// Step 108: Play a computer team — 8 teams listed weakest first, Play starts a match, refusals explained, open match
// reopens, French, no overflow at 360 px.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4191,url=`http://127.0.0.1:${port}/tests/cpu-teams-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});await p.route('https://**/*',r=>r.abort());
 await p.goto(url);await p.getByRole('button',{name:'Play a computer team'}).click();
 await p.locator('.cpu-team').getByText('Desert Vipers').waitFor();
 assert.equal(await p.locator('[data-cpu-team]').count(),24);
 assert.equal(await p.locator('[data-your-tier]').innerText().then(t=>t.startsWith('Your team: tier 2/10')),true);
 assert.equal(await p.locator('[data-cpu-team="9"]').count(),0,'no computer team above tier 8');
 assert.equal(await p.locator('[data-cpu-team]').first().innerText().then(t=>t.includes('Harbor City Ironclads')&&t.includes('Beginner')),true);
 await p.evaluate(()=>{window.cpuFixture.failNext='ROSTER_LOCKED';});
 await p.locator('[data-cpu-team="8"]').first().getByRole('button',{name:'Play'}).click();await p.getByText('Your roster is in another match right now.').waitFor();
 assert.equal(await p.evaluate(()=>window.cpuFixture.matches.length),0);
 await p.locator('[data-cpu-team="3"]').first().getByRole('button',{name:'Play'}).click();
 await p.waitForFunction(()=>window.cpuFixture.matches.length===1);
 assert.deepEqual(await p.evaluate(()=>window.cpuFixture.matches[0]),{invitationId:'m-t3',homeTeam:'Team B',awayTeam:'Northgate Wolves'});
 // Step 114: the coach's recent computer games.
 await p.getByText('Recent games (2)').click();await p.getByText(/^L 13–74 vs Desert Vipers · coach \+90 XP/).waitFor();await p.getByText(/^W 31–7 vs Harbor City Ironclads · coach \+240 XP/).waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360);
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());await f.goto(url+'?lang=fr');
 await f.evaluate(()=>{window.cpuFixture.open={matchId:'m-open',teamId:'t5',team:'Bayou Storm',status:'locked'};});
 await f.getByRole('button',{name:'Jouer contre l’ordinateur'}).click();await f.getByText(/Match en cours/).waitFor();
 assert.equal(await f.getByRole('button',{name:'Jouer',exact:true}).first().isDisabled(),true,'one open match at a time');
 await f.getByRole('button',{name:'Ouvrir le match'}).click();
 assert.deepEqual(await f.evaluate(()=>window.cpuFixture.matches[0]),{invitationId:'m-open',homeTeam:'Team B',awayTeam:'Bayou Storm'});
 assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth)<=360);
 console.log('Computer teams browser fixture passed');
}finally{await browser?.close();server.kill();}
