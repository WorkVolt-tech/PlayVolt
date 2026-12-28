// Step 102: the defensive coach picks the personnel package (Auto, Base 4-3, Nickel, Dime).
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from './football';
import {simulatePlay,playPackage} from './specialTeams';
import {openRoom,choosePlay,projectRoom,expireRoom} from './matchRoom';
import {settleLockedPlay} from '../server/exhibition';
import {aiCareerRoster,newCareerState,resolveCareerPlay} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {createCareerSession,advanceCareerSession} from '../server/careerSession';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
const third:Match={...opening,down:3,lineToGain:opening.ball+9};
const roles=(r:ReturnType<typeof simulatePlay>)=>r.frames[0].players.filter(p=>p.id.startsWith('D')).map(p=>p.role).join(' ');
describe('coach control of the defensive package',()=>{
 it('applies the pick to plays from scrimmage, not to kicks or tries',()=>{
  expect(playPackage(opening,'short-pass','dime')).toBe('dime');
  expect(playPackage(opening,'fake-punt','nickel')).toBe('nickel');
  expect(playPackage(opening,'punt','dime')).toBe('base');
  expect(playPackage(opening,'field-goal','dime')).toBe('base');
  expect(playPackage(third,'short-pass',undefined)).toBe('dime');
  expect(playPackage(third,'short-pass','base')).toBe('base');
  expect(roles(simulatePlay(opening,'short-pass','zone',7,{defensePackage:'dime'}))).toBe('DL DL DL DL CB LB S CB CB S S');
  expect(roles(simulatePlay(third,'inside-run','zone',7,{defensePackage:'base'}))).toBe('DL DL DL DL LB LB LB CB CB S S');
  expect(simulatePlay(opening,'punt','zone',7,{defensePackage:'dime'})).toEqual(simulatePlay(opening,'punt','zone',7));
  const tryMatch:Match={...opening,phase:'try'};
  expect(()=>simulatePlay(tryMatch,'two-point','zone',7,{defensePackage:'nickel'})).toThrow('INVALID_PACKAGE');
  expect(()=>simulatePlay(opening,'short-pass','zone',7,{defensePackage:'quarter' as never})).toThrow('INVALID_PACKAGE');
 });
 it('online room: only the defense sends a package, kept secret until both calls are in',()=>{
  const room=openRoom({offense:'o',defense:'d'},1000);
  expect(()=>choosePlay(room,'o',{round:1,requestId:'a',play:'inside-run',defensePackage:'dime'},1001)).toThrow('INVALID_PACKAGE');
  expect(()=>choosePlay(room,'d',{round:1,requestId:'b',play:'zone',defensePackage:'quarter'},1001)).toThrow('INVALID_PACKAGE');
  const d=choosePlay(room,'d',{round:1,requestId:'b',play:'zone',defensePackage:'dime'},1001);
  expect(projectRoom(d,'d').ownPackage).toBe('dime');
  expect(projectRoom(d,'o')).toMatchObject({ownPackage:null,revealedPackage:null});
  expect(choosePlay(d,'d',{round:1,requestId:'b',play:'zone',defensePackage:'dime'},1002)).toBe(d);
  expect(()=>choosePlay(d,'d',{round:1,requestId:'b',play:'zone'},1002)).toThrow('REQUEST_CONFLICT');
  expect(()=>choosePlay(d,'d',{round:1,requestId:'b',play:'zone',defensePackage:'nickel'},1002)).toThrow('REQUEST_CONFLICT');
  const locked=choosePlay(d,'o',{round:1,requestId:'a',play:'short-pass'},1003);
  expect(projectRoom(locked,'o').revealedPackage).toBe('dime');
  const done=settleLockedPlay(locked,99,opening);
  expect(done.defensePackage).toBe('dime');
  expect(done.replay).toEqual(simulatePlay(opening,'short-pass','zone',99,{defensePackage:'dime'}));
  // Timed out without a defensive call: situational package.
  const auto=settleLockedPlay(expireRoom(choosePlay(room,'o',{round:1,requestId:'a',play:'short-pass'},1001),30000),99,third);
  expect(auto.defensePackage).toBe('dime');
  // Step 115: an offense left on Auto lines up in the spread on 3rd & long.
  expect(auto.offenseFormation).toBe('spread');expect(auto.replay).toEqual(simulatePlay(third,'short-pass','zone',99,{offenseFormation:'spread'}));
 });
 it('career: the lineup puts the picked package on the field and replays stay authoritative',()=>{
  const rosters=()=>({home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
  const r=resolveCareerPlay(opening,newCareerState(rosters()),{attack:'short-pass',defense:'zone',seed:5,defensePackage:'nickel'},1,0);
  const d5=r.replay.lineup.find(p=>p.slot==='D5')!;
  expect(d5.team).toBe('away');expect(d5.position).toBe('CB');
  expect(r.replay.frames[0].players.find(p=>p.id==='D5')!.role).toBe('CB');
  const base=resolveCareerPlay(opening,newCareerState(rosters()),{attack:'short-pass',defense:'zone',seed:5},1,0);
  expect(base.replay.lineup.find(p=>p.slot==='D5')!.position).toBe('LB');
  // Session: the package is part of the round's identity.
  const s0=createCareerSession('pkg',123,rosters());
  const s1=advanceCareerSession(s0,{round:1,requestId:'k',attack:'kickoff',defense:'zone'}).session;
  expect(()=>advanceCareerSession(s0,{round:1,requestId:'k2',attack:'kickoff',defense:'zone',defensePackage:'dime'})).toThrow('INVALID_PACKAGE');
  expect(s1.football.phase).toBe('scrimmage');
  {
   const intent={round:2,requestId:'p',attack:'short-pass',defense:'zone',defensePackage:'dime'} as const;
   const a=advanceCareerSession(s1,intent);
   expect(a.receipt.replay.frames[0].players.find(p=>p.id==='D5')!.role).toBe('CB');
   expect(advanceCareerSession(a.session,intent).duplicate).toBe(true);
   expect(()=>advanceCareerSession(a.session,{...intent,defensePackage:'nickel'})).toThrow('REQUEST_CONFLICT');
  }
 });
});
