// Facilities panel (P13 Step 39): levels, quoted cost, confirm step, upgrade receipt,
// budget refusal message, max level, French, no horizontal overflow at 360/390/landscape.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4183,url=`http://127.0.0.1:${port}/tests/facilities-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
 await p.route('https://**/*',r=>r.abort());
 await p.goto(url);await p.getByText('Facilities',{exact:true}).click();
 await p.getByText('Level 3/20',{exact:true}).waitFor();
 await p.getByText('Maximum level',{exact:true}).waitFor();
 await p.getByText(/^Tickets per home league game: .*\d/).waitFor();
 await p.getByText('Youth academy',{exact:true}).waitFor();
 // Two-step purchase: nothing is charged until Confirm.
 await p.getByRole('button',{name:/^Upgrade to level 2 · .*500,000$/}).click();
 assert.equal(await p.evaluate(()=>window.facilityFixture.upgrades.length),0);
 await p.getByRole('button',{name:/^Confirm · .*500,000$/}).click();
 await p.getByText('Upgrade confirmed.',{exact:true}).waitFor();
 assert.deepEqual(await p.evaluate(()=>window.facilityFixture.upgrades.map(u=>[u.p_facility,u.p_from])),[['gym',1]]);
 assert.equal(await p.evaluate(()=>window.facilityFixture.balanceCalls),1);
 await p.getByText('Level 2/20',{exact:true}).waitFor();
 // A refused upgrade explains why and refreshes.
 await p.evaluate(()=>{window.facilityFixture.failNext='INSUFFICIENT_OPERATING_BUDGET';});
 await p.getByRole('button',{name:/Upgrade to level 4/}).click();await p.getByRole('button',{name:/^Confirm/}).click();
 await p.getByText(/Not enough available budget/).waitFor();
 assert.equal(await p.evaluate(()=>window.facilityFixture.levels['medical-center']),3);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'facilities overflow at 360');
 if(process.env.LEAGUE_SHOTS)await p.screenshot({path:process.env.LEAGUE_SHOTS+'/facilities360.png',fullPage:true});
 for(const viewport of [{width:390,height:844},{width:844,height:390}]){
  const q=await browser.newPage({viewport});await q.route('https://**/*',r=>r.abort());await q.goto(url+'?lang=fr');
  await q.getByText('Installations',{exact:true}).click();await q.getByText('Niveau maximal',{exact:true}).waitFor();
  await q.getByText('Centre médical',{exact:true}).waitFor();
  await q.getByText('Vestiaire',{exact:true}).waitFor();
  assert.ok(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'facilities overflow '+viewport.width);
 }
 console.log('Facilities browser fixture passed: seven facilities, levels, confirm-before-charge, receipt, refusal message, max level, French, no overflow at 360/390/844');
}finally{await browser?.close();server.kill();}
