// Step 97: the route overlay in a real Practice game, on the Phaser and SVG fields. Off by default; the Routes
// button turns it on; paths appear while a play runs and clear when the teams walk back to the huddle; the choice
// survives a reload; the header buttons still fit a 360 px phone.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4193,base=`http://127.0.0.1:${port}/tests/continuity-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
// How many routes the field draws now (SVG: its group; Phaser: the hidden probe mirrors the scene).
const drawn=page=>page.evaluate(()=>{const g=document.querySelector('.endzone-routes,.endzone-field-probe[data-routes]');return g?Number(g.getAttribute('data-routes')):0;});
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 for(const renderer of ['phaser','svg']){
  const context=await browser.newContext({viewport:{width:360,height:740},deviceScaleFactor:2});
  const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());await p.goto(`${base}?renderer=${renderer}`);
  await p.locator('[data-athlete]').first().waitFor();
  const button=p.getByRole('button',{name:'Routes',exact:true});
  assert.equal(await button.getAttribute('aria-pressed'),'false','overlay off by default');
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.practice-heading button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=window.innerWidth&&r.height<60;})),'header buttons fit on one line at 360 px');
  await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
  assert.equal(await drawn(p),0,'nothing to draw before the snap');
  await p.getByRole('button',{name:'Run play',exact:true}).click();
  let most=0;for(let i=0;i<40&&most===0;i++){await p.waitForTimeout(100);most=await drawn(p);}
  assert.ok(most>=3,`${renderer}: ${most} routes drawn during the play`);
  if(renderer==='phaser')assert.ok(await p.evaluate(()=>window.__endzoneField.scene.scenes[0].routeLayer.commandBuffer.length>0),'Phaser draws the routes');
  // After the whistle the teams walk back to the huddle and the overlay clears.
  let cleared=false;for(let i=0;i<150&&!cleared;i++){await p.waitForTimeout(100);cleared=await drawn(p)===0&&most>0;}
  assert.ok(cleared,`${renderer}: routes still drawn after the play`);
  await p.reload();await p.locator('[data-athlete]').first().waitFor();
  assert.equal(await p.getByRole('button',{name:'Routes',exact:true}).getAttribute('aria-pressed'),'true','choice remembered on this device');
  assert.deepEqual(errors,[]);
  console.log(`${renderer}: up to ${most} routes during the play, cleared for the huddle, remembered after reload`);
  await context.close();
 }
 // Tablet (P03 "validate on mobile, tablet and PC"): field fully on screen, header controls visible, overlay drawn.
 for(const size of [{width:820,height:1180},{width:1180,height:820}]){
  const p=await browser.newPage({viewport:size,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.route('https://**/*',r=>r.abort());await p.goto(`${base}?renderer=phaser`);await p.locator('[data-athlete]').first().waitFor();
  await p.evaluate(()=>localStorage.setItem('endzone.routes','on'));await p.reload();await p.locator('[data-athlete]').first().waitFor();
  // Measured before anything is pressed: on a landscape tablet the play picker and Run play sit below the fold
  // (known defect, docs/TASKS.md), so pressing Run play scrolls the page.
  const fit=await p.evaluate(()=>{const f=document.querySelector('.endzone-field').getBoundingClientRect();const buttons=[...document.querySelectorAll('.practice-heading button')].map(b=>b.getBoundingClientRect());
   return {field:f.left>=0&&f.right<=innerWidth&&f.top>=0&&f.bottom<=innerHeight&&f.height>=250,buttons:buttons.every(b=>b.right<=innerWidth&&b.bottom<=innerHeight&&b.height>=30)};});
  assert.ok(fit.field,`${size.width}x${size.height}: field not fully on screen`);assert.ok(fit.buttons,`${size.width}x${size.height}: header controls cut off`);
  await p.getByRole('button',{name:'Run play',exact:true}).click();
  let n=0;for(let i=0;i<40&&n<3;i++){await p.waitForTimeout(100);n=await drawn(p);}
  assert.ok(n>=3,`${size.width}x${size.height}: ${n} routes`);
  if(process.env.ENDZONE_SHOTS)await p.screenshot({path:`${process.env.ENDZONE_SHOTS}/routes-tablet-${size.width}x${size.height}.png`});
  console.log(`tablet ${size.width}x${size.height}: field and controls on screen, ${n} routes drawn`);await p.close();
 }
 console.log('Routes browser fixture passed');
}finally{await browser?.close();server.kill();}
