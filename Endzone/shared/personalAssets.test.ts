import {describe,it,expect} from 'vitest';
import {activeAssets,selectAssets,validPersonalAssets,type PersonalAssets} from './personalAssets';
const a=(id:string)=>({id,name:id,nameFr:id,paidCents:100,purchasedAt:'2026-12-17T00:00:00Z',comfort:3,prestige:4});
const s:PersonalAssets={vehicles:[a('car1'),a('car2')],properties:[{...a('house'),stability:5}],primaryVehicle:null,primaryResidence:null,revision:0};
describe('personal assets',()=>{
 it('selects only one owned asset per category and never changes inventory',()=>{
  const next=selectAssets(s,'car2','house',0);
  expect(activeAssets(next)).toEqual({vehicle:s.vehicles[1],residence:s.properties[0]});
  expect(next.vehicles).toEqual(s.vehicles);
  expect(next.revision).toBe(1);
  expect(activeAssets(s)).toEqual({vehicle:null,residence:null});
  expect(selectAssets(next,'car2','house',0)).toBe(next);
 });
 it('rejects unowned and wrong-category selections, stale changes and malformed snapshots',()=>{
  expect(()=>selectAssets(s,'house',null,0)).toThrow('ASSET_NOT_OWNED');
  expect(()=>selectAssets(s,'car1',null,1)).toThrow('STALE_LIFESTYLE');
  expect(validPersonalAssets({...s,primaryVehicle:'missing'})).toBe(false);
  expect(validPersonalAssets({...s,vehicles:[a('car1'),a('car1')]})).toBe(false);
 });
});

it('accepts free sponsored assets and allows them to be selected',()=>{
 const gifted={...s,vehicles:[{...a('gift'),paidCents:0}]};
 expect(validPersonalAssets(gifted)).toBe(true);
 expect(activeAssets(selectAssets(gifted,'gift',null,0)).vehicle?.paidCents).toBe(0);
});
