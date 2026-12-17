import {describe,it,expect} from 'vitest';
import {adaptLockedRoster,createRegisteredCareerSession,type LockedMatchRoster,type LockedPlayer} from './registeredCareerRoster';
import {makeStartingRoster} from '../shared/coachRoster';
import {createProgress} from '../shared/athleteProgress';
import {freshHealth} from '../shared/athleteHealth';
import {physicalWorkoutGain,filmStudy} from '../shared/athleteTraining';
import {chooseCareerLineup} from '../shared/careerScrimmage';
import {createMatch,settle} from '../shared/football';
const matchId='10000000-0000-4000-8000-000000000001',homeUser='10000000-0000-4000-8000-000000000002',awayUser='10000000-0000-4000-8000-000000000003';
function snapshot(age?:number):LockedMatchRoster{
 const rows=(side:'home'|'away',owner:string):LockedPlayer[]=>makeStartingRoster().map(p=>({id:matchId+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:p.rating,contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0,...(age!==undefined?{age}:{})}));
 const home=rows('home',homeUser),away=rows('away',awayUser);
 const qb=home.find(p=>p.position==='QB'&&p.depth===1)!;
 Object.assign(qb,{rating:null,contractId:'10000000-0000-4000-8000-000000000004',athleteUser:'10000000-0000-4000-8000-000000000005',athleteSlot:1,attributes:createProgress('QB').attributes,progressionRevision:0});
 return {matchId,homeUser,awayUser,status:'locked',home,away};
}
describe('trusted registered roster age effects',()=>{
 it('ages physical match ratings and stamina, not earned stats or technical ratings, for humans and AIs',()=>{
  const prime=adaptLockedRoster(snapshot(34)),veteranSnapshot=snapshot(40),untouched=structuredClone(veteranSnapshot),veteran=adaptLockedRoster(veteranSnapshot);
  expect(veteranSnapshot).toEqual(untouched);
  for(const [a,b] of [[prime.rosters.home.find(p=>p.position==='QB'&&p.depth===1)!,veteran.rosters.home.find(p=>p.position==='QB'&&p.depth===1)!],[prime.rosters.away.find(p=>p.position==='WR')!,veteran.rosters.away.find(p=>p.position==='WR')!]]){
   expect(b.age).toBe(40);expect(b.ratings.speed).toBeLessThan(a.ratings.speed);
   expect(b.ratings.acceleration).toBeLessThan(a.ratings.acceleration);expect(b.ratings.strength).toBeLessThan(a.ratings.strength);
   expect(b.stamina).toBeLessThan(a.stamina);expect(b.ratings.skill).toBe(a.ratings.skill);
   expect(b.ratings.discipline).toBe(a.ratings.discipline);expect(b.ratings.composure).toBe(a.ratings.composure);
   expect(b.durability).toBe(a.durability);expect(b.health).toEqual(a.health);
  }
  const qb=prime.rosters.home.find(p=>p.position==='QB')!,oldQB=veteran.rosters.home.find(p=>p.id===qb.id)!;
  const wr=prime.rosters.away.find(p=>p.position==='WR')!,oldWR=veteran.rosters.away.find(p=>p.id===wr.id)!;
  expect(oldWR.ratings.speed/wr.ratings.speed).toBeLessThan(oldQB.ratings.speed/qb.ratings.speed);
 });
 it('keeps rookies/prime unchanged and does not guess an age for old snapshots',()=>{
  const legacy=adaptLockedRoster(snapshot()).rosters;
  for(const age of [19,23,24,34]){
   const modern=adaptLockedRoster(snapshot(age)).rosters;
   expect(modern.home.map(p=>p.ratings)).toEqual(legacy.home.map(p=>p.ratings));
   expect(modern.away.map(p=>p.stamina)).toEqual(legacy.away.map(p=>p.stamina));
  }
  for(const age of [18,35.5,NaN,Infinity])expect(()=>adaptLockedRoster(snapshot(age))).toThrow('INVALID_ROSTER_PLAYER');
 });
 it('freezes age in the session; repeated lineup construction does not compound decline',()=>{
  const s=createRegisteredCareerSession(snapshot(40),123).session;
  const saved=structuredClone(s),m=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
  const a=chooseCareerLineup(m,s.career.rosters),b=chooseCareerLineup(m,JSON.parse(JSON.stringify(s.career.rosters)));
  expect(a).toEqual(b);expect(s).toEqual(saved);
  const prime=chooseCareerLineup(m,createRegisteredCareerSession(snapshot(34),123).session.career.rosters);
  expect(a.find(x=>x.slot==='O1')!.ratings.speed).toBeLessThan(prime.find(x=>x.slot==='O1')!.ratings.speed);
 });
 it('models future workout gains separately from film study and earned XP',()=>{
  expect(physicalWorkoutGain(20,21,'QB')).toBe(25);
  expect(physicalWorkoutGain(20,30,'QB')).toBe(20);
  expect(physicalWorkoutGain(20,36,'QB')).toBe(17);
  expect(physicalWorkoutGain(20,40,'QB')).toBe(14);
  expect(physicalWorkoutGain(20,21,'QB','Late Bloomer')).toBe(27);
  expect(()=>physicalWorkoutGain(-1,25,'QB')).toThrow('INVALID_WORKOUT_GAIN');
  expect(filmStudy(createProgress('QB'),0,null).awardedXP).toBe(50);
 });
});
