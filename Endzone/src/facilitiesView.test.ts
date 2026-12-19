import {describe,it,expect} from 'vitest';
import {validFacilities,facilityEffectLine,facilityName,type FacilityRow} from './facilitiesView';
const rows=(lv=[1,1,1,1,1,1,1]):FacilityRow[]=>(['medical-center','gym','training-grounds','scouting-department','stadium','locker-room','youth-academy'] as const).map((facility,i)=>({facility,level:lv[i],nextCostCents:lv[i]===20?null:1000}));
describe('facilities view',()=>{
 it('accepts only the four facilities in order with consistent next costs',()=>{
  expect(validFacilities(rows())).toBe(true);
  expect(validFacilities(rows([20,1,1,1,1,1,1]))).toBe(true);
  expect(validFacilities([...rows()].reverse())).toBe(false);
  expect(validFacilities(rows().slice(0,3))).toBe(false);
  expect(validFacilities(rows().map((r,i)=>i?r:{...r,level:21}))).toBe(false);
  expect(validFacilities(rows().map((r,i)=>i?r:{...r,nextCostCents:null}))).toBe(false);
  expect(validFacilities(null)).toBe(false);
 });
 it('describes planned effects in both languages',()=>{
  expect(facilityEffectLine(rows(),'gym','en')).toBe('Stamina +0 %');
  expect(facilityEffectLine(rows([10,1,1,1,1,1,1]),'medical-center','fr')).toMatch(/^Récupération \+\d+(\.\d)? % · risque de blessure −\d/);
  expect(facilityName('scouting-department','fr')).toBe('Service de dépistage');
 });
});
