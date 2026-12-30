// Step 138: the team's sponsor page says where its wins come from and what each offer still needs; EN and FR; no overflow.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4231,url=`http://127.0.0.1:${port}/tests/sponsorships-fixture.html`,shots=process.env.ENDZONE_SHOTS;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const open=async(query,button,width=360)=>{const p=await browser.newPage({viewport:{width,height:1100},deviceScaleFactor:shots?2:1});await p.route('https://**/*',r=>r.abort());await p.goto(url+query);await p.getByRole('button',{name:button,exact:true}).click();return p;};
 for(const width of [320,360]){
  const p=await open('?match',"Sponsorships",width);
  await p.getByText('Reputation: 53 · Wins: 3 (3 against computer teams, 0 against coaches)').waitFor();
  assert.equal(await p.getByRole('button',{name:'Review offer'}).count(),2,'Ironfield and Gridline are open');
  await p.getByText('Still needed: 7 reputation and 1 win',{exact:true}).waitFor();
  await p.getByText('Still needed: 17 reputation and 5 wins',{exact:true}).waitFor();
  assert.equal(await p.locator('.sponsor-missing').count(),2);
  assert.equal(await p.locator('article .sponsor-focus').count(),4);await p.getByText('Passing and catching. Best for quarterbacks, receivers and tight ends.',{exact:true}).waitFor();
  await p.getByText('Wins against computer teams and other coaches both count.',{exact:false}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width,'no horizontal scroll at '+width);
  if(shots&&width===360)await p.screenshot({path:shots+'/sponsors-en.png'});
  await p.close();
 }
 const s=await open('?signed','Sponsorships');await s.getByText('Wins during the contract: 1/2',{exact:false}).waitFor();
 assert.equal(await s.getByText('Your current contract has to end first.').count(),2);
 const f=await open('?lang=fr','Commandites');await f.getByText('Protection : résistance, donc moins de blessures. Pour tous les postes.',{exact:true}).waitFor();await f.getByText('Il manque encore : 7 de réputation et 1 victoire',{exact:true}).waitFor();
 await f.getByText('Victoires: 3 (3 contre l’ordinateur, 0 contre des entraîneurs)',{exact:false}).waitFor();
 console.log('Sponsorships browser fixture passed');
}finally{await browser?.close();server.kill();}
