// Step 100 (AGENTS §9/§9a): the Career game screen fits the screen at every size and orientation, like the Online
// screen in Step 99 (same layout rules), while choosing a play, with Manage players open, during the replay, and in
// French with CI's font. Two coaches play a real registered match on the in-memory room server (tests/local-room:
// the Worker's gateway and registered match object, with stand-ins for Supabase sign-in and the Career database
// bridge). Checked: the page is one screen tall and no wider, the field is fully on screen, the Select button is on
// screen (the playbook scrolls inside its panel), and the Routes/Full field buttons are on screen.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startLocalRooms} from './local-room/start.mjs';
const rooms=await startLocalRooms(4182,{host:'https://playvolt-endzone-room-preview.ancmarx.workers.dev'});
const sizes=[[320,568],[360,740],[390,844],[820,1180],[667,375],[844,390],[1024,768],[1180,820],[1280,800],[1366,768],[1920,1080]];
let browser,matchNumber=0;
async function page(coach,match,{width=390,height=844,lang='en',font}={}){
 const context=await browser.newContext({viewport:{width,height}});const p=await context.newPage();p.setDefaultTimeout(15000);
 await p.addInitScript(()=>{try{localStorage.setItem('endzone-career-autoplay','off');}catch{}}); // Step 125: measured at leisure
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.errors=errors;
 await p.route(url=>!url.href.startsWith(rooms.host+'/')&&url.protocol==='https:',r=>r.abort());await rooms.connect(p);
 await p.goto(`${rooms.base}tests/career-match-fixture.html?coach=${coach}&match=${match}&lang=${lang}`);
 if(font)await p.addStyleTag({content:`*{font-family:"${font}" !important}`});
 await p.locator('.online-game .playbook-select').waitFor();
 return p;
}
const newMatch=()=>`20000000-0000-4000-8000-${String(++matchNumber).padStart(12,'0')}`;
const measure=p=>p.evaluate(()=>{
 const r=s=>{const e=document.querySelector(s);return e?e.getBoundingClientRect():null;};
 const field=r('.online-game .endzone-field'),select=r('.online-game .playbook-select');
 const views=[...document.querySelectorAll('.online-game .field-views button')].map(b=>b.getBoundingClientRect());
 return {page:document.documentElement.scrollHeight,wide:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,
  field:field&&{top:field.top,bottom:field.bottom,left:field.left,right:field.right,h:field.height},select:select&&{top:select.top,bottom:select.bottom},
  views:views.map(v=>({top:v.top,bottom:v.bottom,right:v.right})),spill:(p=>p?p.scrollWidth-p.clientWidth:0)(document.querySelector('.online-game .online-actions'))};
});
function check(m,at,{select=true}={}){
 assert.ok(m.spill<=1,`${at}: the buttons are ${m.spill}px wider than their panel (Step 130)`);
 assert.ok(m.page<=m.vh,`${at}: page ${m.page}px tall on a ${m.vh}px screen`);
 assert.ok(m.wide<=m.vw,`${at}: page ${m.wide}px wide on a ${m.vw}px screen`);
 assert.ok(m.field&&m.field.top>=0&&m.field.bottom<=m.vh+.5&&m.field.left>=0&&m.field.right<=m.vw+.5&&m.field.h>=150,`${at}: field not fully on screen (${JSON.stringify(m.field)})`);
 if(select)assert.ok(m.select&&m.select.top>=0&&m.select.bottom<=m.vh,`${at}: Select at ${JSON.stringify(m.select)}`);
 assert.ok(m.views.length>=4&&m.views.every(v=>v.top>=0&&v.bottom<=m.vh&&v.right<=m.vw+.5),`${at}: Replay/Routes/Full field off screen (${JSON.stringify(m.views)})`);
}
async function resize(p,width,height){await p.setViewportSize({width,height});await p.waitForTimeout(250);}
try{
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const match=newMatch(),home=await page('home',match);
 // Choosing a play, at every size.
 for(const [width,height] of sizes){await resize(home,width,height);const m=await measure(home);check(m,`choosing ${width}x${height}`);
  console.log(`choosing ${width}x${height}: fits — field ${Math.round(m.field.h)}px, Select at ${Math.round(m.select.bottom)}/${m.vh}`);}
 // Manage players open (player picker and discipline actions in the same panel): the page still fits, the field
 // stays on screen and Routes/Full field stay reachable; the panel itself scrolls if it has to (§9: deliberate
 // scrolling of secondary controls is allowed, the board must stay put).
 await resize(home,390,844);await home.getByRole('button',{name:'Manage players',exact:true}).click();
 await home.getByRole('combobox').first().selectOption({index:1});
 for(const [width,height] of [[390,844],[844,390],[1180,820]]){await resize(home,width,height);check(await measure(home),`manage players ${width}x${height}`,{select:false});}
 await home.getByRole('button',{name:'Manage players',exact:true}).click();
 console.log('manage players open: fits at 390x844, 844x390, 1180x820');
 // During the replay: both coaches lock in.
 const away=await page('away',match,{width:1280,height:800});
 await resize(home,390,844);
 await home.locator('.online-game .playbook-select').click();await away.locator('.online-game .playbook-select').click();
 await home.waitForFunction(()=>!document.querySelector('.online-game .playbook-select'),null,{timeout:15000});
 for(const [width,height] of [[390,844],[844,390],[1180,820]]){await resize(home,width,height);check(await measure(home),`replay ${width}x${height}`,{select:false});}
 console.log('replay: fits at 390x844, 844x390, 1180x820');
 // The next play comes back with its playbook once the replay is over.
 await resize(home,390,844);await home.locator('.online-game .playbook-select').waitFor({timeout:30000});
 const round=await home.locator('.online-game .practice-status span').first().textContent();
 assert.match(round,/Play 2/,'second play offered after the replay');check(await measure(home),'second play 390x844');
 console.log('second play: playbook back, fits');
 // French with CI's Linux font (wider glyphs; the Step 98 French header failed by 4 px on it).
 const fr=await page('home',newMatch(),{lang:'fr',font:'DejaVu Sans'});
 for(const [width,height] of [[320,568],[360,740],[844,390],[1180,820]]){await resize(fr,width,height);check(await measure(fr),`fr ${width}x${height}`);}
 console.log('fr (DejaVu Sans): fits at 320x568, 360x740, 844x390, 1180x820');
 for(const p of [home,away,fr])assert.deepEqual(p.errors,[],'no page errors');
 console.log('Career layout browser fixture passed');
}finally{await browser?.close();rooms.stop();}
