// Trusted durable session -> private SQL settlement payload. No public API.
import {careerRewardPlan} from './careerSettlement';
import type {CareerSession} from './careerSession';
import {adaptLockedRoster,type LockedMatchRoster} from './registeredCareerRoster';
export function registeredSettlementPayload(snapshot:LockedMatchRoster,s:CareerSession){
 if(snapshot.matchId!==s.id)throw Error('MATCH_CONFLICT');
 const initial=adaptLockedRoster(snapshot).rosters,plan=careerRewardPlan(s);
 const players=[];
 for(const team of ['home','away'] as const){
  if(initial[team].length!==s.career.rosters[team].length)throw Error('ROSTER_CONFLICT');
  let total=0;
  for(const p of initial[team]){
   const next=s.career.rosters[team].find(x=>x.id===p.id);
   if(!next||next.position!==p.position||next.depth!==p.depth)throw Error('ROSTER_CONFLICT');
   const plays=plan.participants.find(x=>x.athleteId===p.id&&x.team===team)?.plays??0;
   if(next.health.lastExposure!==p.health.lastExposure+plays||next.health.lastRecoveryMatch!==p.health.lastRecoveryMatch)throw Error('INVALID_MATCH_HEALTH');
   total+=plays;players.push({id:p.id,plays,health:structuredClone(next.health)});
  }
  if(total!==11*plan.final.playNumber)throw Error('INCOMPLETE_PARTICIPATION');
 }
 return {p_match:s.id,p_final:structuredClone(plan.final),p_players:players};
}
