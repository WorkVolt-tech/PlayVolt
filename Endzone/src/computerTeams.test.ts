import {describe,expect,it} from 'vitest';
import {cpuError,strengthLabel} from './ComputerTeams';
describe('computer teams copy (Step 108)',()=>{
 it('explains refusals in both languages',()=>{
  expect(cpuError('ROSTER_LOCKED',false)).toMatch(/another match/);
  expect(cpuError('CPU_MATCH_OPEN',true)).toMatch(/Terminez/);
  expect(cpuError('weird',false)).toBe('Could not start the match.');
 });
 it('labels strength',()=>{
  expect(strengthLabel(54,false)).toBe('Beginner');expect(strengthLabel(64,false)).toBe('Solid');
  expect(strengthLabel(70,true)).toBe('Fort');expect(strengthLabel(76,false)).toBe('Elite');
 });
});
