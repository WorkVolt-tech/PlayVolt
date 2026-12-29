// Step 108d regression: a computer-match snapshot exactly as the database builds it (server/fixtures/cpu-snapshot.json,
// from endzone_runtime_prepare on the CI database chain) starts in the room and plays a whole match with nobody
// following: the computer side's AI calls with the coach's. The first version of the snapshot had no leadership
// profile for the computer side and the room refused it (INVALID_LEADERSHIP_PROFILE).
import {describe,expect,it} from 'vitest';
import {RegisteredMatchController,CAREER_CHOICE_MS,CPU_ONLY_MS} from './registeredMatchController';
import type {CareerStore,CareerTransaction} from './careerSessionStore';
import type {LockedMatchRoster} from './registeredCareerRoster';
// No Node types in this project: load node:fs through a non-literal specifier.
const fs=():Promise<{readFileSync(p:URL|string,e:string):string;writeFileSync(p:string,d:string):void}>=>import('node:fs' as string);
const envVar=(k:string)=>(globalThis as unknown as {process?:{env:Record<string,string|undefined>}}).process?.env[k];
class Store implements CareerStore{
 data=new Map<string,unknown>();
 async transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>):Promise<T>{const w=new Map<string,unknown>();
  const r=await fn({get:async<T>(k:string)=>structuredClone((w.has(k)?w.get(k):this.data.get(k)) as T|undefined),put:async<T>(k:string,v:T)=>{w.set(k,structuredClone(v));}});for(const [k,v] of w)this.data.set(k,v);return r;}
}
const env={ENDZONE_AUTH_PUBLIC_KEY:'test',ENDZONE_ACCOUNT_KEY:'a'.repeat(64)};
export async function playCpuSnapshot(snapshot:LockedMatchRoster){
 let now=1000;const c=new RegisteredMatchController(new Store(),env,async()=>Response.json({}),()=>now);
 await c.initialize(snapshot);
 for(let i=0;i<2000;i++){now+=CAREER_CHOICE_MS;await c.advanceExpired(snapshot.matchId);const s=await c.scheduledMatch();if(s?.rewardState==="awaiting-settlement")break;}
 let payload:unknown=null;await c.settle(snapshot.matchId,async p=>{payload=p;return true;});
 return payload as {p_final:{phase:string;playNumber:number;score:{home:number;away:number}};p_players:{id:string;plays:number}[]}|null;
}
describe('computer match from a real database snapshot (Step 108d)',()=>{
 it('starts, plays to the end with both AI-called sides and produces a settlement',async()=>{
  const {readFileSync,writeFileSync}=await fs();const snap=JSON.parse(readFileSync(new URL('./fixtures/cpu-snapshot.json',import.meta.url),'utf8'));
  expect(snap.cpu).toBe('away');expect(snap.leadership.away.attributes.leadership).toBeGreaterThan(0);
  const p=await playCpuSnapshot(snap);
  expect(p?.p_final.phase).toBe('finished');expect(p!.p_players.length).toBe(snap.home.length+snap.away.length);
  const plays=(side:string)=>p!.p_players.filter(x=>x.id.includes(':'+side+':')).reduce((n,x)=>n+x.plays,0);
  expect(plays('home')).toBe(11*p!.p_final.playNumber);expect(plays('away')).toBe(11*p!.p_final.playNumber);
  const out=envVar('ENDZONE_PAYLOAD_OUT');if(out)writeFileSync(out,JSON.stringify(p));
 },60000);
 it('Step 128: tells the coach the computer team\'s colour for its uniforms',async()=>{
  const {readFileSync}=await fs();const snap=JSON.parse(readFileSync(new URL('./fixtures/cpu-snapshot.json',import.meta.url),'utf8'));
  const c=new RegisteredMatchController(new Store(),env,async()=>Response.json({id:snap.homeUser,role:'authenticated'}),()=>1000);
  await c.initialize(snap);
  expect((await c.read('h.a.a',snap.matchId)).opponentColor).toBe('#7b3f8c');
 });
 it('Step 109: a ZoneBowl computer-vs-computer game plays itself out, a play a second, and nobody can sign in to it',async()=>{
  const {readFileSync,writeFileSync}=await fs();const snap=JSON.parse(readFileSync(new URL('./fixtures/zb-snapshot.json',import.meta.url),'utf8'));
  expect(snap.cpu).toBe('both');
  let now=1000;const c=new RegisteredMatchController(new Store(),env,async()=>Response.json({id:snap.homeUser,role:'authenticated'}),()=>now);
  await c.initialize(snap);
  expect((await c.scheduledMatch())!.deadline!-now).toBe(CPU_ONLY_MS);
  await expect(c.read('h.a.a',snap.matchId)).rejects.toThrow('MATCH_REQUIRED');
  now+=CPU_ONLY_MS;await c.advanceExpired(snap.matchId);
  expect((await c.scheduledMatch())!.deadline!-now).toBe(CPU_ONLY_MS);
  const p=await playCpuSnapshot(snap);
  expect(p?.p_final.phase).toBe('finished');
  const out=envVar('ENDZONE_ZB_PAYLOAD_OUT');if(out)writeFileSync(out,JSON.stringify(p));
 },60000);
});
