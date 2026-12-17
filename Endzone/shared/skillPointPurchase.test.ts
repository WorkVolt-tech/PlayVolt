import {describe,it,expect} from 'vitest';
import {createProgress} from './athleteProgress';
import {buySkillPoints,skillPurchaseCapacity} from './skillPointPurchase';
import type {AthleteBuild} from './athleteSkills';
const base:AthleteBuild={...createProgress('QB'),level:5,skills:{},specialization:null,specializationRank:0,skillPoints:0};
describe('skill point purchases',()=>{
 it('spends credits without changing money, XP, ranks or earned points',()=>{
  const r=buySkillPoints({...base,skillPoints:1},{moneyCents:1000,credits:100},2,50);
  expect(r.balance).toEqual({moneyCents:1000,credits:0});
  expect(r.progress.skillPoints).toBe(3);
  expect(r.progress.skills).toEqual({});
  expect(r.progress.xp).toBe(base.xp);
 });
 it('does not sell points beyond unlocked remaining ranks or available credits',()=>{
  expect(skillPurchaseCapacity({...base,level:1})).toBe(0);
  expect(skillPurchaseCapacity({...base,skills:{'Eagle Eye':3}})).toBe(0);
  expect(skillPurchaseCapacity({...base,skillPoints:3})).toBe(0);
  expect(()=>buySkillPoints(base,{moneyCents:1000,credits:49},1,50)).toThrow();
  expect(()=>buySkillPoints(base,{moneyCents:1000,credits:1000},4,50)).toThrow();
 });
});
