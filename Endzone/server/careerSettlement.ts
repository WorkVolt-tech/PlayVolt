// Only server-owned durable session records may be passed to this planner.
// The caller must validate franchise identities and actual athlete contracts.
import type {CareerSession} from './careerSession';
import {rosterShortage} from './careerSession';
import type {Team} from '../shared/football';
/** Step 104 (owner 2026-12-27): match XP for a contracted athlete — 50 shared (+50 if his team won) for everyone available
 * on the match roster, plus ceil(100 x plays / plays in the match), at most 200. Same formula as endzone_private.endzone_match_xp. */
export function matchXp(plays:number,matchPlays:number,won:boolean,available:boolean){
 if(!Number.isSafeInteger(plays)||!Number.isSafeInteger(matchPlays)||matchPlays<1||plays<0||plays>matchPlays)throw Error('INVALID_PARTICIPATION');
 return Math.min(200,(available||plays>0?50+(won?50:0):0)+Math.ceil(100*plays/matchPlays));
}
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
  // Step 104: mirrors the database settlement (shared team XP + playing-time bonus); AI players earn none there.
  return {...p,position:athlete.position,baseXP:matchXp(p.plays,m.playNumber,p.team===winningTeam,true)};
 });
 if(participants.reduce((n,p)=>n+p.plays,0)!==22*m.playNumber)throw Error('INCOMPLETE_PARTICIPATION');
 return {matchId:s.id,final:m,winningTeam,participants};
}
