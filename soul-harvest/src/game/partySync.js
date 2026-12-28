import {rescueOutbox} from './partyCampaignRescues.js';
import {createCampaignRelicPoseReader,relicOutbox} from './partyCampaignRelics.js';
import {applyPartyCampaignItems,applyPartyCampaignRescues,applyPartyCampaignRelics} from './world/world.js';
import {createCampaignClaimReader} from './partyCampaignHunts.js';
import {roomOverview} from './partyCampaignView.js';
import {createPartyRoster,posePollInterval} from './partyRoster.js';
import {onMapVisit,sameMapVisit,sharedCombatMap} from './mapVisit.js';
import {createPartySocket} from './partySocket.js';
import {db} from '../cloudCharacter.js';
import {setSharedPartyMode,beginShared,sharedBatch,applyShared,resetShared,applyXPClaims,suspendShared,pendingSharedDamage,sharedSuspended} from './sharedCombat.js';
export function startPartySync(host,onStatus,flushRewards,{rpc=(name,args)=>db.rpc(name,args),socketFactory=createPartySocket,onRoom=null,selfId=null}={}){
 setSharedPartyMode(true);
 let active=true,busy=false,timer=null,party=null,failures=0,epoch=0,ended=false;
 let rejectedLairAt=null,lastCombatAt=0,paused=false,combatBusy=false,rewardBusy=false,poseAbort=null,combatAbort=null;
 const roster=createPartyRoster(),readCampaignClaims=createCampaignClaimReader(rpc),readRelicPose=createCampaignRelicPoseReader(rpc);
 let proofBusy=false,nextProofAt=0;
 rescueOutbox.setRoom(null);relicOutbox.setRoom(null);
 let rewardAbort=null;
 let roomInfo=null,roomBusy=false,roomAt=-Infinity,viewAt=-Infinity,viewKey='',roomAbort=null;
 function publishRoom(force=false){if(!onRoom)return;const now=performance.now();if(!force&&now-viewAt<350)return;viewAt=now;const view=roomOverview(roomInfo,roster.rows(now),selfId,host.partyPose());const key=JSON.stringify(view);if(key!==viewKey){viewKey=key;onRoom(view);}}
 const publish=()=>{host.setPartyPeers(roster.rows(performance.now()));publishRoom();};
 async function refreshRoom(){if(!onRoom||!party||roomBusy||performance.now()-roomAt<1800)return;roomBusy=true;roomAt=performance.now();const expected=party,abort=new AbortController();roomAbort=abort;const timer=setTimeout(()=>abort.abort(),4000);try{const {data,error}=await rpc('soul_harvest_party',{action:'status'}).abortSignal(abort.signal);if(!error&&active&&party===expected&&!abort.signal.aborted){roomInfo=data?.id===party?data:null;if(roomInfo&&Array.isArray(roomInfo.members))roster.setMembers(roomInfo.members.filter(m=>m.id!==selfId).map(m=>m.id));else if(data===null)roster.setMembers([]);host.setPartyPeers(roster.rows(performance.now()));publishRoom(true);}}catch{}finally{clearTimeout(timer);if(roomAbort===abort)roomAbort=null;roomBusy=false;}}
 const realtime=socketFactory({...host,setPartyPeers(rows){roster.socket(rows,performance.now());publish();}},()=>{});
 const valid=version=>active&&version===epoch;
 const privateTraining=()=>!!host.world()?.practiceInfo();
 const sharedHere=()=>!!party&&sharedCombatMap(host.partyPose()?.map);
 function pause(){if(!paused){paused=true;host.setNetworkPaused(true);}suspendShared();}
 function resume(){if(paused){paused=false;host.setNetworkPaused(false);}}
 function invalidate(){epoch++;poseAbort?.abort();combatAbort?.abort();rewardAbort?.abort();}
 async function syncCombat(pose,version){
  if(combatBusy)return;combatBusy=true;
  const abort=new AbortController();combatAbort=abort;const deadline=setTimeout(()=>abort.abort(),6000);
  try{
   const token=beginShared(party,pose.map),batch=sharedBatch();
   const {data:combat,error}=await rpc(pose.map==='ascension_tower'?'soul_harvest_tower_sync':pose.map==='boss_lair'||/^(curse_|lair_chamber_)/.test(pose.map)?'soul_harvest_special_sync':'soul_harvest_combat_sync',{map_in:pose.map,seeds_in:batch.seeds,hits_in:batch.hits}).abortSignal(abort.signal);
   if(error)throw error;if(!valid(version)||!sameMapVisit(host.partyPose(),pose))return;
   if(combat){
    rejectedLairAt=null;
    if(!applyShared(combat,token,batch.hits,batch.events))throw Error('Invalid combat response');
    if(sharedSuspended()){pause();onStatus('Entering area · waiting for shared enemies');return;}
    lastCombatAt=performance.now();resume();
    if(Array.isArray(combat.xpClaims)&&combat.xpClaims.length&&!rewardBusy){
     rewardBusy=true;const rewardSignal=new AbortController();rewardAbort=rewardSignal;
     const rewardDeadline=setTimeout(()=>rewardSignal.abort(),6000);
     void (async()=>{try{
      const claims=await readCampaignClaims(combat.xpClaims,rewardSignal.signal);
      if(!valid(version)||!sameMapVisit(host.partyPose(),pose)||rewardSignal.signal.aborted)return;
      const ids=applyXPClaims(claims);
      if(ids.length&&flushRewards&&await flushRewards()&&valid(version))await rpc('soul_harvest_ack_combat_xp',{ids});
     }catch{}finally{clearTimeout(rewardDeadline);if(rewardAbort===rewardSignal)rewardAbort=null;rewardBusy=false;}})();
    }
   }else{pause();
    if(pose.map.startsWith('lair_chamber_')){rejectedLairAt??=performance.now();if(performance.now()-rejectedLairAt>=4000&&host.world()?.leaveUnavailableLair?.()){rejectedLairAt=null;onStatus('Daily chamber unavailable · returned to hall');return;}}
    onStatus('Waiting for confirmed shared enemy state');return;}
   const pending=pendingSharedDamage();onStatus('Shared enemies · '+(combat.leader?'encounter host':'following encounter')+(pending?' · '+pending+' pending hits':''));
  }catch{if(valid(version)){pause();onStatus('Combat reconnecting · waiting for confirmed state');}}
  finally{clearTimeout(deadline);if(combatAbort===abort)combatAbort=null;combatBusy=false;}
 }
 const schedule=ms=>{clearTimeout(timer);if(active)timer=setTimeout(tick,ms);};
 function interrupted(){invalidate();roster.clear();realtime.offline();publish();if(!privateTraining())pause();onStatus('Connection interrupted · reconnecting');if(!busy)schedule(1000);}
 function wake(){if(!active)return;realtime.wake();failures=0;if(!busy)schedule(0);}
 function changedMap(){rejectedLairAt=null;lastCombatAt=0;invalidate();resetShared({preserveDamage:true});roster.clearPolling();host.setPartyPeers([]);realtime.refreshMap();const p=host.partyPose();if(privateTraining())resume();else{pause();onStatus('Entering area · synchronizing combat');}if(!busy)schedule(0);}
 const stopMapVisit=onMapVisit(changedMap);
 function visibility(){if(document.visibilityState==='visible'&&navigator.onLine!==false)wake();}
 async function tick(){
  if(!active||busy)return;busy=true;const version=epoch,started=performance.now(),abort=new AbortController();poseAbort=abort;
  const deadline=setTimeout(()=>abort.abort(),5000);
  try{
   if(navigator.onLine===false)throw Error('Offline');
   const pose=host.partyPose();
   const pending=rescueOutbox.pending(pose),relicPending=relicOutbox.pending(pose);
   const proofs=[[rescueOutbox,pending],[relicOutbox,relicPending]].filter(([,entry])=>entry&&!entry.ready);
   if(proofs.length&&!proofBusy&&performance.now()>=nextProofAt){
    // Both original local paths already saved. Publish only after cloud flush.
    if(!flushRewards){for(const [box,entry] of proofs)box.markReady(entry);}
    else{proofBusy=true;nextProofAt=performance.now()+1000;void (async()=>{try{if(await flushRewards()&&active)for(const [box,entry] of proofs)box.markReady(entry);}catch{}finally{proofBusy=false;}})();}
   }
   const sent=pending?.ready?pending:null,relicSent=relicPending?.ready?relicPending:null;
   const {data,error}=await readRelicPose(pose,abort.signal,sent,relicSent);
   if(error)throw error;if(!valid(version)||!sameMapVisit(host.partyPose(),pose))return;
   const previous=party;party=data?.party||null;
   rescueOutbox.setRoom(party);relicOutbox.setRoom(party);
   if(sent&&data?.rescueAccepted===true&&party===sent.room)rescueOutbox.acknowledge(sent);
   if(relicSent&&data?.relicAccepted===true&&party===relicSent.room)relicOutbox.acknowledge(relicSent);
   if(previous&&previous!==party){epoch++;combatAbort?.abort();rewardAbort?.abort();roster.clear();host.setPartyPeers([]);resetShared();}
   if(previous!==party){roomAbort?.abort();roster.setMembers(null);roomInfo=null;roomAt=-Infinity;publishRoom(true);}
   realtime.setRoom(party);
   roster.polling(party?data?.peers||[]:[],performance.now());publish();
   if(!rewardBusy&&!privateTraining()){
    const itemSaved=data?.campaignItems?.length&&applyPartyCampaignItems(data.campaignItems);
    const rescueSaved=data?.campaignRescues?.length&&applyPartyCampaignRescues(data.campaignRescues);
    const relicSaved=data?.campaignRelics?.length&&applyPartyCampaignRelics(data.campaignRelics);
    if((itemSaved||rescueSaved||relicSaved)&&flushRewards){rewardBusy=true;void (async()=>{try{await flushRewards();}catch{}finally{rewardBusy=false;}})();}
   }
   if(!party){ended=true;if(!privateTraining())pause();onStatus('Party unavailable · return to main menu to join again');failures=0;return;}
   if(party){ended=false;void refreshRoom();}
   if(party&&sharedCombatMap(pose?.map)){
    if(lastCombatAt&&performance.now()-lastCombatAt>1200){pause();onStatus('Shared enemy updates delayed · waiting for server');}
    void syncCombat(pose,epoch);
   }else{resetShared({preserveDamage:!!party});if(privateTraining()){resume();onStatus('Private training · not shared with room');}else{pause();onStatus(pose?'Waiting for shared encounter service':'Waiting for area to load');}}
   failures=0;
  }catch{if(!valid(version))return;failures++;
   if(!privateTraining()){pause();onStatus('Combat reconnecting · waiting for confirmed state');}
   if(!realtime.isReady()&&failures>=2){roster.clearPolling();publish();}
  }finally{clearTimeout(deadline);if(poseAbort===abort)poseAbort=null;busy=false;if(active)schedule(!valid(version)?0:failures?Math.min(5000,500*2**Math.min(failures,4)):Math.max(0,posePollInterval({party,ready:realtime.isReady(),shared:sharedHere(),mixed:roster.mixed(performance.now())})-(performance.now()-started)));}
 }
 window.addEventListener('offline',interrupted);window.addEventListener('online',wake);document.addEventListener('visibilitychange',visibility);
 pause();onStatus('Synchronizing shared enemies');tick();return ()=>{active=false;rescueOutbox.setRoom(null);relicOutbox.setRoom(null);stopMapVisit();invalidate();realtime.stop();clearTimeout(timer);window.removeEventListener('offline',interrupted);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',visibility);roomAbort?.abort();roomInfo=null;onRoom?.(null);setSharedPartyMode(false);roster.clear();host.setPartyPeers([]);resume();};
}
