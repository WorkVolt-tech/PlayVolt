import {describe,it,expect} from 'vitest';
import {ballPerspective} from './ballPerspective';
import type {Ball} from '../shared/simulation';
const base:Ball={x:30,y:20,holder:null,flight:false};
describe('ball perspective',()=>{
 it('renders ground, held and airborne balls at distinct scales',()=>{
  const ground=ballPerspective(base),held=ballPerspective({...base,holder:'O1'}),low=ballPerspective({...base,flight:true,height:1}),high=ballPerspective({...base,flight:true,height:12});
  expect(ground.scale).toBeLessThan(held.scale);expect(held.scale).toBeLessThan(low.scale);expect(low.scale).toBeLessThan(high.scale);
  expect(high.offset).toBe(0);expect(low.offset).toBe(0);expect(high.shadowOpacity).toBeLessThan(low.shadowOpacity);expect(ground.airborne).toBe(false);
 });
 it('keeps high kicks within a readable range and ignores invalid or stale heights',()=>{
  expect(ballPerspective({...base,flight:true,height:1000}).scale).toBeLessThan(2.8);
  expect(ballPerspective({...base,height:12})).toEqual(ballPerspective(base));
  expect(ballPerspective({...base,flight:true,height:NaN}).offset).toBe(0);
  expect(ballPerspective({...base,holder:'O1',height:.5}).offset).toBeCloseTo(.8);
 });
});
