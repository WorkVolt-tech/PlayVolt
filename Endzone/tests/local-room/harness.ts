/**
 * Step 99: the real room server (server/worker.ts: gateway, EndzoneRoom, EndzoneRegistry) in memory, for browser
 * fixtures. A fixture bundles this file with esbuild and answers the app's room requests with `handle()`, so the
 * Online screen runs against the same server code as the deployed Worker, without network access. Durable Object
 * storage is a Map per object; alarms are timers; there are no WebSockets (the client then polls, as it does when
 * its event socket drops).
 * Step 100: Career matches too — the registered match object (server/registeredMatchObject.ts) behind the real
 * gateway, with Supabase sign-in and the Career database bridge replaced by local stand-ins: a bearer token
 * `home.<x>.<y>` / `away.<x>.<y>` signs in as the home / away coach, and the bridge hands out a default locked
 * roster (the starting AI squads, as in server/registeredMatchObject.test.ts) for any match ID and accepts
 * acknowledgements and settlements. Nothing here is used by the deployed Worker.
 */
import worker,{EndzoneRoom,type Context,type Store} from '../../server/worker';
import {EndzoneRegistry,type Namespace,type Stub} from '../../server/registry';
import {EndzoneRegisteredMatch,type RegisteredStorage} from '../../server/registeredMatchObject';
import type {CareerTransaction} from '../../server/careerSessionStore';
import type {LockedMatchRoster,LockedPlayer} from '../../server/registeredCareerRoster';
import {makeStartingRoster} from '../../shared/coachRoster';
import {freshHealth} from '../../shared/athleteHealth';

type Durable={fetch(req:Request):Promise<Response>;alarm?():Promise<void>};
function context(alarm:()=>Promise<void>|void):Context{
 const values=new Map<string,unknown>();let timer:ReturnType<typeof setTimeout>|undefined;
 const storage:Store={
  async get<T>(k:string){return structuredClone(values.get(k)) as T|undefined;},
  async put(k,v){values.set(k,structuredClone(v));},
  async deleteAll(){values.clear();if(timer)clearTimeout(timer);timer=undefined;},
  // unref: a pending room alarm must not keep a finished test process alive.
  async setAlarm(t){if(timer)clearTimeout(timer);timer=setTimeout(()=>void alarm(),Math.max(0,t-Date.now()));(timer as {unref?:()=>void}).unref?.();},
 };
 let tail:Promise<unknown>=Promise.resolve();
 return {storage,blockConcurrencyWhile<T>(fn:()=>Promise<T>){const r=tail.then(fn);tail=r.catch(()=>undefined);return r;}};
}
function namespace(make:(ctx:Context)=>Durable):Namespace{
 const objects=new Map<string,Durable>();let next=0;
 const get=(id:string):Stub=>{
  let o=objects.get(id);
  if(!o){const slot:{object?:Durable}={};slot.object=make(context(()=>slot.object?.alarm?.()));o=slot.object;objects.set(id,o);}
  return {fetch:(req:Request)=>o!.fetch(req)};
 };
 return {newUniqueId:()=>{const id=(++next).toString(16).padStart(64,'0');return {toString:()=>id};},idFromString:id=>id,idFromName:name=>'name:'+name,get:id=>get(String(id))};
}
export const CAREER_HOME='10000000-0000-4000-8000-000000000001',CAREER_AWAY='10000000-0000-4000-8000-000000000002';
// Stand-in for Supabase Auth: the first token segment names the coach.
const signIn=async(_url:RequestInfo|URL,init?:RequestInit)=>{
 const who=(new Headers(init?.headers).get('Authorization')??'').slice(7).split('.')[0];
 const id=who==='home'?CAREER_HOME:who==='away'?CAREER_AWAY:null;
 return id?Response.json({id,role:'authenticated',is_anonymous:false}):Response.json({},{status:401});
};
const lockedRoster=(matchId:string):LockedMatchRoster=>{
 const rows=(side:'home'|'away',owner:string):LockedPlayer[]=>makeStartingRoster().map(p=>({id:matchId+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:p.rating,contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0}));
 return {matchId,homeUser:CAREER_HOME,awayUser:CAREER_AWAY,status:'locked',home:rows('home',CAREER_HOME),away:rows('away',CAREER_AWAY)};
};
// Stand-in for the Career database bridge (server/careerDbBridge.ts).
const careerDb={fetch:async(req:Request)=>{
 const path=new URL(req.url).pathname.slice(1),body=await req.json() as {p_match?:string};
 const data=path==='prepare'?lockedRoster(body.p_match!):path==='league-due'?[]:path==='league-advance'?0:true;
 return Response.json({data});
}};
function registeredNamespace(make:(storage:RegisteredStorage)=>EndzoneRegisteredMatch):Namespace{
 const objects=new Map<string,EndzoneRegisteredMatch>();
 const get=(id:string):Stub=>{
  let o=objects.get(id);
  if(!o){
   let data=new Map<string,unknown>(),tail:Promise<unknown>=Promise.resolve(),timer:ReturnType<typeof setTimeout>|undefined;
   const storage:RegisteredStorage={
    transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>){
     const run=tail.then(async()=>{const draft=new Map([...data].map(([k,v])=>[k,structuredClone(v)]));
      const result=await fn({get:async<V>(k:string)=>draft.get(k) as V|undefined,put:async<V>(k:string,v:V)=>{draft.set(k,structuredClone(v));}});
      data=draft;return result;});
     tail=run.catch(()=>undefined);return run;
    },
    async setAlarm(t){if(timer)clearTimeout(timer);timer=setTimeout(()=>void o!.alarm(),Math.max(0,t-Date.now()));(timer as {unref?:()=>void}).unref?.();},
   };
   o=make(storage);objects.set(id,o);
  }
  return {fetch:(req:Request)=>o!.fetch(req)};
 };
 return {newUniqueId:()=>{throw Error('not used');},idFromString:id=>id,idFromName:name=>'name:'+name,get:id=>get(String(id))};
}
const env:Record<string,unknown>={ENDZONE_PREVIEW_ENABLED:'true',ENDZONE_TRAFFIC:{limit:async()=>({success:true})},
 ENDZONE_CAREER_ENABLED:'true',ENDZONE_AUTH_PUBLIC_KEY:'local',ENDZONE_ACCOUNT_KEY:'a'.repeat(64),ENDZONE_CAREER_DB:careerDb};
env.ENDZONE_REGISTERED_MATCHES=registeredNamespace(storage=>new EndzoneRegisteredMatch({storage},env as never,signIn as typeof fetch));
env.ENDZONE_ROOMS=namespace(ctx=>new EndzoneRoom(ctx));
env.ENDZONE_REGISTRY=namespace(ctx=>new EndzoneRegistry(ctx,env as never));

export async function handle(input:{url:string;method:string;headers:Record<string,string>;body?:string}){
 const headers=new Headers(input.headers);headers.set('CF-Connecting-IP','127.0.0.1');
 const req=new Request(input.url,{method:input.method,headers,body:input.method==='GET'||input.method==='HEAD'?undefined:input.body});
 const res=await worker.fetch(req,env as never);
 const out:Record<string,string>={};res.headers.forEach((value,key)=>{out[key]=value;});
 return {status:res.status,headers:out,body:await res.text()};
}
