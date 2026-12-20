import {describe,it,expect} from 'vitest';
import {practicePhase,canSchedule,practiceOutcome,practiceEffects,aiAttends,goodTurnout} from './practice';
const H=3_600_000,start=Date.UTC(2026,11,20,18);
describe('team practice',()=>{
 it('phases and scheduling window',()=>{
  expect([start-1,start,start+2*H,start+2*H+1,start+14*H-1,start+14*H].map(t=>practicePhase(t,start))).toEqual(['upcoming','open','open','grace','grace','closed']);
  expect(canSchedule(start-H,start)).toBe(true);expect(canSchedule(start-H+1,start)).toBe(false);
  expect(canSchedule(start-7*24*H,start)).toBe(true);expect(canSchedule(start-7*24*H-1,start)).toBe(false);
 });
 it('outcomes come from explicit replies and check-ins only',()=>{
  expect(practiceOutcome(null,start+30*60_000,start)).toBe('punctual');
  expect(practiceOutcome('excused',start+31*60_000,start)).toBe('late');
  expect(practiceOutcome('attending',null,start)).toBe('no-show');
  expect(practiceOutcome('excused',null,start)).toBe('excused');
  expect(practiceOutcome(null,null,start)).toBe('absent');
  expect(['punctual','late','no-show','excused','absent'].map(o=>practiceEffects(o as never))).toEqual([{morale:1,trust:1},{morale:1,trust:0},{morale:0,trust:-2},{morale:0,trust:0},{morale:0,trust:0}]);
 });
 it('AI attendance and turnout',()=>{
  expect(aiAttends(70,-10)).toBe(true);expect(aiAttends(70,-11)).toBe(false);
  expect(goodTurnout(3,4)).toBe(true);expect(goodTurnout(2,4)).toBe(false);expect(goodTurnout(0,0)).toBe(false);
 });
});
