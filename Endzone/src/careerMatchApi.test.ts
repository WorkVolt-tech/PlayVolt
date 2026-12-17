import {describe,it,expect} from 'vitest';
import {careerPath,pendingChoice,careerResult,type CareerMatchState} from './careerMatchApi';
import {createMatch} from '../shared/football';
const id='10000000-0000-4000-8000-000000000100';
describe('career client state',()=>{
 it('only builds match-scoped paths',()=>{expect(careerPath(id,'start')).toBe('/career/matches/'+id+'/start');expect(()=>careerPath('../settle','state')).toThrow('INVALID_MATCH');});
 it('keeps unconfirmed request identity and clears it on server lock or advance',()=>{
  const c={round:1,requestId:'stable',choice:'kickoff'} as const;
  const s={round:1,ownChoice:null,rewardState:'in-progress'} as const;
  expect(pendingChoice(s,c)).toBe(c);expect(pendingChoice({...s,ownChoice:'kickoff'},c)).toBeNull();expect(pendingChoice({...s,round:2},c)).toBeNull();
  expect(pendingChoice({...s,rewardState:'settled'},c)).toBeNull();
 });
 it('never interprets pending overtime as a win',()=>{
  const football=createMatch(),s={football,team:'home',rewardState:'in-progress'} as Pick<CareerMatchState,'football'|'team'|'rewardState'>;
  expect(careerResult(s)).toBeNull();expect(careerResult({...s,rewardState:'overtime-pending'})).toBe('overtime');
  expect(careerResult({...s,football:{...football,phase:'finished',score:{home:21,away:14}},rewardState:'awaiting-settlement'})).toBe('win');
  expect(careerResult({...s,team:'away',football:{...football,phase:'finished',score:{home:21,away:14}},rewardState:'settled'})).toBe('loss');
 });
});
