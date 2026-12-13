// Isolated preview worker entry point. NOT deployed or connected to production.
// One Durable Object per invite code. In-memory matches are intentionally
// unranked and disposable in this slice; durable recovery is a release gate.
import {DurableObject} from 'cloudflare:workers';
import {createPreviewRoom} from './previewRoom.js';
import {STEP_MS} from './previewMatch.js';
const origin='https://soul-harvest-crimson-keep-ph.playvolt-soul-harvest.pages.dev';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
export default {
 async fetch(request,env){
  const url=new URL(request.url),code=url.pathname.match(/^\/preview\/([a-zA-Z0-9_-]{22,64})$/)?.[1];
  if(request.method!=='GET'||!code||request.headers.get('Origin')!==origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Not found',{status:404});
  if(env.PREVIEW_ENABLED!=='true')return new Response('Preview disabled',{status:503});
  return env.PREVIEW_ROOMS.getByName(code).fetch(request);
 }
};
export class PreviewRoom extends DurableObject{
 constructor(ctx,env){super(ctx,env);this.room=createPreviewRoom({token});this.connections=new Set();this.timer=null;this.finishedAt=null;this.createdAt=performance.now();}
 fetch(request){
  if(this.env.PREVIEW_ENABLED!=='true'||request.headers.get('Origin')!==origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Forbidden',{status:403});
  if(this.connections.size>=4||this.room.phase()==='closed'||this.finishedAt!==null)return new Response('Room unavailable',{status:409});
  const [client,server]=Object.values(new WebSocketPair());server.accept();
  const peer={send:m=>{if(server.readyState===1)server.send(JSON.stringify(m));}};
  const c={socket:server,peer,joined:false,opened:performance.now(),rateStart:performance.now(),count:0};
  this.connections.add(c);
  const close=()=>{if(this.connections.delete(c))this.room.disconnect(peer);};
  server.addEventListener('close',close);server.addEventListener('error',close);
  server.addEventListener('message',event=>{
   if(!this.connections.has(c))return;
   const now=performance.now();if(now-c.rateStart>=1000){c.rateStart=now;c.count=0;}
   if(++c.count>90||typeof event.data!=='string'||event.data.length>2048){server.close(1008,'message limit');close();return;}
   let msg;try{msg=JSON.parse(event.data);}catch{server.close(1008,'invalid message');close();return;}
   const accepted=this.room.receive(peer,msg);
   if(accepted&&(msg.type==='join'||msg.type==='resume'))c.joined=true;
   if(accepted&&msg.type==='leave'){server.close(1000,'left');close();}
  });
  this.startTimer();
  return new Response(null,{status:101,webSocket:client});
 }
 startTimer(){
  if(this.timer!==null)return;
  let last=performance.now(),acc=0;
  this.timer=setInterval(()=>{
   const now=performance.now();acc+=Math.min(250,Math.max(0,now-last));last=now;
   while(acc>=STEP_MS){this.room.tick();acc-=STEP_MS;}
   for(const c of this.connections)if(!c.joined&&now-c.opened>10000){c.socket.close(1008,'join timeout');this.connections.delete(c);this.room.disconnect(c.peer);}
   if((this.room.phase()==='finished'||now-this.createdAt>300000||(this.room.phase()==='waiting'&&now-this.createdAt>60000))&&this.finishedAt===null)this.finishedAt=now;
   if(this.finishedAt!==null&&now-this.finishedAt>10000){
    for(const c of this.connections){c.socket.close(1000,'match ended');this.room.disconnect(c.peer);}
    this.connections.clear();clearInterval(this.timer);this.timer=null;return;
   }
   if(this.connections.size===0&&this.room.isIdle()){clearInterval(this.timer);this.timer=null;}
  },STEP_MS);
 }
}
