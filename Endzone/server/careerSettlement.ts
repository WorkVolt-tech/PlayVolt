// Only server-owned durable session records may be passed to this planner.
// The caller must validate franchise identities and actual athlete contracts.
import type {CareerSession} from './careerSession';
import {rosterShortage} from './careerSession';
import type {Team} from '../shared/football';
export function careerRewardPlan(s:CareerSession){
 const m=s.football;
 if(m.phase!=='finished'||m.quarter!==4||m.seconds!==0||m.playNumber<1||m.playNumber!==s.career.lastPlay||s.last?.after.match.playNumber!==m.playNumber||s.last.after.match.phase!=='finished'||s.last.after.match.score.home!==m.score.home||s.last.after.match.score.away!==m.score.away)throw Error('MATCH_NOT_FINISHED');
 if((!m.medicalNoContest&&m.score.home===m.score.away)||Object.values(m.score).some(x=>!Number.isInteger(x)||x<0||x>255))throw Error('INVALID_RESULT');
 if(m.medicalNoContest&&(m.forfeit||rosterShortage(s.career.rosters).length!==2||s.last.after.match.medicalNoContest!==true))throw Error('INVALID_MEDICAL_TERMINATION');
 const seen=new Set<string>();const winningTeam:Team|null=m.medicalNoContest?null:m.score.home>m.score.away?'home':'away';
 const participants=s.participation.map(p=>{
  if(seen.has(p.athleteId)||!['home','away'].includes(p.team)||!Number.isSafeInteger(p.plays)||p.plays<1||p.plays>m.playNumber)throw Error('INVALID_PARTICIPATION');
  seen.add(p.athleteId);
  const athlete=s.career.rosters[p.team].find(a=>a.id===p.athleteId);
  if(!athlete)throw Error('UNKNOWN_PARTICIPANT');
  // Position-neutral base reward; stat bonuses require verified event attribution later.
  return {...p,position:athlete.position,baseXP:100+(p.team===winningTeam?100:0)};
 });
 if(participants.reduce((n,p)=>n+p.plays,0)!==22*m.playNumber)throw Error('INCOMPLETE_PARTICIPATION');
 return {matchId:s.id,final:m,winningTeam,participants};
}
