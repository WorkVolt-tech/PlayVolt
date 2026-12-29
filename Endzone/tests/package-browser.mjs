// Step 102: the defensive coach picks the personnel package. Practice: the Personnel menu in the Defense panel sets the
// package, shown with down and distance before and during the play. Online (in-memory room server, the Worker's own
// code): only the defensive coach gets the menu, it stays on screen with Select at phone sizes, the pick goes with his
// call, and both coaches see it once the play runs.
// Step 115: the same for the offensive coach's Formation menu (Offense panel in Practice, offense only online).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {startLocalRooms} from './local-room/start.mjs';
const port=4186,base=`http://127.0.0.1:${port}/tests/continuity-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const rooms=await startLocalRooms(4187);
const downLine=p=>p.evaluate(()=>[...document.querySelectorAll('.practice-status span')].map(s=>s.textContent).find(t=>/Down|Essai/.test(t))??'');
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 // Practice.
 const p=await browser.newPage({viewport:{width:1280,height:800}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://**/*',r=>r.abort());await p.goto(base);await p.locator('[data-athlete]').first().waitFor();
 const menu=p.locator('.practice-picks .package-picker select');
 assert.equal(await menu.count(),1,'one Personnel menu (defense panel)');
 assert.match(await downLine(p),/Base 4-3$/,'1st & 10: situational base');
 assert.equal(await menu.locator('option').first().textContent(),'Auto · Base 4-3');
 assert.deepEqual(await menu.locator('option').allTextContents(),['Auto · Base 4-3','Base 4-3','Base 3-4','Nickel','Dime'],'Step 116: Base 3-4 offered');
 await menu.selectOption('dime');
 assert.match(await downLine(p),/Dime$/,'the pick shows with down and distance');
 await p.locator('.practice-controls .primary').click();await p.waitForTimeout(400);
 assert.match(await downLine(p),/Dime$/,'during the play');
 // Step 115: Formation menu in the Offense panel; the down line shows formation then package.
 await p.waitForFunction(()=>!document.querySelector('.practice-picks fieldset:disabled'),null,{timeout:30000});
 const fmenu=p.locator('.practice-picks .formation-picker select');
 assert.equal(await fmenu.count(),1,'one Formation menu (offense panel)');
 assert.match(await fmenu.locator('option').first().textContent(),/^Auto · (Shotgun|Heavy \(2 TE\)|Spread \(4 WR\))$/);
 // Step 117: QB audibles checkbox beside the Formation menu, on by default.
 const aud=p.locator('.practice-picks .formation-picker input[type=checkbox]');
 assert.equal(await aud.isChecked(),true,'audibles on by default');await aud.uncheck();assert.equal(await aud.isChecked(),false);await aud.check();
 // He calls the play himself: the computer coach may call a trick play, which has its own formation.
 const offense=p.locator('.practice-picks fieldset').filter({has:p.locator('.formation-picker')});
 await offense.getByRole('button',{name:'Passing',exact:true}).click();await offense.getByRole('button',{name:'Short pass',exact:true}).click();await offense.locator('.playbook-select').click();
 await fmenu.selectOption('heavy');
 assert.match(await downLine(p),/· Heavy \(2 TE\) · \S/,'the formation shows with down and distance');
 await p.locator('.practice-controls .primary').click();await p.waitForTimeout(400);
 assert.match(await downLine(p),/· Heavy \(2 TE\) · /,'during the play');
 assert.equal(await p.locator('[data-athlete]').count()>0,true);
 assert.deepEqual(errors,[]);console.log('practice: Personnel and Formation menus set the package and formation, shown before and during the play');
 // Online: home is the offense on the first play, away the defense.
 const open=async(w,h)=>{const c=await browser.newContext({viewport:{width:w,height:h}});const q=await c.newPage();q.setDefaultTimeout(15000);
  await q.route(/^https:\/\/(?!rooms\.endzone\.test)/,r=>r.abort());await rooms.connect(q);await q.goto(rooms.base);return q;};
 const home=await open(1280,800),away=await open(390,844);
 for(const q of [home,away])await q.getByRole('button',{name:'Online exhibition',exact:true}).click();
 await home.getByLabel('Nickname').fill('Home');await away.getByLabel('Nickname').fill('Away');
 await home.getByRole('button',{name:'Create room',exact:true}).click();
 const code=await home.locator('.online-lobby input').first().inputValue();
 await away.getByRole('textbox',{name:'Room code',exact:true}).fill(code);await away.getByRole('button',{name:'Join room',exact:true}).click();
 await home.locator('.online-game .playbook-select').waitFor();await away.locator('.online-game .playbook-select').waitFor();
 assert.equal(await home.locator('.online-game .package-picker').count(),0,'offense: no Personnel menu');
 assert.equal(await away.locator('.online-game .formation-picker').count(),0,'defense: no Formation menu');
 assert.equal(await home.locator('.online-game .formation-picker select').count(),1,'offense: Formation menu');
 assert.equal(await home.locator('.online-game .formation-picker input[type=checkbox]').isChecked(),true,'offense: audibles on by default');
 for(const [width,height] of [[320,568],[390,844],[844,390],[667,375]]){
  await away.setViewportSize({width,height});await away.waitForTimeout(250);
  const m=await away.evaluate(()=>{const r=s=>document.querySelector(s)?.getBoundingClientRect();const pick=r('.online-game .package-picker select'),sel=r('.online-game .playbook-select');
   return {page:document.documentElement.scrollHeight,wide:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,pick:pick&&{top:pick.top,bottom:pick.bottom,right:pick.right},sel:sel&&{top:sel.top,bottom:sel.bottom}};});
  assert.ok(m.page<=m.vh&&m.wide<=m.vw,`${width}x${height}: page ${m.wide}x${m.page}`);
  assert.ok(m.sel&&m.sel.top>=0&&m.sel.bottom<=m.vh,`${width}x${height}: Select at ${JSON.stringify(m.sel)}`);
  assert.ok(m.pick&&m.pick.right<=m.vw+.5,`${width}x${height}: Personnel menu ${JSON.stringify(m.pick)}`);
 }
 for(const [width,height] of [[320,568],[390,844],[844,390]]){
  await home.setViewportSize({width,height});await home.waitForTimeout(250);
  const m=await home.evaluate(()=>{const r=s=>document.querySelector(s)?.getBoundingClientRect();const pick=r('.online-game .formation-picker select'),sel=r('.online-game .playbook-select');
   return {page:document.documentElement.scrollHeight,wide:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,pick:pick&&{right:pick.right},sel:sel&&{top:sel.top,bottom:sel.bottom}};});
  assert.ok(m.page<=m.vh&&m.wide<=m.vw,`offense ${width}x${height}: page ${m.wide}x${m.page}`);
  assert.ok(m.sel&&m.sel.top>=0&&m.sel.bottom<=m.vh,`offense ${width}x${height}: Select at ${JSON.stringify(m.sel)}`);
  assert.ok(m.pick&&m.pick.right<=m.vw+.5,`offense ${width}x${height}: Formation menu ${JSON.stringify(m.pick)}`);
 }
 await home.setViewportSize({width:1280,height:800});
 await home.locator('.online-game .formation-picker select').selectOption('spread');
 assert.match(await downLine(home),/· Spread \(4 WR\) · /,'offense sees his formation');
 assert.doesNotMatch(await downLine(away),/Spread/,'defense does not see it before the snap');
 await away.setViewportSize({width:390,height:844});
 await away.locator('.online-game .package-picker select').selectOption('nickel');
 assert.match(await downLine(away),/Nickel$/,'defense sees his pick');
 assert.match(await downLine(home),/Base 4-3$/,'offense does not see it before the snap');
 await away.locator('.online-game .playbook-select').click();
 await away.locator('.online-game .package-picker select:disabled').waitFor();
 await home.getByRole('button',{name:'Inside run',exact:true}).click(); // a core play (trick plays keep the shotgun)
 await home.locator('.online-game .playbook-select').click();
 await home.waitForFunction(()=>!document.querySelector('.online-game .playbook-select'));await home.waitForTimeout(300);
 assert.match(await downLine(home),/Nickel$/,'offense sees the package once the play runs');
 await away.waitForFunction(()=>[...document.querySelectorAll('.practice-status span')].some(s=>/Spread \(4 WR\)/.test(s.textContent??'')),null,{timeout:15000}); // defense sees the formation once his replay runs
 assert.match(await downLine(away),/Nickel$/,'defense during the play');
 console.log('online: offense-only Formation and defense-only Personnel menus fit; formation hidden until the snap; defense-only menu fits at 320x568, 390x844, 844x390, 667x375; the pick goes with the call and is revealed at the snap');
 console.log('Package browser fixture passed');
}finally{await browser?.close();server.kill();rooms.stop();}
