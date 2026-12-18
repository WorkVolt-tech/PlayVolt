import {describe,it,expect} from 'vitest';
import {RegisteredMatchController} from '../server/registeredMatchController';
import type {CareerStore,CareerTransaction} from '../server/careerSessionStore';
import type {LockedMatchRoster,LockedPlayer} from '../server/registeredCareerRoster';
import {makeStartingRoster} from '../shared/coachRoster';
import {freshHealth} from '../shared/athleteHealth';
class Store implements CareerStore{
 data=new Map<string,unknown>();tail:Promise<unknown>=Promise.resolve();failNext=false;
 transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>):Promise<T>{
  const run=this.tail.then(async()=>{const draft=new Map([...this.data].map(([k,v])=>[k,structuredClone(v)]));
   const result=await fn({get:async<T>(k:string)=>draft.get(k) as T|undefined,put:async<T>(k:string,v:T)=>{draft.set(k,structuredClone(v));}});
   if(this.failNext){this.failNext=false;throw Error('STORAGE_FAILURE');}this.data=draft;return result;});
  this.tail=run.catch(()=>{});return run;
 }
}
const home='10000000-0000-4000-8000-000000000001',away='10000000-0000-4000-8000-000000000002',third='10000000-0000-4000-8000-000000000003',id='10000000-0000-4000-8000-000000000100';
const env={ENDZONE_AUTH_PUBLIC_KEY:'test',ENDZONE_ACCOUNT_KEY:'a'.repeat(64)};
const auth=async(_url:RequestInfo|URL,init?:RequestInit)=>{
 const token=new Headers(init?.headers).get('Authorization'),u=token==='Bearer h.a.a'?home:token==='Bearer a.a.a'?away:third;
 return Response.json({id:u,role:'authenticated',is_anonymous:token==='Bearer g.a.a'});
};
const fixture=():LockedMatchRoster=>{
 const rows=(side:'home'|'away',owner:string):LockedPlayer[]=>makeStartingRoster().map(p=>({id:id+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:p.rating,contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0}));
 return {matchId:id,homeUser:home,awayUser:away,status:'locked',home:rows('home',home),away:rows('away',away)};
};
const kick={round:1,requestId:'kick',choice:'kickoff'} as const,def={round:1,requestId:'def',choice:'zone'} as const;
async function setup(){const db=new Store(),controller=new RegisteredMatchController(db,env,auth);await controller.initialize(fixture());return {db,controller};}

import {EndzoneRegisteredMatch} from './registeredMatchObject';
describe('registered Durable Object binding',()=>{
 const url='https://endzone.internal/'+id;
 const req=(path:string,method='GET',token='h.a.a',body?:unknown)=>new Request(url+'/'+path,{method,headers:{Authorization:'Bearer '+token},body:body===undefined?undefined:JSON.stringify(body)});
 it('uses durable transactions across object recreation and independent coach requests',async()=>{
  const storage=new Store(),enabled={...env,ENDZONE_CAREER_ENABLED:'true'};
  const first=new EndzoneRegisteredMatch({storage},enabled,auth);
  expect((await first.fetch(req('initialize','POST','',fixture()))).status).toBe(200);
  expect((await first.fetch(req('choose','POST','a.a.a',kick))).status).toBe(200);
  const second=new EndzoneRegisteredMatch({storage},enabled,auth);
  const state=await (await second.fetch(req('state'))).json();
  expect(state.state.opponentReady).toBe(true);expect(state.state.ownChoice).toBeNull();
  const next=await (await second.fetch(req('choose','POST','h.a.a',def))).json();
  expect(next.state.football.playNumber).toBe(1);
  expect((await second.fetch(req('state','GET','x.a.a'))).status).toBe(404);
  expect((await second.fetch(req('state','GET','g.a.a'))).status).toBe(401);
  expect((await second.fetch(req('settle','POST','h.a.a',{}))).status).toBe(404);
 });
 it('stays disabled by default and rejects malformed or mismatched initialization',async()=>{
  const storage=new Store(),off=new EndzoneRegisteredMatch({storage},env,auth);
  expect((await off.fetch(req('state'))).status).toBe(503);
  const on=new EndzoneRegisteredMatch({storage},{...env,ENDZONE_CAREER_ENABLED:'true'},auth);
  expect((await on.fetch(req('initialize','POST','',{...fixture(),status:'aborted'}))).status).toBe(400);
  expect((await on.fetch(req('state'))).status).toBe(404);
 });
});

