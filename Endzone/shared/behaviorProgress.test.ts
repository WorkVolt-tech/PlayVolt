import {describe,it,expect} from 'vitest';
import {advanceBehaviorProgress,freshBehaviorProgress,advanceCoachRelationship,freshCoachRelationship} from './behaviorProgress';
const clean={plays:20,flags:0,personalFlags:0,deliberateFlags:0,disqualified:false};
describe('long-term behavior progression',()=>{
 it('improves gradually with verified participation without mutating the prior profile',()=>{
  const start=freshBehaviorProgress();let p=start;
  for(let i=0;i<12;i++)p=advanceBehaviorProgress(p,clean);
  expect(p).toEqual({matches:12,disciplineBonus:4,composureBonus:3,professionalism:62});
  expect(start).toEqual(freshBehaviorProgress());
 });
 it('does not punish inactive players or reduce earned bonuses for simulated misconduct',()=>{
  const start={matches:11,disciplineBonus:3,composureBonus:2,professionalism:61};
  expect(advanceBehaviorProgress(start,{...clean,plays:0})).toEqual(start);
  expect(advanceBehaviorProgress(start,{...clean,flags:1,personalFlags:1,deliberateFlags:1,disqualified:true})).toEqual({...start,matches:12});
 });
 it('caps bonuses and rejects impossible evidence',()=>{
  let p=freshBehaviorProgress();for(let i=0;i<200;i++)p=advanceBehaviorProgress(p,clean);
  expect(p.disciplineBonus).toBe(10);expect(p.composureBonus).toBe(10);expect(p.professionalism).toBe(100);
  expect(()=>advanceBehaviorProgress(p,{...clean,flags:41})).toThrow('INVALID_BEHAVIOR_EVIDENCE');
 });
});

describe('coach relationship progression',()=>{
 it('carries trust gradually and caps changes per match',()=>{
  const p=freshCoachRelationship();
  expect(advanceCoachRelationship(p,10,90)).toEqual({trust:63,respect:61,matches:1});
  expect(advanceCoachRelationship(p,10,10)).toEqual({trust:57,respect:59,matches:1});
  expect(advanceCoachRelationship(p,0,10)).toEqual(p);
  expect(p).toEqual({trust:60,respect:60,matches:0});
 });
 it('rejects invalid trust and preserves bounds',()=>{
  expect(()=>advanceCoachRelationship(freshCoachRelationship(),3,101)).toThrow('INVALID_COACH_RELATIONSHIP');
  expect(advanceCoachRelationship({trust:99,respect:100,matches:12},10,100)).toEqual({trust:99,respect:100,matches:13});
 });
});
