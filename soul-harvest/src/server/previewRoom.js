// Transport-independent private preview room. Peer identity is supplied by the server,
// never by the message. A seat can only be resumed with its server-issued credential.
import {createPreviewMatch,validateBuild,submitInput,clearInput,tickMatch,snapshot,PROFILES,DEFENSES,SLICE_VERSION} from './previewMatch.js';
export const RECONNECT_TICKS=60*20;
export function createPreviewRoom({token}){
 if(typeof token!=='function')throw Error('secure token issuer required');
 const seats=[null,null];let match=null,clock=0,closed=false;
 const peers=new Map(),eventLog=[];
 const phase=()=>closed?'closed':match?.result?'finished':match?'playing':'waiting';
 const publicState=()=>({version:SLICE_VERSION,phase:phase(),seats:seats.map(s=>s?{id:s.id,name:s.name,build:{...s.build},connected:!!s.peer}:null),match:match?{...snapshot(match),events:eventLog.map(e=>({...e}))}:null});
 const send=(peer,msg)=>{try{peer.send(msg);}catch{/* transport closes independently */}};
 const broadcast=()=>{const state=publicState();for(const s of seats)if(s?.peer)send(s.peer,{type:'state',state});};
 const reject=(peer,error)=>{send(peer,{type:'error',error});return false;};
 function receive(peer,msg){
  if(closed||!msg||typeof msg!=='object'||Array.isArray(msg))return reject(peer,'invalid message');
  const owned=peers.get(peer);
  if(msg.type==='join'){
   if(owned!==undefined||match||Object.keys(msg).some(k=>!['type','name','build'].includes(k)))return reject(peer,'cannot join');
   const id=seats.findIndex(s=>s===null);
   if(id<0||typeof msg.name!=='string'||!msg.name.trim()||msg.name.length>24)return reject(peer,'invalid seat or name');
   let build;try{build=validateBuild(msg.build);}catch{return reject(peer,'invalid build');}
   const credential=token();
   if(typeof credential!=='string'||credential.length<32||seats.some(s=>s?.credential===credential))throw Error('invalid token issuer');
   seats[id]={id,name:msg.name.trim(),build,credential,peer,disconnectedAt:null};peers.set(peer,id);
   send(peer,{type:'seat',id,credential,catalogue:Object.keys(PROFILES),defenses:[...DEFENSES]});
   if(seats.every(Boolean))match=createPreviewMatch(seats.map(s=>s.build));
   broadcast();return true;
  }
  if(msg.type==='resume'){
   if(owned!==undefined||typeof msg.credential!=='string'||msg.credential.length>128||Object.keys(msg).some(k=>!['type','credential'].includes(k)))return reject(peer,'invalid resume');
   const seat=seats.find(s=>s&&s.credential===msg.credential);
   if(!seat||seat.peer||seat.disconnectedAt===null||clock-seat.disconnectedAt>=RECONNECT_TICKS)return reject(peer,'cannot resume');
   seat.peer=peer;seat.disconnectedAt=null;peers.set(peer,seat.id);
   send(peer,{type:'seat',id:seat.id,credential:seat.credential,catalogue:Object.keys(PROFILES),defenses:[...DEFENSES]});
   broadcast();return true;
  }
  if(owned===undefined)return reject(peer,'join required');
  if(msg.type==='input'){
   if(!match||Object.keys(msg).some(k=>!['type','seq','held'].includes(k)))return reject(peer,'invalid input');
   return submitInput(match,owned,{seq:msg.seq,held:msg.held})||reject(peer,'input rejected');
  }
  if(msg.type==='leave'&&Object.keys(msg).length===1){
   if(match&&!match.result)match.result={winner:1-owned,reason:'forfeit',tick:match.tick};
   disconnect(peer);
   if(!match)seats[owned]=null;
   broadcast();return true;
  }
  return reject(peer,'unknown message');
 }
 function disconnect(peer){
  const id=peers.get(peer);if(id===undefined)return;
  peers.delete(peer);const s=seats[id];s.peer=null;s.disconnectedAt=clock;
  if(match)for(const f of match.fighters)clearInput(match,f.id);
  broadcast();
 }
 function tick(){
  if(closed)return;
  clock++;
  for(const s of seats){
   if(!s||s.peer||s.disconnectedAt===null||clock-s.disconnectedAt<RECONNECT_TICKS)continue;
   if(match&&!match.result){const other=seats[1-s.id];match.result={winner:other?.peer?other.id:null,reason:'disconnect',tick:match.tick};}
   if(!match)seats[s.id]=null;
  }
  if(match&&!match.result&&seats.every(s=>s.peer)){
   tickMatch(match);
   for(const [index,event] of match.events.entries())eventLog.push({...event,id:match.tick+':'+index});
   if(eventLog.length>64)eventLog.splice(0,eventLog.length-64);
  }
  // Pause rather than allow free damage against a disconnected player.
  // A finite reconnect deadline still runs on server ticks.
  if(match?.result&&seats.every(s=>!s.peer)){closed=true;return;}
  if(clock%3===0)broadcast();
 }
 return {receive,disconnect,tick,publicState,phase,isIdle:()=>closed||seats.every(s=>!s)};
}
