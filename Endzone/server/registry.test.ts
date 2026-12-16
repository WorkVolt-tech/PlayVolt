import {describe,it,expect} from 'vitest';
import {EndzoneRegistry,allocateCode,admitRate,prune,type Namespace,type RegistryEnv} from './registry';
import {EndzoneRoom,type Context,type Store} from './worker';
function context():Context{
 const values=new Map<string,unknown>();let tail:Promise<unknown>=Promise.resolve();
 const storage:Store={async get<T>(k:string){return structuredClone(values.get(k)) as T|undefined},async put(k,v){values.set(k,structuredClone(v))},async deleteAll(){values.clear()},async setAlarm(){}};
 return {storage,blockConcurrencyWhile(fn){const r=tail.then(fn);tail=r.catch(()=>undefined);return r}};
}
function fixture(){
 const rooms=new Map<string,EndzoneRoom>();let n=0;
 const ns:Namespace={newUniqueId(){return {toString:()=>String(++n).padStart(64,'0')}},idFromString:id=>id,idFromName:name=>name,get(id){const k=String(id);if(!rooms.has(k))rooms.set(k,new EndzoneRoom(context()));return rooms.get(k)!;}};
 const registry=new EndzoneRegistry(context(),{ENDZONE_ROOMS:ns} as RegistryEnv);
 const call=async(path:string,secret:string,ip='test-ip')=>{const r=await registry.fetch(new Request('https://test/'+path,{method:'POST',headers:{Authorization:'Bearer '+secret,'CF-Connecting-IP':ip},body:JSON.stringify({name:'Guest'})}));return {status:r.status,data:await r.json()};};
 return {call};
}
describe('short-code admission registry',()=>{
 it('allocates unique six-digit codes and limits attempts',()=>{
 const s={codes:{'100000':{id:'a',expires:100}},members:{},rates:{}};let count=0;
 expect(allocateCode(s,()=>count++)).toBe('100001');
 for(let i=0;i<12;i++)expect(admitRate(s,'ip',0)).toBe(true);
 expect(admitRate(s,'ip',0)).toBe(false);prune(s,60001);expect(admitRate(s,'ip',60001)).toBe(true);
 });
 it('recovers lost admission replies and prevents cross-room joining with one guest credential',async()=>{
 const f=fixture(),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
 const x=await f.call('create',a),y=await f.call('create',b);expect(x.status).toBe(201);expect(x.data.roomCode).toMatch(/^\d{6}$/);expect(x.data.roomCode).not.toBe(y.data.roomCode);
 expect((await f.call('create',a)).data.roomId).toBe(x.data.roomId);
 expect((await f.call('join/'+y.data.roomCode,a)).status).toBe(409);
 const guest=await f.call('join/'+x.data.roomCode,c);expect(guest.status).toBe(201);expect(guest.data.roomId).toBe(x.data.roomId);
 expect((await f.call('join/'+x.data.roomCode,c)).data.seatToken).toBe(c);
 expect((await f.call('leave/'+x.data.roomId,c)).status).toBe(200);
 expect((await f.call('create',a)).status).toBe(201);
 });
});
