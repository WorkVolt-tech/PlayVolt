import {describe,it,expect} from 'vitest';
import {validMyChemistry,chemistryAdvice} from './chemistryView';
describe('chemistry view',()=>{
 it('validates the read including a consistent bonus',()=>{
  expect(validMyChemistry({chemistry:80,matches:4,coreSize:24,bonus:3})).toBe(true);
  expect(validMyChemistry({chemistry:80,matches:4,coreSize:24,bonus:1})).toBe(false);
  expect(validMyChemistry({chemistry:101,matches:4,coreSize:24,bonus:3})).toBe(false);
 });
 it('advises in both languages',()=>{
  expect(chemistryAdvice({chemistry:50,matches:0,coreSize:0,bonus:0},'en')).toMatch(/plays together/);
  expect(chemistryAdvice({chemistry:35,matches:5,coreSize:30,bonus:-1},'fr')).toMatch(/Trop de rotation/);
  expect(chemistryAdvice({chemistry:70,matches:5,coreSize:22,bonus:2},'en')).toMatch(/settled core/);
 });
});
