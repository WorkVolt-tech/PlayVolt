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

describe('frozen match equipment',()=>{
 it('applies compatible equipment to effective ratings without mutating base attributes, and preserves appearance in replay',()=>{
  const snap=fixture(),k=snap.away.find(p=>p.position==='K')!;
  k.level=60;k.equipment={cleats:'arcstrike-k',helmet:'aegis-titan'};
  const r=createRegisteredCareerSession(snap,42),p=r.session.career.rosters.away.find(p=>p.id===k.id)!;
  expect(p.ratings.strength).toBe(92);expect(p.ratings.skill).toBe(61);
  expect(p.durability).toBe(53);expect(p.ratings.discipline).toBe(51);
  expect(k.attributes!.kickPower).toBe(90);
  expect(p.appearance?.cleats).toBe('#99d859');
  k.equipment={}; // Changes after capture cannot change the session.
  const next=advanceCareerSession(r.session,{round:1,requestId:'r1',attack:'kickoff',defense:'zone'});
  const player=next.session.career.rosters.away.find(p=>p.id===k.id)!;
  expect(player.appearance?.cleats).toBe('#99d859');
  expect(JSON.stringify(next.receipt)).toContain('#99d859');
  expect(JSON.stringify(next.receipt)).not.toContain(k.athleteUser!);
 });
 it('rejects wrong slots, incompatible positions, level gates and synthetic AI equipment',()=>{
  for(const equipment of [{helmet:'arcstrike-k'},{cleats:'velocity-afterburn'},{unknown:'ironfield-helmet'},{visor:''}]){
   const snap=fixture(),k=snap.away.find(p=>p.position==='K')!;k.level=60;k.equipment=equipment;
   expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_EQUIPMENT');
  }
  const low=fixture(),k=low.away.find(p=>p.position==='K')!;k.level=1;k.equipment={cleats:'arcstrike-k'};
  expect(()=>adaptLockedRoster(low)).toThrow('INVALID_EQUIPMENT');
  const ai=fixture();ai.home[0].equipment={helmet:'ironfield-helmet'};
  expect(()=>adaptLockedRoster(ai)).toThrow('INVALID_AI_BINDING');
 });
});

describe('registered AI gear',()=>{
 it('derives gear server-side, freezes it in a session and leaves human gear independent',()=>{
  const snap=fixture(),qb=snap.home.find(p=>p.position==='QB')!;
  qb.rating=95;
  const a=createRegisteredCareerSession(snap,42),b=createRegisteredCareerSession(snap,42);
  const player=a.session.career.rosters.home.find(p=>p.id===qb.id)!;
  expect(player.appearance).toEqual(b.session.career.rosters.home.find(p=>p.id===qb.id)!.appearance);
  expect(Object.keys(player.appearance??{}).length).toBeGreaterThan(0);
  expect(player.ratings.skill).toBeGreaterThan(95);
  expect(player.ratings.speed).toBeLessThanOrEqual(100);
  expect(qb.equipment).toBeUndefined();
  qb.rating=40;
  expect(player.ratings.skill).toBeGreaterThan(95);
  const human=a.session.career.rosters.away.find(p=>p.position==='K'&&p.ratings.strength===90)!;
  expect(human.appearance).toEqual({});
 });
});

describe('sponsor loan snapshot',()=>{
 it('applies active eligible sponsor gear only to AI athletes and freezes appearance',()=>{
  const snap=fixture(),p=snap.home.find(p=>p.position==='QB')!;
  p.rating=95;p.aiSponsorGear='apex-command';
  const result=createRegisteredCareerSession(snap,42),player=result.session.career.rosters.home.find(x=>x.id===p.id)!;
  expect(player.appearance?.gloves).toBeDefined();
  const frozen=structuredClone(player.appearance);
  p.aiSponsorGear=null;expect(player.appearance).toEqual(frozen);
 });
 it('rejects incompatible or fabricated gear and human loan bindings',()=>{
  const snap=fixture(),p=snap.home.find(p=>p.position==='QB')!;
  p.aiSponsorGear='not-a-catalog-id';expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_AI_SPONSOR_GEAR');
  p.aiSponsorGear='arcstrike-k';expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_AI_SPONSOR_GEAR');
  p.aiSponsorGear=null;snap.away.find(p=>p.contractId!==null)!.aiSponsorGear='ironfield-helmet';
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_ATHLETE_BINDING');
 });
});

describe('team sponsor snapshot',()=>{
 it('accepts known brands and unsigned teams, rejects unknown brand and side',()=>{
  expect(()=>adaptLockedRoster({...fixture(),sponsors:{home:'apex-crown',away:null}})).not.toThrow();
  expect(()=>adaptLockedRoster({...fixture(),sponsors:{home:'unknown'} as never})).toThrow('INVALID_TEAM_SPONSOR');
  expect(()=>adaptLockedRoster({...fixture(),sponsors:{other:'ironfield'} as never})).toThrow('INVALID_TEAM_SPONSOR');
 });
});

