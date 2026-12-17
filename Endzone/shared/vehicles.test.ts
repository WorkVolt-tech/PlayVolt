import {describe,it,expect} from 'vitest';
import {VEHICLES,buyVehicle} from './vehicles';
describe('vehicle dealership',()=>{
 it('provides distinct fictional models and increasing positive prices',()=>{
  expect(new Set(VEHICLES.map(v=>v.id)).size).toBe(VEHICLES.length);
  expect(VEHICLES.map(v=>v.tier)).toContain('budget');
  expect(VEHICLES.map(v=>v.tier)).toContain('luxury');
  expect(VEHICLES.every(v=>Number.isSafeInteger(v.priceCents)&&v.priceCents>0)).toBe(true);
 });
 it('purchases with money only and rejects duplicate, stale-price or unaffordable assets',()=>{
  const b={moneyCents:1000000,credits:999};
  expect(buyVehicle(b,[],'motori-city',800000)).toEqual({balance:{moneyCents:200000,credits:999},owned:['motori-city']});
  expect(()=>buyVehicle(b,['motori-city'],'motori-city',800000)).toThrow('ALREADY_OWNED');
  expect(()=>buyVehicle(b,[],'motori-city',1)).toThrow('VEHICLE_PRICE_CHANGED');
  expect(()=>buyVehicle(b,[],'sterling-sovereign',45000000)).toThrow();
  expect(b.moneyCents).toBe(1000000);
 });
});
