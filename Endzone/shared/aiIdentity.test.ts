import {describe,it,expect} from 'vitest';
import {aiIdentity,aiMarketSalary,AI_SKIN_TONES} from './aiIdentity';
import {makeStartingRoster} from './coachRoster';
describe('AI identity and salary',()=>{
 it('creates stable unique fictional names and varied complexions',()=>{
  const p=Array.from({length:53},(_,i)=>aiIdentity(i+1,1234));
  expect(new Set(p.map(x=>x.name)).size).toBe(53);
  expect(new Set(p.map(x=>x.skinTone)).size).toBe(AI_SKIN_TONES.length);
  expect(aiIdentity(1,1234)).toEqual(p[0]);
 });
 it('prices ability and experience above position premiums',()=>{
  expect(aiMarketSalary('QB',65,0)).toBe(11100000);
  expect(aiMarketSalary('QB',55,0)).toBeLessThan(aiMarketSalary('WR',65,0));
  expect(aiMarketSalary('QB',65,20)).toBeGreaterThan(aiMarketSalary('QB',65,0));
  expect(aiMarketSalary('QB',95,100)).toBeGreaterThan(aiMarketSalary('QB',65,0));
  expect(makeStartingRoster().every(p=>p.salaryCents<15000000)).toBe(true);
 });
});