describe('frozen human lifestyle',()=>{
 it('affects match-local morale and composure without changing permanent attributes',()=>{
  const snap=fixture(),k=snap.away.find(p=>p.position==='K')!;
  const baseline=adaptLockedRoster(snap).rosters.away.find(p=>p.id===k.id)!;
  k.lifestyle={personality:'flashy',inputs:{vehicleComfort:6,vehiclePrestige:9,homeComfort:10,homePrestige:10,homeStability:9}};
  const r=createRegisteredCareerSession(snap,42),p=r.session.career.rosters.away.find(p=>p.id===k.id)!;
  expect(p.ratings.composure).toBeGreaterThan(baseline.ratings.composure!);
  expect(p.ratings.temperament).toBeLessThan(70);
  expect(p.behavior?.morale).toBeGreaterThan(70);
  expect(p.ratings.speed).toBe(baseline.ratings.speed);
  expect(p.ratings.skill).toBe(baseline.ratings.skill);
  expect(k.attributes!.confidence).toBe(50);
  k.lifestyle.inputs.homeComfort=0;
  expect(p.behavior?.morale).toBeGreaterThan(70);
 });
 it('rejects malformed and synthetic AI lifestyle snapshots',()=>{
  const snap=fixture(),k=snap.away.find(p=>p.position==='K')!;
  k.lifestyle={personality:'humble',inputs:{vehicleComfort:11,vehiclePrestige:0,homeComfort:0,homePrestige:0,homeStability:0}};
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_LIFESTYLE_SNAPSHOT');
  k.lifestyle.inputs.vehicleComfort=0;
  snap.home[0].lifestyle=k.lifestyle;
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_LIFESTYLE_SNAPSHOT');
 });
});

