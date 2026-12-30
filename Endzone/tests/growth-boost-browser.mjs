// Step 119: the Roster page shows the coach's growth bonus and each computer player's share of it.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4194,url=`http://127.0.0.1:${port}/tests/growth-boost-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 await p.route('https://**/*',r=>r.abort());
 await p.goto(url);
 await p.getByText('Your computer players’ growth: +35% for all · +30% more at 23 or younger · +10% more at 80+ (max +100%)').waitFor();
 await p.getByRole('button',{name:'View my players'}).click();
 await p.getByText('350/1840 XP to 83',{exact:true}).waitFor();await p.getByText('About 6 wins until +1 rating').waitFor();
 await p.getByText('270/1200 XP to 71',{exact:true}).waitFor();await p.getByText('About 5 wins until +1 rating').waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360,'fits at 360');
 const f=await browser.newPage({viewport:{width:360,height:740}});await f.route('https://**/*',r=>r.abort());await f.goto(url+'?lang=fr');
 await f.getByText('Croissance de vos joueurs IA : +35 % pour tous · +30 % de plus à 23 ans ou moins · +10 % de plus à 80 et plus (max +100 %)').waitFor();
 const z=await browser.newPage({viewport:{width:360,height:740}});await z.route('https://**/*',r=>r.abort());await z.goto(url+'?boost=0');
 await z.getByRole('button',{name:'View my players'}).click();await z.getByText('About 10 wins until +1 rating',{exact:true}).waitFor();
 assert.equal(await z.getByText(/computer players’ growth/).count(),0,'no line without a bonus');
 console.log('Growth boost browser fixture passed');
}finally{await browser?.close();server.kill();}
