import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const url='http://127.0.0.1:4177/tests/career-inbox-fixture.html';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4177','--strictPort'],{stdio:'ignore'});
let browser;
async function ready(){for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,150));}throw Error('Vite fixture server unavailable');}
try{
 await ready();browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const mobile=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
 const desktop=await browser.newPage({viewport:{width:1280,height:800}});
 for(const page of [mobile,desktop])await page.route('https://**/*',r=>r.abort());
 await mobile.goto(url);await mobile.getByRole('button',{name:'Career inbox (30 unread)',exact:true}).click();
 await mobile.getByText('Match result',{exact:false}).first().waitFor();
 assert.equal(await mobile.locator('li').count(),25);
 for(const t of ['Team gear offer','Sponsor bonus paid','Season schedule published'])await mobile.getByText(t,{exact:false}).first().waitFor();
 await mobile.getByText('Respond in Team sponsor equipment',{exact:false}).waitFor();
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile inbox horizontal overflow');
 await mobile.getByRole('button',{name:'Load more',exact:true}).click();await mobile.getByText('Test Athlete 29',{exact:false}).waitFor();assert.equal(await mobile.locator('li').count(),30);
 await mobile.evaluate(()=>{window.inboxFixture.failMark=true;});await mobile.getByRole('button',{name:'Mark read: Match result',exact:true}).click();await mobile.getByRole('alert').waitFor();assert.equal(await mobile.getByRole('button',{name:'Career inbox (30 unread)',exact:true}).count(),1);
 await mobile.evaluate(()=>{window.inboxFixture.failMark=false;});await mobile.getByRole('button',{name:'Mark read: Match result',exact:true}).click();await mobile.getByRole('button',{name:'Career inbox (29 unread)',exact:true}).waitFor();
 await mobile.getByRole('button',{name:'Unread',exact:true}).click();await mobile.getByText('Match participation',{exact:false}).waitFor();assert.equal(await mobile.getByRole('button',{name:'Mark read: Match result',exact:true}).count(),0);
 await mobile.getByRole('button',{name:'Mark all read',exact:true}).click();await mobile.getByText('No unread notifications.',{exact:true}).waitFor();
 await mobile.getByRole('button',{name:'All',exact:true}).click();await mobile.getByText('Match result',{exact:false}).first().waitFor();assert.equal(await mobile.getByRole('button',{name:'Mark read: Match result',exact:true}).count(),0);
 await mobile.evaluate(()=>{window.inboxFixture.missing=true;});await mobile.getByRole('button',{name:'Refresh',exact:true}).click();await mobile.getByText('Inbox requires database activation.',{exact:true}).waitFor();
 await desktop.goto(url+'?lang=fr');await desktop.getByRole('button',{name:'Boîte de réception (30 non lus)',exact:true}).click();await desktop.getByText('Résultat du match',{exact:false}).first().waitFor();await desktop.getByText('Rapport de participation',{exact:false}).first().waitFor();await desktop.getByText('Offre d’équipement de l’équipe',{exact:false}).first().waitFor();await desktop.getByText('Calendrier de saison publié',{exact:false}).first().waitFor();
 assert.ok(await desktop.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'desktop inbox horizontal overflow');
 // One column at every width: toggle, list and Load more stack vertically.
 for(const width of [390,844]){const p=await browser.newPage({viewport:{width,height:844}});await p.route('https://**/*',r=>r.abort());await p.goto(url);
  await p.getByRole('button',{name:'Career inbox (30 unread)',exact:true}).click();await p.locator('li').first().waitFor();
  const [toggle,list,more]=await Promise.all([p.getByRole('button',{name:'Career inbox (30 unread)',exact:true}).boundingBox(),p.locator('ul').boundingBox(),p.getByRole('button',{name:'Load more',exact:true}).boundingBox()]);
  assert.ok(list.y>=toggle.y+toggle.height&&more.y>=list.y+list.height,'inbox split into columns at '+width);await p.close();}
 console.log('Career inbox browser fixture passed: pagination, failed mark, single/all read, filter, history, activation fallback, French, sponsor/gear/season notices, viewport.');
}finally{if(browser)await browser.close();server.kill();}
