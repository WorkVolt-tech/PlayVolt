// Wall-clock endurance: four separate browser contexts, actual game UI and
// authoritative story simulation, controlled ordered WebSocket delay. No live Worker.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPreviewRoom} from '../src/server/previewRoom.js';
import {createStoryPreviewRules} from '../src/server/storyPreviewRules.js';
const code='1234567890abcdef1234567890abcdef',url='http://127.0.0.1:4173/?storyAuthority=1&room='+code;
const wsURL='wss://authority-test.workers.dev/story/'+code;
const duration=180000,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[],clients=[],timers=new Set();
let serial=0,serverError=null,checkpoint,commits=0;
const room=createPreviewRoom({mode:'story',storyRules:createStoryPreviewRules({map:'road1',seed:()=>42}),token:()=>String(++serial).padStart(32,'0'),persist:v=>{checkpoint=v;commits++;}});
const weapons=['rusty_sword','thorn_whip','hunter_bow','ember_wand'],classes=['bastion','eternal','thralls','beam'];
const defer=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);try{fn();}catch(e){serverError=e;}},ms);timers.add(t);};
const until=async(fn,label)=>{const end=Date.now()+15000;while(Date.now()<end){if(serverError)throw serverError;if(await fn())return;await sleep(40);}throw Error(label);};
let tickTimer,lastTick=performance.now(),carry=0;
try{
 for(let i=0;i<4;i++){
  const mobile=i%2===1,context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1000,height:650},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const page=await context.newPage(),c={page,i,mobile,ack:[],ackTimes:[],gaps:[],pending:new Map(),last:0,lastTick:-1,lastWire:0,packets:0,maxWire:0};
  clients.push(c);
  page.on('pageerror',e=>errors.push('client '+i+': '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Weapon renderer failed'))errors.push(m.text());});
  await page.addInitScript(()=>{window.__enduranceFrames=[];let last=performance.now();function frame(now){const d=now-last;last=now;if(d>0)window.__enduranceFrames.push(d);requestAnimationFrame(frame);}requestAnimationFrame(frame);});
  await context.route('https://**/*',r=>r.abort());
  await context.routeWebSocket(wsURL,ws=>{
   c.socket=ws;let closed=false,outDue=0,inDue=0;
   const schedule=(fn,dir)=>{const now=performance.now(),jitter=(Math.floor(now/1000)%7===0?95:15)+i*12;const due=Math.max(now+jitter,dir==='out'?outDue:inDue);if(dir==='out')outDue=due;else inDue=due;defer(()=>{if(!closed)fn();},Math.max(0,due-now));};
   const peer={send:m=>schedule(()=>ws.send(JSON.stringify(m)),'out'),sendSerialized:wire=>{
    schedule(()=>{const m=JSON.parse(wire).state.match,now=performance.now();
     if(m&&m.tick>c.lastTick){if(c.last)c.gaps.push(now-c.last);c.last=now;c.lastTick=m.tick;c.packets++;c.maxWire=Math.max(c.maxWire,wire.length);const ack=m.fighters.find(f=>f.id===i)?.seq;for(const [seq,t] of c.pending)if(seq<=ack){c.ack.push(now-t);c.ackTimes.push({at:now,ms:now-t});c.pending.delete(seq);}}
     ws.send(wire);
    },'out');
   }};
   ws.onMessage(raw=>{const m=JSON.parse(raw);if(m.type==='input')c.pending.set(m.seq,performance.now());schedule(()=>{if(!room.receive(peer,m)&&m.type!=='input')throw Error('room rejected '+m.type);},'in');});
   ws.onClose(()=>{closed=true;c.pending.clear();room.disconnect(peer);});
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  // Install after Playwright's transport shim, on the actual socket instance.
  await page.evaluate(()=>{
   const Original=window.WebSocket;
   window.__backlogAudit={reads:0,closes:[]};
   window.WebSocket=new Proxy(Original,{construct(target,args){
    const ws=Reflect.construct(target,args);
    let owner=ws,descriptor;
    while(owner&&!descriptor){descriptor=Object.getOwnPropertyDescriptor(owner,'bufferedAmount');owner=Object.getPrototypeOf(owner);}
    const amount=descriptor?.get?()=>descriptor.get.call(ws):()=>descriptor?.value??0;
    Object.defineProperty(ws,'bufferedAmount',{configurable:true,get(){if(window.__forceSendBacklog){window.__backlogAudit.reads++;return 8192;}return amount();}});
    const close=ws.close.bind(ws);
    ws.close=(...params)=>{window.__backlogAudit.closes.push(params);return close(...params);};
    return ws;
   }});
  });
  await page.getByLabel('Nickname').fill('Endurance '+i);
  if(i===0)await page.getByLabel('Party size (first player)').selectOption('4');
  await page.getByLabel('Weapon',{exact:true}).selectOption(weapons[i]);
  await page.getByLabel('Test mastery',{exact:true}).selectOption('30');
  await page.getByLabel('Test class skill (Skill 2)').selectOption(classes[i]);
  await page.getByLabel('Defense',{exact:true}).selectOption('guard');
  await page.getByRole('button',{name:'Join private test'}).click();
  await until(()=>room.publicState().seats[i]?.connected,'seat did not join');
 }
 await until(()=>room.phase()==='playing','four-player room did not start');
 for(const c of clients){await c.page.getByLabel('Authoritative story combat view').waitFor();if(!c.mobile)await c.page.locator('canvas').click();await c.page.evaluate(()=>{window.__enduranceFrames=[];});}
 lastTick=performance.now();
 tickTimer=setInterval(()=>{try{const now=performance.now();carry+=Math.min(100,now-lastTick);lastTick=now;const n=Math.min(5,Math.floor(carry/(1000/60)));if(n){carry-=n*1000/60;room.tickBatch(n);}}catch(e){serverError=e;}},8);
 const begin=performance.now();
 // Controlled combat near the starting safe area, using original gameplay input.
 const control=async(c,k,down)=>{if(c.mobile){const b=c.page.getByRole('button',{name:k==='j'?'Attack':k==='a'?'Left':'Skill 2',exact:true});await b.dispatchEvent(down?'pointerdown':'pointerup',{pointerId:k==='j'?7:k==='a'?8:9,pointerType:'touch',bubbles:true});}else await c.page.keyboard[down?'down':'up'](k);};
 await Promise.all(clients.map(c=>control(c,'a',true)));await sleep(600);await Promise.all(clients.map(c=>control(c,'a',false)));
 let cycles=0,recoveryMs=null;
 while(performance.now()-begin<duration){
  if(serverError)throw serverError;
  assert.equal(room.phase(),'playing','encounter ended during endurance');
  await Promise.all(clients.map(c=>control(c,'j',true)));await sleep(650);
  await Promise.all(clients.map(c=>control(c,'j',false)));
  if(cycles++%5===0){await Promise.all(clients.map(c=>control(c,'2',true)));await sleep(100);await Promise.all(clients.map(c=>control(c,'2',false)));}
  await sleep(300);
  if(recoveryMs===null&&performance.now()-begin>=60000){
   const c=clients[3],started=performance.now();await c.page.evaluate(()=>{window.__forceSendBacklog=true;});
   await until(async()=>{const a=await c.page.evaluate(()=>window.__backlogAudit);return a.closes.some(v=>v[0]===4000&&v[1]==='congested');},'client did not close congested socket');
   const audit=await c.page.evaluate(()=>window.__backlogAudit);assert.ok(audit.reads>=2,'full-buffer sampling did not execute');console.log('STORY_CONGESTION '+JSON.stringify(audit));
   await until(()=>room.publicState().seats[3]?.connected===false,'server did not observe client close');
   await c.page.evaluate(()=>{window.__forceSendBacklog=false;});
   const paused=room.publicState().match.tick;await sleep(500);assert.equal(room.publicState().match.tick,paused,'simulation advanced during outage');
   await c.page.getByRole('button',{name:'Reconnect'}).click();
   await until(()=>room.publicState().seats.every(s=>s?.connected)&&room.publicState().match.tick>paused,'endurance reconnect failed');
   recoveryMs=Math.round(performance.now()-started);
   for(const client of clients){client.last=0;client.pending.clear();if(!client.mobile)await client.page.locator('canvas').click();}
  }
 }
 const elapsed=performance.now()-begin,final=room.publicState().match;
 assert.ok(final.tick>=9900,'simulation fell more than 15 seconds behind wall time');
 assert.ok(recoveryMs!==null,'recovery test did not execute');
 assert.ok(commits>=30&&JSON.stringify(checkpoint).length<1900000,'checkpoint budget');
 const pct=(a,p)=>{const v=[...a].sort((x,y)=>x-y);return Math.round(v[Math.min(v.length-1,Math.floor(v.length*p))]||0);};
 const metrics=[];
 for(const c of clients){
  const frames=await c.page.evaluate(()=>window.__enduranceFrames);
  assert.ok(c.packets>2500&&c.ack.length>=100,'client did not receive sustained traffic');
  assert.equal(final.fighters[c.i].weapon,weapons[c.i]);
  assert.ok(c.maxWire<65536);
  assert.ok(frames.length>900,'canvas browser frame clock stopped');
  metrics.push({seat:c.i,weapon:weapons[c.i],snapshots:c.packets,ackP50Ms:pct(c.ack,.5),ackP95Ms:pct(c.ack,.95),firstMinuteAckP95Ms:pct(c.ackTimes.filter(x=>x.at>=begin&&x.at<begin+60000).map(x=>x.ms),.95),lastMinuteAckP95Ms:pct(c.ackTimes.filter(x=>x.at>=begin+120000).map(x=>x.ms),.95),snapshotGapP95Ms:pct(c.gaps,.95),rafP95Ms:pct(frames,.95),rafMaxMs:Math.round(Math.max(...frames)),maxWireChars:c.maxWire});
 }
 assert.deepEqual(errors,[]);if(serverError)throw serverError;
 console.log('STORY_BROWSER_ENDURANCE '+JSON.stringify({elapsedMs:Math.round(elapsed),ticks:final.tick,commits,recoveryMs,metrics}));
}finally{clearInterval(tickTimer);for(const t of timers)clearTimeout(t);await browser.close();}
