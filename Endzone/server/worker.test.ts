import {describe,it,expect,vi,afterEach} from 'vitest';
import worker,{EndzoneRoom,type Store,type Context} from './worker';
function fixture(){
 const values=new Map<string,unknown>();let alarm=0;
 const storage:Store={async get<T>(k:string){return structuredClone(values.get(k)) as T|undefined},async put(k,v){values.set(k,structuredClone(v))},async deleteAll(){values.clear();alarm=0},async setAlarm(t){alarm=t}};
 let tail:Promise<unknown>=Promise.resolve();
 const ctx:Context={storage,blockConcurrencyWhile(fn){const result=tail.then(fn);tail=result.catch(()=>undefined);return result}};
 const room=new EndzoneRoom(ctx);
 return {room,storage,alarm:()=>alarm,call:async(path:string,input?:object,token?:string)=>{
  const r=await room.fetch(new Request('https://test/'+path,{method:input===undefined?'GET':'POST',headers:token?{Authorization:'Bearer '+token}:{},body:input===undefined?undefined:JSON.stringify(input)}));
  return {status:r.status,data:await r.json()};
 }};
}
afterEach(()=>vi.restoreAllMocks());
describe('exhibition room server',()=>{
 it('creates private seats, rejects unauthorized calls, preserves state across refresh',async()=>{
 const f=fixture();const a=await f.call('create',{name:'Alpha'});expect(a.status).toBe(201);expect(a.data.seatToken).toMatch(/^[a-f0-9]{64}$/);
 expect((await f.call('state')).status).toBe(403);
 const b=await f.call('join',{name:'Beta'});expect(b.status).toBe(201);
 expect((await f.call('replay',undefined,a.data.seatToken)).status).toBe(409);
 expect((await f.call('join',{name:'Third'})).status).toBe(409);
 const c=await f.call('choose',{round:1,requestId:'a',play:'short-pass'},a.data.seatToken);expect(c.status).toBe(200);
 const other=await f.call('state',undefined,b.data.seatToken);
 expect(JSON.stringify(other.data)).not.toContain('short-pass');
 const lock=await f.call('choose',{round:1,requestId:'b',play:'man'},b.data.seatToken);expect(lock.data.state.match.revealed).toEqual({offense:'short-pass',defense:'man'});
 const fresh=new EndzoneRoom({storage:f.storage,blockConcurrencyWhile:fn=>fn()});
 const restored=await fresh.fetch(new Request('https://test/state',{headers:{Authorization:'Bearer '+a.data.seatToken}}));
 expect((await restored.json()).state.match.phase).toBe('locked');
 expect(JSON.stringify(lock.data)).not.toContain(a.data.seatToken);
 expect(lock.data.state.football.playNumber).toBe(1);
 expect((await f.call('replay')).status).toBe(403);
 const ra=await f.call('replay',undefined,a.data.seatToken);
 const rb=await f.call('replay',undefined,b.data.seatToken);
 expect(ra.status).toBe(200);expect(ra.data).toEqual(rb.data);
 expect(ra.data.play.replay.frames[0].players).toHaveLength(22);
 expect(ra.data.play.after.match).toEqual(lock.data.state.football);
 const retry=await f.call('choose',{round:1,requestId:'b',play:'man',seed:0,result:{kind:'field-goal',made:true}},b.data.seatToken);
 expect(retry.data.state.football).toEqual(lock.data.state.football);
 expect((await f.call('replay',undefined,b.data.seatToken)).data).toEqual(rb.data);
 const rr=await fresh.fetch(new Request('https://test/replay',{headers:{Authorization:'Bearer '+a.data.seatToken}}));
 expect(await rr.json()).toEqual(ra.data);
 });
 it('serializes simultaneous joins and applies fallback by alarm',async()=>{
 let now=100000;vi.spyOn(Date,'now').mockImplementation(()=>now);
 const f=fixture();const a=await f.call('create',{name:'Alpha'});
 const results=await Promise.all([f.call('join',{name:'Beta'}),f.call('join',{name:'Gamma'})]);expect(results.map(x=>x.status).sort()).toEqual([201,409]);
 expect(f.alarm()).toBe(now+20000);now+=20000;await f.room.alarm();
 const state=await f.call('state',undefined,a.data.seatToken);
 expect(state.data.state.match.revealed).toEqual({offense:'inside-run',defense:'zone'});
 expect(state.data.state.football.playNumber).toBe(1);
 const replay=await f.call('replay',undefined,a.data.seatToken);expect(replay.status).toBe(200);
 await f.room.alarm();expect((await f.call('replay',undefined,a.data.seatToken)).data).toEqual(replay.data);
 now+=10*60*1000;await f.room.alarm();expect((await f.call('state',undefined,a.data.seatToken)).status).toBe(404);
 });
 it('advances exactly once after both seats acknowledge a settled scrimmage',async()=>{
 const f=fixture();const a=await f.call('create',{name:'Alpha'});const b=await f.call('join',{name:'Beta'});
 await f.call('choose',{round:1,requestId:'a',play:'inside-run'},a.data.seatToken);
 const first=await f.call('choose',{round:1,requestId:'b',play:'zone'},b.data.seatToken);
 expect(first.data.state.football.playNumber).toBe(1);
 expect(first.data.state.canContinue).toBe(true);
 const ack=await f.call('next',{round:1},a.data.seatToken);expect(ack.data.state.nextReady.count).toBe(1);
 expect((await f.call('next',{round:1},a.data.seatToken)).data.state.nextReady.count).toBe(1);
 expect((await f.call('next',{round:1})).status).toBe(403);
 const second=await f.call('next',{round:1},b.data.seatToken);
 expect(second.status).toBe(200);expect(second.data.state.match.round).toBe(2);expect(second.data.state.football).toEqual(first.data.state.football);
 expect((await f.call('next',{round:1},b.data.seatToken)).status).toBe(409);
 expect((await f.call('choose',{round:1,requestId:'old',play:'zone'},b.data.seatToken)).status).toBe(409);
 const offense=second.data.state.football.possession==='home'?a.data.seatToken:b.data.seatToken;
 const defense=offense===a.data.seatToken?b.data.seatToken:a.data.seatToken;
 const options=(await f.call('state',undefined,offense)).data.state.match.options;
 await f.call('choose',{round:2,requestId:'c',play:options[0]},offense);
 const locked=await f.call('choose',{round:2,requestId:'d',play:'man'},defense);
 expect(locked.data.state.football.playNumber).toBe(2);
 const replay=await f.call('replay',undefined,offense);expect(replay.data.play.before).toEqual(first.data.state.football);
 });
 it('only seated clients can close a room; public transport defaults disabled',async()=>{
 const f=fixture();const a=await f.call('create',{name:'Alpha'});
 expect((await f.call('leave',{})).status).toBe(403);
 expect((await f.call('leave',{},a.data.seatToken)).status).toBe(200);
 expect((await f.call('state',undefined,a.data.seatToken)).status).toBe(404);
 const response=await worker.fetch(new Request('https://test/rooms',{method:'POST'}),{} as Parameters<typeof worker.fetch>[1]);expect(response.status).toBe(503);
 });
});
