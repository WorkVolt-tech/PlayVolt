import {describe,it,expect} from 'vitest';
import {tackleHands,groundedTackler} from './tackleAlignment';
describe('tackle alignment',()=>{
 it('shortens reach for close tackles and limits long reach',()=>{
  for(const dive of [true,false]){
   const close=tackleHands(.6,.5,dive,0),far=tackleHands(1.9,.5,dive,0);
   expect(close.x).toBeLessThan(far.x);
   expect(far.x).toBeLessThanOrEqual(1.42);
   expect(tackleHands(1.2,.5,dive,1).y).toBeLessThan(tackleHands(1.2,.5,dive,0).y);
  }
 });
});

describe('grounded separation',()=>{
 it('starts anchored and settles within a bounded visual offset',()=>{
  expect(groundedTackler(.2,0,true)).toEqual({retreat:0,turn:0});
  expect(groundedTackler(.2,1,true).retreat).toBeCloseTo(.55);
  expect(groundedTackler(2,1,false).retreat).toBe(0);
  expect(groundedTackler(.5,.5,false).retreat).toBeCloseTo(.275);
 });
});
