// Step 125 (owner report 2026-12-29: "game replays constantly every play" in Career): a play is shown once. The screen
// polls the match every 1.8 s, and every answer used to count as a new play, so the players jumped back again and again.
// A real registered match on the in-memory room server; every drawn frame is recorded and no athlete may teleport.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startLocalRooms} from './local-room/start.mjs';
const rooms=await startLocalRooms(4183,{host:'https://playvolt-endzone-room-preview.ancmarx.workers.dev'});
const match='20000000-0000-4000-8000-000000000125';
let browser;
async function page(coach){
 const p=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage();p.setDefaultTimeout(20000);
 p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
 await p.addInitScript(()=>{try{localStorage.setItem('endzone-career-autoplay','off');}catch{}});
 await p.route(url=>!url.href.startsWith(rooms.host+'/')&&url.protocol==='https:',r=>r.abort());await rooms.connect(p);
 await p.goto(`${rooms.base}tests/career-match-fixture.html?coach=${coach}&match=${match}`);
 await p.locator('.online-game .playbook-select').waitFor();return p;
}
/** Record every animation frame: the farthest any athlete is drawn from where somebody stood one frame earlier (after a
 * change of possession the same man gets a new slot name), and whether the playbook is offered. */
const record=(p,ms)=>p.evaluate(ms=>new Promise(done=>{
 let prev=null,picker=null;const jumps=[],hidden=[],t0=performance.now();
 const step=()=>{
  const now=performance.now(),pos=new Map([...document.querySelectorAll('.endzone-field [data-athlete]')].map(e=>{const m=/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(e.getAttribute('transform'));return [e.dataset.athlete,[+m[1],+m[2]]];}));
  if(prev){let far=0,was=[...prev.pos.values()];for(const [x,y] of pos.values())far=Math.max(far,Math.min(...was.map(o=>Math.hypot(x-o[0],y-o[1]))));
   if(far>2.5+15*(now-prev.now)/1000)jumps.push({at:Math.round(now-t0),yards:+far.toFixed(1)});}
  prev={pos,now};
  const shown=!!document.querySelector('.online-game .playbook-select');if(picker===true&&!shown)hidden.push(Math.round(now-t0));picker=shown;
  if(now-t0<ms)requestAnimationFrame(step);else done({jumps,hidden});
 };requestAnimationFrame(step);
}),ms);
try{
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const [home,away]=await Promise.all([page('home'),page('away')]);
 for(const play of [1,2]){
  await Promise.all([home,away].map(p=>p.locator('.online-game .playbook-select').waitFor()));
  await home.locator('.online-game .playbook-select').click();
  const seen=record(home,20000);await away.locator('.online-game .playbook-select').click();
  const r=await seen;console.log(`play ${play}: ${r.jumps.length} jumps`,JSON.stringify(r.jumps.slice(0,8)));
  assert.deepEqual(r.jumps,[],`play ${play}: athletes jumped`);
  assert.ok(r.hidden.length<=1,`play ${play}: the playbook disappeared again after the replay`);
 }
 // Step 131: the next play is called at once, while the players are still walking back; nobody flashes to the huddle and back.
 await Promise.all([home,away].map(p=>p.evaluate(()=>{window.__quick=setInterval(()=>{const b=document.querySelector('.online-game .playbook-select');if(b&&!b.disabled)b.click();},150);})));
 const quick=await record(home,40000);console.log(`quick calls: ${quick.jumps.length} jumps`,JSON.stringify(quick.jumps.slice(0,8)));
 await Promise.all([home,away].map(p=>p.evaluate(()=>clearInterval(window.__quick))));
 assert.deepEqual(quick.jumps,[],'athletes jumped when the next play was called at once');
 for(const p of [home,away])await p.waitForFunction(()=>{const b=document.querySelector('.online-game .playbook-select');return b&&!b.disabled;},null,{timeout:40000}).catch(()=>{});
 // Auto coach: off leaves the call to the coach; switched on, the game goes on by itself.
 const round=async()=>Number(/Play (\d+)/.exec(await home.locator('.online-game .practice-status span').first().textContent())[1]);
 for(const p of [home,away])await p.locator('.online-game .playbook-select').waitFor();
 const before=await round();await home.waitForTimeout(9000);assert.equal(await round(),before,'Auto coach off: nothing is called for the coach');
 for(const p of [home,away])await p.getByRole('button',{name:'Auto coach: off'}).click();
 await home.getByText(/^Snap in: \d+s$/).waitFor();
 await home.waitForFunction(n=>Number(/Play (\d+)/.exec(document.querySelector('.online-game .practice-status span').textContent)[1])>=n+2,before,{timeout:60000});
 await home.getByRole('button',{name:'Auto coach: on'}).waitFor();
 if(process.env.ENDZONE_SHOT)await home.screenshot({path:process.env.ENDZONE_SHOT});
 assert.deepEqual([...home.errors,...away.errors],[],'no page errors');
 console.log('Career replay browser fixture passed');
}finally{await browser?.close();rooms.stop();}
