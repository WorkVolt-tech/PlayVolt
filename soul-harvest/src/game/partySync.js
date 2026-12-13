import {db} from '../cloudCharacter.js';
import {sharedPreview,beginShared,sharedBatch,applyShared,resetShared,applyXPClaims,suspendShared} from './sharedCombat.js';
export function startPartySync(host,onStatus,flushRewards){
 let active=true,busy=false,timer=null,party=null,failures=0,epoch=0;
 let paused=false;
 const schedule=ms=>{clearTimeout(timer);if(active)timer=setTimeout(tick,ms);};
 function pause(){if(!paused){paused=true;host.setArmoryOpen(true);}suspendShared();host.setPartyPeers([]);}
 function resume(){if(paused){paused=false;host.setArmoryOpen(false);}}
 function interrupted(){epoch++;if(sharedPreview())pause();onStatus('Connection interrupted · reconnecting');if(!busy)schedule(1000);}
 function wake(){if(!busy)schedule(0);}
 async function tick(){
  if(!active||busy)return;busy=true;const version=epoch;
  try{
   if(navigator.onLine===false)throw Error('Offline');
   const pose=host.partyPose();
   const {data,error}=await db.rpc('soul_harvest_sync_pose',{pose_in:pose||null});
   if(error)throw error;if(!active||version!==epoch)return;
   const previous=party;party=data?.party||null;host.setPartyPeers(data?.peers||[]);
   if(!party&&previous){resetShared();pause();onStatus('Party ended · return to main menu to join again');return;}
   if(sharedPreview()&&party&&pose?.map){
    const token=beginShared(party,pose.map),batch=sharedBatch();
    const {data:combat,error:combatError}=await db.rpc('soul_harvest_combat_sync',{map_in:pose.map,seeds_in:batch.seeds,hits_in:batch.hits});
    if(combatError)throw combatError;if(!active||version!==epoch)return;
    if(combat){
     const applied=applyShared(combat,token,batch.hits,batch.events);
     if(!applied)throw Error('Stale encounter snapshot');
     resume();
     const ids=applyXPClaims(combat.xpClaims);
     if(ids.length&&flushRewards&&await flushRewards()){
       const {error:ackError}=await db.rpc('soul_harvest_ack_combat_xp',{ids});if(ackError)throw ackError;
     }
    }else{resetShared();resume();}
    onStatus(combat?'Shared combat test · personal rewards':'Party connected · movement preview');
   }else{resetShared();resume();onStatus(party?'Party connected · movement preview':'Solo');}
   failures=0;
  }catch{if(!active)return;failures++;if(sharedPreview())pause();else if(failures>=2)host.setPartyPeers([]);onStatus('Connection interrupted · reconnecting');}
  finally{busy=false;if(active)schedule(failures?Math.min(5000,500*2**Math.min(failures,4)):party?200:3000);}
 }
 window.addEventListener('offline',interrupted);window.addEventListener('online',wake);
 tick();return ()=>{active=false;epoch++;clearTimeout(timer);window.removeEventListener('offline',interrupted);window.removeEventListener('online',wake);resetShared();host.setPartyPeers([]);};
}
