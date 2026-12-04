// A refresh is a hint, not a game action. Coalesce bursts, avoid overlapping
// reads, and always retain polling in case a websocket event is missed.
export function refreshDelay({connected=false,failures=0,deadline=null,now=Date.now(),pendingPeek=false}={}){
 if(failures)return Math.min(12000,1800*2**Math.min(failures-1,3));
 if(pendingPeek)return 600;
 const base=connected?8000:1800;
 return Number.isFinite(deadline)?Math.min(base,Math.max(300,deadline-now+100)):base;
}
export function validTopic(topic){return typeof topic==='string'&&/^bluff:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(topic)}
export function expiredRoom(message){return /^Room not found(?: or expired)?$/i.test(message||'')}
export function createRefreshLoop({read,delay,allowed=()=>true,onFailure=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}){
 let stopped=false,running=false,dirty=false,timer=null,lastStart=-Infinity;
 function schedule(ms){if(stopped)return;if(timer!==null)clearTimer(timer);timer=setTimer(tick,ms)}
 async function tick(){timer=null;if(stopped)return;if(running){dirty=true;return}if(!allowed()){schedule(1800);return}running=true;lastStart=Date.now();
  try{await read()}catch(e){onFailure(e)}finally{running=false;if(!stopped){const next=dirty;dirty=false;schedule(next?Math.max(100,350-(Date.now()-lastStart)):delay())}}}
 return {start(){schedule(0)},hint(){if(stopped)return;if(running){dirty=true;return}schedule(Math.max(100,350-(Date.now()-lastStart)))},stop(){stopped=true;if(timer!==null)clearTimer(timer);timer=null}};
}
