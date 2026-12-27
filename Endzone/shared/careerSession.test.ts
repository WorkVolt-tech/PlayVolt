import {describe,it,expect} from 'vitest';
import {createMatch,settle} from './football';
import {aiCareerRoster,newCareerState,resolveCareerPlay} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {simulatePlay} from './specialTeams';
import {createCareerSession,advanceCareerSession} from '../server/careerSession';
const rosters=()=>({home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
describe('career special teams and authoritative reducer',()=>{
 it('assigns actual kicker and punter, records exposures without using quarterback',()=>{const m=createMatch(),s=newCareerState(rosters()),r=resolveCareerPlay(m,s,{attack:'kickoff',defense:'zone',seed:42},1,0);expect(r.replay.lineup.find(p=>p.slot==='O1')?.position).toBe('K');expect(r.state.rosters.away.find(p=>p.position==='K')?.health.lastExposure).toBe(1);expect(r.state.rosters.away.find(p=>p.position==='QB')?.health.lastExposure).toBe(0);const next={...settle(m,r.replay.result).match,phase:'scrimmage' as const,down:4 as const,ball:50};const p=resolveCareerPlay(next,r.state,{attack:'punt',defense:'zone',seed:1},2);expect(p.replay.lineup.find(x=>x.slot==='O1')?.position).toBe('P');expect(()=>settle(next,p.replay.result)).not.toThrow();});
 it('applies real kicker rating to flight and retains legacy simulation defaults',()=>{const m=createMatch(),a=simulatePlay(m,'kickoff','zone',42),b=simulatePlay(m,'kickoff','zone',42,{});expect(a).toEqual(b);const low=simulatePlay(m,'kickoff','zone',42,{ratings:{O1:{strength:1,skill:1}}}),high=simulatePlay(m,'kickoff','zone',42,{ratings:{O1:{strength:100,skill:100}}});expect(low.frames[1].ball).not.toEqual(high.frames[1].ball);});
 it('uses a healthy emergency kicker and leaves input state unchanged',()=>{const s=newCareerState(rosters());s.rosters.away.find(x=>x.position==='K')!.health.injury={type:'concussion',severity:'serious',remainingMatches:5,cleared:false};const before=structuredClone(s);const r=resolveCareerPlay(createMatch(),s,{attack:'kickoff',defense:'zone',seed:1},1);const kicker=r.replay.lineup.find(x=>x.slot==='O1')!;expect(kicker.position).toBe('P');expect(kicker.assignedPosition).toBe('K');expect(r.state.rosters.away.find(x=>x.position==='K')!.health.lastExposure).toBe(0);expect(s).toEqual(before);});
 it('restores serialized session, settles once and rejects stale or conflicting requests',()=>{const s=createCareerSession('test',123,rosters()),intent={round:1,requestId:'req-1',attack:'kickoff',defense:'zone'} as const;const a=advanceCareerSession(s,intent);expect(a.session.football.playNumber).toBe(1);expect(a.session.career.lastPlay).toBe(1);expect(s.career.lastPlay).toBe(0);const restored=JSON.parse(JSON.stringify(a.session)) as typeof s;const retry=advanceCareerSession(restored,intent);expect(retry.duplicate).toBe(true);expect(retry.session).toEqual(restored);expect(()=>advanceCareerSession(restored,{...intent,defense:'man'})).toThrow('REQUEST_CONFLICT');expect(()=>advanceCareerSession(restored,{...intent,requestId:'other'})).toThrow('STALE_OR_GAPPED_PLAY');expect(()=>advanceCareerSession(restored,{...intent,round:3,requestId:'gap'})).toThrow('STALE_OR_GAPPED_PLAY');const next={round:2,requestId:'req-2',attack:'inside-run',defense:'zone'} as const;expect(advanceCareerSession(restored,next)).toEqual(advanceCareerSession(a.session,next));});
 it('rejects terminal sessions and does not manufacture a final result',()=>{const s=createCareerSession('test',123,rosters());s.football.phase='overtime-pending';expect(()=>advanceCareerSession(s,{round:1,requestId:'x',attack:'kickoff',defense:'zone'})).toThrow('MATCH_CLOSED');});
});

import {careerRewardPlan} from '../server/careerSettlement';
import {winner} from './football';
it('preserves score and participation without a victory bonus in a medical no-contest',()=>{
 const initial=createCareerSession('medical-test',123,rosters());
 const {session:s}=advanceCareerSession(initial,{round:1,requestId:'medical-1',attack:'kickoff',defense:'zone'});
 // Synthetic terminal fixture isolates the settlement guard from random injury rolls.
 for(const team of ['home','away'] as const) for(const p of s.career.rosters[team].slice(10))p.health.injury={type:'strain',severity:'moderate',remainingMatches:2,cleared:false};
 s.football={...s.football,phase:'finished',quarter:4,seconds:0,medicalNoContest:true,score:{home:7,away:3}};
 s.last!.after.match=s.football;
 const plan=careerRewardPlan(s);
 expect(winner(s.football)).toBeNull();expect(plan.winningTeam).toBeNull();
 expect(plan.final.score).toEqual({home:7,away:3});
 expect(plan.participants).toHaveLength(22);
 expect(plan.participants.every(p=>p.baseXP===150)).toBe(true); // Step 104: shared 50 + full playing time 100, no winner
 s.career.rosters.home[10].health.injury=null;
 expect(()=>careerRewardPlan(s)).toThrow('INVALID_MEDICAL_TERMINATION');
});
