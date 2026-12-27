/**
 * Step 99: the real room server (server/worker.ts: gateway, EndzoneRoom, EndzoneRegistry) in memory, for browser
 * fixtures. A fixture bundles this file with esbuild and answers the app's room requests with `handle()`, so the
 * Online screen runs against the same server code as the deployed Worker, without network access. Durable Object
 * storage is a Map per object; alarms are timers; there are no WebSockets (the client then polls, as it does when
 * its event socket drops).
 */
import worker,{EndzoneRoom,type Context,type Store} from '../../server/worker';
import {EndzoneRegistry,type Namespace,type Stub} from '../../server/registry';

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
const env:Record<string,unknown>={ENDZONE_PREVIEW_ENABLED:'true',ENDZONE_TRAFFIC:{limit:async()=>({success:true})}};
env.ENDZONE_ROOMS=namespace(ctx=>new EndzoneRoom(ctx));
env.ENDZONE_REGISTRY=namespace(ctx=>new EndzoneRegistry(ctx,env as never));

export async function handle(input:{url:string;method:string;headers:Record<string,string>;body?:string}){
 const headers=new Headers(input.headers);headers.set('CF-Connecting-IP','127.0.0.1');
 const req=new Request(input.url,{method:input.method,headers,body:input.method==='GET'||input.method==='HEAD'?undefined:input.body});
 const res=await worker.fetch(req,env as never);
 const out:Record<string,string>={};res.headers.forEach((value,key)=>{out[key]=value;});
 return {status:res.status,headers:out,body:await res.text()};
}
