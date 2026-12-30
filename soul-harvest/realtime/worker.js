// Preview-only cosmetic relay. Supabase remains authoritative for membership, combat and saves.
const URL_BASE='https://eybzbtyfafmqbkulyvog.supabase.co';
const uuid=/^[a-f0-9-]{36}$/i;
const send=(ws,data)=>{try{ws.send(JSON.stringify(data))}catch{}};
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname==='/health')return Response.json({ok:true,version:1});
 if(url.pathname!=='/room'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Not found',{status:404});
 const room=url.searchParams.get('party');if(!uuid.test(room||''))return new Response('Invalid party',{status:400});
 return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(req);
}};
export class GameRoom{
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(req){
  const room=new URL(req.url).searchParams.get('party');
  const pair=new WebSocketPair();const [client,server]=Object.values(pair);
  this.ctx.acceptWebSocket(server);server.serializeAttachment({room,created:Date.now(),ready:false});
  return new Response(null,{status:101,webSocket:client});
 }
 async verify(token,room){
  if(typeof token!=='string'||token.length>4096)return null;
  const headers={apikey:this.env.SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const userRes=await fetch(URL_BASE+'/auth/v1/user',{headers});if(!userRes.ok)return null;
  const user=await userRes.json();if(!uuid.test(user.id||'')||user.is_anonymous)return null;
  // Use the existing authenticated room lookup without clearing the stored pose.
  const res=await fetch(URL_BASE+'/rest/v1/rpc/soul_harvest_party',{method:'POST',headers,body:JSON.stringify({action:'status'})});
  if(!res.ok)return null;const data=await res.json();
  const party=typeof data?.party==='string'?data.party:data?.party?.id??data?.id??data?.party_id;
  if(party!==room)return null;
  return {id:user.id,name:String(user.user_metadata?.nickname||'Player').slice(0,40)};
 }
 async webSocketMessage(ws,message){
  let a=ws.deserializeAttachment();if(!a||typeof message!=='string'||message.length>14000){ws.close(1008,'Invalid message');return;}
  let m;try{m=JSON.parse(message)}catch{return}
  if(!a.ready){
   if(m.type!=='auth'||a.pending||Date.now()-a.created>10000){ws.close(1008,'Auth required');return;}
   ws.serializeAttachment({...a,pending:true});
   let u;try{u=await this.verify(m.token,a.room)}catch{}
   if(!u){ws.close(1008,'Membership required');return;}
   a={...a,...u,ready:true,seq:-1,last:0,expires:Date.now()+60000};ws.serializeAttachment(a);
   for(const other of this.ctx.getWebSockets()){if(other!==ws&&other.deserializeAttachment()?.id===a.id)other.close(1000,'Replaced');}
   send(ws,{type:'ready',id:a.id});return;
  }
  if(m.type==='ping'){send(ws,{type:'pong',t:m.t});return;}
  if(m.type==='reauth'){let u;try{u=await this.verify(m.token,a.room)}catch{}if(!u||u.id!==a.id){ws.close(1008,'Membership expired');return;}const current=ws.deserializeAttachment();ws.serializeAttachment({...current,expires:Date.now()+60000});return;}
  if(Date.now()>a.expires){ws.close(1008,'Membership expired');return;}
  if(m.type!=='pose'||!Number.isSafeInteger(m.seq)||m.seq<=a.seq||Date.now()-a.last<22)return;
  const p=m.pose;if(!p||typeof p!=='object'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>30000||Math.abs(p.y)>10000||!/^[a-zA-Z0-9_]{1,80}$/.test(p.map||''))return;
  // Client-supplied poses are cosmetic only, never used to grant rewards or apply damage.
  a.seq=m.seq;a.last=Date.now();ws.serializeAttachment(a);
  for(const other of this.ctx.getWebSockets()){const b=other.deserializeAttachment();if(other!==ws&&b?.ready&&b.expires>Date.now())send(other,{type:'pose',id:a.id,name:a.name,seq:m.seq,pose:p});}
 }
 webSocketClose(ws){const a=ws.deserializeAttachment();if(a?.ready)for(const other of this.ctx.getWebSockets())if(other!==ws)send(other,{type:'leave',id:a.id});}
 webSocketError(ws){try{ws.close(1011,'Connection error')}catch{}}
}
