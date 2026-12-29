import {describe,expect,it} from 'vitest';
import {createCareerSession,advanceCareerSession,type CareerSession} from './careerSession';
import {careerRewardPlan} from './careerSettlement';
import {aiCareerRoster} from '../shared/careerScrimmage';
import {makeStartingRoster} from '../shared/coachRoster';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
import {availableAttacks} from '../shared/specialTeams';
import {CAREER_RUNOFF} from '../shared/gameClock';
import {resolveExposure,freshHealth} from '../shared/athleteHealth';
function play(seed:number,runoff?:number){
 let s:CareerSession=createCareerSession('clock-'+seed,seed,{home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
 if(runoff)s={...s,football:{...s.football,runoff}};
 for(let round=1;round<500&&availableAttacks(s.football).length;round++){const m=s.football,x=(seed+round*7919)>>>0;
  s=advanceCareerSession(s,{round,requestId:'r'+round,attack:chooseCoachAttack(m,x,{},availableAttacks(m)),defense:chooseCoachDefense(m,x^5)}).session;}
 return s;
}
describe('Career clock between plays',()=>{
 it('finishes in far fewer plays and still settles, with playing-time XP based on the share of plays',()=>{
  for(const seed of [3,11,27]){const s=play(seed,CAREER_RUNOFF),plan=careerRewardPlan(s);
   expect(s.football.playNumber).toBeLessThan(120);expect(s.football.playNumber).toBeGreaterThan(35);
   expect(Math.max(...plan.participants.map(p=>p.baseXP))).toBeGreaterThan(130);}
 },30000);
 it('leaves a match started on the old clock on the old clock',()=>{expect(play(3).football.playNumber).toBeGreaterThan(160);},30000);
 it('tires players more per play without changing the injury roll',()=>{
  const e={position:'WR' as const,durability:50,stamina:50,intensity:.5,contact:.2,workload:0,kind:'match' as const};
  const a=resolveExposure(freshHealth(),e,1,.5,.5),b=resolveExposure(freshHealth(),{...e,fatigueLoad:1.18},1,.5,.5);
  expect(b.fatigue).toBeCloseTo(a.fatigue*1.18);expect(b.injury).toEqual(a.injury);
 });
});
