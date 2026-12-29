// Trusted durable session -> private SQL settlement payload. No public API.
import {advanceBehaviorProgress,freshBehaviorProgress,advanceCoachRelationship,freshCoachRelationship} from '../shared/behaviorProgress';
import {careerRewardPlan} from './careerSettlement';
import {coachingEvidence} from '../shared/coachReputation';
import type {CareerSession} from './careerSession';
import type {PlayerStats} from '../shared/boxScore';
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
   total+=plays;
   const forced=next.behavior?.forcedThrows??0;
   const evidence={plays,flags:next.behavior?.flags??0,personalFlags:next.behavior?.personalFlags??0,deliberateFlags:next.behavior?.deliberateFlags??0,disqualified:!!next.disqualified,...(forced?{forcedThrows:forced}:{})};
   const behavior=advanceBehaviorProgress(p.behaviorProgress??freshBehaviorProgress(),evidence);
   const prior=p.relationship??freshCoachRelationship();
   const matchTrust=next.behavior?.trust??prior.trust;
   const relationship=advanceCoachRelationship(prior,plays,matchTrust);
   // Step 49: what this player's coach did to them (only when something happened) → coach reputation.
   const coaching=coachingEvidence(s.career,team,p.id);
   players.push({id:p.id,plays,health:structuredClone(next.health),behaviorEvidence:evidence,behaviorProgress:behavior,relationshipEvidence:{matchTrust},relationship,...(coaching?{coaching}:{})});
  }
  if(total!==11*plan.final.playNumber)throw Error('INCOMPLETE_PARTICIPATION');
 }
 const final:typeof plan.final&{playerStats?:Record<string,PlayerStats>}=structuredClone(plan.final);
 if(s.statsInResult&&s.box)final.playerStats=Object.fromEntries(Object.entries(s.box.players).map(([id,{team:_,...stats}])=>[id,stats]));
 return {p_match:s.id,p_final:final,p_players:players};
}
