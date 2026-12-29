// Step 99 (AGENTS §9/§9a): the Online game screen fits the screen at every size and orientation, while choosing a
// play, during the replay and for a spectator, in English and in French with CI's font. Two coaches play a real room
// on the in-memory room server (tests/local-room: the Worker's own code, no network). Checked: the page is one screen
// tall and no wider, the field is fully on screen, the Select button that locks the play is on screen (the playbook
// scrolls inside its panel), and the Routes/Full field buttons are on screen. Fails on Step 98.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startLocalRooms} from './local-room/start.mjs';
const rooms=await startLocalRooms(4181);
const sizes=[[320,568],[360,740],[390,844],[820,1180],[667,375],[844,390],[1024,768],[1180,820],[1280,800],[1366,768],[1920,1080]];
let browser;
async function page(width,height,font){
 const context=await browser.newContext({viewport:{width,height}});const p=await context.newPage();p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.errors=errors;
 await p.route(/^https:\/\/(?!rooms\.endzone\.test)/,r=>r.abort());await rooms.connect(p);await p.goto(rooms.base);
 if(font)await p.addStyleTag({content:`*{font-family:"${font}" !important}`});
 return p;
}
async function room({lang='en',spectators=false,font}={}){
 const home=await page(390,844,font),away=await page(1280,800);
 if(lang==='fr')await home.getByRole('button',{name:'FR',exact:true}).click();
 const t={en:{enter:'Online exhibition',name:'Nickname',watch:'Allow spectators with room code',create:'Create room'},fr:{enter:'Match en ligne',name:'Surnom',watch:'Autoriser les spectateurs avec le code',create:'Créer une salle'}}[lang];
 await home.getByRole('button',{name:t.enter,exact:true}).click();await away.getByRole('button',{name:'Online exhibition',exact:true}).click();
 await home.getByLabel(t.name).fill('Home');await away.getByLabel('Nickname').fill('Away');
 if(spectators)await home.getByRole('checkbox',{name:t.watch,exact:true}).check();
 await home.getByRole('button',{name:t.create,exact:true}).click();
 const code=await home.locator('.online-lobby input').first().inputValue();assert.match(code,/^\d{6}$/,'room code');
 await away.getByRole('textbox',{name:'Room code',exact:true}).fill(code);await away.getByRole('button',{name:'Join room',exact:true}).click();
 await home.locator('.online-game .playbook-select').waitFor();await away.locator('.online-game .playbook-select').waitFor();
 return {home,away,code};
}
const measure=p=>p.evaluate(()=>{
 const r=s=>{const e=document.querySelector(s);return e?e.getBoundingClientRect():null;};
 const field=r('.online-game .endzone-field'),select=r('.online-game .playbook-select'),views=[...document.querySelectorAll('.online-game .field-views button')].map(b=>b.getBoundingClientRect());
 return {page:document.documentElement.scrollHeight,wide:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,
  field:field&&{top:field.top,bottom:field.bottom,left:field.left,right:field.right,h:field.height},select:select&&{top:select.top,bottom:select.bottom},views:views.map(v=>({top:v.top,bottom:v.bottom,right:v.right})),spill:(p=>p?p.scrollWidth-p.clientWidth:0)(document.querySelector('.online-game .online-actions'))};
});
function check(m,at,{select=true}={}){
 assert.ok(m.spill<=1,`${at}: the buttons are ${m.spill}px wider than their panel (Step 130)`);
 assert.ok(m.page<=m.vh,`${at}: page ${m.page}px tall on a ${m.vh}px screen`);
 assert.ok(m.wide<=m.vw,`${at}: page ${m.wide}px wide on a ${m.vw}px screen`);
 assert.ok(m.field&&m.field.top>=0&&m.field.bottom<=m.vh+.5&&m.field.left>=0&&m.field.right<=m.vw+.5&&m.field.h>=150,`${at}: field not fully on screen (${JSON.stringify(m.field)})`);
 if(select)assert.ok(m.select&&m.select.top>=0&&m.select.bottom<=m.vh,`${at}: Select at ${JSON.stringify(m.select)}`);
 assert.ok(m.views.length===3&&m.views.every(v=>v.top>=0&&v.bottom<=m.vh&&v.right<=m.vw+.5),`${at}: Close-up/Routes/Full field off screen (${JSON.stringify(m.views)})`);
}
try{
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 // Choosing a play, at every size (the screen reflows on resize, like a rotated phone or a resized window).
 const {home,away}=await room({spectators:true});
 for(const [width,height] of sizes){await home.setViewportSize({width,height});await home.waitForTimeout(250);const m=await measure(home);check(m,`choosing ${width}x${height}`);
  console.log(`choosing ${width}x${height}: fits — field ${Math.round(m.field.h)}px, Select at ${Math.round(m.select.bottom)}/${m.vh}`);}
 // During the replay: both coaches lock in.
 await home.setViewportSize({width:390,height:844});
 await home.locator('.online-game .playbook-select').click();await away.locator('.online-game .playbook-select').click();
 await home.waitForFunction(()=>!document.querySelector('.online-game .playbook-select'),null,{timeout:15000});
 for(const [width,height] of [[390,844],[844,390],[1180,820]]){await home.setViewportSize({width,height});await home.waitForTimeout(250);check(await measure(home),`replay ${width}x${height}`,{select:false});}
 console.log('replay: fits at 390x844, 844x390, 1180x820');
 // A spectator (follow-player picker instead of the playbook).
 const {code}=await room({spectators:true});
 const watch=await page(390,844);await watch.getByRole('button',{name:'Online exhibition',exact:true}).click();
 await watch.getByRole('textbox',{name:'Room code',exact:true}).fill(code);await watch.getByRole('button',{name:'Watch match',exact:true}).click();
 await watch.locator('.online-game .endzone-field').waitFor();
 for(const [width,height] of [[390,844],[844,390]]){await watch.setViewportSize({width,height});await watch.waitForTimeout(250);check(await measure(watch),`spectator ${width}x${height}`,{select:false});}
 console.log('spectator: fits at 390x844 and 844x390');
 // French with DejaVu Sans (CI's font; caught a 4 px overflow on Practice in Step 98).
 const fr=await room({lang:'fr',font:'DejaVu Sans'});
 for(const [width,height] of [[320,568],[360,740],[844,390],[1024,768]]){await fr.home.setViewportSize({width,height});await fr.home.waitForTimeout(250);check(await measure(fr.home),`fr (DejaVu Sans) ${width}x${height}`);}
 console.log('fr (DejaVu Sans): fits at 320x568, 360x740, 844x390, 1024x768');
 for(const p of [home,away,watch,fr.home,fr.away])assert.deepEqual(p.errors,[],'no page errors');
 console.log('Online layout browser fixture passed');
}finally{await browser?.close();rooms.stop();}
