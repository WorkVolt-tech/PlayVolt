// Step 98 (AGENTS §9 / §9a): the Practice screen fits the screen at every size and orientation. The page is one screen
// tall with no horizontal scroll, the field is fully visible, Run play is on screen, and the play picker either fits or
// scrolls inside its panel. Fails on Step 97, where landscape and portrait phones put Run play below the fold.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4184,base=`http://127.0.0.1:${port}/tests/continuity-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const sizes=[[320,568],[360,740],[390,844],[820,1180],[667,375],[844,390],[1024,768],[1180,820],[1280,800],[1366,768],[1920,1080]];
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 // French also with DejaVu Sans forced: CI's Linux font, wider than most desktop system fonts (caught a 4 px overflow).
 for(const [lang,font] of [['en',null],['fr',null],['fr','DejaVu Sans']])for(const [width,height] of sizes){
  if(lang==='fr'&&![320,360,844,1024].includes(width))continue;
  const p=await browser.newPage({viewport:{width,height}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());await p.goto(`${base}?lang=${lang}`);
  if(font)await p.addStyleTag({content:`*{font-family:"${font}" !important}`});
  await p.locator('[data-athlete]').first().waitFor();await p.waitForTimeout(300);
  const m=await p.evaluate(()=>{
   const r=e=>e.getBoundingClientRect(),field=r(document.querySelector('.endzone-field')),picks=document.querySelector('.practice-picks');
   const run=r(document.querySelector('.practice-controls .primary'));
   return {page:document.documentElement.scrollHeight,wide:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,
    field:{top:field.top,bottom:field.bottom,left:field.left,right:field.right,h:field.height},run:{top:run.top,bottom:run.bottom},
    picks:{h:picks.clientHeight,fits:picks.scrollHeight<=picks.clientHeight+1,scrolls:getComputedStyle(picks).overflowY==='auto'}};
  });
  const at=`${lang}${font?' ('+font+')':''} ${width}x${height}`;
  assert.ok(m.page<=m.vh,`${at}: page ${m.page}px tall on a ${m.vh}px screen`);
  assert.ok(m.wide<=m.vw,`${at}: page ${m.wide}px wide on a ${m.vw}px screen`);
  assert.ok(m.field.top>=0&&m.field.bottom<=m.vh&&m.field.left>=0&&m.field.right<=m.vw&&m.field.h>=150,`${at}: field not fully on screen (${JSON.stringify(m.field)})`);
  assert.ok(m.run.top>=0&&m.run.bottom<=m.vh,`${at}: Run play at ${Math.round(m.run.top)}–${Math.round(m.run.bottom)}px`);
  assert.ok(m.picks.fits||(m.picks.scrolls&&m.picks.h>=80),`${at}: play picker cut off (${JSON.stringify(m.picks)})`);
  assert.deepEqual(errors,[]);
  console.log(`${at}: fits — field ${Math.round(m.field.h)}px, Run play at ${Math.round(m.run.bottom)}/${m.vh}, picker ${m.picks.fits?'fits':'scrolls ('+m.picks.h+'px)'}`);
  await p.close();
 }
 console.log('Practice layout browser fixture passed');
}finally{await browser?.close();server.kill();}
