import {createPartySocket} from './partySocket.js';
import {db} from '../cloudCharacter.js';
import {sharedPreview,beginShared,sharedBatch,applyShared,resetShared,applyXPClaims,suspendShared,pendingSharedDamage} from './sharedCombat.js';
export function startPartySync(host,onStatus,flushRewards){
 let active=true,busy=false,timer=null,party=null,failures=0,epoch=0;
 let paused=false,combatBusy=false,rewardBusy=false;
 const realtime=createPartySocket(host,onStatus);
 async function syncCombat(pose,version){
  if(combatBusy)return;combatBusy=true;
  const abort=new AbortController(),deadline=setTimeout(()=>abort.abort(),6000);
  try{
   const token=beginShared(party,pose.map),batch=sharedBatch();
   const {data:combat,error}=await db.rpc('soul_harvest_combat_sync',{map_in:pose.map,seeds_in:batch.seeds,hits_in:batch.hits}).abortSignal(abort.signal);
   if(error)throw error;if(!active||version!==epoch||host.partyPose()?.map!==pose.map)return;
   if(combat){
    if(!applyShared(combat,token,batch.hits,batch.events))throw Error('Invalid or outdated combat response');
    resume();const ids=applyXPClaims(combat.xpClaims);
    if(ids.length&&flushRewards&&!rewardBusy){rewardBusy=true;void (async()=>{try{if(await flushRewards()&&active&&version===epoch)await db.rpc('soul_harvest_ack_combat_xp',{ids});}catch{}finally{rewardBusy=false;}})();}
   }else{resetShared({preserveDamage:true});resume();}
   const pending=pendingSharedDamage();onStatus(combat?'Shared combat test · personal rewards'+(pending?' · '+pending+' pending hits':''):'Party connected · movement preview');
  }catch{if(active&&version===epoch){suspendShared();onStatus('Combat reconnecting · movement connected');}}finally{clearTimeout(deadline);combatBusy=false;}
 }
 const schedule=ms=>{clearTimeout(timer);if(active)timer=setTimeout(tick,ms);};
 function pause(){if(!paused){paused=true;host.setArmoryOpen(true);}suspendShared();host.setPartyPeers([]);}
 function resume(){if(paused){paused=false;host.setArmoryOpen(false);}}
 function interrupted(){epoch++;if(sharedPreview())pause();onStatus('Connection interrupted · reconnecting');if(!busy)schedule(1000);}
 function wake(){if(!busy)schedule(0);}
 async function tick(){
  if(!active||busy)return;busy=true;const version=epoch,started=performance.now();
  try{
   if(navigator.onLine===false)throw Error('Offline');
   const pose=host.partyPose();
   const {data,error}=await db.rpc('soul_harvest_sync_pose',{pose_in:pose||null});
   if(error)throw error;if(!active||version!==epoch)return;
   const previous=party;party=data?.party||null;realtime.setRoom(party);if(!realtime.isReady())host.setPartyPeers(data?.peers||[]);
   if(previous&&previous!==party)epoch++;
   if(!party&&previous){resetShared();pause();onStatus('Party ended · return to main menu to join again');return;}
   if(sharedPreview()&&party&&pose?.map){
    void syncCombat(pose,epoch);
   }else{resetShared({preserveDamage:!!party&&sharedPreview()});resume();onStatus(party?(realtime.isReady()?realtime.status():'Party connected · polling fallback'):'Solo');}
   failures=0;
  }catch{if(!active)return;failures++;if(sharedPreview())pause();else if(failures>=2&&!realtime.isReady())host.setPartyPeers([]);onStatus('Connection interrupted · reconnecting');}
  finally{busy=false;if(active)schedule(failures?Math.min(5000,500*2**Math.min(failures,4)):party?Math.max(0,(realtime.isReady()&&!sharedPreview()?1000:80)-(performance.now()-started)):3000);}
 }
 window.addEventListener('offline',interrupted);window.addEventListener('online',wake);
 tick();return ()=>{active=false;realtime.stop();epoch++;clearTimeout(timer);window.removeEventListener('offline',interrupted);window.removeEventListener('online',wake);resetShared();host.setPartyPeers([]);};
}
