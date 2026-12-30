// Step 134: the roster explains playing order, games and progress; practice says who comes and when the result is there;
// team identity offers free colours and 40 emblems, and names only for a confirmed fee.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4197,url=`http://127.0.0.1:${port}/tests/club-clarity-fixture.html`,shots=process.env.ENDZONE_SHOTS;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const open=async(query,width=390)=>{const p=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:shots?2:1,timezoneId:'America/Toronto'});p.on('pageerror',e=>{throw e;});await p.route('https://**/*',r=>r.abort());await p.goto(url+query);return p;};
 const fits=async(p,at)=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(w[0]<=w[1],`${at}: ${w}`);if(shots)await p.screenshot({path:`${shots}/club-${at}.png`,fullPage:true});};
 for(const [lang,width] of [['en',390],['fr',320],['en',1280]]){
  const fr=lang==='fr',p=await open(`?view=roster&lang=${lang}`,width);await p.getByRole('button',{name:fr?'Voir mes joueurs':'View my players'}).click();
  await p.locator('.roster-position').first().waitFor();
  const text=await p.locator('.roster-table').innerText();
  for(const s of fr?['Quart-arrière (QB)','2 matchs · 81 jeux · 300 XP','300/1040 XP vers','Environ 5 victoires avant +1 de note']:['Quarterback (QB)','2 games · 81 snaps · 300 XP','1 game · 12 snaps','0 games','300/1040 XP to','About 5 wins until +1 rating'])assert.ok(text.includes(s),`${lang}: ${s}`);
  assert.equal(await p.locator('.roster-position').count(),12);assert.ok(text.indexOf('(QB)')<text.indexOf('(WR)')&&text.indexOf('(OL)')<text.indexOf('(DL)'),'offence, then defence');
  await p.locator('.roster-help summary').click();await p.getByText(fr?/le numéro 1 de chaque position joue en premier/:/number 1 at each position plays first/).waitFor();await fits(p,`roster-${lang}-${width}`);await p.close();
 }
 const before=await open('?view=roster&db=old');await before.getByRole('button',{name:'View my players'}).click();await before.getByText('0 games').first().waitFor();await before.close();
 const pr=await open('?view=practice');await pr.locator('summary').first().click();await pr.getByText(/Your 45 computer players decide for themselves whether to come; they don’t reply in advance\. Result: .*3:21/).waitFor();await pr.getByText(/36 of 45 computer players came/).waitFor();assert.equal(await pr.getByText(/0 attending/).count(),0);
 await pr.getByText('How does practice work?').click();await fits(pr,'practice-en');await pr.close();
 const pf=await open('?view=practice&lang=fr&db=old',320);await pf.locator('summary').first().click();await pf.getByText(/Vos joueurs IA décident eux-mêmes/).waitFor();await fits(pf,'practice-fr');await pf.close();
 // Identity
 const t=await open('?view=identity');await t.getByRole('button',{name:'Customize'}).click();
 assert.equal(await t.locator('.emblem-picker input').count(),40);assert.equal(await t.locator('.team-branding form input:not([type=color]):not([type=radio]),.team-branding form select').count(),0,'only colours and emblem in the free form');
 await t.getByRole('radio',{name:'Wolf'}).check();await fits(t,'identity-en');await t.getByRole('button',{name:'Save (free)'}).click();await t.getByText('Team identity saved.').waitFor();
 const call=n=>t.evaluate(n=>window.calls.filter(c=>c[0]===n).map(c=>c[1]),n);
 const save=(await call('endzone_save_branding'))[0];assert.deepEqual([save.p_emblem,save.p_name,save.p_stadium,save.p_uniform],['wolf','Volts','Volts Stadium','classic']);
 await t.getByRole('button',{name:'Change · $5,000,000'}).or(t.getByRole('button',{name:/Change · US\$5,000,000/})).click();
 const field=t.getByLabel('New name');await field.fill('Night Owls');await t.getByRole('button',{name:'Continue'}).click();assert.equal((await call('endzone_rename_franchise')).length,0,'nothing paid before the confirmation');
 await t.getByText(/Pay .*5,000,000 to become “Night Owls”\?/).waitFor();await fits(t,'identity-pay');
 await t.evaluate(()=>{window.lose=true;});await t.getByRole('button',{name:'Pay and change'}).click();await t.getByText(/you only pay once/).waitFor();await t.getByRole('button',{name:'Pay and change'}).click();await t.getByText(/New name saved/).waitFor();
 const paid=await call('endzone_rename_franchise');assert.equal(paid.length,2);assert.equal(paid[0].p_request,paid[1].p_request,'a retry is the same payment');assert.equal(paid[0].p_price,500000000);assert.deepEqual(await t.evaluate(()=>window.saved),['Night Owls','#1f3f9d']);
 const poor=await open('?view=identity&poor=1&lang=fr',320);await poor.getByRole('button',{name:'Personnaliser'}).click();await poor.getByRole('button',{name:/^Changer/}).first().click();await poor.getByRole('alert').getByText(/Il vous faut/).waitFor();await poor.getByLabel('Nouveau nom').fill('Autre Nom');assert.ok(await poor.getByRole('button',{name:'Continuer'}).isDisabled());await fits(poor,'identity-poor-fr');
 const was=await open('?view=identity&db=old');await was.getByRole('button',{name:'Customize'}).click();assert.equal(await was.locator('.emblem-picker input').count(),5,'only what the database accepts');await was.getByText('The team and stadium names can’t be changed right now.').waitFor();
 console.log('Club clarity browser fixture passed');
}finally{await browser?.close();server.kill();}
