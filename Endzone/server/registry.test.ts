import {describe,it,expect,vi,afterEach} from 'vitest';
afterEach(()=>vi.restoreAllMocks());
import {EndzoneRegistry,allocateCode,admitRate,prune,type Namespace,type RegistryEnv} from './registry';
import worker,{EndzoneRoom,type Context,type Store} from './worker';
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
 const registryNS:Namespace={...ns,get:()=>registry};
 const gateway=async(path:string,secret:string,body?:object)=>{const res=await worker.fetch(new Request('https://test'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+secret,'CF-Connecting-IP':'test-ip'},body:body===undefined?undefined:JSON.stringify(body)}),{ENDZONE_ROOMS:ns,ENDZONE_REGISTRY:registryNS,ENDZONE_PREVIEW_ENABLED:'true',ENDZONE_TRAFFIC:{limit:async()=>({success:true})}});return {status:res.status,data:await res.json()};};
 return {call,gateway};
}
describe('short-code admission registry',()=>{
 it('allocates unique six-digit codes and limits attempts',()=>{
 const s={codes:{'100000':{id:'a',expires:100}},members:{},rates:{}};let count=0;
 expect(allocateCode(s,()=>count++)).toBe('100001');
 for(let i=0;i<12;i++)expect(admitRate(s,'ip',0)).toBe(true);
 expect(admitRate(s,'ip',0)).toBe(false);prune(s,60001);expect(admitRate(s,'ip',60001)).toBe(true);
 });
 it('routes a six-digit spectator invite through gateway, registry and room',async()=>{
 const f=fixture(),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
 const created=await f.gateway('/rooms',a,{name:'Alpha',allowSpectators:true});expect(created.status).toBe(201);
 const joined=await f.gateway('/rooms/'+created.data.roomCode+'/join',b,{name:'Beta'});expect(joined.status).toBe(201);
 const watched=await f.gateway('/rooms/'+created.data.roomCode+'/watch',c,{});expect(watched.status).toBe(200);expect(watched.data.state.spectator).toBe(true);
 expect((await f.gateway('/rooms/'+created.data.roomId+'/watch-state',c)).status).toBe(200);
 expect((await f.gateway('/rooms/'+created.data.roomId+'/leave',c,{})).status).toBe(403);
 });
 it('pairs two quick-match coaches exactly once and preserves existing membership',async()=>{
 const f=fixture(),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
 const first=await f.gateway('/matchmaking',a,{name:'Alpha'});expect(first.status).toBe(201);expect(first.data.state.phase).toBe('lobby');
 const second=await f.gateway('/matchmaking',b,{name:'Beta'});expect(second.status).toBe(201);expect(second.data.roomId).toBe(first.data.roomId);expect(second.data.state.phase).toBe('selection');
 expect((await f.gateway('/matchmaking',a,{name:'Alpha'})).data.roomId).toBe(first.data.roomId);
 const third=await f.gateway('/matchmaking',c,{name:'Gamma'});expect(third.data.roomId).not.toBe(first.data.roomId);
 expect((await f.gateway('/rooms/'+third.data.roomId+'/leave',c,{})).status).toBe(200);
 });
 it('does not match private invitations or expired queue entries',async()=>{
 let now=100000;vi.spyOn(Date,'now').mockImplementation(()=>now);
 const f=fixture(),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
 const privateRoom=await f.gateway('/rooms',a,{name:'Alpha'});
 const queued=await f.gateway('/matchmaking',b,{name:'Beta'});expect(queued.data.roomId).not.toBe(privateRoom.data.roomId);
 now+=91000;
 const fresh=await f.gateway('/matchmaking',c,{name:'Gamma'});expect(fresh.data.roomId).not.toBe(queued.data.roomId);
 expect((await f.gateway('/rooms/'+queued.data.roomId+'/state',b)).status).toBe(200);
 });
 it('removes a queued room when a manual invitation fills it or the host leaves',async()=>{
 const f=fixture(),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),d='d'.repeat(64);
 const first=await f.gateway('/matchmaking',a,{name:'Alpha'});
 expect((await f.gateway('/rooms/'+first.data.roomCode+'/join',b,{name:'Beta'})).status).toBe(201);
 const next=await f.gateway('/matchmaking',c,{name:'Gamma'});expect(next.data.roomId).not.toBe(first.data.roomId);
 await f.gateway('/rooms/'+next.data.roomId+'/leave',c,{});
 const last=await f.gateway('/matchmaking',d,{name:'Delta'});expect(last.data.roomId).not.toBe(next.data.roomId);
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

it('isolates concurrent private matchmaking groups from the public queue',async()=>{
 const f=fixture(),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),d='d'.repeat(64),e='e'.repeat(64);
 const group='1'.repeat(32),other='2'.repeat(32);
 const publicRoom=await f.gateway('/matchmaking',a,{name:'Public'});
 const first=await f.gateway('/matchmaking',b,{name:'Private One',queueGroup:group});
 const second=await f.gateway('/matchmaking',c,{name:'Private Two',queueGroup:other});
 expect(first.data.roomId).not.toBe(publicRoom.data.roomId);expect(second.data.roomId).not.toBe(first.data.roomId);
 const paired=await f.gateway('/matchmaking',d,{name:'Private Partner',queueGroup:group});
 expect(paired.data.roomId).toBe(first.data.roomId);expect(paired.data.state.phase).toBe('selection');
 expect((await f.gateway('/matchmaking',e,{name:'Public Partner'})).data.roomId).toBe(publicRoom.data.roomId);
});
