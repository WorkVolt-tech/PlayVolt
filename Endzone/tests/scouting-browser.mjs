// Step 106: the Scouting report panel — this week's players with rarity, stats and hidden growth, what decides the list,
// signing over a computer player at the same position (never a real athlete), refusal reasons, French, no overflow.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4188,url=`http://127.0.0.1:${port}/tests/scouting-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
 await p.route('https://**/*',r=>r.abort());
 await p.goto(url);await p.getByRole('button',{name:'Scouting report'}).click();
 await p.getByText('Epic',{exact:true}).waitFor();
 await p.getByText('Speed 78 · Acceleration 76 · Strength 66 · Skill 73').waitFor();
 assert.equal(await p.getByText(/^Growth: \?/).count(),3,'growth hidden for a new coach');
 await p.getByText('What decides your players').click();
 await p.getByText('Odds: Rare 15 % · Epic 2 % · Legendary coach level 20 required').waitFor();
 // Select the receiver: only the computer receiver can be replaced.
 await p.getByRole('button',{name:'Select'}).first().click();
 const options=await p.locator('select option').allTextContents();
 assert.deepEqual(options.slice(1),['Old Receiver · 62 · US$5,000,000'],'only computer players at that position');
 // Refusal explains why; nothing changes.
 await p.evaluate(()=>{window.scoutingFixture.failNext='SALARY_CAP';});
 await p.locator('select').selectOption('7');await p.getByText(/Salary change: US\$4,000,000/).waitFor();
 await p.getByRole('button',{name:'Sign Jalen Cross'}).click();await p.getByText('Over the salary cap.').waitFor();
 await p.getByRole('button',{name:'Sign Jalen Cross'}).click();await p.getByText('Signed: Jalen Cross replaces Old Receiver').waitFor();
 const signs=await p.evaluate(()=>window.scoutingFixture.signs);
 assert.equal(signs.length,2);assert.deepEqual([signs[1].p_prospect,signs[1].p_slot,signs[1].p_revision],['p1',7,4]);assert.notEqual(signs[0].p_request,signs[1].p_request,'a refused request is not reused');
 await p.getByText('Signed',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.changes),1);
 for(const [w,h] of [[360,640],[390,844],[844,390]]){await p.setViewportSize({width:w,height:h});const wide=await p.evaluate(()=>document.documentElement.scrollWidth);assert.ok(wide<=w,`${w}x${h}: ${wide}px wide`);}
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());await f.goto(url+'?lang=fr');
 await f.getByRole('button',{name:'Rapport de dépistage'}).click();await f.getByText('Épique',{exact:true}).waitFor();
 assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth)<=360,'French fits at 360');
 console.log('Scouting browser fixture passed');
}finally{await browser?.close();server.kill();}
