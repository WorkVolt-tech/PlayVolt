import {describe,it,expect} from 'vitest';
import {aiSpendingDecision} from './aiSpending';
const items=[{id:'car',kind:'vehicle',price:800000,score:4},{id:'home',kind:'property',price:4500000,score:5},{id:'gear',kind:'equipment',price:20,score:3}] as const;
describe('AI personal economy',()=>{
 it('chooses different priorities with the same wallet',()=>{
  const b={moneyCents:10000000,credits:30};
  expect(aiSpendingDecision('flashy',b,1000,items,3)).toEqual({kind:'vehicle',id:'car',price:800000});
  expect(aiSpendingDecision('family-oriented',b,1000,items,3)).toEqual({kind:'property',id:'home',price:4500000});
  expect(aiSpendingDecision('workaholic',b,1000,items,3)).toEqual({kind:'equipment',id:'gear',price:20});
 });
 it('keeps a reserve and converts only enough for an affordable gear purchase',()=>{
  expect(aiSpendingDecision('workaholic',{moneyCents:50000,credits:5},1000,items,3)).toEqual({kind:'exchange',credits:15,costCents:15000});
  expect(aiSpendingDecision('humble',{moneyCents:1000,credits:0},1000,items,3)).toEqual({kind:'save'});
  expect(aiSpendingDecision('flashy',{moneyCents:10000000,credits:30},1000,items,2)).toEqual({kind:'save'});
 });
});
