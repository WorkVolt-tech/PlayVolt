import {describe,it,expect} from 'vitest';
import {coachingEvidence,nextReputation,reputationStyle,reputationAskPct,freshReputation,validCoachingEvidence,type CoachingEvidence,type ReputationRecord} from './coachReputation';
import type {CareerState} from './careerScrimmage';
const z=():CoachingEvidence=>({calm:0,encourage:0,warn:0,reprimand:0,bench:0,reinstate:0,receptive:0,resistant:0});
const run=(n:number,e:Partial<CoachingEvidence>,res:'win'|'loss'|'tie',r:ReputationRecord=freshReputation())=>{for(let i=0;i<n;i++)r=nextReputation(r,{...z(),...e},res);return r;};
describe('coach reputation',()=>{
 it('collects evidence for one player from intervention and bench receipts',()=>{
  const s={interventions:[{requestId:'a',athleteId:'p1',afterPlay:1,action:'calm-down',team:'home',reaction:'receptive',frustrationDelta:0,moraleDelta:0,trustDelta:0},
   {requestId:'b',athleteId:'p1',afterPlay:5,action:'reprimand',team:'home',reaction:'resistant',frustrationDelta:0,moraleDelta:0,trustDelta:0},
   {requestId:'c',athleteId:'p1',afterPlay:5,action:'warn',team:'away',reaction:'neutral',frustrationDelta:0,moraleDelta:0,trustDelta:0}],
   benchActions:[{requestId:'d',athleteId:'p1',afterPlay:6,action:'bench',duration:'quarter',team:'home',status:null,reaction:'resistant'},{requestId:'e',athleteId:'p1',afterPlay:9,action:'reinstate',team:'home',status:null}]} as unknown as CareerState;
  expect(coachingEvidence(s,'home','p1')).toEqual({calm:1,encourage:0,warn:0,reprimand:1,bench:1,reinstate:1,receptive:1,resistant:2});
  expect(coachingEvidence(s,'home','p2')).toBeNull();
  expect(validCoachingEvidence(coachingEvidence(s,'home','p1'))).toBe(true);
  expect(validCoachingEvidence({...z(),calm:-1})).toBe(false);expect(validCoachingEvidence({calm:1})).toBe(false);
 });
 it('styles emerge after five matches and follow behaviour and results',()=>{
  expect(reputationStyle(run(4,{calm:3},'win'))).toBe('unknown');
  expect(reputationStyle(run(6,{calm:2,encourage:1},'win'))).toBe('inspirational');
  expect(reputationStyle(run(6,{calm:2,encourage:1},'loss'))).toBe('supportive');
  expect(reputationStyle(run(6,{warn:1,reprimand:1,receptive:2},'loss'))).toBe('strict');
  expect(reputationStyle(run(6,{reprimand:2,bench:1,resistant:3},'win'))).toBe('toxic');
  expect(reputationStyle(run(8,{},'win'))).toBe('respected');
  expect(reputationStyle(run(6,{calm:1,warn:1},'tie'))).toBe('balanced');
  const r=run(2,{calm:2,resistant:1},'win');expect(r).toEqual({matches:2,support:3.7,strict:0,friction:1.85,winning:1.85});
 });
 it('maps styles to AI asking adjustments',()=>{
  expect(['inspirational','respected','supportive','strict','balanced','unknown','toxic'].map(s=>reputationAskPct(s as never))).toEqual([-5,-3,-2,0,0,0,10]);
 });
});
