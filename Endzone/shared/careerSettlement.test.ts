import {describe,it,expect} from 'vitest';
import {createCareerSession,advanceCareerSession} from '../server/careerSession';
import {careerRewardPlan,matchXp} from '../server/careerSettlement';
import {aiCareerRoster} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
const make=()=>createCareerSession('test',123,{home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
const first=()=>advanceCareerSession(make(),{round:1,requestId:'first',attack:'kickoff',defense:'zone'});
describe('career reward planning',()=>{
 it('counts actual participation once and preserves it through replay',()=>{const {session:s}=first();expect(s.participation).toHaveLength(22);expect(s.participation.every(p=>p.plays===1)).toBe(true);const retry=advanceCareerSession(s,s.last!.intent);expect(retry.session.participation).toEqual(s.participation);expect(()=>careerRewardPlan(s)).toThrow('MATCH_NOT_FINISHED');});
 it('plans position-neutral participation and win rewards only for completed matches',()=>{const {session:s}=first();const m={...s.football,phase:'finished' as const,quarter:4 as const,seconds:0,score:{home:21,away:14}};const final={...s,football:m,last:{...s.last!,after:{...s.last!.after,match:m}}};const p=careerRewardPlan(final);expect(p.winningTeam).toBe('home');expect(p.participants).toHaveLength(22);expect(p.participants.filter(x=>x.team==='home').every(x=>x.baseXP===200)).toBe(true);expect(p.participants.filter(x=>x.team==='away').every(x=>x.baseXP===150)).toBe(true);expect(p.participants.some(x=>x.position==='K')).toBe(true);expect(()=>careerRewardPlan({...final,participation:final.participation.slice(1)})).toThrow('INCOMPLETE_PARTICIPATION');expect(()=>careerRewardPlan({...final,participation:[...final.participation,final.participation[0]]})).toThrow('INVALID_PARTICIPATION');});
});
describe('Step 104 match XP: shared team XP plus playing-time bonus (mirrors the database)',()=>{
 it('pays every available player, more for playing time',()=>{
  expect(matchXp(130,130,true,true)).toBe(200);expect(matchXp(130,130,false,true)).toBe(150);
  expect(matchXp(0,130,true,true)).toBe(100);expect(matchXp(0,130,false,true)).toBe(50);
  expect(matchXp(0,130,true,false)).toBe(0);expect(matchXp(33,130,false,true)).toBe(76);
  expect(()=>matchXp(131,130,true,true)).toThrow('INVALID_PARTICIPATION');
 });
});
