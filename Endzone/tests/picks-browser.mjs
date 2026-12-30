// Step 140: every attribute, skill, specialty, evolution path and trait says what it does; permanent picks and points on
// something without effect yet are read back first; English and French; no sideways scrolling on a phone.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4191,url=`http://127.0.0.1:${port}/tests/picks-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2}),shots=process.env.ENDZONE_SHOTS;
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.route('https://**/*',r=>r.abort());
 const calls=()=>p.evaluate(()=>window.calls),fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling');
 const shot=async(id,name)=>{if(shots)await p.locator(id).screenshot({path:shots+'/'+name+'.png'});};
 await p.goto(url);const coach=p.locator('#coach'),ath=p.locator('#athlete');
 // Coach: working attribute spends at once; one without effect asks first.
 await coach.getByText('Players take your talks, warnings and benchings better.').waitFor();
 assert.equal(await coach.locator('.coach-item').count(),await coach.locator('.coach-item .skill-effect').count());
 await shot('#coach','coach-attributes');await fits();
 await coach.getByRole('button',{name:'Finance +1'}).click();await coach.getByRole('alertdialog').getByText(/No effect in the game yet/).waitFor();assert.equal((await calls()).length,0);
 await coach.getByRole('button',{name:'Cancel'}).click();assert.equal(await coach.getByRole('alertdialog').count(),0);
 await coach.getByRole('button',{name:'Leadership +1'}).click();await p.waitForFunction(()=>window.calls.length===1);
 await coach.getByRole('button',{name:'Specialty',exact:true}).click();await coach.getByText(/A title only for now/).waitFor();
 await coach.locator('.coach-item',{hasText:'Mentor'}).getByRole('button').click();const box=coach.getByRole('alertdialog');await box.getByText('This choice is final: you cannot change it later.').waitFor();
 await shot('#coach','coach-specialty');await fits();assert.equal((await calls()).length,1);
 await box.getByRole('button',{name:'Choose for good'}).click();await p.waitForFunction(()=>window.calls.length===2);assert.equal((await calls())[1][1].p_target,'mentor');
 // Created player: a linebacker.
 await ath.getByRole('button',{name:'Development'}).click();await ath.getByText('Picks a better angle: runs to where the ball carrier will be, not where he is.').waitFor();
 assert.equal(await ath.locator('.coach-item .skill-effect').count(),11);await shot('#athlete','player-attributes');await fits();
 await ath.getByRole('button',{name:'Skills',exact:true}).click();await ath.getByText('+2.5% per rank to make each tackle.').waitFor();
 assert.equal(await ath.locator('.coach-item').count(),await ath.locator('.coach-item .skill-effect').count());await shot('#athlete','player-skills');await fits();
 await ath.getByRole('button',{name:'Evolution',exact:true}).click();await ath.getByText('One path per player, chosen at level 15 and final. It moves up at levels 35 and 60.').waitFor();
 await ath.getByRole('button',{name:'Evolve'}).nth(1).click();await ath.getByRole('alertdialog').getByText('+2 per stage in matches: calm (fewer penalties) and tackling and coverage.').waitFor();await shot('#athlete','player-evolution');await fits();
 assert.equal((await calls()).length,2);await ath.getByRole('button',{name:'Choose for good'}).click();await p.waitForFunction(()=>window.calls.length===3);assert.equal((await calls())[2][1].p_path,1);
 await ath.getByRole('button',{name:'Training',exact:true}).click();await ath.getByText('Choose a permanent trait').click();await ath.getByText(/A handicap: 25% more injuries/).waitFor();
 await ath.getByRole('button',{name:'Choose Late Bloomer'}).click();await ath.getByRole('alertdialog').getByText(/This choice is final/).waitFor();await shot('#athlete','player-trait');await fits();
 assert.equal((await calls()).length,3);await ath.getByRole('button',{name:'Cancel'}).click();
 // French, a quarterback.
 await p.goto(url+'?lang=fr&pos=QB');await p.locator('#coach').getByText(/Aucun effet dans le jeu pour l’instant/).first().waitFor();
 await p.locator('#athlete').getByRole('button',{name:'Développement'}).click();await p.locator('#athlete').getByText(/Ne change pas encore ses passes/).waitFor();await fits();
 assert.deepEqual(errors,[]);console.log('Picks browser fixture passed');
}finally{await browser?.close();server.kill();}
