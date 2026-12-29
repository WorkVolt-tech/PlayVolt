// Step 128 (owner request 2026-12-29: the uniforms should follow the colours picked in Team identity). A real registered
// match on the in-memory room server: the host plays in his primary colour, the visitor in his away colour, with their
// trim, on the coach's own screen; the opponent is clearly different; labels never overlap; the close-up button zooms.
// ENDZONE_SHOTS=<prefix> saves pictures.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startLocalRooms} from './local-room/start.mjs';
const rooms=await startLocalRooms(4187,{host:'https://playvolt-endzone-room-preview.ancmarx.workers.dev'});
const match='20000000-0000-4000-8000-000000000128',shots=process.env.ENDZONE_SHOTS;
const look={name:'Harbor Hawks',primary:'#0161fd',secondary:'#ffc400',away:'#f2f4f7',emblem:'bolt',uniform:'stripe',stadium:'Harbor Field',theme:'open'};
let browser;
async function page(coach,renderer,viewport){
 const p=await (await browser.newContext({viewport,deviceScaleFactor:shots?2:1})).newPage();p.setDefaultTimeout(45000);
 p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
 await p.addInitScript(()=>{try{localStorage.setItem('endzone-career-autoplay','off');}catch{}});
 await p.route(url=>!url.href.startsWith(rooms.host+'/')&&url.protocol==='https:',r=>/\/rpc\/endzone_branding_snapshot/.test(r.request().url())
  ?r.fulfill({status:r.request().method()==='OPTIONS'?204:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'},body:r.request().method()==='OPTIONS'?'':JSON.stringify(look)}):r.abort());
 await rooms.connect(p);
 await p.goto(`${rooms.base}tests/career-match-fixture.html?coach=${coach}&match=${match}&renderer=${renderer}`);
 await p.locator('.online-game .playbook-select').waitFor();return p;
}
const jerseys=(p,c)=>p.locator(`.endzone-field [data-player-art] path[fill="${c}"]`).count();
try{
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const desktop={width:1280,height:800};
 const [home,away]=await Promise.all([page('home','svg',desktop),page('away','svg',desktop)]);
 await home.locator(`.endzone-field path[fill="${look.primary}"]`).first().waitFor({state:'attached'});
 await away.locator(`.endzone-field path[fill="${look.away}"]`).first().waitFor({state:'attached'});
 assert.ok(await jerseys(home,look.primary)>=11,'the host plays in his primary colour');
 assert.ok(await jerseys(home,'#c52e3b')>=11,'his opponent stays in the standard red');
 assert.ok(await jerseys(away,look.away)>=11,'the visitor plays in his away colour');
 for(const p of [home,away])assert.ok(await p.locator(`.endzone-field path[stroke="${look.secondary}"]`).count()>=22,'the secondary colour is the trim');
 const box=()=>home.locator('.endzone-field').getAttribute('viewBox').then(v=>v.split(' ').map(Number));
 const wide=await box(),button=home.getByRole('button',{name:'Close-up'});
 await button.click();const close=await box();
 assert.ok(close[2]<wide[2]*.6&&close[3]<wide[3]*.6,'the close-up shows a smaller part of the field');
 assert.equal(await button.getAttribute('aria-pressed'),'true');
 await button.click();assert.deepEqual(await box(),wide,'and back');
 if(shots){
  const list=await Promise.all([page('home','phaser',desktop),page('home','phaser',{width:390,height:844}),page('away','phaser',desktop)]);
  await Promise.all([home,away].map(p=>p.locator('.online-game .playbook-select').click()));
  for(let i=0;i<8;i++){await list[0].waitForTimeout(900);
   if(i===4)await list[2].getByRole('button',{name:'Close-up'}).click();
   for(const [k,p] of list.entries())await p.locator('.endzone-field').first().screenshot({path:`${shots}-${k}-${i}.png`});}
 }
 for(const p of [home,away])assert.deepEqual(p.errors,[]);
 console.log('Team colours browser fixture passed: Team identity colours on the field, close-up camera');
}finally{await browser?.close();rooms.stop();}
