// Sender and receiver monotonic clocks have unrelated origins. Track their relative
// offset using the lowest observed transit over a bounded rolling window.
export const MAX_LATE_MS=240;
export function createSnapshotClock(){
 let origin=null,offset=Infinity,window=[],bucket=-1,lastStamp=-Infinity,lastTime=-Infinity;
 return {accept(stamp,arrival,stream){
  if(!Number.isFinite(stamp)||!Number.isFinite(arrival)||typeof stream!=='string'||stream.length>80)return null;
  if(stream!==origin){origin=stream;offset=Infinity;window=[];bucket=-1;lastStamp=lastTime=-Infinity;}
  if(stamp<=lastStamp)return null;
  const observed=arrival-stamp,b=Math.floor(arrival/5000);
  if(b!==bucket){window.push({b,low:observed});bucket=b;}else window[window.length-1].low=Math.min(window[window.length-1].low,observed);
  while(window.length>1&&window[0].b<b-12)window.shift();
  const low=Math.min(...window.map(x=>x.low));
  // Offset may decrease immediately; slow upward adjustment avoids treating a backlog as normal.
  offset=Number.isFinite(offset)?Math.min(low,offset+Math.min(1,Math.max(0,stamp-lastStamp)*.00025)):low;
  lastStamp=stamp;
  const delay=Math.max(0,observed-offset);
  if(delay>MAX_LATE_MS)return null;
  const time=Math.min(arrival,stamp+offset);
  if(time<=lastTime)return null;
  lastTime=time;
  return {time,delay};
 },size:()=>window.length};
}
// A capped send queue drops intermediate poses instead of replaying old movement.
export function sendDecision(buffered,now,blockedSince){
 if(buffered<=2048)return {send:true,blockedSince:null,reconnect:false};
 const since=blockedSince??now;
 return {send:false,blockedSince:since,reconnect:now-since>=900};
}

// RPC attack events follow the displayed snapshot, not a newer equipment pose.
// Discard stale strikes on weapon changes and keep the sender's actual facing.
export function reconcilePeerAttackWeapon(r,weapon){
 if(r.attack&&r.attack.weapon!==weapon){r.attack=null;r.attackTime=0;}
 r.attackQueue=r.attackQueue.filter(e=>e.weapon===weapon);
}
export function eligiblePeerAttack(e,p,now){
 if(e.kind!=='attack'||e.weapon!==p.weapon)return false;
 const elapsed=Number.isFinite(p.t)?Math.max(0,now-p.t):0;
 return !Number.isFinite(e.age)||e.age+elapsed<900;
}
