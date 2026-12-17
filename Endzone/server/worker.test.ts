import {describe,it,expect,vi,afterEach} from 'vitest';
import worker,{EndzoneRoom,NEXT_WAIT_MS,type Store,type Context} from './worker';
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
async function resolveIfPending(f:ReturnType<typeof fixture>,result:Awaited<ReturnType<ReturnType<typeof fixture>['call']>>,home:string,away:string){
 const p=result.data.state?.penalty;if(!p)return result;
 const token=p.team==='home'?home:away,other=p.team==='home'?away:home;
 expect((await f.call('penalty',{round:p.round,decision:'accept'},other)).status).toBe(403);
 const resolved=await f.call('penalty',{round:p.round,decision:'accept'},token);expect(resolved.status).toBe(200);
 expect(resolved.data.state.penalty).toBeNull();
 return resolved;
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
 const lock=await resolveIfPending(f,await f.call('choose',{round:1,requestId:'b',play:'man'},b.data.seatToken),a.data.seatToken,b.data.seatToken);expect(lock.data.state.match.revealed).toEqual({offense:'short-pass',defense:'man'});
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
 let state=await f.call('state',undefined,a.data.seatToken);
 expect(state.data.state.match.revealed).toEqual({offense:'inside-run',defense:'zone'});
 if(state.data.state.penalty){
  expect(state.data.state.football.playNumber).toBe(0);
  expect(state.data.state.canContinue).toBe(false);
  expect((await f.call('next',{round:1},a.data.seatToken)).data.error).toBe('PENALTY_PENDING');
  now=state.data.state.penalty.deadline;await f.room.alarm();
  state=await f.call('state',undefined,a.data.seatToken);
  expect(state.data.state.penalty).toBeNull();
 }
 expect(state.data.state.football.playNumber).toBe(1);
 const replay=await f.call('replay',undefined,a.data.seatToken);expect(replay.status).toBe(200);
 await f.room.alarm();expect((await f.call('replay',undefined,a.data.seatToken)).data).toEqual(replay.data);
 now+=10*60*1000;await f.room.alarm();expect((await f.call('state',undefined,a.data.seatToken)).status).toBe(404);
 });
 it('advances exactly once after both seats acknowledge a settled scrimmage',async()=>{
 const f=fixture();const a=await f.call('create',{name:'Alpha'});const b=await f.call('join',{name:'Beta'});
 await f.call('choose',{round:1,requestId:'a',play:'inside-run'},a.data.seatToken);
 const first=await resolveIfPending(f,await f.call('choose',{round:1,requestId:'b',play:'zone'},b.data.seatToken),a.data.seatToken,b.data.seatToken);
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
 const locked=await resolveIfPending(f,await f.call('choose',{round:2,requestId:'d',play:'man'},defense),a.data.seatToken,b.data.seatToken);
 expect(locked.data.state.football.playNumber).toBe(2);
 const replay=await f.call('replay',undefined,offense);expect(replay.data.play.before).toEqual(first.data.state.football);
 });
 it('continues when one coach is ready and the other misses the acknowledgment deadline',async()=>{
 let now=500000;vi.spyOn(Date,'now').mockImplementation(()=>now);
 const f=fixture(),a=await f.call('create',{name:'Alpha'}),b=await f.call('join',{name:'Beta'});
 await f.call('choose',{round:1,requestId:'a',play:'inside-run'},a.data.seatToken);
 const lock=await resolveIfPending(f,await f.call('choose',{round:1,requestId:'b',play:'zone'},b.data.seatToken),a.data.seatToken,b.data.seatToken);
 const ack=await f.call('next',{round:1},a.data.seatToken);
 expect(ack.data.state.nextReady.deadline).toBe(now+NEXT_WAIT_MS);
 expect(f.alarm()).toBe(now+NEXT_WAIT_MS);
 now+=5000;
 expect((await f.call('next',{round:1},a.data.seatToken)).data.state.nextReady.deadline).toBe(500000+NEXT_WAIT_MS);
 now=500000+NEXT_WAIT_MS;await f.room.alarm();
 const state=(await f.call('state',undefined,a.data.seatToken)).data.state;
 expect(state.match.round).toBe(2);expect(state.football).toEqual(lock.data.state.football);
 expect(state.nextReady.deadline).toBeNull();
 expect((await f.call('next',{round:1},b.data.seatToken)).status).toBe(409);
 await f.room.alarm();expect((await f.call('state',undefined,b.data.seatToken)).data.state.match.round).toBe(2);
 now+=20000;await f.room.alarm();
 const final=await resolveIfPending(f,await f.call('state',undefined,a.data.seatToken),a.data.seatToken,b.data.seatToken);
 expect(final.data.state.football.playNumber).toBe(2);
 });
 it('allows only invited read-only spectators, with a bounded capacity and no hidden picks',async()=>{
 const f=fixture(),a=await f.call('create',{name:'Alpha',allowSpectators:true}),b=await f.call('join',{name:'Beta'}),watch='c'.repeat(64);
 expect((await f.call('watch-state',undefined,watch)).status).toBe(403);
 expect((await f.call('watch',{},watch)).status).toBe(200);
 await f.call('choose',{round:1,requestId:'a',play:'short-pass'},a.data.seatToken);
 const view=await f.call('watch-state',undefined,watch);
 expect(view.data.state.spectator).toBe(true);expect(view.data.state.match.ownPlay).toBeNull();expect(view.data.state.match.revealed).toBeNull();expect(view.data.state.match.options).toEqual([]);
 expect((await f.call('choose',{round:1,requestId:'w',play:'zone'},watch)).status).toBe(403);
 expect((await f.call('next',{round:1},watch)).status).toBe(403);
 expect((await f.call('leave',{},watch)).status).toBe(403);
 expect((await f.call('watch-replay',undefined,watch)).status).toBe(409);
 for(let i=1;i<=7;i++)expect((await f.call('watch',{},String(i).repeat(64))).status).toBe(200);
 expect((await f.call('watch',{},'f'.repeat(64))).status).toBe(409);
 await f.call('choose',{round:1,requestId:'b',play:'man'},b.data.seatToken);
 expect((await f.call('watch-replay',undefined,watch)).data).toEqual((await f.call('replay',undefined,a.data.seatToken)).data);
 expect((await f.call('unwatch',{},watch)).status).toBe(200);
 expect((await f.call('watch-state',undefined,watch)).status).toBe(403);
 expect((await f.call('state',undefined,a.data.seatToken)).status).toBe(200);
 });
 it('keeps spectators disabled unless the host opts in',async()=>{const f=fixture();await f.call('create',{name:'Alpha'});expect((await f.call('watch',{},'c'.repeat(64))).status).toBe(403);});
 it('issues bounded short-lived socket tickets only to authorized coaches or watchers',async()=>{
 let now=100000;vi.spyOn(Date,'now').mockImplementation(()=>now);
 const f=fixture(),a=await f.call('create',{name:'Alpha',allowSpectators:true}),b=await f.call('join',{name:'Beta'}),w='c'.repeat(64);
 expect((await f.call('ticket',{},w)).status).toBe(403);
 const first=await f.call('ticket',{},a.data.seatToken);expect(first.status).toBe(200);expect(first.data.ticket).toMatch(/^[a-f0-9]{64}$/);expect(first.data.expires).toBe(now+20000);
 const second=await f.call('ticket',{},a.data.seatToken);expect(second.data.ticket).not.toBe(first.data.ticket);
 const upgrade=(ticket:string)=>f.room.fetch(new Request('https://test/events',{headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':'endzone.v1, ticket.'+ticket}}));
 expect((await upgrade(first.data.ticket)).status).toBe(403);
 // Fake context has no socket runtime: valid ticket reaches the runtime guard and is consumed.
 expect((await upgrade(second.data.ticket)).status).toBe(503);expect((await upgrade(second.data.ticket)).status).toBe(403);
 await f.call('watch',{},w);const wt=await f.call('watch-ticket',{},w);expect(wt.status).toBe(200);
 await f.call('unwatch',{},w);expect((await upgrade(wt.data.ticket)).status).toBe(403);
 const bt=await f.call('ticket',{},b.data.seatToken);now+=20001;expect((await upgrade(bt.data.ticket)).status).toBe(403);
 });
 it('only seated clients can close a room; public transport defaults disabled',async()=>{
 const f=fixture();const a=await f.call('create',{name:'Alpha'});
 expect((await f.call('leave',{})).status).toBe(403);
 expect((await f.call('leave',{},a.data.seatToken)).status).toBe(200);
 expect((await f.call('state',undefined,a.data.seatToken)).status).toBe(404);
 const response=await worker.fetch(new Request('https://test/rooms',{method:'POST'}),{} as Parameters<typeof worker.fetch>[1]);expect(response.status).toBe(503);
 });
});
