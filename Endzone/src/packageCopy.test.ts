// Step 101: the defense's package is shown with down and distance, on scrimmage downs only.
import {describe,it,expect} from 'vitest';
import {createMatch,settle} from '../shared/football';
import {packageLine} from './practiceCopy';
const m=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
describe('package line',()=>{
 it('names the package in English and French on scrimmage downs only',()=>{
  expect(packageLine('en',m)).toBe(' · Base 4-3');
  expect(packageLine('en',{...m,down:3,lineToGain:m.ball+9})).toBe(' · Dime');
  expect(packageLine('fr',{...m,down:3,lineToGain:m.ball+5})).toBe(' · Nickel');
  expect(packageLine('en',createMatch())).toBe(''); // kickoff
  expect(packageLine('en',{...m,phase:'try'})).toBe('');
 });
});
