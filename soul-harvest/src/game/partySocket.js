import {db} from '../cloudCharacter.js';
const endpoint='wss://soul-harvest-realtime-preview.ancmarx.workers.dev/room';
export function createPartySocket(host,onStatus){
 let socket=null,room=null,ready=false,stopped=false,seq=0,attempt=0,next=0,peers=new Map(),sendTimer=null,authTimer=null,started=0,lastMessage=0;
 const close=()=>{clearInterval(sendTimer);clearInterval(authTimer);sendTimer=authTimer=null;ready=false;peers.clear();const s=socket;socket=null;if(s){s.onclose=null;s.close();}};
 const auth=async(s,type)=>{const {data}=await db.auth.getSession();if(s!==socket)return;if(!data.session?.access_token){s.close();return;}s.send(JSON.stringify({type,token:data.session.access_token}));};
 function connect(){
  if(stopped||!room||socket||Date.now()<next)return;
  const s=new WebSocket(endpoint+'?party='+encodeURIComponent(room));socket=s;started=Date.now();
  s.onopen=()=>{void auth(s,'auth').catch(()=>s.close());};
  s.onmessage=e=>{if(s!==socket)return;let m;try{m=JSON.parse(e.data)}catch{return}
   if(m.type==='ready'){ready=true;attempt=0;lastMessage=Date.now();seq=0;onStatus('Party connected · WebSocket');sendTimer=setInterval(()=>{if(s!==socket||s.readyState!==1)return;const p=host.partyPose();if(p&&s.bufferedAmount<32000)s.send(JSON.stringify({type:'pose',seq:++seq,pose:p}));const now=Date.now();for(const [id,r] of peers)if(now-r.seen>1500)peers.delete(id);host.setPartyPeers([...peers.values()]);},34);authTimer=setInterval(()=>{void auth(s,'reauth').catch(()=>s.close());},30000);return;}
   if(!ready)return;if(m.type==='pose'){const old=peers.get(m.id);if(old&&m.seq<=old.seq)return;peers.set(m.id,{id:m.id,name:m.name,pose:m.pose,seq:m.seq,seen:Date.now()});lastMessage=Date.now();}else if(m.type==='leave'){peers.delete(m.id);}
  };
  s.onerror=()=>s.close();s.onclose=()=>{if(s!==socket)return;close();next=Date.now()+Math.min(15000,1000*2**Math.min(attempt++,4));};
 }
 return {setRoom(id){if(id!==room){close();room=id;attempt=0;next=0;}if(socket&&!ready&&Date.now()-started>10000)socket.close();connect();},isReady:()=>ready,stop(){stopped=true;close();}};
}
