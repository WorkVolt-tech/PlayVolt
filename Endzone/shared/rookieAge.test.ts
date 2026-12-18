import {describe,it,expect} from 'vitest';
import {ROOKIE_AGES,DEFAULT_ROOKIE_AGE,validRookieAge,supportsRookieAgeOptions} from './rookieAge';
import {ageAtWorldYear} from './athleteHealth';
describe('rookie age selection',()=>{
 it('accepts only whole age choices 19 to 23 and keeps 22 for old clients',()=>{
  expect(ROOKIE_AGES).toEqual([19,20,21,22,23]);expect(DEFAULT_ROOKIE_AGE).toBe(22);
  for(const age of ROOKIE_AGES){expect(validRookieAge(age)).toBe(true);expect(ageAtWorldYear(age,4,5)).toBe(age+1);}
  for(const age of [18,24,19.5,'19',null,undefined,Infinity,NaN])expect(validRookieAge(age)).toBe(false);
 });
 it('enables selection only on confirmed compatible server options',()=>{
  expect(supportsRookieAgeOptions({minAge:19,maxAge:23,defaultAge:22})).toBe(true);
  for(const p of [null,undefined,{},'ok',{minAge:18,maxAge:23,defaultAge:22},{minAge:19,maxAge:23,defaultAge:24}])expect(supportsRookieAgeOptions(p)).toBe(false);
 });
});
