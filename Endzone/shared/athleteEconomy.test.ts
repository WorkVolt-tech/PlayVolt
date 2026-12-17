import {describe,it,expect} from 'vitest';
import {economyDelta,validAthleteBalances,exchangeCost,initialEquipmentCreditPrice} from './athleteEconomy';
describe('two-currency athlete economy',()=>{
 const start={moneyCents:100000,credits:20};
 it('isolates money, credits and lifestyle purchases without mutation',()=>{
  const converted=economyDelta('exchange',start,-5000,10);
  expect(converted).toEqual({moneyCents:95000,credits:30});
  expect(economyDelta('equipment',converted,0,-5)).toEqual({moneyCents:95000,credits:25});
  expect(economyDelta('skill_points',converted,0,-2)).toEqual({moneyCents:95000,credits:28});
  expect(economyDelta('lifestyle',converted,-20000,0)).toEqual({moneyCents:75000,credits:30});
  expect(start).toEqual({moneyCents:100000,credits:20});
 });
 it('rejects reverse exchanges, wrong currencies, overdrafts and unsafe integers',()=>{
  expect(()=>economyDelta('exchange',start,100,-1)).toThrow();
  expect(()=>economyDelta('equipment',start,-100,0)).toThrow();
  expect(()=>economyDelta('lifestyle',start,0,-1)).toThrow();
  expect(()=>economyDelta('skill_points',start,0,-21)).toThrow();
  expect(()=>economyDelta('exchange',start,-100001,1)).toThrow();
  expect(validAthleteBalances({moneyCents:1,credits:.5})).toBe(false);
  expect(()=>economyDelta('exchange',{moneyCents:100,credits:Number.MAX_SAFE_INTEGER},-1,1)).toThrow();
 });
});

describe('credit exchange quote',()=>{
 it('calculates exact integer cost and rejects invalid rates and quantities',()=>{
  expect(exchangeCost(100,1000)).toBe(100000);
  expect(exchangeCost(1000000,1000000)).toBe(1000000000000);
  for(const n of [0,-1,.5,1000001,NaN])expect(()=>exchangeCost(n,1000)).toThrow();
  for(const r of [0,-1,.5,1000001,NaN])expect(()=>exchangeCost(100,r)).toThrow();
 });
});

describe('equipment credit prices',()=>{
 it('rounds up legacy virtual cents and preserves positive prices',()=>{
  expect(initialEquipmentCreditPrice(18000)).toBe(18);
  expect(initialEquipmentCreditPrice(4500)).toBe(5);
  expect(initialEquipmentCreditPrice(1)).toBe(1);
  expect(()=>initialEquipmentCreditPrice(0)).toThrow();
 });
});
