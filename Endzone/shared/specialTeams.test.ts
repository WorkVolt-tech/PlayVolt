import {describe,it,expect} from 'vitest';
import {createMatch,settle} from './football';
import {exhibitionStart} from './exhibitionScenario';
import {simulatePlay,availableAttacks} from './specialTeams';
describe('special teams',()=>{
 it('runs deterministic kickoffs and advances receiving possession',()=>{
  const m=createMatch(),a=simulatePlay(m,'kickoff','zone',42),b=simulatePlay(m,'kickoff','zone',42);
  expect(a).toEqual(b);expect(a.frames[0].players).toHaveLength(22);expect(a.events.some(e=>e.kind==='kick')).toBe(true);
  expect(settle(m,a.result).match.possession).toBe('home');
 });
 it('allows punt and field goal only on fourth down',()=>{
  const m={...exhibitionStart(),down:4 as const,ball:65};
  expect(availableAttacks(m)).toContain('punt');
  for(const attack of ['punt','field-goal'] as const){const r=simulatePlay(m,attack,'zone',7);expect(()=>settle(m,r.result)).not.toThrow();}
  expect(()=>simulatePlay(exhibitionStart(),'punt','zone',7)).toThrow('INVALID_PLAY');
 });
 it('handles a touchdown try and subsequent kickoff',()=>{
  const td=settle(exhibitionStart(),{kind:'dead-ball',spot:100,elapsed:1}).match;
  for(const attack of ['extra-point','two-point'] as const){const r=simulatePlay(td,attack,'man',3);expect(r.result.kind).toBe('try');expect(settle(td,r.result).match.phase).toBe('kickoff');}
 });
});
