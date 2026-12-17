import {describe,it,expect} from 'vitest';
import {isUpdate,readVersion} from './updateVersion';
describe('deployment version',()=>{
 it('only prompts for a different nonempty version',()=>{
  expect(isUpdate('a','b')).toBe(true);
  for(const v of ['a','',null,undefined,123])expect(isUpdate('a',v)).toBe(false);
  expect(isUpdate('','b')).toBe(false);
 });
 it('reads the embedded build version',()=>{
  const v='a'.repeat(64);
  expect(readVersion('<meta name="endzone-version" content="'+v+'">')).toBe(v);
  expect(readVersion('<html></html>')).toBe('');
 });
});
