import {describe,it,expect} from 'vitest';
import {nextChemistry,chemistryTarget,chemistryBonus,chemistryLabel} from './chemistry';
const settled={core:22,shared:22,hasHistory:true,leaders:2,disruptors:0,result:'tie' as const};
describe('team chemistry',()=>{
 it('targets continuity plus leaders minus disruptors',()=>{
  expect(chemistryTarget(settled)).toBe(82);
  expect(chemistryTarget({...settled,shared:11,leaders:9,disruptors:9})).toBe(54);
  expect(chemistryTarget({...settled,core:0,shared:0})).toBe(32);
 });
 it('moves a quarter of the way each match, results swing it, first match only counts the result',()=>{
  expect(nextChemistry(50,settled)).toBe(58);
  expect(nextChemistry(50,{...settled,result:'win'})).toBe(59);
  expect(nextChemistry(50,{...settled,shared:0,result:'loss'})).toBe(45);
  expect(nextChemistry(50,{...settled,hasHistory:false,result:'win'})).toBe(51);
  let c=50;for(let i=0;i<20;i++)c=nextChemistry(c,settled);expect(c).toBeGreaterThanOrEqual(80);
  expect(()=>nextChemistry(50,{...settled,shared:23})).toThrow('INVALID_CHEMISTRY');
 });
 it('maps to a bounded team execution bonus and a label',()=>{
  expect([0,20,43,44,50,62,80,100].map(chemistryBonus)).toEqual([-2,-2,-1,0,0,1,3,3]);
  expect([85,65,45,20].map(c=>chemistryLabel(c,'en'))).toEqual(['Elite','Solid','Building','Fragmented']);
 });
});
