// Step 135: badges on the menu and panels say what is running or waiting; practice names who came; computer players show
// their stats and take a training focus.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4199,url=`http://127.0.0.1:${port}/tests/activity-badges-fixture.html`,shots=process.env.ENDZONE_SHOTS;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const open=async(query,width=390)=>{const p=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:shots?2:1,timezoneId:'America/Toronto'});p.setDefaultTimeout(8000);p.on('pageerror',e=>{throw e;});await p.route('https://**/*',r=>r.abort());await p.goto(url+query);await p.getByRole('navigation').waitFor();return p;};
 const fits=async(p,at)=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(w[0]<=w[1],`${at}: ${w}`);if(shots)await p.screenshot({path:`${shots}/activity-${at}.png`,fullPage:true});};
 const menu=(p,name)=>p.getByRole('navigation').getByRole('button',{name});
 for(const [lang,width] of [['en',1280],['en',390],['fr',320]]){
  const fr=lang==='fr',p=await open(`?lang=${lang}`,width);
  // One game + two challenges on Competition; the league season alone would be a dot.
  await menu(p,fr?/^Compétition ?\(3 à faire\)$/:/^Competition ?\(3 waiting for you\)$/).waitFor();
  assert.equal(await p.locator('.career-navigation .activity-badge').count(),4);
  await p.locator('.going-on').getByRole('button').nth(5).waitFor();assert.equal(await p.locator('.going-on button').count(),6,'the inbox is right below, not in the list');await fits(p,`overview-${lang}-${width}`);
  await p.locator('.going-on').getByRole('button',{name:/ZoneBowl/}).click();
  const flag=p.locator('.activity-panel',{has:p.locator('.zonebowl')}).locator('.activity-flag');await flag.waitFor();
  assert.equal(await flag.innerText(),fr?'Saison en cours · Semaine 3 sur 7 : votre match est prêt':'Season on · Week 3 of 7: your game is ready');
  await fits(p,`competition-${lang}-${width}`);
  // Practice by name
  await menu(p,fr?/^Entra/:/^Coaching/).click();await p.locator('.team-practice>summary').click();
  const now=p.locator('.practice-who',{hasText:fr?'Qui est là':'Who is there'});await now.locator('summary').click();await now.getByText(/Sam Lee \(WR\), .*Arlo Vance \(QB\)/).waitFor();
  assert.match(await now.locator('summary').innerText(),fr?/Qui est là\? \d+\/\d+/:/Who is there\? \d+\/\d+/);await p.getByText(fr?/\+40 XP chacun/:/\+40 XP each/).waitFor();await fits(p,`practice-${lang}-${width}`);
  // Step 136: talk to those who missed practice; one talk each
  const talks=p.locator('.practice-talks');assert.equal(await talks.locator('li').count(),3);
  await talks.locator('li').nth(0).getByRole('button',{name:fr?/Être compréhensif/:/Be supportive/}).click();await talks.locator('li').nth(0).getByText(fr?'Il a bien compris · professionnalisme +3 · moral +2':'He took it to heart · professionalism +3 · morale +2').waitFor();
  assert.equal(await talks.locator('li').nth(0).getByRole('button').count(),0);
  await talks.locator('li').nth(1).getByRole('button',{name:fr?/Être strict/:/Be strict/}).click();await talks.locator('li').nth(1).getByText(fr?/moral −4/:/morale −4/).waitFor();
  if(shots)await talks.screenshot({path:`${shots}/close-talks-${lang}-${width}.png`});await fits(p,`talks-${lang}-${width}`);
  // Player card
  await menu(p,fr?/^Effectif/:/^Squad/).click();await p.getByRole('button',{name:fr?'Voir mes joueurs':'View my players'}).click();
  await p.getByRole('button',{name:fr?/^Stats et entraînement/:/^Stats & training/}).first().click();
  // Step 142: what training does, how far away it is, and who improved
  const how=p.locator('.roster-training details');await how.locator('summary').click();await how.getByText(fr?/40 XP par entraînement/:/40 XP for each team practice/).waitFor();if(shots)await p.locator('.roster-training').screenshot({path:`${shots}/training-how-${lang}-${width}.png`});await how.locator('summary').click();
  assert.equal(await p.locator('.training-news').count(),0,'nothing new on a first visit');
  assert.match(await p.locator('.next-point').first().innerText(),fr?/^Environ \d+ victoires avant \+1 partout$/:/^About \d+ wins until \+1 in everything$/);
  await p.evaluate(()=>window.improve(1));await p.getByRole('button',{name:fr?'Actualiser':'Refresh',exact:true}).first().click();
  const news=p.locator('.training-news');await news.getByText(/Arlo Vance ?: 66 → 67 \(\+4 /).waitFor();await fits(p,`training-${lang}-${width}`);
  await news.getByRole('button',{name:fr?'Compris':'Got it'}).click();await news.waitFor({state:'detached'});await p.getByRole('button',{name:fr?'Actualiser':'Refresh',exact:true}).first().click();await p.waitForTimeout(300);assert.equal(await news.count(),0,'read once');
  const card=p.locator('.player-card');assert.equal(await card.locator('progress').count(),7);await card.getByText(fr?/Passes : 29\/48/:/Passing: 29\/48, 1,312 yd, 4 TD, 1 INT/).waitFor();
  await card.getByRole('combobox',{name:fr?/À travailler :/:/Training focus/}).selectOption('skill');await p.getByText(fr?'Entraînement enregistré.':'Training saved.').waitFor();await p.locator('.next-point').getByText(fr?/avant \+4 en technique/:/until \+4 skill/).first().waitFor();await card.getByText(fr?/\+4 en technique/:/\+4 skill with his next rating point/).waitFor();
  // Step 136: attitude
  await card.getByText(fr?/environ 26 % du temps/:/about 26% of the time/).waitFor();await card.getByRole('combobox',{name:fr?/Attitude à travailler/:/Attitude focus/}).selectOption('professionalism');
  await p.getByText(fr?'Travail sur l’attitude enregistré.':'Attitude work saved.').waitFor();await card.getByText(fr?/\+2 par entraînement/:/\+2 for each practice he comes to/).waitFor();
  if(shots)await card.screenshot({path:`${shots}/close-card-${lang}-${width}.png`});await fits(p,`card-${lang}-${width}`);await p.close();
 }
 // Everyone at once; a running match says why it cannot be saved.
 const all=await open('');await menu(all,/^Squad/).click();await all.getByRole('button',{name:'View my players'}).click();
 await all.evaluate(()=>{window.locked=true;});await all.getByRole('button',{name:/recommended focus for everyone/}).click();await all.getByText(/A match is in progress/).waitFor();
 await all.evaluate(()=>{window.locked=false;});await all.getByRole('button',{name:/recommended focus for everyone/}).click();await all.getByText('Everyone is on the recommended focus.').waitFor();
 // A press in a panel refreshes the badges soon after.
 await all.evaluate(()=>window.setActivity([]));await menu(all,/^Competition/).click();await all.locator('.career-navigation .activity-badge').first().waitFor({state:'detached'});assert.equal(await all.locator('.activity-flag').count(),0);
 await all.evaluate(()=>window.setActivity([{section:'computer',state:'action',code:'cpu-match',n:1,slot:null,at:null}]));await all.getByRole('button',{name:'Play a computer team'}).click();await all.locator('.activity-flag',{hasText:'You have an open match'}).waitFor();await all.close();
 // Before the database step the season still shows; with nothing going on there is nothing.
 const was=await open('?db=old');await menu(was,/^Competition ?\(1 waiting for you\)$/).waitFor();await menu(was,/^Squad/).click();await was.getByRole('button',{name:'View my players'}).click();assert.equal(await was.getByRole('button',{name:/^Stats & training/}).count(),0);await was.close();
 const quiet=await open('?quiet=1');await quiet.waitForTimeout(400);assert.equal(await quiet.locator('.activity-badge,.activity-flag,.going-on').count(),0);await quiet.close();
 // Athletes: only the chosen athlete's items; the other one is marked in the list.
 const at=await open('?role=athlete');await menu(at,/^Development ?\(1 waiting for you\)$/).waitFor();assert.equal(await menu(at,/^Contracts.*waiting/).count(),0);
 await at.locator('#career-athlete').selectOption('2');await menu(at,/^Equipment & sponsors ?\(1 waiting for you\)$/).waitFor();await at.locator('.going-on').getByText('1 contract offer to answer').waitFor();await fits(at,'athlete-en');await at.close();
 console.log('Activity badges browser fixture passed');
}finally{await browser?.close();server.kill();}
