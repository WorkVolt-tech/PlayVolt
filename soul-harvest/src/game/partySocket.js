import {capturePartyFx} from './partyFx.js';
import {mapVisit} from './mapVisit.js';
import {db} from '../cloudCharacter.js';
import {createSnapshotClock,sendDecision} from './partyTiming.js';
const endpoint='wss://soul-harvest-realtime-preview.ancmarx.workers.dev/room';
const mono=()=>performance.now();
export function createPartySocket(host,onStatus){
 let socket=null,room=null,ready=false,stopped=false,offline=false,seq=0,attempt=0,next=0,peers=new Map(),clocks=new Map(),sendTimer=null,authTimer=null,retryTimer=null,started=0,lastPong=0,pingAt=-Infinity,blockedSince=null,rtt=0,linkStatus='',stream='',lastReport=0,discarded=0;
 const status=message=>{if(message!==linkStatus){linkStatus=message;onStatus(message);}};
 const publish=()=>host.setPartyPeers([...peers.values()]);
 const close=()=>{clearInterval(sendTimer);clearInterval(authTimer);clearTimeout(retryTimer);sendTimer=authTimer=retryTimer=null;ready=false;peers.clear();clocks.clear();lastPong=rtt=0;pingAt=-Infinity;blockedSince=null;linkStatus='';const s=socket;socket=null;if(s){s.onopen=s.onmessage=s.onerror=s.onclose=null;try{s.close()}catch{}}};
 const reconnect=(reason)=>{close();publish();if(stopped||offline||!room)return;status('Party reconnecting · '+reason);const delay=Math.min(15000,500*2**Math.min(attempt++,5));next=mono()+delay;retryTimer=setTimeout(connect,delay+5);};
 const auth=async(s,type)=>{const {data}=await db.auth.getSession();if(s!==socket||s.readyState!==1)return;if(!data.session?.access_token){reconnect('session expired');return;}s.send(JSON.stringify({type,token:data.session.access_token}));};
 function connect(){
  if(stopped||offline||!room||socket||mono()<next)return;
  clearTimeout(retryTimer);retryTimer=null;
  let s;try{s=new WebSocket(endpoint+'?party='+encodeURIComponent(room));}catch{reconnect('socket unavailable');return;}
  socket=s;started=mono();stream=crypto.randomUUID();seq=0;
  retryTimer=setTimeout(()=>{if(s===socket&&!ready)reconnect('handshake timeout');},10000);
  s.onopen=()=>{void auth(s,'auth').catch(()=>{if(s===socket)reconnect('authentication');});};
  s.onmessage=e=>{if(s!==socket)return;let m;try{m=JSON.parse(e.data)}catch{return}
   if(m.type==='ready'&&!ready){ready=true;clearTimeout(retryTimer);retryTimer=null;lastPong=mono();lastReport=lastPong;discarded=0;status('Party connected · WebSocket');
    sendTimer=setInterval(()=>{if(s!==socket||s.readyState!==1)return;const now=mono();
     if(now-lastPong>8000){reconnect('heartbeat timeout');return;}
     const decision=sendDecision(s.bufferedAmount,now,blockedSince);blockedSince=decision.blockedSince;
     if(decision.reconnect){reconnect('send congestion');return;}
     if(decision.send){
      if(now-pingAt>=2000){pingAt=now;s.send(JSON.stringify({type:'ping',t:now}));}
      const p=host.partyPose()||{map:'practice_lab',mapVisit:mapVisit(),x:0,y:0,away:true};s.send(JSON.stringify({type:'pose',seq:++seq,pose:{...p,...(p.away?{}:capturePartyFx()),netTime:now,netStream:stream}}));
     }
     let removed=false;for(const [id,row] of peers)if(now-row.seen>2500){peers.delete(id);clocks.delete(id);removed=true;}if(removed)publish();
     if(now-lastReport>=4000){status('Party connected · WebSocket · '+Math.round(rtt)+' ms'+(discarded?' · '+discarded+' late poses dropped':''));discarded=0;lastReport=now;}
     if(now-started>15000)attempt=0;
    },34);
    authTimer=setInterval(()=>{void auth(s,'reauth').catch(()=>{if(s===socket)reconnect('session renewal');});},30000);return;
   }
   if(!ready)return;
   if(m.type==='pong'&&Number.isFinite(m.t)){lastPong=mono();rtt=Math.max(0,lastPong-m.t);return;}
   if(m.type==='pose'&&typeof m.id==='string'&&m.pose&&Number.isSafeInteger(m.seq)){
    const now=mono(),p=m.pose,old=peers.get(m.id),tag=typeof p.netStream==='string'?p.netStream:null;
    if(old&&old.stream===tag&&m.seq<=old.seq)return;
    let timing={time:now,delay:0};
    if(tag&&Number.isFinite(p.netTime)){
     if(!clocks.has(m.id))clocks.set(m.id,createSnapshotClock());
     timing=clocks.get(m.id).accept(p.netTime,now,tag);
     if(!timing){discarded++;return;}
    }
    peers.set(m.id,{id:m.id,name:m.name,pose:p,seq:m.seq,stream:tag,seen:now,received:timing.time,transport:'ws'});
    publish();
   }else if(m.type==='leave'){peers.delete(m.id);clocks.delete(m.id);publish();}
  };
  s.onerror=()=>{if(s===socket)reconnect('socket error');};
  s.onclose=()=>{if(s===socket)reconnect('connection closed');};
 }
 return {refreshMap(){if(ready)publish();},setRoom(id){if(id!==room){close();room=id;attempt=0;next=0;publish();}connect();},offline(){offline=true;close();publish();},wake(){offline=false;next=0;attempt=0;connect();},isReady:()=>ready,status:()=>linkStatus||'Party connected · WebSocket',stop(){stopped=true;close();}};
}
