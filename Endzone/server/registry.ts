// Admission is serialized in a separate Durable Object. No raw IPs or credentials are stored.
import type {Context} from './worker';
export interface Stub{fetch(req:Request):Promise<Response>}
export interface Namespace{newUniqueId():{toString():string};idFromString(id:string):unknown;idFromName(name:string):unknown;get(id:unknown):Stub}
export interface RegistryEnv{ENDZONE_ROOMS:Namespace;ENDZONE_REGISTRY:Namespace}
export const ROOM_MAX_AGE=4*60*60*1000;
const KEY='endzone_registry',MAX_ROOMS=128,MAX_RATE_KEYS=512;
type Entry={id:string;expires:number;matchUntil?:number;queuedAt?:number;queueGroup?:string};
export const MATCH_WAIT_MS=90000;
type Admission={code:string;expires:number};
type Rate={count:number;until:number};
type Registry={codes:Record<string,Entry>;members:Record<string,Admission>;rates:Record<string,Rate>};
const empty=():Registry=>({codes:{},members:{},rates:{}});
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status:number)=>json({error},status);
async function hash(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');}
export function prune(s:Registry,now:number){
 for(const [k,v] of Object.entries(s.codes)){if(v.expires<=now)delete s.codes[k];else if(v.matchUntil!==undefined&&v.matchUntil<=now){delete v.matchUntil;delete v.queuedAt;delete v.queueGroup;}}
 for(const [k,v] of Object.entries(s.members))if(v.expires<=now||!s.codes[v.code])delete s.members[k];
 for(const [k,v] of Object.entries(s.rates))if(v.until<=now)delete s.rates[k];
}
export function admitRate(s:Registry,key:string,now:number){
 const r=s.rates[key];
 if(!r&&Object.keys(s.rates).length>=MAX_RATE_KEYS)return false;
 if(r&&r.count>=12)return false;
 s.rates[key]=r?{...r,count:r.count+1}:{count:1,until:now+60000};return true;
}
export function allocateCode(s:Registry,random:()=>number=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
 if(Object.keys(s.codes).length>=MAX_ROOMS)return null;
 for(let i=0;i<32;i++){const code=String(100000+random()%900000);if(!s.codes[code])return code;}
 return null;
}
export class EndzoneRegistry{
 constructor(private ctx:Context,private env:RegistryEnv){}
 async alarm(){await this.ctx.blockConcurrencyWhile(async()=>{const s=await this.ctx.storage.get<Registry>(KEY);if(!s)return;prune(s,Date.now());await this.ctx.storage.put(KEY,s);if(Object.keys(s.codes).length||Object.keys(s.rates).length)await this.ctx.storage.setAlarm(Date.now()+60000);});}
 async fetch(req:Request):Promise<Response>{
  const auth=req.headers.get('Authorization')??'',ip=req.headers.get('CF-Connecting-IP')??'';
  if(!/^Bearer [a-f0-9]{64}$/.test(auth)||!ip)return fail('ADMISSION_REQUIRED',403);
  const member=await hash(auth.slice(7)),ipHash=await hash('ip:'+ip);
  const path=new URL(req.url).pathname;
  const accountId=req.headers.get('X-Endzone-Verified-Account');
  const quick=path==='/matchmake';
  const join=/^\/join\/([0-9]{6})$/.exec(path),watch=/^\/watch\/([0-9]{6})$/.exec(path),leave=/^\/leave\/([a-f0-9]{64})$/.exec(path);
  if(req.method!=='POST'||(!join&&!watch&&!leave&&!quick&&path!=='/create'))return fail('NOT_FOUND',404);
  // Gateway only forwards bounded JSON for admission; read before serializing.
  const raw=leave?'{}':await boundedBody(req);if(raw===null)return fail('INVALID_BODY',400);
  return this.ctx.blockConcurrencyWhile(async()=>{
   const now=Date.now(),s=await this.ctx.storage.get<Registry>(KEY)??empty();prune(s,now);
   const save=async()=>{await this.ctx.storage.setAlarm(now+60000);await this.ctx.storage.put(KEY,s);};
   const call=(id:string,action:string,body?:string)=>this.env.ENDZONE_ROOMS.get(this.env.ENDZONE_ROOMS.idFromString(id)).fetch(new Request('https://endzone.internal/'+action,{method:body===undefined?'GET':'POST',headers:{Authorization:auth,'Content-Type':'application/json',...(accountId?{'X-Endzone-Verified-Account':accountId}:{})},body}));
   const remove=(code:string)=>{delete s.codes[code];for(const [k,v] of Object.entries(s.members))if(v.code===code)delete s.members[k];};
   if(leave){
    const admission=s.members[member];
    if(!admission||s.codes[admission.code]?.id!==leave[1])return fail('NOT_SEATED',403);
    const result=await call(leave[1],'leave','{}');
    if(result.ok||result.status===404){for(const [code,e] of Object.entries(s.codes))if(e.id===leave[1])remove(code);await save();}
    return result;
   }
   if(!admitRate(s,ipHash,now)){await save();return fail('RATE_LIMITED',429);}
   await save();
   if(watch){
    const entry=s.codes[watch[1]];if(!entry)return fail('ROOM_NOT_FOUND',404);
    const result=await call(entry.id,'watch','{}');
    if(!result.ok)return result;
    return json({...await result.json() as object,roomId:entry.id,roomCode:watch[1],seatToken:auth.slice(7)},result.status);
   }
   const previous=s.members[member];
   if(previous){
    const entry=s.codes[previous.code];
    const existing=await call(entry.id,'state');
    if(existing.ok){
      if(join&&join[1]!==previous.code)return fail('ALREADY_IN_ROOM',409);
      return json({...await existing.json() as object,roomId:entry.id,roomCode:previous.code,seatToken:auth.slice(7)});
    }
    if(existing.status!==404&&existing.status!==403)return fail('ROOM_UNAVAILABLE',503);
    if(existing.status===404)remove(previous.code);else delete s.members[member];
    await save();
   }
   if(quick){
    // The same registry owns manual invitations and quick matches, so admission is serialized.
    // Validate the new coach before touching another person's waiting room.
    let input:Record<string,unknown>;try{input=JSON.parse(raw);}catch{return fail('INVALID_BODY',400);}
    if(!input||typeof input.name!=='string'||input.name.trim().length<2||input.name.trim().length>32||/[\u0000-\u001f\u007f]/.test(input.name))return fail('INVALID_NAME',400); // eslint-disable-line no-control-regex -- strips control characters from names on purpose
    // Optional unranked private queue group; ordinary matchmaking remains global.
    const group=input.queueGroup===undefined?undefined:input.queueGroup;
    if(group!==undefined&&(typeof group!=='string'||!/^[a-f0-9]{32}$/.test(group)))return fail('INVALID_QUEUE_GROUP',400);
    const candidates=Object.entries(s.codes).filter(([,e])=>(e.matchUntil??0)>now&&e.queueGroup===group).sort((a,b)=>(a[1].queuedAt??0)-(b[1].queuedAt??0));
    for(const [code,entry] of candidates.slice(0,4)){
      // Reserve before calling the room. A successful join, even with a lost reply, is recoverable.
      delete entry.matchUntil;delete entry.queuedAt;delete entry.queueGroup;
      s.members[member]={code,expires:entry.expires};await save();
      const result=await call(entry.id,'join',raw);
      if(result.ok)return json({...await result.json() as object,roomId:entry.id,roomCode:code,seatToken:auth.slice(7)},result.status);
      delete s.members[member];if(result.status===404)remove(code);
      await save();
      if(result.status!==404&&result.status!==409)return result;
    }
   }
   const code=join?join[1]:allocateCode(s);
   if(!code)return fail('ROOM_CAPACITY',503);
   if(join&&!s.codes[code])return fail('ROOM_NOT_FOUND',404);
   const entry=s.codes[code]??{id:this.env.ENDZONE_ROOMS.newUniqueId().toString(),expires:now+ROOM_MAX_AGE};
   // Reserve before the cross-object request. A lost response can recover the seat via state.
   if(quick){entry.matchUntil=now+MATCH_WAIT_MS;entry.queuedAt=now;const group=JSON.parse(raw).queueGroup;if(group!==undefined)entry.queueGroup=group;}
   if(join){delete entry.matchUntil;delete entry.queuedAt;}
   s.codes[code]=entry;s.members[member]={code,expires:entry.expires};await save();
   const result=await call(entry.id,join?'join':'create',raw);
   if(!result.ok){
    delete s.members[member];if(!join||result.status===404)remove(code);await save();return result;
   }
   return json({...await result.json() as object,roomId:entry.id,roomCode:code,seatToken:auth.slice(7)},result.status);
  });
 }
}
async function boundedBody(req:Request):Promise<string|null>{
 const reader=req.body?.getReader();if(!reader)return null;
 let size=0;const chunks:Uint8Array[]=[];
 while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>2048){await reader.cancel();return null;}chunks.push(r.value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 return new TextDecoder().decode(bytes);
}
