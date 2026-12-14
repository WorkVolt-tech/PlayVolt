// Transport-independent private preview room. Peer identity is supplied by the server,
// never by the message. A seat can only be resumed with its server-issued credential.
import {createPreviewMatch,restorePreviewMatch,validateBuild,submitInput,clearInput,tickMatch,snapshot,PROFILES,DEFENSES,SLICE_VERSION} from './previewMatch.js';
import {createCoopMatch,restoreCoopMatch,validateCoopBuild,submitCoopInput,clearCoopInput,tickCoopMatch,coopSnapshot,COOP_VERSION} from './coopMatch.js';
export const RECONNECT_TICKS=60*20;
export function createPreviewRoom({token,restore=null,persist=()=>{},now=()=>Date.now(),mode='duel',storyRules=null}){
 if(typeof token!=='function')throw Error('secure token issuer required');
 if(!['duel','coop','story'].includes(mode)||mode==='story'&&!storyRules)throw Error('invalid room mode');
 const story=mode==='story',coop=mode!=='duel',version=story?storyRules.version:coop?COOP_VERSION:SLICE_VERSION;
 const rules=story?storyRules:coop?{create:createCoopMatch,restore:restoreCoopMatch,validate:validateCoopBuild,input:submitCoopInput,clear:clearCoopInput,tick:tickCoopMatch,snapshot:coopSnapshot}:{create:createPreviewMatch,restore:restorePreviewMatch,validate:validateBuild,input:submitInput,clear:clearInput,tick:tickMatch,snapshot};
 const catalogue=story?rules.catalogue:coop?['sword']:Object.keys(PROFILES);
 let seats=Array(story&&restore?restore.seats?.length||2:2).fill(null);if(seats.length<2||seats.length>4)throw Error('invalid room capacity');
 const reconnectTicks=story?60*45:RECONNECT_TICKS;let match=null,clock=0,closed=false;
 const peers=new Map(),eventLog=[];
 const checkpoint=()=>({version,savedAt:now(),clock,closed,seats:seats.map(s=>s?{id:s.id,name:s.name,build:{...s.build},credential:s.credential,disconnectedAt:s.disconnectedAt}:null),match:match?(story?rules.checkpoint(match):JSON.parse(JSON.stringify(match))):null,events:eventLog.map(e=>({...e}))});
 if(restore){
  if(restore.version!==version||!Array.isArray(restore.seats)||restore.seats.length!==seats.length)throw Error('checkpoint version mismatch');
  clock=restore.clock;closed=!!restore.closed;
  const elapsedTicks=Math.max(0,Math.floor((now()-restore.savedAt)*60/1000));
  // Recovered transports are always disconnected, even if their previous socket was open.
  for(const [id,s] of restore.seats.entries())if(s)seats[id]={...s,id,peer:null,disconnectedAt:s.disconnectedAt??clock};
  if(restore.match)match=rules.restore(restore.match);
  eventLog.push(...(restore.events||[]).slice(-64));
  clock+=elapsedTicks;
  for(const s of seats){if(!s||clock-s.disconnectedAt<reconnectTicks)continue;if(!match)seats[s.id]=null;else if(!match.result)match.result={winner:null,reason:'server-recovery-timeout',tick:match.tick};}
  if(match?.result)closed=true;
 }
 const commit=()=>persist(checkpoint());
 const phase=()=>closed?'closed':match?.result?'finished':match?'playing':'waiting';
 const publicState=()=>({version,phase:phase(),seats:seats.map(s=>s?{id:s.id,name:s.name,build:{...s.build},connected:!!s.peer}:null),match:match?{...rules.snapshot(match),events:eventLog.map(e=>({...e}))}:null});
 const send=(peer,msg)=>{try{peer.send(msg);}catch{/* transport closes independently */}};
 // Reuse one serialized packet for real sockets. In-process test peers can still consume objects.
 let batching=false,pendingBroadcast=false;
 const publish=()=>{const msg={type:'state',state:publicState()};let wire;
  for(const s of seats)if(s?.peer){if(typeof s.peer.sendSerialized==='function'){try{s.peer.sendSerialized(wire??=JSON.stringify(msg,story?roundVisualNumber:undefined));}catch{/* socket closes independently */}}else send(s.peer,msg);}
 };
 // Only round outgoing story presentation values (sub-millipixel precision), never checkpoints or physics.
 function roundVisualNumber(key,value){return typeof value==='number'&&Number.isFinite(value)&&!Number.isInteger(value)&&Math.abs(value)<1e9?Math.round(value*1000)/1000:value;}
 const broadcast=(durable=true)=>{if(durable)commit();if(batching){pendingBroadcast=true;return;}publish();};
 const reject=(peer,error)=>{send(peer,{type:'error',error});return false;};
 function receive(peer,msg){
  if(closed||!msg||typeof msg!=='object'||Array.isArray(msg))return reject(peer,'invalid message');
  const owned=peers.get(peer);
  if(msg.type==='join'){
   if(owned!==undefined||match||Object.keys(msg).some(k=>!(story?['type','name','build','partySize']:['type','name','build']).includes(k)))return reject(peer,'cannot join');
   if(story&&msg.partySize!==undefined&&(!Number.isInteger(msg.partySize)||msg.partySize<2||msg.partySize>4))return reject(peer,'invalid party size');
   if(story&&seats.every(s=>!s)&&msg.partySize!==undefined)seats=Array(msg.partySize).fill(null);
   const id=seats.findIndex(s=>s===null);
   if(id<0||typeof msg.name!=='string'||!msg.name.trim()||msg.name.length>24)return reject(peer,'invalid seat or name');
   let build;try{build=rules.validate(msg.build);}catch{return reject(peer,'invalid build');}
   const credential=token();
   if(typeof credential!=='string'||credential.length<32||seats.some(s=>s?.credential===credential))throw Error('invalid token issuer');
   seats[id]={id,name:msg.name.trim(),build,credential,peer,disconnectedAt:null};peers.set(peer,id);
   if(seats.every(Boolean)){try{match=rules.create(seats.map(s=>s.build));}catch{seats[id]=null;peers.delete(peer);return reject(peer,'encounter unavailable');}}
   commit();send(peer,{type:'seat',id,credential,catalogue,defenses:[...DEFENSES]});
   broadcast();return true;
  }
  if(msg.type==='resume'){
   if(owned!==undefined||typeof msg.credential!=='string'||msg.credential.length>128||Object.keys(msg).some(k=>!['type','credential'].includes(k)))return reject(peer,'invalid resume');
   const seat=seats.find(s=>s&&s.credential===msg.credential);
   if(!seat||seat.peer||seat.disconnectedAt===null||clock-seat.disconnectedAt>=reconnectTicks)return reject(peer,'cannot resume');
   seat.peer=peer;seat.disconnectedAt=null;peers.set(peer,seat.id);commit();
   send(peer,{type:'seat',id:seat.id,credential:seat.credential,catalogue,defenses:[...DEFENSES]});
   broadcast();return true;
  }
  if(owned===undefined)return reject(peer,'join required');
  if(msg.type==='input'){
   if(!match||!seats.every(s=>s?.peer)||Object.keys(msg).some(k=>!['type','seq','held'].includes(k)))return reject(peer,'invalid input');
   return rules.input(match,owned,{seq:msg.seq,held:msg.held})||reject(peer,'input rejected');
  }
  if(msg.type==='leave'&&Object.keys(msg).length===1){
   if(match&&!match.result)match.result={winner:coop?null:1-owned,reason:'forfeit',tick:match.tick};
   disconnect(peer);
   if(!match)seats[owned]=null;
   broadcast();return true;
  }
  return reject(peer,'unknown message');
 }
 function disconnect(peer){
  const id=peers.get(peer);if(id===undefined)return;
  peers.delete(peer);const s=seats[id];s.peer=null;s.disconnectedAt=clock;
  if(match)for(const f of match.fighters)rules.clear(match,f.id);
  broadcast();
 }
 function tick(){
  if(closed)return;
  clock++;let expired=false;
  for(const s of seats){
   if(!s||s.peer||s.disconnectedAt===null||clock-s.disconnectedAt<reconnectTicks)continue;
   if(match&&!match.result){const other=seats[1-s.id];match.result={winner:coop?null:other?.peer?other.id:null,reason:'disconnect',tick:match.tick};expired=true;}
   if(!match){seats[s.id]=null;expired=true;}
  }
  let advanced=false;
  if(match&&!match.result&&seats.every(s=>s.peer)){
   rules.tick(match);advanced=true;
   for(const [index,event] of match.events.entries())eventLog.push({...event,id:match.tick+':'+index});
   if(eventLog.length>64)eventLog.splice(0,eventLog.length-64);
  }
  // Pause rather than allow free damage against a disconnected player.
  // A finite reconnect deadline still runs on server ticks.
  if(match?.result&&seats.every(s=>!s.peer)){closed=true;commit();return;}
  if(expired)broadcast(true);
  else if(advanced&&clock%3===0)broadcast(!story||clock%300===0||!!match.result);
  else if(match?.result&&advanced)broadcast(true);
  else if(!advanced&&clock%60===0&&seats.some(s=>s?.peer))broadcast(false);
 }
 function tickBatch(steps){if(!Number.isInteger(steps)||steps<0||steps>5||batching)throw Error('invalid room tick batch');batching=true;try{for(let i=0;i<steps;i++)tick();}finally{batching=false;}if(pendingBroadcast){pendingBroadcast=false;publish();}}
 function inputAck(peer){const id=peers.get(peer);if(id===undefined||!match)return -1;const f=rules.snapshot(match).fighters.find(f=>f.id===id);return Number.isSafeInteger(f?.seq)?f.seq:-1;}
 return {receive,disconnect,tick,tickBatch,publicState,phase,checkpoint,inputAck,inputClock:()=>clock,isIdle:()=>closed||seats.every(s=>!s)};
}
