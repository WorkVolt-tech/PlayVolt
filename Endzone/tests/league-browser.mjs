import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const url='http://127.0.0.1:4179/tests/league-fixture.html';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4179','--strictPort'],{stdio:'ignore'});
let browser;
async function ready(){for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,150));}throw Error('Vite fixture server unavailable');}
const noOverflow=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
async function page(viewport,q=''){const p=await browser.newPage({viewport});await p.route('https://**/*',r=>r.abort());await p.goto(url+q);return p;}
try{
 await ready();browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const m=await page({width:360,height:640});
 assert.equal(await m.evaluate(()=>window.leagueFixture.calls.length),0,'league loads only when opened');
 await m.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await m.locator('.league-table tbody tr').first().waitFor();
 assert.equal(await m.locator('.league-table tbody tr').count(),8);
 assert.equal(await m.locator('.league-table tbody tr.league-mine').count(),1);
 assert.equal(await m.locator('.league-table tbody tr').first().locator('td').nth(2).textContent(),'2-0');
 assert.equal(await m.locator('.league-table tbody tr').first().locator('td').nth(4).textContent(),'1.000');
 await m.getByText('Next game: ',{exact:false}).waitFor();
 assert.ok(await noOverflow(m),'standings overflow at 360');
 // Every standings cell stays inside the panel at 360px.
 const panel=await m.locator('.career-league').boundingBox();
 for(const box of await m.locator('.league-table th').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON())))assert.ok(box.right<=panel.x+panel.width+1,'column clipped');
 await m.getByRole('tab',{name:'Schedule',exact:true}).click();
 await m.getByRole('heading',{name:'Round 1',exact:true}).waitFor();
 assert.equal(await m.locator('.league-rounds > li').count(),7);
 await m.getByText('No contest (medical)',{exact:true}).waitFor();
 assert.ok((await m.locator('.league-rounds strong').first().textContent()).includes('–'),'final score shown');
 assert.ok(await noOverflow(m),'schedule overflow at 360');
 // Season switch requests the chosen season.
 await m.getByRole('tab',{name:'Standings',exact:true}).click();
 await m.getByLabel('Season').selectOption('s1');
 await m.waitForFunction(()=>window.leagueFixture.calls.some(c=>c[1].p_season==='s1'));
 await m.waitForFunction(()=>document.querySelector('.league-head select')?.value==='s1');
 // Empty and pre-activation states.
 await m.evaluate(()=>{window.leagueFixture.empty=true;});await m.getByRole('button',{name:'Refresh',exact:true}).click();
 await m.getByText('No league season yet.',{exact:false}).waitFor();
 await m.evaluate(()=>{window.leagueFixture.empty=false;window.leagueFixture.missing=true;});
 await m.getByRole('button',{name:'League: schedule and standings',exact:true}).click();await m.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await m.getByText('League requires database activation.',{exact:true}).waitFor();
 // Landscape phone and French desktop.
 const l=await page({width:844,height:390});
 await l.getByRole('button',{name:'League: schedule and standings',exact:true}).click();await l.locator('.league-table tbody tr').first().waitFor();
 assert.ok(await noOverflow(l),'landscape overflow');
 const d=await page({width:1280,height:800},'?lang=fr');
 await d.getByRole('button',{name:'Ligue : calendrier et classement',exact:true}).click();
 await d.getByRole('tab',{name:'Calendrier',exact:true}).click();await d.getByRole('heading',{name:'Ronde 1',exact:true}).waitFor();
 await d.getByText('Sans résultat (médical)',{exact:true}).waitFor();
 assert.ok(await noOverflow(d),'desktop overflow');
 if(process.env.LEAGUE_SHOTS){for(const [n,p] of [['m360',m],['land',l],['desk-fr',d]])await p.screenshot({path:process.env.LEAGUE_SHOTS+'/league-'+n+'.png'});}
 console.log('League browser fixture passed: lazy load, standings, mine highlight, schedule rounds, no-contest, season switch, empty and activation states, French, 360/landscape/desktop fit.');
}finally{if(browser)await browser.close();server.kill();}
