// Step 115: offensive formations (shotgun, under center, heavy 12 personnel, spread 10 personnel).
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from './football';
import {simulatePlay,playPackage,playFormation,chosenFormation,type Attack} from './specialTeams';
import {autoFormation,formation,OFFENSE_FORMATIONS,type OffenseFormation} from './simulation';
import {openRoom,choosePlay,projectRoom,expireRoom} from './matchRoom';
import {settleLockedPlay} from '../server/exhibition';
import {aiCareerRoster,newCareerState,resolveCareerPlay} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {createCareerSession,advanceCareerSession} from '../server/careerSession';
import {CORE_DEFENSES} from './realism';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
const at=(m:Partial<Match>):Match=>({...opening,...m});
const offense=(r:ReturnType<typeof simulatePlay>)=>r.frames[0].players.filter(p=>p.id.startsWith('O'));
const roles=(r:ReturnType<typeof simulatePlay>)=>offense(r).map(p=>p.role).join(' ');
const depth=(r:ReturnType<typeof simulatePlay>,id:string)=>Math.round((opening.ball-offense(r).find(p=>p.id===id)!.x)*10)/10;

describe('offensive formations',()=>{
 it('line up as named, keeping 11 men, 7 on the line and 4 in the backfield',()=>{
  const sg=simulatePlay(opening,'inside-run','zone',3,{offenseFormation:'shotgun'});
  expect(sg).toEqual(simulatePlay(opening,'inside-run','zone',3)); // shotgun is the default, unchanged
  expect(roles(sg)).toBe('QB RB OL OL OL OL OL WR WR WR TE');
  const uc=simulatePlay(opening,'inside-run','zone',3,{offenseFormation:'under-center'});
  expect(depth(uc,'O1')).toBe(1);expect(depth(uc,'O2')).toBe(5.5);
  expect(roles(simulatePlay(opening,'inside-run','zone',3,{offenseFormation:'heavy'}))).toBe('QB RB OL OL OL OL OL WR WR TE TE');
  expect(roles(simulatePlay(opening,'inside-run','zone',3,{offenseFormation:'spread'}))).toBe('QB RB OL OL OL OL OL WR WR WR WR');
  for(const f of OFFENSE_FORMATIONS){
   const players=formation(opening,undefined,'base',f).slice(0,11),depthOf=(x:number)=>opening.ball-x;
   expect(players).toHaveLength(11);
   expect(players.filter(p=>depthOf(p.x)<=.65).length,f).toBeGreaterThanOrEqual(7);
   expect(players.filter(p=>depthOf(p.x)>.65).length,f).toBeLessThanOrEqual(4);
   expect(players.every(p=>depthOf(p.x)>0),f).toBe(true);
  }
 });
 it('apply to the core plays from scrimmage only',()=>{
  expect(playFormation(opening,'play-action','heavy')).toBe('heavy');
  for(const trick of ['reverse','jet-sweep','end-around','wildcat','fake-punt','punt','field-goal'] as Attack[])expect(playFormation(opening,trick,'spread'),trick).toBe('shotgun');
  for(const option of ['read-option','rpo','counter-run'] as Attack[])expect(playFormation(opening,option,'under-center'),option).toBe('shotgun');
  expect(playFormation(opening,'read-option','spread')).toBe('spread');
  expect(simulatePlay(opening,'punt','zone',7,{offenseFormation:'heavy'})).toEqual(simulatePlay(opening,'punt','zone',7));
  const tryPhase:Match={...opening,phase:'try'};
  expect(()=>simulatePlay(tryPhase,'two-point','zone',7,{offenseFormation:'heavy'})).toThrow('INVALID_FORMATION');
  expect(chosenFormation(tryPhase,'heavy')).toBeUndefined();
  expect(()=>simulatePlay(opening,'inside-run','zone',7,{offenseFormation:'pistol' as OffenseFormation})).toThrow('INVALID_FORMATION');
 });
 it('Auto picks by situation, and a defense on Auto answers the personnel',()=>{
  expect(autoFormation(opening)).toBe('shotgun');
  expect(autoFormation(at({down:3,lineToGain:opening.ball+9}))).toBe('spread');
  expect(autoFormation(at({down:3,lineToGain:opening.ball+1}))).toBe('heavy');
  expect(autoFormation(at({ball:98,lineToGain:100}))).toBe('heavy');
  expect(autoFormation({...opening,phase:'try'})).toBe('shotgun');
  const second=at({down:2,lineToGain:opening.ball+9});
  expect(playPackage(opening,'short-pass',undefined,'spread')).toBe('nickel'); // base → nickel against four receivers
  expect(playPackage(second,'short-pass',undefined,'heavy')).toBe('base');      // nickel situation → base against two tight ends
  expect(playPackage(second,'short-pass','dime','heavy')).toBe('dime');         // a coach's own pick stands
  expect(playPackage(opening,'reverse',undefined,'spread')).toBe('base');       // trick plays line up in the shotgun
 });
 it('each formation has its own strengths (5 coverages × 120 plays)',()=>{
  const avg=(play:Attack,f:OffenseFormation)=>{let sum=0,n=0;for(const d of CORE_DEFENSES)for(let seed=1;seed<=120;seed++){const r=simulatePlay(opening,play,d as never,seed,{alignmentSeed:seed,offenseFormation:f}).result as {kind:string;spot?:number};if(r.kind==='dead-ball'||r.kind==='incomplete'){sum+=r.kind==='incomplete'?0:Math.min(100,r.spot!)-opening.ball;n++;}}return sum/n;};
  // Spread throws better and runs the option worse than the shotgun; heavy runs the counter better.
  expect(avg('short-pass','spread')).toBeGreaterThan(avg('short-pass','shotgun'));
  expect(avg('read-option','spread')).toBeLessThan(avg('read-option','shotgun'));
  expect(avg('counter-run','heavy')).toBeGreaterThan(avg('counter-run','shotgun'));
 },60000);
 it('online room: only the offense sends a formation, kept secret until both calls are in',()=>{
  const room=openRoom({offense:'o',defense:'d'},1000,20000);
  expect(()=>choosePlay(room,'d',{round:1,requestId:'x',play:'zone',offenseFormation:'heavy'},1001)).toThrow('INVALID_FORMATION');
  expect(()=>choosePlay(room,'o',{round:1,requestId:'x',play:'inside-run',offenseFormation:'pistol'},1001)).toThrow('INVALID_FORMATION');
  const o=choosePlay(room,'o',{round:1,requestId:'a',play:'inside-run',offenseFormation:'heavy'},1001);
  expect(projectRoom(o,'o').ownFormation).toBe('heavy');
  expect(projectRoom(o,'d')).toMatchObject({ownFormation:null,revealedFormation:null});
  expect(()=>choosePlay(o,'o',{round:1,requestId:'a',play:'inside-run',offenseFormation:'spread'},1002)).toThrow('REQUEST_CONFLICT');
  const locked=choosePlay(o,'d',{round:1,requestId:'b',play:'zone'},1002);
  expect(projectRoom(locked,'d').revealedFormation).toBe('heavy');
  const done=settleLockedPlay(locked,99,opening);
  expect(done.offenseFormation).toBe('heavy');
  expect(done.replay).toEqual(simulatePlay(opening,'inside-run','zone',99,{offenseFormation:'heavy'}));
  // Timed out with no offensive pick: Auto's situational formation.
  const auto=settleLockedPlay(expireRoom(openRoom({offense:'o',defense:'d'},1000,20000),30000),99,opening);
  expect(auto.offenseFormation).toBe('shotgun');
 });
 it('career: the lineup fills the formation from the roster, and the formation is part of the round',()=>{
  const rosters=()=>({home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
  const heavy=resolveCareerPlay(opening,newCareerState(rosters()),{attack:'inside-run',defense:'zone',seed:5,offenseFormation:'heavy'},1,0);
  expect(heavy.replay.lineup.find(p=>p.slot==='O10')!.position).toBe('TE');
  const spread=resolveCareerPlay(opening,newCareerState(rosters()),{attack:'short-pass',defense:'zone',seed:5,offenseFormation:'spread'},1,0);
  expect(spread.replay.lineup.find(p=>p.slot==='O11')!.position).toBe('WR');
  const shotgun=resolveCareerPlay(opening,newCareerState(rosters()),{attack:'short-pass',defense:'zone',seed:5},1,0);
  expect(shotgun.replay.lineup.find(p=>p.slot==='O10')!.position).toBe('WR');
  expect(shotgun.replay.lineup.find(p=>p.slot==='O11')!.position).toBe('TE');
  // Distinct players fill the two tight end spots.
  expect(heavy.replay.lineup.find(p=>p.slot==='O10')!.athleteId).not.toBe(heavy.replay.lineup.find(p=>p.slot==='O11')!.athleteId);
  const s0=createCareerSession('form',123,rosters());
  expect(()=>advanceCareerSession(s0,{round:1,requestId:'k2',attack:'kickoff',defense:'zone',offenseFormation:'heavy'})).toThrow('INVALID_FORMATION');
  const s1=advanceCareerSession(s0,{round:1,requestId:'k',attack:'kickoff',defense:'zone'}).session;
  const intent={round:2,requestId:'p',attack:'inside-run',defense:'zone',offenseFormation:'heavy'} as const;
  const a=advanceCareerSession(s1,intent);
  expect(a.receipt.replay.frames[0].players.find(p=>p.id==='O10')!.role).toBe('TE');
  expect(advanceCareerSession(a.session,intent).duplicate).toBe(true);
  expect(()=>advanceCareerSession(a.session,{...intent,offenseFormation:'spread'})).toThrow('REQUEST_CONFLICT');
 });
});
