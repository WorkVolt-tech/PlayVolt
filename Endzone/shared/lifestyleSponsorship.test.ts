import {describe,it,expect} from 'vitest';
import {LIFESTYLE_PROGRAMS,lifestyleOffers,aiLifestyleOffers} from './lifestyleSponsorship';
const budgets=Object.fromEntries(LIFESTYLE_PROGRAMS.map(p=>[p.brand,p.budgetCents]));
describe('lifestyle sponsorship',()=>{
 it('requires achievement and permits a separate active lifestyle term',()=>{
  expect(lifestyleOffers(1,0,false,[],[],budgets).every(o=>!o.eligible)).toBe(true);
  expect(lifestyleOffers(5,3,false,[],[],budgets).find(o=>o.brand==='motori')?.eligible).toBe(true);
  expect(lifestyleOffers(100,100,true,[],[],budgets).every(o=>!o.eligible)).toBe(true);
 });
 it('does not duplicate owned gifts or exceed available sponsor funds',()=>{
  const o=lifestyleOffers(100,100,false,['motori-city'],[],budgets).find(o=>o.brand==='motori')!;
  expect(o.giftId).toBeNull();expect(o.eligible).toBe(true);
  const cashOnly=lifestyleOffers(100,100,false,[],[],{motori:100000}).find(o=>o.brand==='motori')!;
  expect(cashOnly.giftId).toBeNull();expect(cashOnly.eligible).toBe(true);
  expect(lifestyleOffers(100,100,false,[],[],{}).every(o=>!o.eligible)).toBe(true);
 });
});

it('uses AI rating and verified match thresholds and suppresses owned gifts',()=>{
 expect(aiLifestyleOffers(54,40,false,[],[],budgets).every(o=>!o.eligible)).toBe(true);
 expect(aiLifestyleOffers(55,3,false,[],[],budgets).find(o=>o.brand==='motori')?.eligible).toBe(true);
 expect(aiLifestyleOffers(95,39,false,[],[],budgets).find(o=>o.brand==='sterling')?.eligible).toBe(false);
 expect(aiLifestyleOffers(95,40,false,['sterling-sovereign'],[],budgets).find(o=>o.brand==='sterling')?.giftId).toBeNull();
});
