import {describe,it,expect} from 'vitest';
import {makeStartingRoster} from './coachRoster';
import {freshHealth} from './athleteHealth';
import {createProgress} from './athleteProgress';
import {createRegisteredCareerSession,adaptLockedRoster,type LockedMatchRoster,type LockedPlayer} from '../server/registeredCareerRoster';
import {advanceCareerSession} from '../server/careerSession';
const match='10000000-0000-4000-8000-000000000100',home='10000000-0000-4000-8000-000000000001',away='10000000-0000-4000-8000-000000000002';
function fixture():LockedMatchRoster{
 const team=(side:'home'|'away',owner:string):LockedPlayer[]=>makeStartingRoster().map(p=>({id:match+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:p.rating,contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0}));
 const snap:LockedMatchRoster={matchId:match,homeUser:home,awayUser:away,status:'locked',home:team('home',home),away:team('away',away)};
 const k=snap.away.find(p=>p.position==='K')!;
 Object.assign(k,{rating:null,contractId:'10000000-0000-4000-8000-000000000003',athleteUser:'10000000-0000-4000-8000-000000000004',athleteSlot:2,attributes:{...createProgress('K').attributes,kickPower:90,kickAccuracy:80},trait:'Workhorse',progressionRevision:4,healthRevision:8,health:{...freshHealth(),lastExposure:12,fatigue:20}});
 return snap;
}
describe('registered career roster snapshot',()=>{
 it('uses real kicker stats, persisted health and opaque participation IDs',()=>{
  const snap=fixture(),r=createRegisteredCareerSession(snap,42),k=snap.away.find(p=>p.position==='K')!,p=r.session.career.rosters.away.find(p=>p.id===k.id)!;
  expect(p.ratings.strength).toBe(90);expect(p.ratings.skill).toBe(60);expect(p.health.lastExposure).toBe(12);
  const next=advanceCareerSession(r.session,{round:1,requestId:'r1',attack:'kickoff',defense:'zone'});
  expect(next.session.participation.find(p=>p.athleteId===k.id)?.plays).toBe(1);
  expect(next.session.career.rosters.away.find(p=>p.id===k.id)?.health.lastExposure).toBe(13);
  expect(r.bindings.find(b=>b.id===k.id)?.athleteSlot).toBe(2);
  expect(JSON.stringify(next.receipt)).not.toContain(k.athleteUser!);
  expect(k.health.lastExposure).toBe(12);
 });
 it('rejects duplicate real athletes and closed snapshots',()=>{
  const snap=fixture(),k=snap.away.find(p=>p.position==='K')!,other=snap.home.find(p=>p.position==='K')!;
  Object.assign(other,{...k,id:other.id,rosterUser:home,slot:other.slot});
  expect(()=>adaptLockedRoster(snap)).toThrow('DUPLICATE_ATHLETE');
  expect(()=>adaptLockedRoster({...fixture(),status:'aborted'})).toThrow('INVALID_LOCKED_MATCH');
 });
 it('rejects invalid attributes and synthetic AI identity',()=>{
  const snap=fixture();snap.away.find(p=>p.position==='K')!.attributes!.kickPower=101;
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_ATTRIBUTES');
  const other=fixture();other.home[0].athleteSlot=1;
  expect(()=>adaptLockedRoster(other)).toThrow('INVALID_AI_BINDING');
 });
});
