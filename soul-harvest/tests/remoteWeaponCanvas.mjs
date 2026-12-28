// Each weapon is driven by a different connected player; inspect actual pixels
// painted by the remote hero on the receiving game's canvas, not a stand-alone pose.
// Uses the real authority engine over intercepted WebSockets, no account data.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPreviewRoom} from '../src/server/previewRoom.js';
import {createStoryPreviewRules} from '../src/server/storyPreviewRules.js';
import {STORY_PREVIEW_WEAPONS} from '../src/server/storyCharacter.js';
const weapons=['thorn_whip',...STORY_PREVIEW_WEAPONS.filter(w=>w!=='thorn_whip')];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,label)=>{const end=Date.now()+12000;while(Date.now()<end){const v=await fn();if(v)return v;await sleep(35);}throw Error(label);};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const all=[];
async function group(ids,index){
 const code=String(index+1).padStart(32,'0'),wsURL='wss://authority-test.workers.dev/story/'+code;
 let serial=0,serverError=null;const errors=[];
 const room=createPreviewRoom({mode:'story',storyRules:createStoryPreviewRules({map:'road1',seed:()=>42}),token:()=>String(++serial).padStart(32,'0')});
 const tick=setInterval(()=>{try{room.tick();}catch(e){serverError=e;}},1000/60);
 const receiver=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 const sender=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 try{
  for(const c of [receiver,sender]){
   await c.route('https://**/*',r=>r.abort());
   await c.routeWebSocket(wsURL,ws=>{const peer={send:m=>ws.send(JSON.stringify(m))};ws.onMessage(raw=>{try{if(!room.receive(peer,JSON.parse(raw)))throw Error('input refused');}catch(e){serverError=e;}});ws.onClose(()=>room.disconnect(peer));});
  }
  const p=await receiver.newPage(),q=await sender.newPage();
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Weapon renderer failed'))errors.push(m.text());});
  await p.addInitScript(()=>{
   const results={},times={},proto=CanvasRenderingContext2D.prototype;
   let capture=null;const ellipse=proto.ellipse;
   proto.ellipse=function(x,y,rx,ry,...args){
    if(capture&&(ry===.65||ry===1.02)&&rx>0&&rx<6&&Math.abs(this.lineWidth-1.3)<.001){const m=this.getTransform();const unit=this===capture.ctx?1:2;capture.links.push([m.e*unit,m.f*unit]);}
    return ellipse.call(this,x,y,rx,ry,...args);
   };
   window.__weaponRenderResults=results;
   window.__weaponRenderAudit={
    before(ctx,f,pose,kit){
     capture=null;const id=f.weapon,key=f.id+':'+id,now=performance.now();
     if(now-(times[key]||0)<22)return;times[key]=now;
     const row=results[id]??={frames:0,activeFrames:0,pixels:0,clock:[],hashes:[],idleHashes:[],whipMax:0,whipLinks:0,rejected:0,wrongGear:0};
     if(kit.ids.weapon!==id)row.wrongGear++;if(f.atk&&!pose.atk)row.rejected++;
     const m=ctx.getTransform(),x=Math.max(0,Math.round(f.x+m.e)-110),y=Math.max(0,Math.round(f.y+m.f)-110),w=Math.min(220,ctx.canvas.width-x),h=Math.min(160,ctx.canvas.height-y);
     if(w<=0||h<=0)return;
     capture={ctx,key,row,x,y,w,h,old:ctx.getImageData(x,y,w,h).data,pose,links:[]};
    },
    after(ctx,f,pose){
     const c=capture;capture=null;if(!c||c.ctx!==ctx)return;const {row,old,x,y,w,h}=c;
     const data=ctx.getImageData(x,y,w,h).data;let changed=0,hash=2166136261;
     for(let i=0;i<data.length;i+=4){if(data[i]===old[i]&&data[i+1]===old[i+1]&&data[i+2]===old[i+2]&&data[i+3]===old[i+3])continue;changed++;hash=Math.imul(hash^(i/4),16777619);hash=Math.imul(hash^(data[i]<<16|data[i+1]<<8|data[i+2]),16777619);}
     row.frames++;row.pixels=Math.max(row.pixels,changed);
     if(pose.atk&&changed>20){row.activeFrames++;const t=Math.round(pose.atk.t);if(!row.clock.includes(t))row.clock.push(t);if(!row.hashes.includes(hash))row.hashes.push(hash);row.whipLinks=Math.max(row.whipLinks,c.links.length);for(const a of c.links)for(const b of c.links)row.whipMax=Math.max(row.whipMax,Math.hypot(a[0]-b[0],a[1]-b[1]));}
     else if(!pose.atk&&!row.idleHashes.includes(hash)&&row.idleHashes.length<50)row.idleHashes.push(hash);
    }
   };
  });
  await p.goto('http://127.0.0.1:4173/?storyAuthority=1&room='+code,{waitUntil:'domcontentloaded'});
  await p.getByLabel('Nickname').fill('Observer');await p.getByLabel('Party size (first player)').selectOption(String(ids.length+1));await p.getByRole('button',{name:'Join private test'}).click();
  await until(()=>room.publicState().seats[0],'observer did not join');
  await q.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await q.evaluate(async({url,ids})=>{window.__senders=[];await Promise.all(ids.map(weapon=>new Promise((resolve,reject)=>{const ws=new WebSocket(url),row={ws,seq:0};window.__senders.push(row);ws.onerror=()=>reject(Error('sender connection'));ws.onopen=()=>ws.send(JSON.stringify({type:'join',name:weapon,build:{weapon,defense:'dash',...(weapon==='gnarled_staff'?{testSoul:'bone'}:{})}}));ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==='seat')resolve();if(m.type==='error')reject(Error(m.error));};})));},{url:wsURL,ids});
  await until(()=>room.phase()==='playing','room did not start');
  await p.getByLabel('Authoritative story combat view').waitFor();
  await sleep(300);
  for(let i=0;i<7;i++){
   await q.evaluate(()=>{for(const c of window.__senders)c.ws.send(JSON.stringify({type:'input',seq:++c.seq,held:{attack:true}}));});await sleep(90);
   await q.evaluate(()=>{for(const c of window.__senders)c.ws.send(JSON.stringify({type:'input',seq:++c.seq,held:{}}));});await sleep(420);
  }
  await sleep(400);
  if(serverError)throw serverError;
  assert.deepEqual(errors,[]);
  const rows=await p.evaluate(()=>window.__weaponRenderResults);
  for(const weapon of ids){const r=rows[weapon];assert.ok(r,weapon+' not drawn on observer canvas');assert.equal(r.rejected,0,weapon+' rejected attack pose');assert.equal(r.wrongGear,0,weapon+' wrong model');assert.ok(r.activeFrames>=3&&r.clock.length>=3,weapon+' no animated receiving frames '+JSON.stringify(r));assert.ok(r.hashes.filter(h=>!r.idleHashes.includes(h)).length>=2,weapon+' no visible attack pixels');assert.ok(r.pixels>20);if(weapon==='thorn_whip')assert.ok(r.whipLinks>=15&&r.whipMax>60,'whip did not extend on remote canvas');all.push({weapon,activeFrames:r.activeFrames,uniqueAttackImages:r.hashes.length,clockSamples:r.clock.length,...(weapon==='thorn_whip'?{links:r.whipLinks,span:Math.round(r.whipMax)}:{})});}
  await p.screenshot({path:'browser-receiver-weapons-'+index+'.png'});
  console.log('REMOTE_WEAPON_GROUP '+JSON.stringify(all.slice(-ids.length)));
 }finally{clearInterval(tick);await receiver.close();await sender.close();}
}
try{const groups=[];for(let i=0;i<weapons.length;i+=3)groups.push(weapons.slice(i,i+3));for(let i=0;i<groups.length;i++)await group(groups[i],i);assert.equal(all.length,17);console.log('REMOTE_WEAPON_CANVAS '+JSON.stringify(all));}finally{await browser.close();}
