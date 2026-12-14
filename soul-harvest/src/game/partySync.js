import {createPartyRoster,posePollInterval} from './partyRoster.js';
import {onMapVisit,sameMapVisit,sharedCombatMap} from './mapVisit.js';
import {createPartySocket} from './partySocket.js';
import {db} from '../cloudCharacter.js';
import {sharedPreview,beginShared,sharedBatch,applyShared,resetShared,applyXPClaims,suspendShared,pendingSharedDamage,sharedSuspended} from './sharedCombat.js';
export function startPartySync(host,onStatus,flushRewards){
 let active=true,busy=false,timer=null,party=null,failures=0,epoch=0,ended=false;
 let paused=false,combatBusy=false,rewardBusy=false,poseAbort=null,combatAbort=null;
 const roster=createPartyRoster();
 const publish=()=>host.setPartyPeers(roster.rows(performance.now()));
 const realtime=createPartySocket({...host,setPartyPeers(rows){roster.socket(rows,performance.now());publish();}},onStatus);
 const valid=version=>active&&version===epoch;
 const sharedHere=()=>sharedPreview()&&!!party&&sharedCombatMap(host.partyPose()?.map);
 function pause(){if(!paused){paused=true;host.setNetworkPaused(true);}suspendShared();}
 function resume(){if(paused){paused=false;host.setNetworkPaused(false);}}
 function invalidate(){epoch++;poseAbort?.abort();combatAbort?.abort();}
 async function syncCombat(pose,version){
  if(combatBusy)return;combatBusy=true;
  const abort=new AbortController();combatAbort=abort;const deadline=setTimeout(()=>abort.abort(),6000);
  try{
   const token=beginShared(party,pose.map),batch=sharedBatch();
   const {data:combat,error}=await db.rpc('soul_harvest_combat_sync',{map_in:pose.map,seeds_in:batch.seeds,hits_in:batch.hits}).abortSignal(abort.signal);
   if(error)throw error;if(!valid(version)||!sameMapVisit(host.partyPose(),pose))return;
   if(combat){
    if(!applyShared(combat,token,batch.hits,batch.events))throw Error('Invalid combat response');
    if(sharedSuspended()){pause();onStatus('Entering area · waiting for shared enemies');return;}
    resume();const ids=applyXPClaims(combat.xpClaims);
    if(ids.length&&flushRewards&&!rewardBusy){rewardBusy=true;void (async()=>{try{if(await flushRewards()&&valid(version))await db.rpc('soul_harvest_ack_combat_xp',{ids});}catch{}finally{rewardBusy=false;}})();}
   }else{resetShared({preserveDamage:true});resume();}
   const pending=pendingSharedDamage();onStatus(combat?'Shared combat test · personal rewards'+(pending?' · '+pending+' pending hits':''):'Party connected · movement preview');
  }catch{if(valid(version)){pause();onStatus('Combat reconnecting · waiting for confirmed state');}}
  finally{clearTimeout(deadline);if(combatAbort===abort)combatAbort=null;combatBusy=false;}
 }
 const schedule=ms=>{clearTimeout(timer);if(active)timer=setTimeout(tick,ms);};
 function interrupted(){invalidate();roster.clear();realtime.offline();publish();if(sharedHere())pause();onStatus('Connection interrupted · reconnecting');if(!busy)schedule(1000);}
 function wake(){if(!active)return;realtime.wake();failures=0;if(!busy)schedule(0);}
 function changedMap(){invalidate();resetShared({preserveDamage:true});roster.clearPolling();host.setPartyPeers([]);realtime.refreshMap();const p=host.partyPose();if(party&&sharedPreview()&&sharedCombatMap(p?.map)){pause();onStatus('Entering area · synchronizing combat');}else resume();if(!busy)schedule(0);}
 const stopMapVisit=onMapVisit(changedMap);
 function visibility(){if(document.visibilityState==='visible'&&navigator.onLine!==false)wake();}
 async function tick(){
  if(!active||busy)return;busy=true;const version=epoch,started=performance.now(),abort=new AbortController();poseAbort=abort;
  const deadline=setTimeout(()=>abort.abort(),5000);
  try{
   if(navigator.onLine===false)throw Error('Offline');
   const pose=host.partyPose();
   const {data,error}=await db.rpc('soul_harvest_sync_pose',{pose_in:pose||null}).abortSignal(abort.signal);
   if(error)throw error;if(!valid(version)||!sameMapVisit(host.partyPose(),pose))return;
   const previous=party;party=data?.party||null;
   if(previous&&previous!==party){epoch++;combatAbort?.abort();roster.clear();host.setPartyPeers([]);resetShared();}
   realtime.setRoom(party);
   roster.polling(party?data?.peers||[]:[],performance.now());publish();
   if(!party&&(previous||ended)){ended=true;pause();onStatus('Party ended · return to main menu to join again');failures=0;return;}
   if(party)ended=false;
   if(sharedPreview()&&party&&sharedCombatMap(pose?.map)){
    void syncCombat(pose,epoch);
   }else{resetShared({preserveDamage:!!party&&sharedPreview()});resume();onStatus(party?(realtime.isReady()?realtime.status():'Party connected · polling fallback'):'Solo');}
   failures=0;
  }catch{if(!valid(version))return;failures++;
   if(sharedHere()){pause();onStatus('Combat reconnecting · waiting for confirmed state');}
   else if(!realtime.isReady()){if(failures>=2){roster.clearPolling();publish();}onStatus('Connection interrupted · reconnecting');}
  }finally{clearTimeout(deadline);if(poseAbort===abort)poseAbort=null;busy=false;if(active)schedule(!valid(version)?0:failures?Math.min(5000,500*2**Math.min(failures,4)):Math.max(0,posePollInterval({party,ready:realtime.isReady(),shared:sharedHere(),mixed:roster.mixed(performance.now())})-(performance.now()-started)));}
 }
 window.addEventListener('offline',interrupted);window.addEventListener('online',wake);document.addEventListener('visibilitychange',visibility);
 tick();return ()=>{active=false;stopMapVisit();invalidate();realtime.stop();clearTimeout(timer);window.removeEventListener('offline',interrupted);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',visibility);resetShared();roster.clear();host.setPartyPeers([]);resume();};
}
