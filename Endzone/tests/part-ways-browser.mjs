// Step 112: Ask to part ways — the coach offers a buyout with a note, the athlete counters, the coach accepts the
// counter; a second request is declined; amount limits; French; no overflow at 360 px.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4191,url=`http://127.0.0.1:${port}/tests/part-ways-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
const fits=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360,'no horizontal scroll');
const refresh=async p=>{await p.evaluate(()=>window.refreshFixture());};
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const ctx=await browser.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true});await ctx.route('https://**/*',r=>r.abort());
 const coach=await ctx.newPage(),ath=await ctx.newPage();
 await coach.goto(url+'?side=coach');await coach.evaluate(()=>localStorage.clear());await coach.reload();
 await ath.goto(url+'?side=athlete');
 assert.equal(await ath.getByRole('button',{name:'Ask to part ways'}).count(),0,'only the coach can ask');
 // Coach: amount limit, then an offer with a note.
 await coach.getByRole('button',{name:'Ask to part ways'}).click();
 const amount=coach.getByLabel(/Buyout offered/);assert.equal(await amount.inputValue(),'1800000','defaults to half');
 await amount.fill('3600001');await coach.getByText('At most the remaining guaranteed salary.').waitFor();
 assert.ok(await coach.getByRole('button',{name:/^Send/}).isDisabled());
 await amount.fill('1000000');await coach.getByLabel(/Note/).fill('Fresh start for both of us');await fits(coach);
 await coach.getByRole('button',{name:'Send · US$1,000,000'}).click();
 await coach.getByText(/^Offer sent to Player A: US\$1,000,000 — waiting for his answer\./).waitFor();
 // Athlete: sees it, counter must beat the offer, counters.
 await refresh(ath);await ath.getByText(/^Team B asks to part ways: US\$1,000,000 of US\$3,600,000 remaining\./).waitFor();
 await ath.getByText('“Fresh start for both of us”').waitFor();await fits(ath);
 await ath.getByRole('button',{name:'Counter'}).click();const ask=ath.getByLabel(/Amount asked/);
 await ask.fill('1000000');await ath.getByText('More than the coach’s offer.').waitFor();
 await ask.fill('2000000');await ath.getByRole('button',{name:'Counter · US$2,000,000'}).click();
 await ath.getByText(/^Your counter of US\$2,000,000 is waiting for the coach\./).waitFor();
 assert.equal(await ath.getByRole('button',{name:/^Accept/}).count(),0,'athlete waits after countering');
 // Coach accepts the counter.
 await refresh(coach);await coach.getByText(/^Player A asks for US\$2,000,000 \(your offer: US\$1,000,000\)\./).waitFor();
 await coach.getByRole('button',{name:'Accept · US$2,000,000'}).click();
 await coach.getByText('Parted ways: US$2,000,000 paid.').waitFor();
 assert.equal(await coach.evaluate(()=>window.changes),1,'contracts reload after acceptance');
 // A second request, declined by the athlete; a refused action explains itself.
 await coach.getByRole('button',{name:'Ask to part ways'}).click();await coach.getByLabel(/Buyout offered/).fill('0');
 await coach.getByRole('button',{name:'Send · US$0'}).click();await coach.getByRole('button',{name:'Withdraw'}).waitFor();
 await refresh(ath);await ath.getByRole('button',{name:'Accept · US$0'}).waitFor();await ath.evaluate(()=>{window.failNext='ROSTER_LOCKED';});await ath.getByRole('button',{name:'Accept · US$0'}).click();
 await ath.getByText('Not possible during a match.').waitFor();
 await ath.getByRole('button',{name:'Decline'}).click();await ath.getByText('You declined the request.').waitFor();
 await refresh(coach);await coach.getByText('Player A declined to part ways.').waitFor();
 const sent=await coach.evaluate(()=>window.calls.filter(c=>c[0]==='endzone_part_ways_offer').map(c=>[c[1].p_contract,c[1].p_amount,c[1].p_note]));
 assert.deepEqual(sent,[['c1',100000000,'Fresh start for both of us'],['c1',0,'']]);
 // French.
 const f=await ctx.newPage();await f.goto(url+'?side=coach&lang=fr');await f.getByRole('button',{name:'Proposer de se séparer'}).click();
 await f.getByLabel(/Indemnité proposée/).waitFor();await fits(f);
 console.log('Part ways browser fixture passed');
}finally{await browser?.close();server.kill();}