describe('AI personal equipment and lifestyle',()=>{
 it('merges owned gear and sponsor loans once per slot, freezes match appearance and morale',()=>{
  const snap=fixture(),p=snap.home.find(x=>x.position==='QB')!;
  p.rating=95;
  p.aiOwnedGear={helmet:'aegis-titan',gloves:'apex-command'};
  p.aiSponsorGear='apex-helmet';
  p.aiLifestyle={personality:'flashy',inputs:{vehicleComfort:6,vehiclePrestige:9,homeComfort:10,homePrestige:10,homeStability:9}};
  const {session}=createRegisteredCareerSession(snap,42),player=session.career.rosters.home.find(x=>x.id===p.id)!;
  expect(player.appearance?.helmet).toBe('#e5c173');
  expect(player.appearance?.gloves).toBe('#e8c66f');
  expect(player.ratings.speed).toBeLessThanOrEqual(100);
  expect(player.behavior?.morale).toBeGreaterThan(70);
  expect(player.ratings.temperament).toBeLessThan(70);
  p.aiOwnedGear={};p.aiSponsorGear=null;p.aiLifestyle.inputs.homeComfort=0;
  expect(player.appearance?.helmet).toBe('#e5c173');
  expect(player.appearance?.gloves).toBe('#e8c66f');
  expect(player.behavior?.morale).toBeGreaterThan(70);
 });
 it('rejects wrong-slot, incompatible or human-bound AI equipment and malformed mood inputs',()=>{
  const snap=fixture(),p=snap.home.find(x=>x.position==='QB')!;
  p.rating=95;
  p.aiOwnedGear={helmet:'apex-command'};
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_EQUIPMENT');
  p.aiOwnedGear={cleats:'arcstrike-k'};
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_EQUIPMENT');
  p.aiOwnedGear=null;
  p.aiLifestyle={personality:'humble',inputs:{vehicleComfort:11,vehiclePrestige:0,homeComfort:0,homePrestige:0,homeStability:0}};
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_LIFESTYLE_SNAPSHOT');
  p.aiLifestyle=null;
  snap.away.find(x=>x.contractId!==null)!.aiOwnedGear={helmet:'ironfield-helmet'};
  expect(()=>adaptLockedRoster(snap)).toThrow('INVALID_ATHLETE_BINDING');
 });
 it('freezes staff and facility support into the session and rejects bad levels (Step 40)',()=>{
  const ok={...fixture(),support:{home:{medicalLevel:4,trainerLevel:2,medicalCenter:12,gym:7},away:{medicalLevel:1,trainerLevel:1}}};
  const {session}=createRegisteredCareerSession(ok,7);
  expect(session.career.support).toEqual(ok.support);
  for(const bad of [{medicalLevel:1,trainerLevel:1,medicalCenter:21},{medicalLevel:1,trainerLevel:1,gym:0},{medicalLevel:1,trainerLevel:1,gym:2.5},{medicalLevel:1,trainerLevel:1,pool:3}])
   expect(()=>adaptLockedRoster({...fixture(),support:{home:bad as never,away:{medicalLevel:1,trainerLevel:1}}})).toThrow('INVALID_STAFF_SUPPORT');
 });
 it('starts each player from frozen persistent morale and rejects bad morale maps (Step 44)',()=>{
  const snap=fixture(),id=snap.home[0].id;
  const {session}=createRegisteredCareerSession({...snap,morale:{[id]:40}},7);
  expect(session.career.rosters.home.find(p=>p.id===id)?.lifestyleMorale).toBe(40);
  for(const bad of [{[id]:101},{[id]:5.5},{'not-a-player':70}])expect(()=>adaptLockedRoster({...fixture(),morale:bad})).toThrow('INVALID_MORALE_SNAPSHOT');
 });
it('uses frozen personality as the discipline/composure/temperament baseline (Step 46)',()=>{
  const snap=fixture(),id=snap.home[0].id;
  const {session}=createRegisteredCareerSession({...snap,personality:{[id]:{discipline:45,composure:92,temperament:51}}},7);
  const p=session.career.rosters.home.find(p=>p.id===id)!;
  expect(p.ratings.discipline).toBe(45);expect(p.ratings.temperament).toBeLessThanOrEqual(51);expect(p.ratings.composure).toBeGreaterThanOrEqual(85);
  const plain=createRegisteredCareerSession(fixture(),7).session.career.rosters.home;const other=session.career.rosters.home.find(p=>p.id!==id)!;expect(other.ratings).toEqual(plain.find(p=>p.id===other.id)!.ratings);
  for(const bad of [{[id]:{discipline:45,composure:92}},{[id]:{discipline:101,composure:92,temperament:50}},{'nobody':{discipline:45,composure:92,temperament:51}}])
   expect(()=>adaptLockedRoster({...fixture(),personality:bad as never})).toThrow('INVALID_PERSONALITY_SNAPSHOT');
 });
it('applies earned evolving traits on top of personality and rejects bad trait maps (Step 47)',()=>{
  const snap=fixture(),id=snap.home[0].id;
  const {session}=createRegisteredCareerSession({...snap,personality:{[id]:{discipline:60,composure:60,temperament:60}},evolving:{[id]:['Hothead','Troublemaker','Professional']}},7);
  const p=session.career.rosters.home.find(p=>p.id===id)!;
  expect(p.ratings.discipline).toBe(54);expect(p.ratings.temperament).toBeLessThanOrEqual(52);expect(p.evolving).toEqual(['Hothead','Troublemaker','Professional']);
  for(const bad of [{[id]:['Diva']},{[id]:[]},{[id]:['Hothead','Hothead']},{'ghost':['Hothead']}])
   expect(()=>adaptLockedRoster({...fixture(),evolving:bad as never})).toThrow('INVALID_EVOLVING_TRAITS');
 });
it('Mental Preparation gives the coach\'s whole team +1 composure per rank (Step 48)',()=>{
  const base=fixture(),lead=(skills:Record<string,number>)=>({attributes:{offensiveIntelligence:50,defensiveIntelligence:50,negotiation:50,leadership:50,finance:50,development:50,scouting:50,adaptability:50},skills});
  const plain=adaptLockedRoster({...base,leadership:{home:lead({}),away:lead({})}}).rosters;
  const prep=adaptLockedRoster({...fixture(),leadership:{home:lead({'Mental Preparation':3}),away:lead({})}}).rosters;
  expect(prep.home.every((p,i)=>p.ratings.composure===Math.min(100,(plain.home[i].ratings.composure??70)+3))).toBe(true);
  expect(prep.away.map(p=>p.ratings.composure)).toEqual(plain.away.map(p=>p.ratings.composure));
 });
it('applies frozen team chemistry as a bounded execution bonus per side (Step 50)',()=>{
  const plain=adaptLockedRoster(fixture()).rosters;
  const tuned=adaptLockedRoster({...fixture(),chemistry:{home:86,away:20}}).rosters;
  expect(tuned.home.every((p,i)=>p.ratings.skill===Math.min(100,plain.home[i].ratings.skill+3))).toBe(true);
  expect(tuned.away.every((p,i)=>p.ratings.skill===Math.max(0,plain.away[i].ratings.skill-2))).toBe(true);
  for(const bad of [{home:50},{home:50,away:101},{home:50,away:5.5},{home:50,away:50,extra:1}])
   expect(()=>adaptLockedRoster({...fixture(),chemistry:bad as never})).toThrow('INVALID_CHEMISTRY_SNAPSHOT');
 });
 it('Step 106: a scouted computer player plays with his own stat profile',()=>{
  const snap=fixture(),wr=snap.home.find(p=>p.position==='WR'&&p.depth===1)!;
  const plain=createRegisteredCareerSession(fixture(),1).session.career.rosters.home.find(p=>p.id===wr.id)!.ratings;
  wr.aiStats={speed:9,acceleration:5,strength:-7,skill:1};
  const r=createRegisteredCareerSession(snap,1).session.career.rosters.home.find(p=>p.id===wr.id)!.ratings;
  expect(r.speed).toBe(plain.speed+9);expect(r.acceleration).toBe(plain.acceleration+5);expect(r.strength).toBe(plain.strength-7);expect(r.skill).toBe(plain.skill+1);
  for(const bad of [{speed:16,acceleration:0,strength:0,skill:0},{speed:1,acceleration:0,strength:0},{speed:1.5,acceleration:0,strength:0,skill:0}]){
   const s=fixture();s.home.find(p=>p.id===wr.id)!.aiStats=bad as never;expect(()=>createRegisteredCareerSession(s,1)).toThrow('INVALID_AI_BINDING');
  }
 });
});
