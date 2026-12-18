import {describe,expect,it} from 'vitest';
import {diff,nextGame,pct,record,rounds,statusLabel,validOverview,type LeagueFixture,type LeagueOverview} from './leagueView';

const team=(id:string,mine=false)=>({id,name:'Team '+id,color:'#123456',mine});
const row=(rank:number,id:string,w:number,l:number,t=0,pf=0,pa=0)=>({rank,id,played:w+l+t,wins:w,losses:l,ties:t,pointsFor:pf,pointsAgainst:pa,pctMilli:w+l+t?Math.floor((w*2+t)*500/(w+l+t)):0});
const fx=(round:number,home:string,away:string,status:LeagueFixture['status'],mine=false,score?:[number,number]):LeagueFixture=>({round,notBefore:'2026-12-18T12:00:00Z',home,away,status,mine,homeScore:score?score[0]:null,awayScore:score?score[1]:null,forfeit:false});
const overview=():LeagueOverview=>({seasons:[{id:'s',name:'Spring',completed:false}],season:{id:'s',name:'Spring',completed:false},teams:[team('a',true),team('b'),team('c')],
 standings:[row(1,'a',1,0,0,21,14),row(2,'c',0,0),row(3,'b',0,1,0,14,21)],fixtures:[fx(1,'a','b','final',true,[21,14]),fx(2,'b','c','noContest'),fx(3,'c','a','scheduled',true)]});

describe('league view',()=>{
 it('formats records, percentages and differential',()=>{
  expect(record(row(1,'a',3,1))).toBe('3-1');
  expect(record(row(1,'a',3,1,1))).toBe('3-1-1');
  expect(pct(1000)).toBe('1.000');expect(pct(500)).toBe('.500');expect(pct(0)).toBe('.000');expect(pct(83)).toBe('.083');
  expect(diff(row(1,'a',1,0,0,21,14))).toBe('+7');expect(diff(row(1,'a',0,1,0,14,21))).toBe('-7');expect(diff(row(1,'a',0,0))).toBe('0');
 });
 it('accepts the server shape, including an empty account',()=>{
  expect(validOverview(overview())).toBe(true);
  expect(validOverview({seasons:[],season:null,teams:[],fixtures:[],standings:[]})).toBe(true);
 });
 it('rejects inconsistent or unsafe payloads',()=>{
  const o=overview();
  expect(validOverview({...o,season:null})).toBe(false);
  expect(validOverview({...o,fixtures:[fx(1,'a','zz','scheduled')]})).toBe(false);
  expect(validOverview({...o,fixtures:[fx(1,'a','b','final')]})).toBe(false);
  expect(validOverview({...o,fixtures:[fx(1,'a','b','scheduled',false,[1,0])]})).toBe(false);
  expect(validOverview({...o,teams:[{...team('a'),color:'red'},team('b'),team('c')]})).toBe(false);
  expect(validOverview({...o,standings:[{...row(1,'a',1,0),pctMilli:1500}]})).toBe(false);
 });
 it('finds the next unplayed game for the caller and groups rounds',()=>{
  const o=overview();
  expect(nextGame(o.fixtures)?.round).toBe(3);
  expect(nextGame(o.fixtures.filter(f=>f.round<3))).toBeNull();
  expect(rounds(o.fixtures).map(r=>r.round)).toEqual([1,2,3]);
  expect(rounds([fx(1,'a','b','scheduled'),fx(1,'c','d','scheduled')])[0].games).toHaveLength(2);
 });
 it('labels every status in both languages',()=>{
  for(const s of ['scheduled','live','final','noContest','postponed'] as const){
   expect(statusLabel(fx(1,'a','b',s),'en').length).toBeGreaterThan(3);
   expect(statusLabel(fx(1,'a','b',s),'fr').length).toBeGreaterThan(3);
   if(s!=='final')expect(statusLabel(fx(1,'a','b',s),'fr')).not.toBe(statusLabel(fx(1,'a','b',s),'en'));
  }
  expect(statusLabel({...fx(1,'a','b','final',false,[1,0]),forfeit:true},'en')).toContain('forfeit');
 });
});

