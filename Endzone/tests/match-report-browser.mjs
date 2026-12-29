// Step 133: a finished match opens a full end screen: result, score, the story, player of the match, stats and scoring.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {startLocalRooms} from './local-room/start.mjs';
const port=4196,url=`http://127.0.0.1:${port}/tests/match-report-fixture.html`,shots=process.env.ENDZONE_SHOTS;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser,rooms;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const open=async(query,width,height)=>{const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:shots?2:1});p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));await p.route('https://**/*',r=>r.abort());await p.goto(url+query);await p.locator('.match-report').waitFor({timeout:30000});await p.getByRole('dialog').getByText('Midtown Monarchs').first().waitFor();return p;};
 const seen=new Set();
 for(const [lang,side,width,height] of [['en','home',1280,800],['en','away',390,844],['fr','home',360,740],['fr','away',844,390],['en','home',320,568]]){
  const p=await open(`?lang=${lang}&side=${side}`,width,height),e=await p.evaluate(()=>window.expected),at=`${lang} ${side} ${width}`;
  const banner={en:{win:'VICTORY',loss:'DEFEAT',tie:'TIE GAME'},fr:{win:'VICTOIRE',loss:'DÉFAITE',tie:'ÉGALITÉ'}}[lang][e.result];seen.add(e.result);
  assert.equal(await p.locator('.match-report-banner').textContent(),banner,at);
  assert.deepEqual(await p.locator('.match-report-score b').allTextContents(),[String(e.score.home),String(e.score.away)],at);
  assert.ok((await p.locator('.match-report h2').textContent()).length>8&&(await p.locator('.match-report-story').textContent()).length>20,at);
  assert.equal(await p.locator('.match-report-stats tbody tr').count(),9,at);assert.ok(await p.locator('.match-report-star strong').textContent(),at);
  assert.ok(!/undefined|NaN|null/.test(await p.locator('.match-report').innerText()),at+': no broken words');
  const m=await p.evaluate(()=>({page:document.documentElement.scrollWidth,box:document.querySelector('.match-report').scrollWidth,vw:innerWidth}));
  assert.ok(m.page<=m.vw&&m.box<=m.vw,`${at}: ${JSON.stringify(m)}`);assert.deepEqual(p.errors,[],at);
  if(shots){await p.setViewportSize({width,height:3000});await p.locator('.match-report article').screenshot({path:`${shots}/report-${lang}-${side}-${width}.png`});}
  await p.close();
 }
 assert.ok(seen.has('win')&&seen.has('loss'),'both sides of one match');
 // Closing shows the field again, the report can be reopened, Continue leaves.
 const p=await open('?side=home',390,844);await p.keyboard.press('Escape');await p.locator('.match-report').waitFor({state:'detached'});
 const again=p.getByRole('button',{name:'Show match report'});assert.ok(await again.evaluate(b=>b===document.activeElement),'focus stays in reach');await again.click();
 await p.getByRole('button',{name:'See the field'}).click();await again.click();await p.getByRole('button',{name:'Continue',exact:true}).click();assert.equal(await p.evaluate(()=>window.back),1);
 const old=await open('?side=home&old=1',390,844);await old.getByText('Detailed stats aren’t available for this match.').waitFor();assert.equal(await old.locator('.match-report-stats').count(),0);
 // The real match screen: the last whistle opens the report over the field (the room's answers are marked finished after a play).
 rooms=await startLocalRooms(4198,{host:'https://playvolt-endzone-room-preview.ancmarx.workers.dev'});
 const pages=await Promise.all(['home','away'].map(async c=>{const m=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage();await m.addInitScript(()=>{try{localStorage.setItem('endzone-career-autoplay','off');}catch{}});
  await m.route(u=>!u.href.startsWith(rooms.host+'/')&&u.protocol==='https:',r=>r.abort());await rooms.connect(m);
  await m.addInitScript(()=>{const real=Response.prototype.json;Response.prototype.json=async function(){const v=await real.call(this);const s=v?.football?v:v?.state?.football?v.state:null;if(s){window.lastState=structuredClone(s);if(window.over)s.football={...s.football,phase:'finished',score:{home:14,away:7}};}return v;};});
  await m.goto(`${rooms.base}tests/career-match-fixture.html?coach=${c}&match=20000000-0000-4000-8000-000000000133`);await m.locator('.online-game .playbook-select').waitFor();return m;}));
 for(const m of pages)await m.locator('.online-game .playbook-select').click();
 await pages[0].waitForFunction(()=>window.lastState?.round>1,null,{timeout:40000});assert.equal(await pages[0].locator('.match-report').count(),0,'no report during the match');
 for(const m of pages)await m.evaluate(()=>{window.over=true;});
 await pages[0].locator('.match-report-banner').getByText('VICTORY').waitFor({timeout:60000});await pages[1].locator('.match-report-banner').getByText('DEFEAT').waitFor({timeout:60000});
 console.log('Match report browser fixture passed');
}finally{await browser?.close();rooms?.stop();server.kill();}
