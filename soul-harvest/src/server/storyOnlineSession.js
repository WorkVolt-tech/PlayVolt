// Internal authenticated transport adapter. Admission must bind peers to trusted seats.
// No client authority over identity, simulation, persistence or reward amounts.
export const STORY_AUTOSAVE_MS=5000;
export function createStoryOnlineSession({session,clock=Date.now,autosaveMs=STORY_AUTOSAVE_MS,onError=()=>{},onState=()=>{}}={}){
 if(!session||typeof session.tick!=='function'||typeof session.flushRewards!=='function'||typeof session.save!=='function'||!Number.isFinite(autosaveMs)||autosaveMs<1000||autosaveMs>10000)throw Error('trusted online session required');
 const peers=new Map();let busy=false,closed=false,lastSave=clock(),tail=Promise.resolve();
 function serialize(fn){
  const result=tail.then(async()=>{if(closed)throw Error('session closed');busy=true;try{return await fn();}finally{busy=false;}});
  tail=result.catch(e=>{closed=true;onError(e);});return result;
 }
 const flush=async()=>{await session.flushRewards();lastSave=clock();};
 function bind(peer,seatId){return serialize(async()=>{
  if(peers.has(peer)||[...peers.values()].includes(seatId)||!session.snapshot().players.some(p=>p.id===seatId))return false;
  if(!session.setConnected(seatId,true))return false;peers.set(peer,seatId);return true;
 });}
 function receive(peer,msg){
  const seat=peers.get(peer);if(!seat||!msg||typeof msg!=='object'||Array.isArray(msg))return Promise.resolve(false);
  const keys=Object.keys(msg);
  if(msg.type==='input'&&keys.every(k=>['type','seq','held'].includes(k))){
   // During an atomic save, drop stale input rather than accumulate a latency queue.
   if(busy||closed)return Promise.resolve(false);return Promise.resolve(session.submit(seat,{seq:msg.seq,held:msg.held}));
  }
  if(msg.type==='chest'&&keys.every(k=>['type','id'].includes(k))&&typeof msg.id==='string'&&msg.id.length<=128)return serialize(()=>session.openChest(seat,msg.id));
  if(msg.type==='quest'&&keys.every(k=>['type','id','action'].includes(k))&&typeof msg.id==='string'&&msg.id.length<=128&&['accept','collect','turnIn','relic'].includes(msg.action)&&typeof session.questAction==='function')return serialize(()=>session.questAction(seat,msg.id,msg.action));
  if(msg.type==='rescue'&&keys.every(k=>['type','id'].includes(k))&&typeof msg.id==='string'&&msg.id.length<=128)return serialize(()=>session.turnInRescue(seat,msg.id));
  return Promise.resolve(false);
 }
 function tick(dt){
  if(closed||busy)return false;
  try{if(clock()-lastSave>=autosaveMs){void serialize(flush).catch(()=>{});return false;}if(!peers.size)return false;
   const result=session.tick(dt);onState(session.snapshot());return result;
  }catch(e){closed=true;onError(e);return false;}
 }
 function disconnect(peer){return serialize(async()=>{const seat=peers.get(peer);if(!seat)return false;peers.delete(peer);session.setConnected(seat,false);await flush();return true;});}
 function close(){return serialize(async()=>{await flush();await session.close();closed=true;peers.clear();});}
 return {bind,receive,tick,disconnect,close,save:()=>serialize(flush),idle:()=>tail,isBusy:()=>busy,isClosed:()=>closed};
}
