// Step 118: the Draft room — order (champion last), the coach's pick, computer teams picking at once,
// a refused pick, round 2, then signing one drafted player over a computer player and releasing the other; French; no overflow.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4191,url=`http://127.0.0.1:${port}/tests/draft-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
 await p.route('https://**/*',r=>r.abort());
 await p.goto(url);await p.getByRole('button',{name:'Draft room'}).click();
 await p.getByText('Elite draft · you’re on the clock (#8)').waitFor();
 await p.getByText('Draft order').click();
 await p.getByText('#1 Harbor City Ironclads — Jalen Cross · WR · 80').waitFor();
 await p.getByText('#8 You — to come').waitFor();
 await p.getByText('Class odds: Rare 45 % · Epic 19 % · Legendary 4 %').waitFor();
 assert.equal(await p.getByRole('button',{name:'Draft',exact:true}).count(),17,'17 players left to pick from');
 assert.ok(await p.getByRole('button',{name:'Pass this pick'}).isVisible());
 // A refused pick explains why and drafts nobody.
 await p.evaluate(()=>{window.draftFixture.failNext='NOT_YOUR_PICK';});
 const lane=p.locator('.coach-item',{hasText:/^Noah Lane ·/});
 await lane.getByRole('button',{name:'Draft',exact:true}).click();await p.getByText('It’s not your pick.').waitFor();
 await lane.getByRole('button',{name:'Draft',exact:true}).click();await p.getByText('Drafted: Noah Lane').waitFor();
 // Computer teams made picks 9-15 at once; back on the clock at 16.
 await p.getByText('Elite draft · you’re on the clock (#16)').waitFor();
 await p.getByText('#8 You — Noah Lane · WR · 71').waitFor();
 await p.getByText(/^#15 Steel City Forge — /).waitFor();
 const picks=await p.evaluate(()=>window.draftFixture.picks);
 assert.equal(picks.length,2);assert.notEqual(picks[0].p_request,picks[1].p_request,'a refused pick is not reused');assert.equal(picks[1].p_prospect,'d10');
 await p.locator('.coach-item',{hasText:'Big Marcus Stone'}).getByRole('button',{name:'Draft',exact:true}).click();
 await p.getByText('Elite draft · complete').waitFor();
 assert.equal(await p.getByRole('button',{name:'Draft',exact:true}).count(),0,'no picking once complete');
 // Drafted players: release one, sign the other over the computer receiver (never the real athlete).
 await p.locator('.coach-item',{hasText:'Big Marcus Stone'}).getByRole('button',{name:'Release'}).click();await p.getByText('Released: Big Marcus Stone').waitFor();
 assert.equal(await p.locator('.coach-item',{hasText:'Big Marcus Stone'}).count(),0);
 await p.locator('.coach-item',{hasText:/^Noah Lane ·/}).getByRole('button',{name:'Sign'}).click();
 assert.deepEqual((await p.locator('select option').allTextContents()).slice(1),['Old Receiver · 62 · US$5,000,000']);
 await p.locator('select').selectOption('7');await p.getByText('Salary change: -US$1,100,000').waitFor();
 await p.getByRole('button',{name:'Sign Noah Lane'}).click();await p.getByText('Signed: Noah Lane replaces Old Receiver').waitFor();
 const signs=await p.evaluate(()=>window.draftFixture.signs);
 assert.deepEqual([signs[0].p_prospect,signs[0].p_slot,signs[0].p_revision],['d10',7,4]);assert.equal(await p.evaluate(()=>window.changes),1);
 await p.getByText('None yet.').waitFor();
 for(const [w,h] of [[320,568],[360,640],[390,844],[844,390]]){await p.setViewportSize({width:w,height:h});const wide=await p.evaluate(()=>document.documentElement.scrollWidth);assert.ok(wide<=w,`${w}x${h}: ${wide}px wide`);}
 const f=await browser.newPage({viewport:{width:360,height:640}});await f.route('https://**/*',r=>r.abort());await f.goto(url+'?lang=fr');
 await f.getByRole('button',{name:'Salle de repêchage'}).click();await f.getByText('Repêchage Elite · à vous de choisir (nº 8)').waitFor();
 await f.getByText('Passer ce choix').waitFor();
 assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth)<=360,'French fits at 360');
 console.log('Draft browser fixture passed');
}finally{await browser?.close();server.kill();}
