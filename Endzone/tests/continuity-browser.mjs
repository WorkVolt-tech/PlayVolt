// Continuous on-field action (presentation): through a whole play and the next snap, no athlete
// jumps between drawn frames — the reset walks them back and the snap starts where they stand.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4187,url=`http://127.0.0.1:${port}/tests/continuity-fixture.html${process.env.ENDZONE_RENDERER?'?renderer='+process.env.ENDZONE_RENDERER:''}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
const maxJump=s=>{let worst={d:0};for(let i=1;i<s.length;i++)for(const [id,[x,y]] of Object.entries(s[i].m)){const p=s[i-1].m[id];if(!p)continue;const d=Math.hypot(x-p[0],y-p[1]);if(d>worst.d)worst={d,id,i,dt:s[i].t-s[i-1].t};}return worst;};
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await p.route('https://**/*',r=>r.abort());await p.goto(url);
 await p.locator('[data-athlete]').first().waitFor();
 for(let play=1;play<=3;play++){
  await p.evaluate(()=>{window.samples.length=0;});
  await p.getByRole('button',{name:play===1?'Run play':'Next play',exact:true}).click();
  // Wait for the play to end and the reset to finish (Next play enabled again), then a little longer.
  try{await p.waitForFunction(()=>[...document.querySelectorAll('.practice-controls button')].some(b=>b.textContent==='Next play'&&!b.disabled),null,{timeout:30000});}
  catch(e){console.log('STATE',play,await p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>b.textContent+':'+b.disabled).join(' | ')));throw e;}
  if(play===1&&process.env.LEAGUE_SHOTS){await p.waitForTimeout(900);await p.screenshot({path:process.env.LEAGUE_SHOTS+'/continuity-reset.png'});}
  await p.waitForTimeout(4600);
  const s=await p.evaluate(()=>window.samples);
  assert.ok(s.length>60,'sampled frames '+s.length);
  // Jog/sprint at most ~12 yd/s; allow for a slow frame: speed × dt plus margin. A teleport is many yards.
  const w=maxJump(s);
  assert.ok(w.d<Math.max(1.6,(w.dt??16)/1000*14),`play ${play}: athlete ${w.id} jumped ${w.d?.toFixed(2)} yd in ${w.dt?.toFixed(0)} ms`);
  // At rest after the reset: the last frames are identical (everyone set in formation).
  const a=s.at(-1).m,b=s.at(-10).m;assert.deepEqual(a,b,'players still moving after the reset');
  // Owner report 2026-12-21: during the huddle the line of scrimmage and first-down line sit at the new spot (as the status says).
  const lines=await p.evaluate(()=>{const x=c=>+document.querySelector(`line[stroke="${c}"]`)?.getAttribute('x1');const st=[...document.querySelectorAll('.practice-status span')].map(e=>e.textContent).join(' ');return {los:x('#4dd9ff'),gain:x('#ffda49'),st};});
  const ball=+/(\d+)\s*yd/.exec(lines.st)[1],toGo=+/(?:To go|À franchir)\s*(\d+)/.exec(lines.st)?.[1];
  assert.ok(Math.abs(lines.los-ball)<.6,`play ${play}: line of scrimmage at ${lines.los} but the ball is at ${ball} (${lines.st})`);
  if(Number.isFinite(toGo))assert.ok(Math.abs(Math.abs(lines.gain-lines.los)-toGo)<1,`play ${play}: first-down line at ${lines.gain}, ${toGo} to go from ${lines.los}`);
 }
 console.log('Continuity browser fixture passed: 3 plays, no teleports between drawn frames, players set before each snap');
}finally{await browser?.close();server.kill();}