import {formatCode,leagueError,schedulePreview,startBlocker,validSnapshot,type LeagueInfo} from './leagueView';
const league=(over:Partial<LeagueInfo>={}):LeagueInfo=>({leagueId:'l',name:'Friday Night',status:'open',format:'single',maxTeams:8,isOwner:true,inviteCode:'ABCDE23456',seasonId:null,seasonCompleted:null,
 members:[{teamId:'a',name:'A',color:'#123456',owner:true,me:true}],...over});
describe('league setup view',()=>{
 it('validates snapshots and hides codes once started',()=>{
  expect(validSnapshot({coach:true,active:league(),recent:[]})).toBe(true);
  expect(validSnapshot({coach:false,active:null,recent:[]})).toBe(true);
  expect(validSnapshot({coach:true,active:league({status:'started',inviteCode:'ABCDE23456',seasonId:'s'}),recent:[]})).toBe(false);
  expect(validSnapshot({coach:true,active:league({inviteCode:'abcde23456'}),recent:[]})).toBe(false);
  expect(validSnapshot({coach:true,active:league({inviteCode:'ABCDE1O456'}),recent:[]})).toBe(false);
 });
 it('formats the code and explains a disabled Start',()=>{
  expect(formatCode('ABCDE23456')).toBe('ABCDE-23456');
  expect(startBlocker(league(),'en')).toBe('Need at least 2 teams.');
  expect(startBlocker(league({members:[...league().members,{teamId:'b',name:'B',color:'#654321',owner:false,me:false}]}),'en')).toBeNull();
  expect(startBlocker(league({isOwner:false}),'fr')).toContain('organisateur');
 });
 it('previews the generated schedule like the server',()=>{
  expect(schedulePreview(3,'single')).toEqual({rounds:3,games:3});
  expect(schedulePreview(4,'single')).toEqual({rounds:3,games:6});
  expect(schedulePreview(5,'double')).toEqual({rounds:10,games:20});
  expect(schedulePreview(16,'double')).toEqual({rounds:30,games:240});
  expect(schedulePreview(1,'single')).toEqual({rounds:0,games:0});
 });
 it('maps server errors to plain sentences',()=>{
  expect(leagueError('LEAGUE_FULL','en')).toBe('That league is full.');
  expect(leagueError('P0001: SEASON_WINDOW_TOO_SHORT','fr')).toContain('Pas assez de temps');
  expect(leagueError(undefined,'en')).toBe('Action not confirmed. Retry.');
 });
});

import {gameAction} from './leagueView';
describe('league game actions',()=>{
 const mine=(over:Partial<LeagueFixture>={}):LeagueFixture=>({...fx(1,'a','b','scheduled',true),matchId:'m',readyMe:false,readyOpponent:false,startable:false,deadline:'2026-12-19T12:00:00Z',...over});
 const now=Date.parse('2026-12-18T13:00:00Z');
 it('walks ready → waiting → play',()=>{
  expect(gameAction(mine(),now)).toBe('ready');
  expect(gameAction(mine({readyMe:true}),now)).toBe('waiting');
  expect(gameAction(mine({readyMe:true,startable:true}),now)).toBe('play');
  expect(gameAction(mine({status:'live',startable:true}),now)).toBe('play');
 });
 it('lets the coach start alone once the deadline passes',()=>{
  expect(gameAction(mine({deadline:'2026-12-18T12:59:00Z'}),now)).toBe('solo');
  expect(gameAction(mine({deadline:'2026-12-18T12:59:00Z',readyMe:true}),now)).toBe('solo');
  expect(gameAction(mine({deadline:'2026-12-18T12:59:00Z',startable:true}),now)).toBe('play');
 });
 it('waits for the round to open and ignores other teams and finished games',()=>{
  expect(gameAction(mine({notBefore:'2026-12-19T00:00:00Z'}),now)).toBe('notOpen');
  expect(gameAction({...fx(1,'a','b','scheduled')},now)).toBeNull();
  expect(gameAction(mine({status:'final',homeScore:1,awayScore:0}),now)).toBeNull();
  expect(gameAction(null,now)).toBeNull();
 });
 it('accepts play state only on the caller\'s own fixtures',()=>{
  const o={seasons:[{id:'s',name:'S',completed:false}],season:{id:'s',name:'S',completed:false},teams:[team('a',true),team('b')],standings:[row(1,'a',0,0),row(2,'b',0,0)],fixtures:[mine()]};
  expect(validOverview(o)).toBe(true);
  expect(validOverview({...o,fixtures:[{...mine(),mine:false}]})).toBe(false);
  expect(validOverview({...o,fixtures:[{...mine(),startable:'yes'}]})).toBe(false);
  expect(validOverview({...o,fixtures:[{...mine(),deadline:'soon'}]})).toBe(false);
 });
});

