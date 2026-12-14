// Isolated preview worker entry point. NOT deployed or connected to production.
// One SQLite-backed Durable Object per invite code. No persistent rewards.
import {createInputBudget,safePreviewEnvelope,boundedClockStep} from './previewSecurity.js';
import {DurableObject} from 'cloudflare:workers';
import {createStoryPreviewRules,STORY_PREVIEW_MAPS} from './storyPreviewRules.js';
import {createPreviewRoom} from './previewRoom.js';
import {STEP_MS} from './previewMatch.js';
const origin='https://soul-harvest-crimson-keep-ph.playvolt-soul-harvest.pages.dev';
// Preview-only allowlist: at most two private, high-entropy room IDs.
// Empty or malformed configuration fails closed before allocating a Durable Object.
export function allowedPreviewRoom(code,configured){
 const ids=typeof configured==='string'?configured.split(',').map(s=>s.trim()).filter(Boolean):[];
 return ids.length>0&&ids.length<=2&&ids.every(id=>/^[a-f0-9]{32}$/.test(id))&&ids.includes(code);
}
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
export default {
 async fetch(request,env){
  const url=new URL(request.url),route=url.pathname.match(/^\/(preview|coop|story)\/([a-zA-Z0-9_-]{22,64})$/),code=route?.[2];
  if(request.method!=='GET'||!code||request.headers.get('Origin')!==origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Not found',{status:404});
  if(env.PREVIEW_ENABLED!=='true')return new Response('Preview disabled',{status:503});
  if(route[1]==='story'&&(env.PREVIEW_STORY_ENABLED!=='true'||!STORY_PREVIEW_MAPS.includes(env.PREVIEW_STORY_MAP||'road1')))return new Response('Story preview disabled',{status:503});
  if(!allowedPreviewRoom(code,env.PREVIEW_ROOM_CODES))return new Response('Not found',{status:404});
  // Bound admission attempts before opening a socket or allocating a room.
  const ip=request.headers.get('CF-Connecting-IP');
  if(!ip||!env.PREVIEW_ADMISSION)return new Response('Preview unavailable',{status:503});
  if(!(await env.PREVIEW_ADMISSION.limit({key:ip})).success)return new Response('Too many attempts',{status:429});
  return env.PREVIEW_ROOMS.getByName(route[1]==='preview'?code:route[1]+':'+code).fetch(request);
 }
};
export class PreviewRoom extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);
  this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS room_checkpoint (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)');
  const row=this.sql.exec('SELECT payload FROM room_checkpoint WHERE id=1').toArray()[0];
  const saved=row?JSON.parse(row.payload):null;
  this.mode=saved?.mode??(saved?'duel':null);this.room=null;
  this.connections=new Set();this.timer=null;this.finishedAt=null;this.createdAt=saved?.createdAt??Date.now();
  this.storyMap=saved?.storyMap??env.PREVIEW_STORY_MAP??'road1';
  if(saved)this.initRoom(this.mode,saved.room);
 }
 initRoom(mode,restore=null){this.mode=mode;this.room=createPreviewRoom({token,mode,restore,storyRules:mode==='story'?createStoryPreviewRules({map:this.storyMap}):null,persist:room=>this.sql.exec('INSERT INTO room_checkpoint(id,payload) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',JSON.stringify({createdAt:this.createdAt,mode:this.mode,storyMap:this.storyMap,room}))});}
 fetch(request){
  const route=new URL(request.url).pathname.match(/^\/(preview|coop|story)\/([a-zA-Z0-9_-]{22,64})$/);if(!route)return new Response('Not found',{status:404});
  if(!allowedPreviewRoom(new URL(request.url).pathname.split('/').at(-1),this.env.PREVIEW_ROOM_CODES)||this.env.PREVIEW_ENABLED!=='true'||request.headers.get('Origin')!==origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Forbidden',{status:403});
  const mode=route[1]==='preview'?'duel':route[1];if(mode==='story'&&(this.env.PREVIEW_STORY_ENABLED!=='true'||!STORY_PREVIEW_MAPS.includes(this.storyMap)))return new Response('Story preview disabled',{status:503});if(this.mode&&this.mode!==mode)return new Response('Room unavailable',{status:409});if(!this.room)this.initRoom(mode);
  if(this.failed||this.connections.size>=(mode==='story'?6:4)||this.room.phase()==='closed'||this.finishedAt!==null||Date.now()-this.createdAt>(this.mode==='story'?420000:300000)||this.room.phase()==='waiting'&&Date.now()-this.createdAt>(this.mode==='story'?120000:60000))return new Response('Room unavailable',{status:409});
  const [client,server]=Object.values(new WebSocketPair());server.accept();
  const sendWire=(wire,isState)=>{if(server.readyState!==1)return;const bytes=server.bufferedAmount||0;if(bytes>262144){server.close(1013,'slow connection');return;}if(isState&&bytes>65536)return;server.send(wire);};
  const peer={send:m=>sendWire(JSON.stringify(m),m.type==='state'),sendSerialized:wire=>sendWire(wire,true)};
  const c={socket:server,peer,joined:false,opened:performance.now(),rateStart:performance.now(),count:0,budget:createInputBudget(),invalid:0};
  this.connections.add(c);
  const close=()=>{if(this.connections.delete(c)&&!this.failed){try{this.room.disconnect(peer);}catch{this.failRoom();}}};
  server.addEventListener('close',close);server.addEventListener('error',close);
  server.addEventListener('message',event=>{
   if(!this.connections.has(c))return;
   const now=performance.now();if(now-c.rateStart>=1000){c.rateStart=now;c.count=0;}
   if(++c.count>90||typeof event.data!=='string'||event.data.length>2048){server.close(1008,'message limit');close();return;}
   const msg=safePreviewEnvelope(event.data);if(!msg){server.close(1008,'invalid message');close();return;}
   if(msg.type==='input'&&(!c.joined||!c.budget.accept(msg,now,this.room.inputClock()))){if(++c.invalid>=20){server.close(1008,'input limit');close();}return;}
   let accepted;try{accepted=this.room.receive(peer,msg);}catch{this.failRoom();return;}
   if(accepted&&msg.type==='input'){c.budget.commit(msg);c.invalid=0;}
   if(accepted&&(msg.type==='join'||msg.type==='resume')){c.joined=true;c.budget.reset(this.room.inputAck(peer));}
   if(accepted&&msg.type==='leave'){server.close(1000,'left');close();}
  });
  this.startTimer();
  return new Response(null,{status:101,webSocket:client});
 }
 failRoom(){this.failed=true;this.finishedAt=performance.now();if(this.timer!==null){clearInterval(this.timer);this.timer=null;}for(const c of this.connections){try{c.socket.close(1011,'room unavailable');}catch{}}this.connections.clear();}
 startTimer(){
  if(this.timer!==null)return;
  let last=performance.now(),acc=0;
  this.timer=setInterval(()=>{
   const now=performance.now(),step=boundedClockStep(acc,now-last,STEP_MS);acc=step.remainder;last=now;
   try{if(this.mode==='story')this.room.tickBatch(step.steps);else for(let i=0;i<step.steps;i++)this.room.tick();}catch{this.failRoom();return;}
   for(const c of this.connections)if(!c.joined&&now-c.opened>10000){c.socket.close(1008,'join timeout');this.connections.delete(c);this.room.disconnect(c.peer);}
   if((this.room.phase()==='finished'||Date.now()-this.createdAt>(this.mode==='story'?420000:300000)||(this.room.phase()==='waiting'&&Date.now()-this.createdAt>(this.mode==='story'?120000:60000)))&&this.finishedAt===null)this.finishedAt=now;
   if(this.finishedAt!==null&&now-this.finishedAt>10000){
    for(const c of this.connections){c.socket.close(1000,'match ended');this.room.disconnect(c.peer);}
    this.connections.clear();clearInterval(this.timer);this.timer=null;return;
   }
   if(this.connections.size===0&&this.room.isIdle()){clearInterval(this.timer);this.timer=null;}
  },STEP_MS);
 }
}
