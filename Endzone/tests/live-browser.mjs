import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url='https://playvolt-endzone-preview.pages.dev';
const browser=await chromium.launch({headless:true});
const a=await browser.newContext({locale:'en-CA',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const b=await browser.newContext({locale:'en-CA',viewport:{width:1280,height:800}});
const spectatorContext=await browser.newContext({locale:'en-CA',viewport:{width:844,height:390},isMobile:true,hasTouch:true});
const home=await a.newPage(),away=await b.newPage(),watch=await spectatorContext.newPage();
let created=false;
const events=new Map();
for(const page of [home,away,watch]){
 const stats={connections:0,notifications:0,unexpected:0};events.set(page,stats);
 page.on('websocket',ws=>{if(!ws.url().endsWith('/events'))return;stats.connections++;ws.on('framereceived',frame=>{if(frame.payload==='changed')stats.notifications++;else stats.unexpected++;});});
 page.on('pageerror',error=>console.error('Browser runtime error:',String(error.message).slice(0,200)));
 page.on('response',res=>{if(res.status()>=400&&res.url().startsWith(url+'/assets/'))console.error('Preview asset status:',res.status());});
}
async function open(page){
 for(let attempt=0;attempt<2;attempt++){
  const response=await page.goto(url,{waitUntil:'domcontentloaded'});
  const entry=page.getByRole('button',{name:'Online exhibition',exact:true});
  try{await entry.waitFor({timeout:12000});await entry.click();return;}
  catch(e){console.error('Preview startup status:',response?.status(),'attempt:',attempt+1,'root children:',await page.locator('#root').evaluate(el=>el.childElementCount).catch(()=>-1));if(attempt===1)throw e;}
 }
}
async function waitUntil(check,message){const end=Date.now()+12000;while(Date.now()<end){if(check())return;await new Promise(resolve=>setTimeout(resolve,150));}assert.ok(check(),message);}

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
 if(health.events)await waitUntil(()=>[home,away,watch].every(page=>events.get(page).connections>0),'Expected all three room event connections');
 await home.getByRole('button',{name:'Inside run',exact:true}).click();await away.getByRole('button',{name:'Zone',exact:true}).click();
 const ready=p=>p.getByRole('button',{name:'Ready for next play',exact:true});
 const accept=p=>p.getByRole('button',{name:/^Accept penalty/});
 // Wait for either a settled play or a legal coach penalty choice. The replay
 // and scoreboard assertions below remain mandatory in both branches.
 await Promise.any([ready(home),ready(away),accept(home),accept(away)].map(l=>l.waitFor({timeout:35000})));
 if(await accept(home).isVisible()||await accept(away).isVisible()){
  const deciding=await accept(home).isVisible()?home:away,other=deciding===home?away:home;
  assert.equal(await accept(other).count(),0);assert.equal(await accept(watch).count(),0);
  await accept(deciding).click();
  console.log('Browser coach penalty decision verified.');
 }
 await Promise.all([ready(home).waitFor({timeout:35000}),ready(away).waitFor({timeout:35000})]);
 await Promise.all([home.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Ready for next play')?.disabled),away.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Ready for next play')?.disabled)]);
 assert.equal(await home.locator('.practice-score').innerText(),await away.locator('.practice-score').innerText());
 await watch.getByRole('button',{name:'Replay',exact:true}).waitFor({timeout:35000});assert.equal(await watch.getByRole('button',{name:'Ready for next play',exact:true}).count(),0);
 if(health.events){await waitUntil(()=>[home,away,watch].every(page=>events.get(page).notifications>0),'Expected actual change frames on all three sockets');assert.ok([...events.values()].every(s=>s.unexpected===0),'Socket must not expose gameplay data');}
 await watch.getByRole('button',{name:'Leave room',exact:true}).click();await watch.getByRole('button',{name:'Online exhibition',exact:true}).waitFor();
 const previousConnections=events.get(home).connections;await home.reload();await home.getByRole('button',{name:'Online exhibition',exact:true}).click();
 await ready(home).waitFor({timeout:35000});await ready(home).click();await ready(away).click();
 await home.locator('.online-game .practice-status').first().getByText(/Play 2/).waitFor({timeout:10000});
 if(health.events){await waitUntil(()=>events.get(home).connections>previousConnections,'Expected fresh socket after reload');console.log('Live socket change notifications and reconnect verified on three browser contexts.');}
 console.log('Live Chromium mobile, desktop and landscape spectator contexts: room join, read-only camera, replay, score sync, refresh and next play passed.');
}finally{
 if(created){try{home.once('dialog',d=>d.accept());await home.getByRole('button',{name:'Leave room',exact:true}).click({timeout:5000});await home.getByRole('button',{name:'Online exhibition',exact:true}).waitFor({timeout:8000});}catch{console.error('Browser QA room cleanup not confirmed; temporary room expires automatically.');}}
 await browser.close();
}
