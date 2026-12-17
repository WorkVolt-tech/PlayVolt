import {describe,it,expect} from 'vitest';
import {createProgress,positions} from './athleteProgress';
import {physicalTrainingAttributes,workoutGrowthUnits,workoutProjection} from './physicalTraining';
describe('physical workout growth and carry',()=>{
 it('mirrors authoritative hundredths for all ages and late bloomers',()=>{
  for(const p of positions){
   expect([19,23,24,34,35,37,38,41].map(a=>workoutGrowthUnits(a,p))).toEqual([125,125,100,100,85,85,70,70]);
   expect([19,24,26,27,38].map(a=>workoutGrowthUnits(a,p,'Late Bloomer'))).toEqual([135,112,112,100,70]);
  }
 });
 it('uses only actual positional physical attributes and established attribute caps',()=>{
  expect(physicalTrainingAttributes(createProgress('QB')).map(x=>x.key)).toEqual(['speed','strength','stamina','acceleration','throwPower']);
  expect(physicalTrainingAttributes(createProgress('K')).map(x=>x.key)).toEqual(['speed','strength','stamina','kickPower']);
 });
 it('retains fractional gain in individual attributes and discards surplus at cap',()=>{
  expect(workoutProjection(50,95,0,125)).toEqual({points:1,carry:25});
  expect(workoutProjection(51,95,25,85)).toEqual({points:1,carry:10});
  expect(workoutProjection(50,95,0,70)).toEqual({points:0,carry:70});
  expect(workoutProjection(50,95,70,70)).toEqual({points:1,carry:40});
  expect(workoutProjection(94,95,95,125)).toEqual({points:1,carry:0});
  expect(()=>workoutProjection(50,95,-1,125)).toThrow('INVALID_WORKOUT');
 });
});
