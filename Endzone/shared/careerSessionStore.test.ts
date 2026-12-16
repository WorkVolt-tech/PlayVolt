import {describe,it,expect} from 'vitest';
import {CareerSessionRepository,type CareerStore,type CareerTransaction} from '../server/careerSessionStore';
import {createCareerSession} from '../server/careerSession';
import {aiCareerRoster} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
class TestStore implements CareerStore{
 data=new Map<string,unknown>();tail:Promise<unknown>=Promise.resolve();failNext=false;
 transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>):Promise<T>{
  const run=this.tail.then(async()=>{
   const draft=new Map([...this.data].map(([k,v])=>[k,structuredClone(v)]));
   const tx:CareerTransaction={get:async<T>(key:string)=>draft.get(key) as T|undefined,put:async<T>(key:string,v:T)=>{draft.set(key,structuredClone(v));}};
   const value=await fn(tx);if(this.failNext){this.failNext=false;throw Error('STORAGE_FAILURE');}this.data=draft;return value;
  });this.tail=run.catch(()=>{});return run;
 }
}
const session=()=>createCareerSession('career-test',123,{home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
const intent={round:1,requestId:'first',attack:'kickoff',defense:'zone'} as const;
describe('career session persistence transaction boundary',()=>{
 it('atomically stores a single play and health state under concurrent identical requests',async()=>{const db=new TestStore(),repo=new CareerSessionRepository(db);await repo.initialize(session());const a=await Promise.all([repo.advance('career-test',intent),repo.advance('career-test',intent)]);expect(a.map(x=>x.duplicate)).toEqual([false,true]);expect(a[0].receipt).toEqual(a[1].receipt);const restored=await new CareerSessionRepository(db).read();expect(restored.session.football.playNumber).toBe(1);expect(restored.session.career.lastPlay).toBe(1);expect(restored.session.career.rosters.away.filter(p=>p.health.lastExposure===1)).toHaveLength(11);expect(restored.rewardState).toBe('in-progress');});
 it('rolls back failed storage and allows deterministic retry',async()=>{const db=new TestStore(),repo=new CareerSessionRepository(db);await repo.initialize(session());const before=await repo.read();db.failNext=true;await expect(repo.advance('career-test',intent)).rejects.toThrow('STORAGE_FAILURE');expect(await repo.read()).toEqual(before);const next=await repo.advance('career-test',intent);expect(next.duplicate).toBe(false);expect((await repo.read()).session.football.playNumber).toBe(1);});
 it('rejects overwritten sessions, foreign IDs and stale requests',async()=>{const db=new TestStore(),repo=new CareerSessionRepository(db);await repo.initialize(session());await expect(repo.initialize(session())).rejects.toThrow('SESSION_EXISTS');await expect(repo.advance('other',intent)).rejects.toThrow('SESSION_REQUIRED');await repo.advance('career-test',intent);await expect(repo.advance('career-test',{...intent,requestId:'other'})).rejects.toThrow('STALE_OR_GAPPED_PLAY');});
});
