import {db} from '../cloudCharacter.js';
export function startPartySync(host,onStatus){
 let active=true,busy=false,timer=null,party=null,failures=0;
 async function tick(){
  if(!active||busy)return;busy=true;
  try{
   const pose=host.partyPose();
   const {data,error}=await db.rpc('soul_harvest_sync_pose',{pose_in:pose||null});
   if(error)throw error;if(!active)return;
   party=data?.party||null;failures=0;host.setPartyPeers(data?.peers||[]);
   onStatus(party?'Party connected · movement preview':'Solo');
  }catch{if(!active)return;failures++;if(failures>=2)host.setPartyPeers([]);onStatus('Party connection interrupted');}
  finally{busy=false;if(active)timer=setTimeout(tick,party?200:3000);}
 }
 tick();return ()=>{active=false;clearTimeout(timer);host.setPartyPeers([]);};
}
