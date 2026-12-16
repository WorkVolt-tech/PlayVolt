import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url='https://playvolt-endzone-preview.pages.dev';
const browser=await chromium.launch({headless:true});
const a=await browser.newContext({locale:'en-CA',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const b=await browser.newContext({locale:'en-CA',viewport:{width:1280,height:800}});
const home=await a.newPage(),away=await b.newPage();
let created=false;
async function open(page){await page.goto(url);await page.getByRole('button',{name:'Online exhibition',exact:true}).click();}
try{
 await Promise.all([open(home),open(away)]);
 await home.getByLabel('Nickname').fill('Browser Home');await away.getByLabel('Nickname').fill('Browser Away');
 await home.getByRole('button',{name:'Create room',exact:true}).click();created=true;
 const codeInput=home.locator('.online-lobby input');await codeInput.waitFor();const code=await codeInput.inputValue();assert.match(code,/^\d{6}$/);
 await away.getByLabel('Room code').fill(code);await away.getByRole('button',{name:'Join room',exact:true}).click();
 await home.getByRole('button',{name:'Inside run',exact:true}).click();await away.getByRole('button',{name:'Zone',exact:true}).click();
 const ready=p=>p.getByRole('button',{name:'Ready for next play',exact:true});
 await Promise.all([ready(home).waitFor({timeout:35000}),ready(away).waitFor({timeout:35000})]);
 await Promise.all([home.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Ready for next play')?.disabled),away.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Ready for next play')?.disabled)]);
 assert.equal(await home.locator('.practice-score').innerText(),await away.locator('.practice-score').innerText());
 await home.reload();await home.getByRole('button',{name:'Online exhibition',exact:true}).click();
 await ready(home).waitFor({timeout:35000});await ready(home).click();await ready(away).click();
 await home.locator('.online-game .practice-status').first().getByText(/Play 2/).waitFor({timeout:10000});
 console.log('Live Chromium mobile and desktop contexts: room join, replay, score sync, refresh and next play passed.');
}finally{
 if(created){try{home.once('dialog',d=>d.accept());await home.getByRole('button',{name:'Leave room',exact:true}).click({timeout:5000});await home.getByRole('button',{name:'Online exhibition',exact:true}).waitFor({timeout:8000});}catch{console.error('Browser QA room cleanup not confirmed; temporary room expires automatically.');}}
 await browser.close();
}
