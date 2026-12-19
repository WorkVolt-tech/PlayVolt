import {describe,it,expect} from 'vitest';
import {validMyReputation,reputationAdvice,type MyReputation} from './reputationView';
const base:MyReputation={style:'unknown',matches:2,support:1,strict:0,friction:0,winning:1,askPct:0};
describe('reputation view',()=>{
 it('validates the read',()=>{
  expect(validMyReputation(base)).toBe(true);
  expect(validMyReputation({...base,style:'evil'})).toBe(false);
  expect(validMyReputation({...base,friction:-1})).toBe(false);
  expect(validMyReputation({...base,askPct:2.5})).toBe(false);
 });
 it('explains the style in both languages',()=>{
  expect(reputationAdvice(base,'en')).toBe('3 more match(es) before your reputation forms.');
  expect(reputationAdvice({...base,style:'toxic',matches:9,askPct:10},'en')).toMatch(/push back/);
  expect(reputationAdvice({...base,style:'inspirational',matches:9,askPct:-5},'fr')).toBe('Les agents libres IA et les renouvellements vous demandent 5 % de moins.');
  expect(reputationAdvice({...base,style:'strict',matches:9},'en')).toMatch(/No effect/);
 });
});
