import {openRoom,choosePlay,expireRoom,projectRoom,type Room,type Command} from '../shared/matchRoom';

import {settleLockedPlay,exhibitionStart,type CompletedPlay} from './exhibition';
import {nextScrimmage} from '../shared/scrimmageSeries';
import type {Match} from '../shared/football';
import {canPlay} from '../shared/specialTeams';

// Regulation exhibition, no persistent rewards or career writes.
export type Seat = {digest:string; name:string};
export type RecordState = {host:Seat; guest?:Seat; room?:Room; completed?:CompletedPlay; football?:Match; readyNext?:string[]; expires:number};
export interface Store {
 get<T>(key:string):Promise<T|undefined>;
 put<T>(key:string,value:T):Promise<void>;
 deleteAll():Promise<void>;
 setAlarm(time:number):Promise<void>;
}
export interface Context {
 storage:Store;
 blockConcurrencyWhile<T>(fn:()=>Promise<T>):Promise<T>;
}
const key='endzone_room';
const lobbyTTL=30*60*1000, lockedTTL=10*60*1000;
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
 return typeof value==='string'&&value.trim().length>=2&&value.trim().length<=32&&!/[\u0000-\u001f\u007f]/.test(value);
}
function view(s:RecordState,p:string){
 const name=(digest?:string)=>digest===s.host.digest?s.host.name:digest===s.guest?.digest?s.guest?.name??null:null;
 const projected=s.room?projectRoom(s.room,p):null;
 const football=s.football??s.completed?.after.match??(s.room?exhibitionStart():null);
 return {phase:s.room?.phase??'lobby',names:{offense:s.room?name(s.room.seats.offense):s.host.name,defense:s.room?name(s.room.seats.defense):null},team:p===s.host.digest?'home':'away',side:projected?.side??(p===s.host.digest?'offense':'defense'),match:projected,football,completed:s.completed?{round:s.completed.round,outcome:s.completed.after.outcome,endReason:s.completed.replay.endReason,frames:s.completed.replay.frames.length}:null,canContinue:Boolean(s.completed&&football&&canPlay(football)),nextReady:{self:Boolean(s.readyNext?.includes(p)),count:s.readyNext?.length??0},expires:s.expires,serverNow:Date.now()};
}
export class EndzoneRoom {
 constructor(private ctx:Context){}
 private async save(s:RecordState){
   // Schedule first: a failed save cannot strand a newly written room without an alarm.
   await this.ctx.storage.setAlarm(s.room?.phase==='selection'?s.room.deadline:s.expires);
   await this.ctx.storage.put(key,s);
 }
 private complete(s:RecordState,now:number):RecordState{
   if(s.room?.phase!=='locked'||s.completed)return s;
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];
   const completed=settleLockedPlay(s.room,seed,s.football??exhibitionStart());
   return {...s,completed,football:completed.after.match,readyNext:[],expires:now+lockedTTL};
 }
 private async refresh(s:RecordState,now:number):Promise<RecordState|null>{
   if(now>=s.expires){await this.ctx.storage.deleteAll();return null;}
   if(s.room?.phase==='selection'&&now>=s.room.deadline){
     s=this.complete({...s,room:expireRoom(s.room,now)},now);await this.save(s);
   }
   if(s.room?.phase==='locked'&&!s.completed){s=this.complete(s,now);await this.save(s);}
   return s;
 }
 async alarm(){
   await this.ctx.blockConcurrencyWhile(async()=>{
     const s=await this.ctx.storage.get<RecordState>(key);if(!s)return;
     const current=await this.refresh(s,Date.now());
     if(current)await this.ctx.storage.setAlarm(current.room?.phase==='selection'?current.room.deadline:current.expires);
   });
 }
 async fetch(req:Request):Promise<Response>{
   const path=new URL(req.url).pathname;
   // Parse bounded network input before entering the storage critical section.
   const input=req.method==='POST'?await body(req):null;
   const p=await principal(req);
   return this.ctx.blockConcurrencyWhile(async()=>{
     const now=Date.now();let s=await this.ctx.storage.get<RecordState>(key);
     if(s)s=(await this.refresh(s,now))??undefined;
     if(path==='/create'&&req.method==='POST'){
       if(s)return fail('ROOM_EXISTS',409);
       if(!validName(input?.name))return fail('INVALID_NAME');
       const secret=token(), d=await digest(secret);
       s={host:{digest:d,name:input.name.trim()},expires:now+lobbyTTL};
       await this.save(s);return reply({seatToken:secret,state:view(s,d)},201);
     }
     if(!s)return fail('ROOM_NOT_FOUND',404);
     if(path==='/join'&&req.method==='POST'){
       if(!validName(input?.name))return fail('INVALID_NAME');
       if(p&&(p===s.host.digest||p===s.guest?.digest))return reply({state:view(s,p)});
       if(s.guest)return fail('ROOM_FULL',409);
       const secret=token(),d=await digest(secret);
       s={...s,guest:{digest:d,name:input.name.trim()},room:openRoom({offense:s.host.digest,defense:d},now),football:exhibitionStart(),readyNext:[],expires:now+lobbyTTL};
       await this.save(s);return reply({seatToken:secret,state:view(s,d)},201);
     }
     if(!p||(p!==s.host.digest&&p!==s.guest?.digest))return fail('NOT_SEATED',403);
     if(path==='/state'&&req.method==='GET')return reply({state:view(s,p)});
     if(path==='/replay'&&req.method==='GET'){
       if(!s.completed)return fail('PLAY_NOT_COMPLETE',409);
       return reply({play:s.completed});
     }
     if(path==='/next'&&req.method==='POST'){
       if(!s.room||!s.guest||!s.completed)return fail('PLAY_NOT_COMPLETE',409);
       if(input?.round!==s.room.round)return fail('STALE_ROUND',409);
       const football=s.football??s.completed.after.match;
       if(!canPlay(football))return fail('SERIES_COMPLETE',409);
       const ready=new Set(s.readyNext??[]);ready.add(p);
       if(ready.size===2){
         const room=nextScrimmage(s.room,football,s.host.digest,s.guest.digest,now);
         s={...s,room,football,completed:undefined,readyNext:[],expires:now+lobbyTTL};
       }else{s={...s,readyNext:[...ready]};}
       await this.save(s);return reply({state:view(s,p)});
     }
     if(path==='/choose'&&req.method==='POST'){
       if(!s.room)return fail('WAITING_FOR_OPPONENT',409);
       if(!input||typeof input.round!=='number'||typeof input.requestId!=='string'||typeof input.play!=='string')return fail('INVALID_COMMAND');
       try{
         const room=choosePlay(s.room,p,input as Command,now);
         if(room!==s.room){s=this.complete({...s,room},now);await this.save(s);}
         return reply({state:view(s,p)});
       }catch(e){return fail(e instanceof Error?e.message:'INVALID_COMMAND',409);}
     }
     // Explicit departure closes this experimental room without a match reward.
     if(path==='/leave'&&req.method==='POST'){await this.ctx.storage.deleteAll();return reply({closed:true});}
     return fail('NOT_FOUND',404);
   });
 }
}
interface Stub{fetch(req:Request):Promise<Response>}
interface Namespace{newUniqueId():{toString():string};idFromString(id:string):unknown;get(id:unknown):Stub}
interface Env{ENDZONE_ROOMS:Namespace;ENDZONE_PREVIEW_ENABLED?:string}
export default {
 async fetch(req:Request,env:Env):Promise<Response>{
   const url=new URL(req.url);
   if(url.pathname==='/health'&&req.method==='GET')return reply({service:'endzone-preview',protocol:1,enabled:env.ENDZONE_PREVIEW_ENABLED==='true'});
   // Keep the public preview disabled until rate limits, room identity and client tests are verified.
   if(env.ENDZONE_PREVIEW_ENABLED!=='true')return fail('PREVIEW_DISABLED',503);
   const origin=req.headers.get('Origin');
   const allowed='https://playvolt-endzone-preview.pages.dev';
   if(origin&&origin!==allowed)return fail('ORIGIN_DENIED',403);
   const cors={'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin'};
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
   let roomId:string,action:string;
   if(url.pathname==='/rooms'&&req.method==='POST'){roomId=env.ENDZONE_ROOMS.newUniqueId().toString();action='create';}
   else{
     const m=/^\/rooms\/([a-f0-9]{64})\/(join|state|choose|leave|replay|next)$/.exec(url.pathname);
     if(!m)return fail('NOT_FOUND',404);
     [,roomId,action]=m;
   }
   let response:Response;
   try{const stub=env.ENDZONE_ROOMS.get(env.ENDZONE_ROOMS.idFromString(roomId));
     const forwarded=new Request('https://endzone.internal/'+action,req);
     const result=await stub.fetch(forwarded);
     if(action==='create'&&result.ok){const data=await result.json() as object;response=reply({...data,roomId},result.status);}
     else response=result;
   }catch{return fail('ROOM_UNAVAILABLE',503);}
   const out=new Response(response.body,response);for(const [k,v] of Object.entries(cors))out.headers.set(k,v);return out;
 }
};
