// Squad and athlete morale panels (Step 45): summary, lowest players, long names, French,
// no horizontal overflow at 360/390/844.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4185,url=`http://127.0.0.1:${port}/tests/squad-morale-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
 await p.route('https://**/*',r=>r.abort());await p.goto(url);
 // 32 players, morale cycling 34,48,72,90,55 → average 59, 14 below 50.
 await p.getByText(/Squad morale.*59\/100 · Low/).click();
 await p.getByText('14 players with low morale (under 50)',{exact:true}).waitFor();
 assert.equal(await p.locator('.squad-morale .squad-morale-list li').count(),6);
 assert.match(await p.locator('.squad-morale .squad-morale-list li').first().textContent(),/Featherstonehaugh.*34.*Very low.*composure -3/);
 await p.getByText('74/100 · Steady',{exact:true}).waitFor();
 // Personalities: i%7==0 → hothead (slots 1,8,15,22,29 → 5), i%7==3 → leader (4,11,18,25,32 minus human slot 5 n/a → 5).
 await p.getByText('Personalities · 6 hotheads · 5 leaders',{exact:true}).click();
 const items=p.locator('.squad-personality li');
 assert.match(await items.nth(0).textContent(),/Player 10 · OL.*★ Hothead/);
 assert.match(await items.nth(1).textContent(),/Featherstonehaugh.*Hothead 42.*Undisciplined 47/);
 assert.equal(await p.locator('.squad-personality li').count(),10);
 // Earned traits (Step 47): Player 10's earned Hothead ranks him ahead of the leaders; the human athlete (slot 5) shows earned traits.
 await p.locator('.squad-personality li',{hasText:'Player 10 · OL'}).getByText('★ Hothead').waitFor();
 await p.locator('.athlete-morale').getByText('★ Resilient').waitFor();
 // Coach reputation (Step 49).
 await p.locator('.coach-reputation').getByText('Toxic',{exact:true}).waitFor();
 await p.locator('.coach-reputation').getByText(/push back against your interventions/).waitFor();
 assert.equal(await p.locator('.coach-reputation progress').count(),4);
 // Team practice (Step 52): coach summary and limit message; athlete excuse during grace, reply before start.
 await p.getByText(/Team practice · 1 upcoming/).click();
 await p.getByText(/2 on time · 1 late · 1 no-show · 24 of 30 computer players came · chemistry \+1/).waitFor();
 await p.getByRole('button',{name:'Schedule (2 h)'}).click();
 await p.getByText('At most 3 practices in any 7 days.').waitFor();
 const ath=p.locator('div.team-practice');
 await ath.getByRole('button',{name:'Send an excuse'}).click();
 await ath.getByText('Excused',{exact:true}).waitFor();
 await ath.getByRole('button',{name:'I\u2019ll attend'}).waitFor();
 const pcalls=await p.evaluate(()=>window.practiceCalls);
 assert.deepEqual(pcalls.map(c=>c[0]),['endzone_schedule_practice','endzone_practice_respond']);
 assert.equal(pcalls[1][1].p_action,'excused');
 // Post-match talks (Step 51): conduct first; a lost response is retried with the same request ID.
 await p.getByText(/After the match · 3 talks available/).click();
 const talks=p.locator('.post-match-talks li');
 assert.match(await talks.first().textContent(),/Featherstonehaugh/);
 await talks.first().getByRole('button',{name:'Discuss conduct'}).click();
 await p.getByText('Talk not confirmed. Tap the same topic to retry.').waitFor();
 await talks.first().getByRole('button',{name:'Discuss conduct'}).click();
 await p.getByText(/After the match · 2 talks available/).waitFor();
 await p.locator('.post-match-talks li',{hasText:'Featherstonehaugh'}).getByText('Discuss conduct · Pushed back').waitFor();
 const calls=await p.evaluate(()=>window.talkCalls);
 assert.equal(calls.length,2);assert.equal(calls[0].p_request,calls[1].p_request,'retry must reuse the request ID');
 // Team chemistry (Step 50).
 await p.locator('.team-chemistry').getByText('83/100 · Elite',{exact:true}).waitFor();
 await p.locator('.team-chemistry').getByText(/Match execution \+3 · core 24/).waitFor();
 // People Management tree (Step 48): labelled tree, effect lines, unlock state.
 await p.getByRole('button',{name:'Skills',exact:true}).click();
 await p.getByText('People management',{exact:true}).click();
 const item=n=>p.locator('.coach-allocation .coach-item',{hasText:n});
 await item('Authority').getByText('Warnings and reprimands land better (+3 reception per rank).').waitFor();
 assert.match(await item('Authority').textContent(),/2\/3/);
 assert.equal(await item('Mediator').getByRole('button').isDisabled(),false);
 assert.equal(await item('Mental Preparation').getByRole('button').isDisabled(),true,'needs Mediator first');
 assert.equal(await item('Culture Architect').getByRole('button').isDisabled(),true,'needs level 35');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at 360');
 if(process.env.LEAGUE_SHOTS)await p.screenshot({path:process.env.LEAGUE_SHOTS+'/squad-morale360.png',fullPage:true});
 for(const viewport of [{width:390,height:844},{width:844,height:390}]){
  const q=await browser.newPage({viewport});await q.route('https://**/*',r=>r.abort());await q.goto(url+'?lang=fr');
  await q.getByText(/Moral de l’équipe/).click();await q.getByText('À surveiller',{exact:true}).waitFor();
  await q.locator('.coach-reputation').getByText('Toxique',{exact:true}).waitFor();
  await q.locator('.team-chemistry').getByText('83/100 · Soudée',{exact:true}).waitFor();
  await q.getByText(/Entraînements · 1 à venir/).click();await q.getByRole('button',{name:'Planifier (2 h)'}).waitFor();
  await q.getByText(/Après le match · 3 discussion/).click();await q.getByRole('button',{name:'Parler de discipline'}).waitFor();
  await q.getByText(/Personnalités · 6 têtes brûlées · 5 leaders/).click();await q.getByText(/Tête brûlée 42/).first().waitFor();
  await q.getByRole('button',{name:'Compétences',exact:true}).click();await q.getByText('Gestion humaine',{exact:true}).click();await q.getByText(/Toute l’équipe commence chaque match/).waitFor();
  assert.ok(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+viewport.width);
 }
 console.log('Squad morale browser fixture passed: team practice, post-match talks (retry same ID), team chemistry, coach reputation, people-management skills, personalities, summary, lowest six, athlete morale, French, no overflow at 360/390/844');
}finally{await browser?.close();server.kill();}
