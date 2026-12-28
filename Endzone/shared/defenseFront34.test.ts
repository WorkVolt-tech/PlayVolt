// Step 116: the base 3-4 front (a coach's pick in the Personnel menu).
import {describe,it,expect} from 'vitest';
import {createMatch,settle,type Match} from './football';
import {simulatePlay,playPackage} from './specialTeams';
import {defensePackage,DEFENSE_PACKAGES,isDefensePackage} from './simulation';
import {openRoom,choosePlay} from './matchRoom';
import {aiCareerRoster,newCareerState,resolveCareerPlay} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {CORE_DEFENSES} from './realism';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
const defense=(r:ReturnType<typeof simulatePlay>)=>r.frames[0].players.filter(p=>p.id.startsWith('D'));
describe('base 3-4 front',()=>{
 it('lines up three down linemen and four linebackers, all on their side of the ball',()=>{
  expect(isDefensePackage('base34')).toBe(true);expect(DEFENSE_PACKAGES).toContain('base34');
  const r=simulatePlay(opening,'inside-run','zone',3,{defensePackage:'base34'});
  expect(defense(r).map(p=>p.role).join(' ')).toBe('DL DL DL LB LB LB LB CB CB S S');
  const nose=defense(r).find(p=>p.id==='D2')!;expect(Math.abs(nose.y-160/3/2)).toBeLessThan(.5); // nose over the center
  expect(defense(r).every(p=>p.x>opening.ball)).toBe(true);
 });
 it('is only ever the coach’s pick: Auto never lines up in a 3-4',()=>{
  for(const down of [1,2,3,4] as const)for(const toGo of [1,5,9,16]){const m:Match={...opening,down,lineToGain:opening.ball+toGo};expect(defensePackage(m)).not.toBe('base34');}
  expect(playPackage(opening,'short-pass','base34')).toBe('base34');
  expect(playPackage(opening,'punt','base34')).toBe('base');
  const room=openRoom({offense:'o',defense:'d'},1000,20000);
  expect(choosePlay(room,'d',{round:1,requestId:'a',play:'zone',defensePackage:'base34'},1001).defensePackage).toBe('base34');
 });
 it('trades run defense for pass defense against the 4-3 (5 coverages × 150 plays)',()=>{
  const avg=(play:'inside-run'|'short-pass',pkg:'base'|'base34')=>{let s=0,n=0;for(const d of CORE_DEFENSES)for(let seed=1;seed<=150;seed++){const r=simulatePlay(opening,play,d as never,seed,{alignmentSeed:seed,defensePackage:pkg}).result as {kind:string;spot?:number};if(r.kind==='dead-ball'||r.kind==='incomplete'){s+=r.kind==='incomplete'?0:Math.min(100,r.spot!)-opening.ball;n++;}}return s/n;};
  expect(avg('short-pass','base34')).toBeLessThan(avg('short-pass','base'));
  expect(avg('inside-run','base34')).toBeGreaterThan(avg('inside-run','base'));
 },60000);
 it('career: the roster’s three linebackers plus a defensive end fill the four linebacker spots',()=>{
  const rosters={home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())};
  const r=resolveCareerPlay(opening,newCareerState(rosters),{attack:'inside-run',defense:'zone',seed:5,defensePackage:'base34'},1,0);
  const box=['D1','D2','D3','D4','D5','D6','D7'].map(s=>r.replay.lineup.find(p=>p.slot===s)!);
  expect(new Set(box.map(p=>p.athleteId)).size).toBe(7);
  expect(box.filter(p=>p.position==='DL')).toHaveLength(4); // 3 down linemen + the spare end standing up
  expect(box.filter(p=>p.position==='LB')).toHaveLength(3);
  expect(r.replay.frames[0].players.filter(p=>p.id.startsWith('D')).slice(0,7).map(p=>p.role).join(' ')).toBe('DL DL DL LB LB LB LB');
 });
});