import {playoffRounds,roundLabel} from './leagueView';
describe('playoff view',()=>{
 const po=(round:number,pr:number,home='a',away='b')=>({...fx(round,home,away,'scheduled'),playoffRound:pr});
 it('names playoff rounds from the bracket size',()=>{
  const eight=[po(8,1),po(8,1,'c','d'),po(8,1,'e','f'),po(8,1,'g','h')];
  expect(playoffRounds(eight)).toBe(3);
  expect(roundLabel(8,1,3,'en')).toBe('Quarterfinals');expect(roundLabel(9,2,3,'en')).toBe('Semifinals');expect(roundLabel(10,3,3,'fr')).toBe('Finale');
  expect(playoffRounds([po(4,1)])).toBe(1);expect(roundLabel(4,1,1,'en')).toBe('Final');
  expect(roundLabel(2,null,1,'fr')).toBe('Ronde 2');expect(playoffRounds([fx(1,'a','b','scheduled')])).toBe(0);
 });
 it('keeps playoff games grouped and validates playoff fields',()=>{
  const r=rounds([fx(3,'a','b','final',false,[1,0]),po(4,1),po(4,1,'c','d')]);
  expect(r.map(x=>[x.round,x.playoffRound,x.games.length])).toEqual([[3,null,1],[4,1,2]]);
  const o={seasons:[{id:'s',name:'S',completed:false}],season:{id:'s',name:'S',completed:false},teams:[team('a'),team('b'),team('c'),team('d')],standings:[row(1,'a',0,0),row(2,'b',0,0),row(3,'c',0,0),row(4,'d',0,0)],fixtures:[po(4,1)]};
  expect(validOverview(o)).toBe(true);expect(validOverview({...o,fixtures:[po(4,9)]})).toBe(false);
 });
 it('only accepts a champion once playoffs are complete',()=>{
  const l=(x:object)=>({coach:true,active:{leagueId:'l',name:'L',status:'started',format:'single',maxTeams:4,isOwner:true,inviteCode:null,seasonId:'s',seasonCompleted:false,members:[],...x},recent:[]});
  expect(validSnapshot(l({playoffStatus:'complete',champion:'t1'}))).toBe(true);
  expect(validSnapshot(l({playoffStatus:'active',champion:'t1'}))).toBe(false);
  expect(validSnapshot(l({playoffStatus:'nope'}))).toBe(false);
 });
});

describe('no-contest replays',()=>{
 const nc=(r:'replay'|'void'|null)=>({...fx(1,'a','b','noContest'),resolution:r});
 it('labels replays and what happened to a no-contest',()=>{
  expect(statusLabel(nc('replay'),'en')).toBe('No contest (medical) · replay scheduled');
  expect(statusLabel(nc('void'),'fr')).toBe('Sans résultat (médical) · annulé');
  expect(statusLabel(nc(null),'en')).toBe('No contest (medical)');
  expect(statusLabel({...fx(4,'a','b','scheduled'),replay:true},'en')).toBe('Replay · Upcoming');
  expect(statusLabel({...fx(4,'a','b','final',false,[7,3]),replay:true},'fr')).toBe('Reprise · Final');
 });
 it('does not count playoff replays as bracket games',()=>{
  const po=(pr:number,replay=false)=>({...fx(5,'a','b','scheduled'),playoffRound:pr,replay});
  expect(playoffRounds([po(1),po(1),po(1,true)])).toBe(2);
 });
 it('validates replay fields',()=>{
  const o=(f:object)=>({seasons:[{id:'s',name:'S',completed:false}],season:{id:'s',name:'S',completed:false},teams:[team('a'),team('b')],standings:[row(1,'a',0,0),row(2,'b',0,0)],fixtures:[f]});
  expect(validOverview(o(nc('replay')))).toBe(true);
  expect(validOverview(o({...fx(1,'a','b','final',false,[1,0]),resolution:'replay'}))).toBe(false);
  expect(validOverview(o(nc('later' as 'void')))).toBe(false);
  expect(validOverview(o({...fx(1,'a','b','scheduled'),replay:'yes'}))).toBe(false);
 });
});

