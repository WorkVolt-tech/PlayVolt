// Two independent Chromium contexts, actual story runtime, intercepted transport.
 // Does not contact the preview Worker, grant rewards, or use account data.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPreviewRoom} from '../src/server/previewRoom.js';
import {createStoryPreviewRules} from '../src/server/storyPreviewRules.js';
import {createInputBudget,safePreviewEnvelope} from '../src/server/previewSecurity.js';
const code='0123456789abcdef0123456789abcdef',url='http://127.0.0.1:4173/?storyAuthority=1&room='+code;
let serial=0,checkpoint,serverError=null,accepted=0;
const room=createPreviewRoom({mode:'story',storyRules:createStoryPreviewRules({map:'road1',seed:()=>42}),token:()=>String(++serial).padStart(32,'0'),persist:v=>{checkpoint=v;}});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[],sockets=new Map(),contexts=[];
const timer=setInterval(()=>{try{room.tick();}catch(e){serverError=e;clearInterval(timer);}},1000/60);
async function client(name,mobile=false){
 const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
 contexts.push(context);
 const p=await context.newPage();
 p.on('pageerror',e=>{errors.push(name+': '+(e.stack||e.message));console.error(errors.at(-1));});
 await p.route('https://**/*',r=>r.abort());
 await p.routeWebSocket('wss://authority-test.workers.dev/story/'+code,ws=>{
  const peer={send:m=>ws.send(JSON.stringify(m))},budget=createInputBudget();
  sockets.set(name,ws);let connected=false;
  ws.onMessage(raw=>{
   try{
    const m=safePreviewEnvelope(raw);assert.ok(m,'invalid client envelope');
    if(m.type==='input'&&(!connected||!budget.accept(m,performance.now(),room.inputClock())))return;
    const ok=room.receive(peer,m);
    if(ok&&['join','resume'].includes(m.type)){connected=true;budget.reset(room.inputAck(peer));}
    if(ok&&m.type==='input'){budget.commit(m);accepted++;}
   }catch(e){serverError=e;}
  });
  ws.onClose(()=>{try{room.disconnect(peer);}catch(e){serverError=e;}});
 });
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.getByRole('heading',{name:'Cooperative story'}).waitFor({timeout:15000});
 await p.getByLabel('Nickname').fill(name);
 await p.getByLabel('Weapon',{exact:true}).selectOption(mobile?'thorn_whip':'rusty_sword');
 await p.getByLabel('Test weapon infusion',{exact:true}).selectOption(mobile?'bone':'fire');
 await p.getByLabel('Test mastery',{exact:true}).selectOption('30');
 await p.getByLabel('Test soul (Skill 1)').selectOption(mobile?'plague':'fusion_eclipse');
 await p.getByRole('button',{name:'Join private test'}).click();
 return p;
}
const until=async(fn,description)=>{const end=Date.now()+10000;while(Date.now()<end){if(serverError)throw serverError;if(fn())return;await new Promise(r=>setTimeout(r,50));}throw Error(description);};
try{
 const a=await client('Desktop'),b=await client('Mobile',true);
 await until(()=>room.phase()==='playing','room did not start');
 for(const p of [a,b])await p.getByLabel('Authoritative story combat view').waitFor({timeout:10000});
 const before=room.publicState().match.fighters[0].x;
 await a.locator('canvas').click();
 await a.keyboard.down('d');await a.waitForTimeout(500);await a.keyboard.up('d');
 await until(()=>room.publicState().match.fighters[0].x>before+8,'keyboard movement not confirmed');
 const mobileBefore=room.publicState().match.fighters[1].x;
 const btn=b.getByRole('button',{name:'Right',exact:true});
 await btn.dispatchEvent('pointerdown',{pointerId:3,pointerType:'touch',bubbles:true});
 await b.waitForTimeout(400);
 await btn.dispatchEvent('pointerup',{pointerId:3,pointerType:'touch',bubbles:true});
 await until(()=>room.publicState().match.fighters[1].x>mobileBefore+8,'touch movement not confirmed');
 await a.keyboard.press('j');await b.waitForTimeout(250);
 await a.locator('canvas').click();await a.keyboard.press('1');
 await until(()=>room.publicState().match.fighters[0].abilityFX.soulEffects.some(o=>o.visualKind==='fusion_eclipse1'),'desktop fusion effect missing');
 const skill=b.getByRole('button',{name:'Skill 1',exact:true});assert.equal(await skill.isEnabled(),true);
 await skill.dispatchEvent('pointerdown',{pointerId:8,pointerType:'touch',bubbles:true});await b.waitForTimeout(100);await skill.dispatchEvent('pointerup',{pointerId:8,pointerType:'touch',bubbles:true});
 await until(()=>room.publicState().match.fighters[1].abilityFX.soulEffects.some(o=>o.visualKind==='creature_aura_plague'),'touch creature effect missing');await b.waitForTimeout(350);
 await a.locator('canvas').click();await a.keyboard.down('j');
 await until(()=>room.publicState().match.fighters[0].abilityFX.masteryCharge?.hold>=450,'mastery charge not confirmed');
 await a.keyboard.up('j');
 await until(()=>room.publicState().match.fighters[0].visualEvents.some(e=>e.kind==='mastery'&&e.stage==='technique'),'mastery technique not confirmed');
 await b.waitForTimeout(180);
 assert.ok(accepted>0);assert.ok(checkpoint);
 for(const p of [a,b])assert.equal(await p.locator('canvas').evaluate(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return a.some((v,i)=>i%4===3&&v>0);}),true,'canvas did not paint');
 await a.screenshot({path:'browser-authority-desktop.png'});await b.screenshot({path:'browser-authority-mobile.png'});
 sockets.get('Mobile').close({code:1001,reason:'simulated outage'});
 await until(()=>room.publicState().seats[1]?.connected===false,'disconnect not observed');
 const paused=room.publicState().match.tick;await a.waitForTimeout(350);
 assert.equal(room.publicState().match.tick,paused,'simulation advanced while disconnected');
 await b.getByRole('button',{name:'Reconnect'}).click();
 await until(()=>room.publicState().seats.every(s=>s?.connected)&&room.publicState().match.tick>paused,'reconnect failed');
 assert.deepEqual(errors,[]);if(serverError)throw serverError;
 console.log('Two real browsers: desktop and touch movement, canvas rendering, disconnect and reconnect passed. Transport intercepted; no Worker test.');
}finally{clearInterval(timer);await browser.close();}
