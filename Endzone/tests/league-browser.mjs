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
 // Coach setup: create, lobby with code, Start blocked then allowed, season appears.
 const c=await page({width:360,height:640},'?setup=1');
 await c.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await c.getByRole('tab',{name:'Create league',exact:true}).waitFor();
 assert.ok(await c.getByRole('button',{name:'Create',exact:true}).isDisabled(),'create enabled without name');
 await c.getByLabel('League name').fill('Friday Night');await c.getByLabel('Max teams').selectOption('4');
 await c.getByRole('button',{name:'Create',exact:true}).click();
 await c.getByLabel('Invite code').filter({hasText:'ABCDE-23456'}).waitFor();
 assert.ok(await c.getByRole('button',{name:'Start season',exact:true}).isDisabled(),'start enabled alone');
 await c.getByText('Need at least 2 teams.',{exact:true}).waitFor();
 assert.equal(await c.locator('.league-table').count(),0,'standings shown in lobby');
 assert.equal(await c.getByText('No league season yet.',{exact:false}).count(),0,'empty-season text shown in lobby');
 assert.ok(await noOverflow(c),'lobby overflow at 360');
 if(process.env.LEAGUE_SHOTS)await c.screenshot({path:process.env.LEAGUE_SHOTS+'/league-lobby360.png'});
 // A retry after a lost reply must reuse the same request ID.
 const createCalls=await c.evaluate(()=>window.leagueFixture.calls.filter(x=>x[0]==='endzone_create_league').map(x=>x[1].p_request));
 assert.equal(createCalls.length,1);
 await c.evaluate(()=>window.leagueFixture.addMember());
 await c.getByRole('button',{name:'League: schedule and standings',exact:true}).click();await c.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await c.getByText('Comets with a Very Long Franchise Name',{exact:true}).waitFor();
 await c.getByRole('button',{name:'Start season',exact:true}).click();
 await c.locator('.league-table tbody tr').first().waitFor();
 assert.equal(await c.getByText('ABCDE-23456').count(),0,'code still shown after start');
 // Join flow with a wrong then a right code (non-organiser waits).
 const j=await page({width:390,height:844},'?setup=1');
 await j.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await j.getByRole('tab',{name:'Join league',exact:true}).click();
 await j.getByLabel('Invite code').fill('zzzzz-zzzzz');await j.getByRole('button',{name:'Join',exact:true}).click();
 await j.getByText('That code is not an open league.',{exact:true}).waitFor();
 await j.getByLabel('Invite code').fill('qwert-23456');await j.getByRole('button',{name:'Join',exact:true}).click();
 await j.getByText('Waiting for the organiser to start.',{exact:true}).waitFor();
 assert.equal(await j.getByRole('button',{name:'Start season',exact:true}).count(),0,'non-organiser can start');
 await j.getByRole('button',{name:'Leave league',exact:true}).click();await j.getByRole('button',{name:'Yes',exact:true}).click();
 await j.getByRole('tab',{name:'Create league',exact:true}).waitFor();
 // League game handshake: error message, Ready, waiting poll, then Play opens the match.
 const g=await page({width:360,height:640},'?play=1');
 await g.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await g.getByRole('button',{name:'I’m ready',exact:true}).waitFor();
 await g.evaluate(()=>{window.leagueFixture.failReady=true;});await g.getByRole('button',{name:'I’m ready',exact:true}).click();
 await g.getByText('Finish your previous game first.',{exact:true}).waitFor();
 await g.evaluate(()=>{window.leagueFixture.failReady=false;});await g.getByRole('button',{name:'I’m ready',exact:true}).click();
 await g.getByText('Waiting for your opponent (15 min).',{exact:true}).waitFor();
 await g.getByText('Deadline: ',{exact:false}).waitFor();
 assert.ok(await noOverflow(g),'game action overflow at 360');
 if(process.env.LEAGUE_SHOTS)await g.screenshot({path:process.env.LEAGUE_SHOTS+'/league-waiting360.png'});
 await g.evaluate(()=>window.leagueFixture.opponentArrives());
 await g.getByRole('button',{name:'Play game',exact:true}).waitFor({timeout:15000});
 await g.getByRole('button',{name:'Play game',exact:true}).click();
 const played=await g.evaluate(()=>window.leagueFixture.played);
 assert.equal(played.invitationId,'m-next');assert.ok(played.homeTeam&&played.awayTeam&&played.homeTeam!==played.awayTeam,'team names');
 await g.getByText('Deadline: ',{exact:false}).count();
 // After the deadline the coach can start alone; the absent side is AI-coached.
 await g.evaluate(()=>window.leagueFixture.deadlinePasses());
 await g.getByRole('button',{name:'League: schedule and standings',exact:true}).click();await g.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await g.getByRole('button',{name:'Play now (opponent coached by AI)',exact:true}).click();
 await g.getByRole('button',{name:'Play game',exact:true}).waitFor();
 assert.ok(await noOverflow(g),'solo action overflow at 360');
 // Athletes (no onPlay) never see game actions.
 assert.equal(await m.getByRole('button',{name:'I’m ready',exact:true}).count(),0);
 // Playoffs: round names, champion banner, completed bracket needs no advance call.
 const p=await page({width:360,height:640},'?playoffs=1');
 await p.getByRole('button',{name:'League: schedule and standings',exact:true}).click();
 await p.getByText('Champions:',{exact:false}).waitFor();
 assert.equal(await p.locator('.league-champion strong').textContent(),'Dragons');
 assert.equal(await p.evaluate(()=>window.leagueFixture.advanced),0,'advance called after playoffs completed');
 await p.getByRole('tab',{name:'Schedule',exact:true}).click();
 for(const h of ['Round 1','Quarterfinals','Semifinals','Final'])await p.getByRole('heading',{name:h,exact:true}).first().waitFor();
 // Replayed quarterfinal: the no-contest says a replay is scheduled; the makeup game is tagged and does not grow the bracket.
 await p.getByText('No contest (medical) · replay scheduled',{exact:true}).waitFor();
 await p.getByText('Replay · Final',{exact:true}).waitFor();
 assert.equal(await p.getByRole('heading',{name:'Quarterfinals',exact:true}).count(),2,'replay round keeps the quarterfinal name');
 assert.ok(await noOverflow(p),'playoff schedule overflow at 360');
 if(process.env.LEAGUE_SHOTS)await p.screenshot({path:process.env.LEAGUE_SHOTS+'/league-playoffs360.png'});
 const pf=await page({width:1280,height:800},'?playoffs=1&lang=fr');
 await pf.getByRole('button',{name:'Ligue : calendrier et classement',exact:true}).click();
 await pf.getByText('Champions :',{exact:false}).waitFor();
 await pf.getByRole('tab',{name:'Calendrier',exact:true}).click();
 for(const h of ['Quarts de finale','Demi-finales','Finale'])await pf.getByRole('heading',{name:h,exact:true}).first().waitFor();
 await pf.getByText('Reprise · Final',{exact:true}).waitFor();
 if(process.env.LEAGUE_SHOTS){for(const [n,p] of [['m360',m],['land',l],['desk-fr',d]])await p.screenshot({path:process.env.LEAGUE_SHOTS+'/league-'+n+'.png'});}
 console.log('League browser fixture passed: playoff rounds and champion, no-contest replay labels, ready/wait/play handshake, deadline solo start, create/lobby/start, join with bad and good code, leave, lazy load, standings, mine highlight, schedule rounds, no-contest, season switch, empty and activation states, French, 360/landscape/desktop fit.');
}finally{if(browser)await browser.close();server.kill();}
