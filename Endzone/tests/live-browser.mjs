import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url='https://playvolt-endzone-preview.pages.dev';
const browser=await chromium.launch({headless:true});
const a=await browser.newContext({locale:'en-CA',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const b=await browser.newContext({locale:'en-CA',viewport:{width:1280,height:800}});
const spectatorContext=await browser.newContext({locale:'en-CA',viewport:{width:844,height:390},isMobile:true,hasTouch:true});
const home=await a.newPage(),away=await b.newPage(),watch=await spectatorContext.newPage();
let created=false;const eventUrls=[];home.on('websocket',ws=>eventUrls.push(ws.url()));
async function open(page){await page.goto(url);await page.getByRole('button',{name:'Online exhibition',exact:true}).click();}
try{
 await Promise.all([open(home),open(away),open(watch)]);
 await home.getByLabel('Nickname').fill('Browser Home');await away.getByLabel('Nickname').fill('Browser Away');
 await home.getByRole('checkbox',{name:'Allow spectators with room code',exact:true}).check();
 await home.getByRole('button',{name:'Create room',exact:true}).click();created=true;
 const health=await (await home.request.get('https://playvolt-endzone-room-preview.ancmarx.workers.dev/health')).json();
 const codeInput=home.locator('.online-lobby input');await codeInput.waitFor();const code=await codeInput.inputValue();assert.match(code,/^\d{6}$/);
 await away.getByRole('textbox',{name:'Room code',exact:true}).fill(code);await away.getByRole('button',{name:'Join room',exact:true}).click();
 await watch.getByRole('textbox',{name:'Room code',exact:true}).fill(code);await watch.getByRole('button',{name:'Watch match',exact:true}).click();
 await watch.getByText('Coaches choosing plays',{exact:true}).waitFor();
 assert.equal(await watch.getByRole('button',{name:'Inside run',exact:true}).count(),0);
 const target=watch.locator('.watch-camera select');
 await target.selectOption({index:1});assert.notEqual(await target.inputValue(),'');
 await home.getByRole('button',{name:'Inside run',exact:true}).click();await away.getByRole('button',{name:'Zone',exact:true}).click();
 const ready=p=>p.getByRole('button',{name:'Ready for next play',exact:true});
 await Promise.all([ready(home).waitFor({timeout:35000}),ready(away).waitFor({timeout:35000})]);
 await Promise.all([home.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Ready for next play')?.disabled),away.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Ready for next play')?.disabled)]);
 assert.equal(await home.locator('.practice-score').innerText(),await away.locator('.practice-score').innerText());
 await watch.getByRole('button',{name:'Replay',exact:true}).waitFor({timeout:35000});assert.equal(await watch.getByRole('button',{name:'Ready for next play',exact:true}).count(),0);
 await watch.getByRole('button',{name:'Leave room',exact:true}).click();await watch.getByRole('button',{name:'Online exhibition',exact:true}).waitFor();
 await home.reload();await home.getByRole('button',{name:'Online exhibition',exact:true}).click();
 await ready(home).waitFor({timeout:35000});await ready(home).click();await ready(away).click();
 await home.locator('.online-game .practice-status').first().getByText(/Play 2/).waitFor({timeout:10000});
 if(health.events){assert.ok(eventUrls.some(url=>url.endsWith('/events')),'Expected event socket connection attempt');}
 console.log('Live Chromium mobile, desktop and landscape spectator contexts: room join, read-only camera, replay, score sync, refresh and next play passed.');
}finally{
 if(created){try{home.once('dialog',d=>d.accept());await home.getByRole('button',{name:'Leave room',exact:true}).click({timeout:5000});await home.getByRole('button',{name:'Online exhibition',exact:true}).waitFor({timeout:8000});}catch{console.error('Browser QA room cleanup not confirmed; temporary room expires automatically.');}}
 await browser.close();
}
