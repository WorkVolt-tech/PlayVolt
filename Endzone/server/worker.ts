import {openRoom,choosePlay,expireRoom,projectRoom,type Room,type Command} from '../shared/matchRoom';
import {packageAllowed} from '../shared/simulation';

import {settleLockedPlay,exhibitionStart,type CompletedPlay} from './exhibition';
import {nextScrimmage} from '../shared/scrimmageSeries';
import {penaltyOptions,settlePenalty,choosePenalty,opponent,type Match,type Team} from '../shared/football';
import {canPlay} from '../shared/specialTeams';
import {ROOM_MAX_AGE,type RegistryEnv} from './registry';
export {EndzoneRegistry} from './registry';
export {EndzoneRegisteredMatch} from './registeredMatchObject';
import {runLeagues,type RunnerEnv} from './leagueRunner';
import type {CareerDbBinding} from './careerDbClient';
import type {Namespace} from './registry';
import {accountEnabled,verifiedAccount,accountCredential,type AccountEnv} from './accountAuth';
import {socketUpgrade,notifySockets,ticketProtocol,type Socket,type SocketContext,type Ticket} from './roomEvents';

// Regulation exhibition, no persistent rewards or career writes.
export type Seat = {digest:string; name:string; accountId?:string};
export type RecordState = {penaltyDeadline?:number;penaltyDecision?:'accept'|'decline';host:Seat; guest?:Seat; allowSpectators?:boolean; spectators?:string[]; tickets?:Ticket[]; room?:Room; completed?:CompletedPlay; football?:Match; readyNext?:string[]; nextDeadline?:number; hardExpires?:number; expires:number};
export interface Store {
 get<T>(key:string):Promise<T|undefined>;
 put<T>(key:string,value:T):Promise<void>;
 deleteAll():Promise<void>;
 setAlarm(time:number):Promise<void>;
}
export interface Context extends SocketContext {
 storage:Store;
 blockConcurrencyWhile<T>(fn:()=>Promise<T>):Promise<T>;
}
const key='endzone_room';
const lobbyTTL=30*60*1000, lockedTTL=10*60*1000;
export const NEXT_WAIT_MS=30000;
export const PENALTY_WAIT_MS=30000;
function alarmAt(s:RecordState){return Math.min(s.expires,s.room?.phase==='selection'?s.room.deadline:s.penaltyDeadline??s.nextDeadline??s.expires);}
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail=(code:string,status=400)=>reply({error:code},status);
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
async function digest(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');}
async function principal(req:Request):Promise<string|null>{
 const auth=req.headers.get('Authorization')??'';
 return /^Bearer [a-f0-9]{64}$/.test(auth)?digest(auth.slice(7)):null;
}
async function body(req:Request):Promise<Record<string,unknown>|null>{
 const reader=req.body?.getReader(); if(!reader)return null;
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>2048){await reader.cancel();return null;}chunks.push(r.value);}
 const data=new Uint8Array(size);let pos=0;for(const c of chunks){data.set(c,pos);pos+=c.length;}
 try{const v=JSON.parse(new TextDecoder().decode(data));return v&&typeof v==='object'&&!Array.isArray(v)?v:null;}catch{return null;}
}
function validName(value:unknown):value is string{
 return typeof value==='string'&&value.trim().length>=2&&value.trim().length<=32&&!/[\u0000-\u001f\u007f]/.test(value); // eslint-disable-line no-control-regex -- strips control characters from names on purpose
}
function view(s:RecordState,p:string,spectator=false){
 const name=(digest?:string)=>digest===s.host.digest?s.host.name:digest===s.guest?.digest?s.guest?.name??null:null;
 const projected=s.room?projectRoom(s.room,spectator?undefined:p):null;
 const football=s.football??s.completed?.after.match??(s.room?exhibitionStart():null);
 return {phase:s.room?.phase??'lobby',names:{offense:s.room?name(s.room.seats.offense):s.host.name,defense:s.room?name(s.room.seats.defense):null},spectator,registered:!spectator&&Boolean((p===s.host.digest?s.host:s.guest)?.accountId),team:spectator?null:p===s.host.digest?'home':'away',side:spectator?null:projected?.side??(p===s.host.digest?'offense':'defense'),match:projected,football,completed:s.completed?{round:s.completed.round,outcome:s.completed.after.outcome,endReason:s.completed.replay.endReason,frames:s.completed.replay.frames.length,defensePackage:s.completed.defensePackage??null,offenseFormation:s.completed.offenseFormation??null}:null,penalty:s.penaltyDeadline!==undefined&&s.completed?.replay.result.kind==='penalty'?{round:s.completed.round,team:opponent(s.completed.replay.result.foul.team),deadline:s.penaltyDeadline,options:penaltyOptions(s.completed.before,s.completed.replay.result)}:null,penaltyDecision:s.penaltyDecision??null,canContinue:Boolean(!spectator&&s.penaltyDeadline===undefined&&s.completed&&football&&canPlay(football)),nextReady:{self:Boolean(s.readyNext?.includes(p)),count:s.readyNext?.length??0,deadline:s.nextDeadline??null},expires:s.expires,serverNow:Date.now()};
}
export class EndzoneRoom {
 constructor(private ctx:Context){}
 private async save(s:RecordState){
   s.expires=Math.min(s.expires,s.hardExpires??s.expires);
   // Schedule first: a failed save cannot strand a newly written room without an alarm.
   await this.ctx.storage.setAlarm(alarmAt(s));
   await this.ctx.storage.put(key,s);
   notifySockets(this.ctx,(p,watch)=>watch?Boolean(s.allowSpectators&&s.spectators?.includes(p)):p===s.host.digest||p===s.guest?.digest);
 }
 private complete(s:RecordState,now:number):RecordState{
   if(s.room?.phase!=='locked'||s.completed)return s;
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];
   const completed=settleLockedPlay(s.room,seed,s.football??exhibitionStart());
   const options=penaltyOptions(completed.before,completed.replay.result);
   const pending=Boolean(options?.declined);
   return {...s,completed,football:pending?completed.before:completed.after.match,penaltyDeadline:pending?Math.min(now+PENALTY_WAIT_MS,(s.hardExpires??Infinity)-1):undefined,penaltyDecision:undefined,readyNext:[],nextDeadline:undefined,expires:now+lockedTTL};
 }
 private resolvePenalty(s:RecordState,decision:'accept'|'decline'):RecordState{
   const completed=s.completed;
   if(!completed||completed.replay.result.kind!=='penalty'||s.penaltyDeadline===undefined)return s;
   const after=settlePenalty(completed.before,completed.replay.result,opponent(completed.replay.result.foul.team),decision);
   return {...s,completed:{...completed,after},football:after.match,penaltyDeadline:undefined,penaltyDecision:decision};
 }
 private advance(s:RecordState,now:number):RecordState{
   if(!s.room||!s.guest||!s.completed||s.penaltyDeadline!==undefined)return s;
   const football=s.football??s.completed.after.match;
   if(!canPlay(football))return s;
   const room=nextScrimmage(s.room,football,s.host.digest,s.guest.digest,now);
   return {...s,room,football,completed:undefined,penaltyDeadline:undefined,penaltyDecision:undefined,readyNext:[],nextDeadline:undefined,expires:now+lobbyTTL};
 }
 private async refresh(s:RecordState,now:number):Promise<RecordState|null>{
   if(now>=s.expires){await this.ctx.storage.deleteAll();notifySockets(this.ctx,()=>false);return null;}
   if(s.room?.phase==='selection'&&now>=s.room.deadline){
     s=this.complete({...s,room:expireRoom(s.room,now)},now);await this.save(s);
   }
   if(s.room?.phase==='locked'&&!s.completed){s=this.complete(s,now);await this.save(s);}
   if(s.completed&&s.penaltyDeadline!==undefined&&now>=s.penaltyDeadline){
     s=this.resolvePenalty(s,choosePenalty(s.completed.before,s.completed.replay.result));await this.save(s);
   }
   if(s.room?.phase==='locked'&&s.completed&&s.nextDeadline!==undefined&&now>=s.nextDeadline&&s.readyNext?.length===1){s=this.advance(s,now);await this.save(s);}
   return s;
 }
 async alarm(){
   await this.ctx.blockConcurrencyWhile(async()=>{
     const s=await this.ctx.storage.get<RecordState>(key);if(!s)return;
     const current=await this.refresh(s,Date.now());
     if(current)await this.ctx.storage.setAlarm(alarmAt(current));
   });
 }
 async webSocketMessage(ws:Socket){try{ws.close(1008,'Read only');}catch{}}
 async webSocketClose(ws:Socket){try{ws.close();}catch{}}
 async webSocketError(ws:Socket){try{ws.close(1011,'Reconnect');}catch{}}
 async fetch(req:Request):Promise<Response>{
   const path=new URL(req.url).pathname;
   // Parse bounded network input before entering the storage critical section.
   const input=req.method==='POST'?await body(req):null;
   const p=await principal(req);
   const accountId=req.headers.get('X-Endzone-Verified-Account')??undefined;
   return this.ctx.blockConcurrencyWhile(async()=>{
     const now=Date.now();let s=await this.ctx.storage.get<RecordState>(key);
     if(path==='/events'){
       const raw=ticketProtocol(req);if(!raw||!s||now>=s.expires)return fail('EVENTS_DENIED',403);
       const d=await digest(raw),ticket=s.tickets?.find(t=>t.digest===d&&t.expires>now);
       if(!ticket)return fail('EVENTS_DENIED',403);
       if(ticket.watch?(!s.allowSpectators||!s.spectators?.includes(ticket.principal)):(ticket.principal!==s.host.digest&&ticket.principal!==s.guest?.digest))return fail('EVENTS_DENIED',403);
       s.tickets=(s.tickets??[]).filter(t=>t.expires>now&&t.digest!==d);
       await this.ctx.storage.put(key,s);
       return socketUpgrade(this.ctx,ticket.principal,ticket.watch);
     }
     const watchRoute=path==='/watch'||path==='/watch-state'||path==='/watch-replay'||path==='/unwatch'||path==='/watch-ticket';
     if(s&&watchRoute){if(!p||!s.allowSpectators)return fail('WATCH_DENIED',403);if(path!=='/watch'&&!s.spectators?.includes(p))return fail('WATCH_DENIED',403);}
     if(s&&!watchRoute&&path!=='/create'&&path!=='/join'&&(!p||(p!==s.host.digest&&p!==s.guest?.digest)))return fail('NOT_SEATED',403);
     // A registered seat always requires the verified account context, never a guest bearer alone.
     if(s&&p&&!watchRoute){const seat=p===s.host.digest?s.host:p===s.guest?.digest?s.guest:undefined;
      if(seat?.accountId&&seat.accountId!==accountId)return fail('ACCOUNT_AUTH_REQUIRED',403);}

     if(s)s=(await this.refresh(s,now))??undefined;
     if(path==='/create'&&req.method==='POST'){
       if(s)return fail('ROOM_EXISTS',409);
       if(!validName(input?.name))return fail('INVALID_NAME');
       const secret=p?req.headers.get('Authorization')!.slice(7):token(), d=await digest(secret);
       s={host:{digest:d,name:input.name.trim(),accountId},allowSpectators:input.allowSpectators===true,spectators:[],hardExpires:now+ROOM_MAX_AGE,expires:now+lobbyTTL};
       await this.save(s);return reply({seatToken:secret,state:view(s,d)},201);
     }
     if(!s)return fail('ROOM_NOT_FOUND',404);
     if((path==='/ticket'||path==='/watch-ticket')&&req.method==='POST'){
       if(!p)return fail('EVENTS_DENIED',403);
       const watch=path==='/watch-ticket',raw=token(),ticket={digest:await digest(raw),principal:p,watch,expires:now+20000};
       const tickets=(s.tickets??[]).filter(t=>t.expires>now&&!(t.principal===p&&t.watch===watch));
       if(tickets.length>=12)return fail('EVENTS_CAPACITY',429);
       s.tickets=[...tickets,ticket];await this.ctx.storage.put(key,s);
       return reply({ticket:raw,expires:ticket.expires});
     }
     if(watchRoute){
       if(!p||!s.allowSpectators)return fail('WATCH_DENIED',403);
       if(path==='/watch'&&req.method==='POST'){
         const watchers=new Set(s.spectators??[]);
         if(!watchers.has(p)&&watchers.size>=8)return fail('WATCH_FULL',409);
         watchers.add(p);s={...s,spectators:[...watchers]};await this.save(s);
         return reply({state:view(s,p,true)});
       }
       if(!s.spectators?.includes(p))return fail('WATCH_DENIED',403);
       if(path==='/watch-state'&&req.method==='GET')return reply({state:view(s,p,true)});
       if(path==='/watch-replay'&&req.method==='GET')return s.completed?reply({play:s.completed}):fail('PLAY_NOT_COMPLETE',409);
       if(path==='/unwatch'&&req.method==='POST'){s={...s,spectators:s.spectators.filter(x=>x!==p)};await this.save(s);return reply({closed:true});}
       return fail('METHOD_NOT_ALLOWED',405);
     }
     if(path==='/join'&&req.method==='POST'){
       if(!validName(input?.name))return fail('INVALID_NAME');
       if(p&&(p===s.host.digest||p===s.guest?.digest))return reply({state:view(s,p)});
       if(s.guest)return fail('ROOM_FULL',409);
       const secret=p?req.headers.get('Authorization')!.slice(7):token(),d=await digest(secret);
       s={...s,guest:{digest:d,name:input.name.trim(),accountId},room:openRoom({offense:s.host.digest,defense:d},now),football:exhibitionStart(),readyNext:[],expires:now+lobbyTTL};
       await this.save(s);return reply({seatToken:secret,state:view(s,d)},201);
     }
     if(!p||(p!==s.host.digest&&p!==s.guest?.digest))return fail('NOT_SEATED',403);
     if(path==='/state'&&req.method==='GET')return reply({state:view(s,p)});
     if(path==='/replay'&&req.method==='GET'){
       if(!s.completed)return fail('PLAY_NOT_COMPLETE',409);
       return reply({play:s.completed});
     }
     if(path==='/penalty'&&req.method==='POST'){
       const completed=s.completed;
       if(!completed||input?.round!==completed.round||completed.replay.result.kind!=='penalty')return fail('STALE_ROUND',409);
       const team:Team=p===s.host.digest?'home':'away';
       if(team!==opponent(completed.replay.result.foul.team))return fail('INVALID_PENALTY_TEAM',403);
       const decision=input?.decision;
       if(decision!=='accept'&&decision!=='decline')return fail('INVALID_PENALTY_DECISION');
       if(s.penaltyDeadline===undefined)return s.penaltyDecision===decision?reply({state:view(s,p)}):fail('PENALTY_ALREADY_RESOLVED',409);
       try{s=this.resolvePenalty(s,decision);await this.save(s);return reply({state:view(s,p)});}catch{return fail('INVALID_PENALTY_DECISION',409);}
     }
     if(path==='/next'&&req.method==='POST'){
       if(s.penaltyDeadline!==undefined)return fail('PENALTY_PENDING',409);
       if(!s.room||!s.guest||!s.completed)return fail('PLAY_NOT_COMPLETE',409);
       if(input?.round!==s.room.round)return fail('STALE_ROUND',409);
       const football=s.football??s.completed.after.match;
       if(!canPlay(football))return fail('SERIES_COMPLETE',409);
       const ready=new Set(s.readyNext??[]);ready.add(p);
       if(ready.size===2){s=this.advance(s,now);}
       else{s={...s,readyNext:[...ready],nextDeadline:s.nextDeadline??Math.min(now+NEXT_WAIT_MS,s.expires-1)};}
       await this.save(s);return reply({state:view(s,p)});
     }
     if(path==='/choose'&&req.method==='POST'){
       if(!s.room)return fail('WAITING_FOR_OPPONENT',409);
       if(!input||typeof input.round!=='number'||typeof input.requestId!=='string'||typeof input.play!=='string')return fail('INVALID_COMMAND');
       // Step 102: a personnel package only on a down from scrimmage (validated against the authoritative match).
       if(input.defensePackage!==undefined&&!packageAllowed(s.football??exhibitionStart()))return fail('INVALID_PACKAGE',409);
       if(input.offenseFormation!==undefined&&!packageAllowed(s.football??exhibitionStart()))return fail('INVALID_FORMATION',409);
       try{
         const room=choosePlay(s.room,p,input as Command,now);
         if(room!==s.room){s=this.complete({...s,room},now);await this.save(s);}
         return reply({state:view(s,p)});
       }catch(e){return fail(e instanceof Error?e.message:'INVALID_COMMAND',409);}
     }
     // Explicit departure closes this experimental room without a match reward.
     if(path==='/leave'&&req.method==='POST'){await this.ctx.storage.deleteAll();notifySockets(this.ctx,()=>false);return reply({closed:true});}
     return fail('NOT_FOUND',404);
   });
 }
}
interface RateLimiter{limit(input:{key:string}):Promise<{success:boolean}>}
interface Env extends RegistryEnv,AccountEnv{ENDZONE_PREVIEW_ENABLED?:string;ENDZONE_TRAFFIC:RateLimiter;ENDZONE_CAREER_ENABLED?:string;ENDZONE_REGISTERED_MATCHES?:Namespace;ENDZONE_CAREER_DB?:CareerDbBinding}
export default {
 // Cron trigger: background league runner (no-op unless the career runtime is enabled).
 async scheduled(_event:unknown,env:Env,ctx?:{waitUntil(p:Promise<unknown>):void}){
  const run=runLeagues(env as unknown as RunnerEnv).then(r=>{if(r.enabled)console.log(JSON.stringify({leagueRunner:{...r,errors:r.errors.slice(0,10)}}));});
  if(ctx)ctx.waitUntil(run);else await run;
 },
 async fetch(req:Request,env:Env):Promise<Response>{
   const url=new URL(req.url),origin=req.headers.get('Origin');
   const allowed='https://playvolt-endzone-preview.pages.dev';
   if(origin&&origin!==allowed)return fail('ORIGIN_DENIED',403);
   const cors={'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin'};
   const respond=(r:Response)=>{const out=new Response(r.body,r);for(const [k,v] of Object.entries(cors))out.headers.set(k,v);return out;};
   if(req.method==='OPTIONS')return respond(new Response(null,{status:204}));
   if(url.pathname==='/health'&&req.method==='GET')return respond(reply({service:'endzone-preview',protocol:2,spectators:true,matchmaking:true,privateQueueGroups:true,events:true,accounts:accountEnabled(env),career:env.ENDZONE_CAREER_ENABLED==='true'&&!!env.ENDZONE_REGISTERED_MATCHES&&accountEnabled(env),enabled:env.ENDZONE_PREVIEW_ENABLED==='true'}));
   if(env.ENDZONE_PREVIEW_ENABLED!=='true')return respond(fail('PREVIEW_DISABLED',503));
   try{
    const ip=req.headers.get('CF-Connecting-IP');
    const auth=req.headers.get('Authorization')??'';
    if(!ip)return respond(fail('ADMISSION_REQUIRED',403));
    // Platform-provided IP plus credential-specific key; never log the raw identifiers.
    if(!(await env.ENDZONE_TRAFFIC.limit({key:'endzone:ip:'+await digest(ip)})).success)return respond(fail('RATE_LIMITED',429));
    // Registered matches are separate from exhibitions. No public init, seed, result or reward route.
    if(url.pathname.startsWith('/career/')){
      const match=/^\/career\/matches\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/(state|choose|discipline|athlete-inbox|athlete-response|discussion|start)$/.exec(url.pathname);
      if(!match)return respond(fail('NOT_FOUND',404));
      if(env.ENDZONE_CAREER_ENABLED!=='true'||!env.ENDZONE_REGISTERED_MATCHES||!accountEnabled(env))return respond(fail('CAREER_DISABLED',503));
      if(req.method!==((match[2]==='state'||match[2]==='athlete-inbox')?'GET':'POST'))return respond(fail('METHOD_NOT_ALLOWED',405));
      if(auth.length>8200||!/^Bearer [-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(auth))return respond(fail('ACCOUNT_REQUIRED',401));
      if(!(await env.ENDZONE_TRAFFIC.limit({key:'endzone:career:'+await digest(auth)})).success)return respond(fail('RATE_LIMITED',429));
      const data=req.method==='POST'?(match[2]==='start'?{}:await body(req)):undefined;
      if(data===null)return respond(fail('INVALID_BODY',400));
      // The object independently verifies the JWT, never trusts an asserted user header.
      const headers=new Headers({Authorization:auth,'Content-Type':'application/json'});
      const stub=env.ENDZONE_REGISTERED_MATCHES.get(env.ENDZONE_REGISTERED_MATCHES.idFromName('endzone-career-v1:'+match[1]));
      return respond(await stub.fetch(new Request('https://endzone.internal/'+match[1]+'/'+match[2],{method:req.method,headers,body:data===undefined?undefined:JSON.stringify(data)})));
    }
    // Browser upgrades cannot supply an Authorization header. Only a short-lived room ticket is accepted.
    const events=/^\/rooms\/([a-f0-9]{64})\/events$/.exec(url.pathname);
    if(events){
      if(origin!==allowed||!ticketProtocol(req))return respond(fail('EVENTS_DENIED',403));
      const stub=env.ENDZONE_ROOMS.get(env.ENDZONE_ROOMS.idFromString(events[1]));
      const upgraded=await stub.fetch(new Request('https://endzone.internal/events',req));
      return upgraded.status===101?upgraded:respond(upgraded);
    }
    // Only the gateway may assert a verified account to internal objects.
    const headers=new Headers(req.headers);headers.delete('X-Endzone-Verified-Account');
    let registered=false;
    if(!/^Bearer [a-f0-9]{64}$/.test(auth)){
      if(!auth.startsWith('Bearer ')||!accountEnabled(env))return respond(fail('NOT_SEATED',403));
      const user=await verifiedAccount(auth.slice(7),env);
      if(!user)return respond(fail('ACCOUNT_AUTH_REQUIRED',401));
      headers.set('Authorization','Bearer '+await accountCredential(user,env));
      headers.set('X-Endzone-Verified-Account',user);registered=true;
    }
    if(!(await env.ENDZONE_TRAFFIC.limit({key:'endzone:seat:'+await digest(headers.get('Authorization')!.slice(7))})).success)return respond(fail('RATE_LIMITED',429));
    // Read bounded JSON once; do not transfer the original request stream or stale length headers.
    const payload=req.method==='POST'?(req.body?await body(req):{}):undefined;
    if(payload===null)return respond(fail('INVALID_BODY',400));
    headers.delete('Content-Length');headers.delete('Transfer-Encoding');
    if(req.method==='POST')headers.set('Content-Type','application/json');
    const forward=(path:string)=>new Request('https://endzone.internal/'+path,{method:req.method,headers,body:payload===undefined?undefined:JSON.stringify(payload)});
    async function admissionResponse(r:Response){
      if(!registered||!r.ok)return respond(r);
      const data=await r.json() as Record<string,unknown>;delete data.seatToken;
      return respond(reply({...data,registered:true},r.status));
    }
    const join=/^\/rooms\/([0-9]{6})\/join$/.exec(url.pathname);
    const watch=/^\/rooms\/([0-9]{6})\/watch$/.exec(url.pathname);
    const m=/^\/rooms\/([a-f0-9]{64})\/(state|choose|leave|replay|next|penalty|watch-state|watch-replay|unwatch|ticket|watch-ticket)$/.exec(url.pathname);
    const create=url.pathname==='/rooms'&&req.method==='POST';
    const quick=url.pathname==='/matchmaking'&&req.method==='POST';
    if(create||quick||(join||watch)&&req.method==='POST'||m?.[2]==='leave'&&req.method==='POST'){
      const path=quick?'matchmake':create?'create':join?'join/'+join[1]:watch?'watch/'+watch[1]:'leave/'+m![1];
      const stub=env.ENDZONE_REGISTRY.get(env.ENDZONE_REGISTRY.idFromName('endzone-preview-v1'));
      return admissionResponse(await stub.fetch(forward(path)));
    }
    if(!m)return respond(fail('NOT_FOUND',404));
    if((['state','replay','watch-state','watch-replay'].includes(m[2]))?req.method!=='GET':req.method!=='POST')return respond(fail('METHOD_NOT_ALLOWED',405));
    const stub=env.ENDZONE_ROOMS.get(env.ENDZONE_ROOMS.idFromString(m[1]));
    return respond(await stub.fetch(forward(m[2])));
   }catch{return respond(fail('ROOM_UNAVAILABLE',503));}
 }
};
