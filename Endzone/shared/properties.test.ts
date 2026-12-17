import {describe,it,expect} from 'vitest';
import {PROPERTIES,buyProperty} from './properties';
describe('real estate marketplace',()=>{
 it('covers all housing types with unique IDs and positive integer prices',()=>{
  expect(new Set(PROPERTIES.map(p=>p.id)).size).toBe(PROPERTIES.length);
  expect(new Set(PROPERTIES.map(p=>p.body))).toEqual(new Set(['apartment','condo','house','penthouse','mansion']));
  expect(PROPERTIES.every(p=>Number.isSafeInteger(p.priceCents)&&p.priceCents>0&&p.stability<=10)).toBe(true);
 });
 it('deducts money without spending credits, rejects duplicate and stale prices',()=>{
  const b={moneyCents:5000000,credits:1000};
  expect(buyProperty(b,[],'cedar-studio',4500000)).toEqual({balance:{moneyCents:500000,credits:1000},owned:['cedar-studio']});
  expect(()=>buyProperty(b,['cedar-studio'],'cedar-studio',4500000)).toThrow('ALREADY_OWNED');
  expect(()=>buyProperty(b,[],'cedar-studio',1)).toThrow('PROPERTY_PRICE_CHANGED');
  expect(()=>buyProperty(b,[],'crest-estate',240000000)).toThrow();
  expect(b.moneyCents).toBe(5000000);
 });
});
