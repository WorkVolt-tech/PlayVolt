import {describe,it,expect} from 'vitest';
import {createMatch} from './football';
import {exhibitionStart} from './exhibitionScenario';
import {availableAttacks} from './specialTeams';
import {plays,openRoom,expireRoom,choosePlay} from './matchRoom';
import {groupsFor,playCategories} from './playbook';
import {availableDefenses,DEFENSES} from './simulation';
import {chooseCoachAttack,chooseCoachDefense} from './coachPlayAI';
describe('categorized playbook',()=>{
 it('contains every supported play exactly once',()=>{
  const all=Object.values(playCategories).flat();
  expect(new Set(all).size).toBe(all.length);
  expect([...all].sort()).toEqual([...plays.offense,...plays.defense].sort());
  const m=createMatch();
  expect(groupsFor(availableAttacks(m))).toEqual([{category:'special',plays:['kickoff','onside-kick']}]);
 });
});
describe('AI coaching decisions',()=>{
 it('selects legal deterministic choices and responds to fourth-down field position',()=>{
  const m=exhibitionStart();
  const near={...m,ball:80,possession:'home' as const,down:4 as const,lineToGain:85};
  const far={...near,ball:30,lineToGain:39};
  expect(chooseCoachAttack(near,1)).toBe('field-goal');
  expect(chooseCoachAttack(far,1)).toBe('punt');
  for(let seed=0;seed<64;seed++){
   const attack=chooseCoachAttack(m,seed);
   expect(availableAttacks(m)).toContain(attack);
   expect(chooseCoachAttack(m,seed)).toBe(attack);
   expect(DEFENSES).toContain(chooseCoachDefense(m,seed));
  }
 });
 it('attempts onside kicks when trailing late, but not on opening kickoff',()=>{
  const m=createMatch();
  expect(chooseCoachAttack(m,1)).toBe('kickoff');
  const late={...m,quarter:4 as const,seconds:30,score:{home:14,away:7}};
  expect(chooseCoachAttack(late,1)).toBe('onside-kick');
 });
 it('does not replace a submitted play on timeout',()=>{
  const room={...openRoom({offense:'a',defense:'b'},0,1000),offenseOptions:availableAttacks(exhibitionStart()),timeoutChoices:{offense:'short-pass' as const,defense:'man' as const}};
  const picked=choosePlay(room,'a',{round:1,requestId:'a',play:'inside-run'},100);
  expect(expireRoom(picked,1000).picks).toEqual({offense:'inside-run',defense:'man'});
  expect(expireRoom(room,1000).picks).toEqual({offense:'short-pass',defense:'man'});
 });
});

describe('expanded defensive AI',()=>{
 it('favors containment on short yardage and deep coverage while protecting a late lead',()=>{
  const m=exhibitionStart(),short={...m,lineToGain:m.ball+1},late={...m,quarter:4 as const,seconds:35,score:{home:7,away:14}};
  const count=(match:typeof m,choice:string)=>Array.from({length:256},(_,i)=>chooseCoachDefense(match,i)).filter(p=>p===choice).length;
  expect(count(short,'run-contain')).toBeGreaterThan(count(m,'run-contain'));
  expect(count(late,'deep-coverage')).toBeGreaterThan(count(m,'deep-coverage'));
  for(let i=0;i<32;i++)expect(availableDefenses(createMatch())).toContain(chooseCoachDefense(createMatch(),i));
 });
});
describe('kicks on any down (owner report 2026-12-21)',()=>{
 it('the coach kicks a field goal on an early down only when the half is about to end and it is in range',()=>{
  const m={...exhibitionStart(),phase:'scrimmage' as const,possession:'home' as const,ball:80,lineToGain:90,down:2 as const,quarter:2 as const,seconds:5};
  expect(chooseCoachAttack(m,11)).toBe('field-goal');
  for(let seed=1;seed<=200;seed++){const early=chooseCoachAttack({...m,seconds:400},seed);expect(['field-goal','punt']).not.toContain(early);}
  expect(chooseCoachAttack({...m,ball:30,lineToGain:40},11)).not.toBe('field-goal');
 });
});
