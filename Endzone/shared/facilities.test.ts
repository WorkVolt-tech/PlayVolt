import {describe,it,expect} from 'vitest';
import {FACILITIES,FACILITY_MAX_LEVEL,EFFECT_CAPS,baseFacilities,facilityEffects,facilityTotalCost,facilityUpgradeCost} from './facilities';
describe('facility costs',()=>{
 it('grow 25% per level in whole dollars and match the database reference values',()=>{
  expect(facilityUpgradeCost('medical-center',1)).toBe(60000000);
  expect(facilityUpgradeCost('medical-center',10)).toBe(447034800);
  expect(facilityUpgradeCost('gym',19)).toBe(2775557600);
  expect(facilityUpgradeCost('training-grounds',2)).toBe(56250000);
  expect(facilityTotalCost('medical-center',20)).toBe(16413345400);
  for(const f of FACILITIES)for(let l=1;l<FACILITY_MAX_LEVEL;l++){const c=facilityUpgradeCost(f,l);expect(c%100).toBe(0);if(l>1)expect(c).toBeGreaterThan(facilityUpgradeCost(f,l-1));}
 });
 it('rejects invalid levels and facilities',()=>{
  expect(()=>facilityUpgradeCost('gym',20)).toThrow('INVALID_FACILITY_LEVEL');
  expect(()=>facilityUpgradeCost('gym',0)).toThrow();
  expect(()=>facilityUpgradeCost('stadium' as 'gym',1)).toThrow();
  expect(facilityTotalCost('gym',1)).toBe(0);
 });
});
describe('facility effects',()=>{
 it('start at zero, rise with diminishing returns and never pass the caps',()=>{
  const zero=facilityEffects(baseFacilities());
  expect(Object.values(zero).every(v=>v===0)).toBe(true);
  const at=(l:number)=>facilityEffects({...baseFacilities(),'medical-center':l}).recoverySpeed;
  expect(at(2)).toBeGreaterThan(0);
  expect(at(11)-at(10)).toBeLessThan(at(2)-at(1));
  const max=facilityEffects({'medical-center':20,gym:20,'training-grounds':20,'scouting-department':20},{medicalLevel:20,trainerLevel:20});
  for(const k of Object.keys(EFFECT_CAPS) as (keyof typeof EFFECT_CAPS)[]){expect(max[k]).toBeGreaterThan(0);expect(max[k]).toBeLessThanOrEqual(EFFECT_CAPS[k]);}
 });
 it('combines facility and staff so each adds something but neither alone reaches the cap',()=>{
  const fac=facilityEffects({...baseFacilities(),'medical-center':20}).injuryRisk;
  const staff=facilityEffects(baseFacilities(),{medicalLevel:20,trainerLevel:1}).injuryRisk;
  const both=facilityEffects({...baseFacilities(),'medical-center':20},{medicalLevel:20,trainerLevel:1}).injuryRisk;
  expect(fac).toBeGreaterThan(staff);expect(both).toBeGreaterThan(fac);expect(both).toBeLessThan(EFFECT_CAPS.injuryRisk);
  expect(()=>facilityEffects({...baseFacilities(),gym:21})).toThrow();
 });
});