describe('accepted invitation bridge integration',()=>{
 it('retries lost initialization acknowledgment without losing a match',async()=>{
  const storage=new Store();let ack=0;
  const binding={fetch:async(req:Request)=>{
   const body=await req.json() as {p_match:string;p_coach:string};expect(body.p_match).toBe(id);expect(body.p_coach).toBe(home);
   if(new URL(req.url).pathname==='/prepare')return Response.json({data:fixture()});
   ack++;if(ack===1)return Response.json({error:'BRIDGE_UNAVAILABLE'},{status:503});return Response.json({data:true});
  }};
  const enabled={...env,ENDZONE_CAREER_ENABLED:'true',ENDZONE_CAREER_DB:binding},start=()=>new Request('https://endzone.internal/'+id+'/start',{method:'POST',headers:{Authorization:'Bearer h.a.a'}});
  const first=new EndzoneRegisteredMatch({storage},enabled,auth);
  expect((await first.fetch(start())).status).toBe(503);
  expect((await first.fetch(new Request('https://endzone.internal/'+id+'/choose',{method:'POST',headers:{Authorization:'Bearer a.a.a'},body:JSON.stringify(kick)}))).status).toBe(409);
  const second=new EndzoneRegisteredMatch({storage},enabled,auth);
  const result=await second.fetch(start());expect(result.status).toBe(200);expect((await result.json()).state.football.playNumber).toBe(0);expect(ack).toBe(2);
 });
});

it('advances an expired acknowledged match with both coaches offline and reschedules',async()=>{
 const storage=new Store() as Store & {setAlarm:(time:number)=>Promise<void>};const alarms:number[]=[];
 storage.setAlarm=async time=>{alarms.push(time);};
 const binding={fetch:async(req:Request)=>Response.json({data:new URL(req.url).pathname==='/prepare'?fixture():true})};
 const enabled={...env,ENDZONE_CAREER_ENABLED:'true',ENDZONE_CAREER_DB:binding};
 const first=new EndzoneRegisteredMatch({storage},enabled,auth);
 const start=()=>new Request('https://endzone.internal/'+id+'/start',{method:'POST',headers:{Authorization:'Bearer h.a.a'}});
 expect((await first.fetch(start())).status).toBe(200);
 expect(alarms.length).toBeGreaterThan(0);
 const record=storage.data.get('endzone_registered_match') as any;record.deadline=Date.now()-1;
 const restored=new EndzoneRegisteredMatch({storage},enabled,auth);
 await restored.alarm();await restored.alarm();
 const next=storage.data.get('endzone_registered_match') as any;
 expect(next.session.football.playNumber).toBe(1);expect(next.deadline).toBeGreaterThan(Date.now());
 expect(alarms.at(-1)).toBeGreaterThan(Date.now());
});

describe('background league runner kickoff',()=>{
 it('starts an overdue fixture without a coach session, once, with the bridge-supplied coach',async()=>{
  const storage=new Store() as Store & {setAlarm:(time:number)=>Promise<void>};const alarms:number[]=[];storage.setAlarm=async t=>{alarms.push(t);};
  const seen:string[]=[];
  const binding={fetch:async(req:Request)=>{const body=await req.json() as {p_coach:string};seen.push(new URL(req.url).pathname+':'+body.p_coach);
   return Response.json({data:new URL(req.url).pathname==='/prepare'?fixture():true});}};
  const enabled={...env,ENDZONE_CAREER_ENABLED:'true',ENDZONE_CAREER_DB:binding};
  const run=(body:unknown)=>new EndzoneRegisteredMatch({storage},enabled,auth).fetch(new Request('https://endzone.internal/'+id+'/run',{method:'POST',body:JSON.stringify(body)}));
  expect((await run({coach:'nope'})).status).toBe(400);
  const first=await run({coach:home});expect(first.status).toBe(200);expect(await first.json()).toEqual({started:true});
  expect(seen).toEqual(['/prepare:'+home,'/ack:'+home]);expect(alarms.length).toBeGreaterThan(0);
  // Repeat ticks are harmless; a coach who joins later reads the same running match.
  expect(await (await run({coach:home})).json()).toEqual({started:false});expect(seen.length).toBe(2);
  const state=await new EndzoneRegisteredMatch({storage},enabled,auth).fetch(new Request('https://endzone.internal/'+id+'/state',{headers:{Authorization:'Bearer a.a.a'}}));
  expect(state.status).toBe(200);
  // Off by default; no bridge means no kickoff.
  expect((await new EndzoneRegisteredMatch({storage:new Store()},env,auth).fetch(new Request('https://endzone.internal/'+id+'/run',{method:'POST',body:'{}'}))).status).toBe(503);
  expect((await new EndzoneRegisteredMatch({storage:new Store()},{...env,ENDZONE_CAREER_ENABLED:'true'},auth).fetch(new Request('https://endzone.internal/'+id+'/run',{method:'POST',body:JSON.stringify({coach:home})}))).status).toBe(503);
 });
});

