// Trusted server reducer. No API exposure, no client-supplied scores/seeds/health.
import {createMatch,settle,type Match,type Team,type Settlement} from '../shared/football';
import {availableAttacks,type Attack} from '../shared/specialTeams';
import {rng,type Defense} from '../shared/simulation';
import {newCareerState,resolveCareerPlay,type CareerRoster,type CareerState,type CareerReplay} from '../shared/careerScrimmage';
export type CareerIntent={round:number;requestId:string;attack:Attack;defense:Defense};
export type CareerReceipt={intent:CareerIntent;before:Match;after:Settlement;replay:CareerReplay};
export type Participation={athleteId:string;team:Team;plays:number};
export type CareerSession={id:string;seed:number;football:Match;career:CareerState;last:CareerReceipt|null;participation:Participation[]};
export function createCareerSession(id:string,seed:number,rosters:CareerRoster,openingReceiver:Team='home',quarterSeconds=180):CareerSession{
 if(!id.trim()||id.length>128||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('INVALID_SESSION');
 return {id,seed,football:{...createMatch(openingReceiver,quarterSeconds),careerOvertime:true},career:newCareerState(rosters),last:null,participation:[]};
}
// Must be invoked under a durable session lock after validating both coaches' locked intents.
// The most recent receipt supports retry; older rounds are rejected, never re-simulated.
export function advanceCareerSession(s:CareerSession,intent:CareerIntent):{session:CareerSession;receipt:CareerReceipt;duplicate:boolean}{
 if(typeof intent.requestId!=='string'||!intent.requestId.trim()||intent.requestId.length>128||!Number.isSafeInteger(intent.round)||intent.round<1)throw Error('INVALID_INTENT');
 if(s.last?.intent.requestId===intent.requestId){
  const prior=s.last.intent;
  if(prior.round!==intent.round||prior.attack!==intent.attack||prior.defense!==intent.defense)throw Error('REQUEST_CONFLICT');
  return {session:s,receipt:s.last,duplicate:true};
 }
 if(s.football.playNumber!==s.career.lastPlay||intent.round!==s.career.lastPlay+1)throw Error('STALE_OR_GAPPED_PLAY');
 if(!availableAttacks(s.football).length)throw Error('MATCH_CLOSED');
 if(!availableAttacks(s.football).includes(intent.attack)||!['zone','man'].includes(intent.defense))throw Error('INVALID_PLAY');
 // Seed fixed by trusted session, not the caller. Independent per-round deterministic stream.
 const seed=Math.floor(rng((s.seed^Math.imul(intent.round,0x9e3779b9))>>>0)()*4294967296);
 const r=resolveCareerPlay(s.football,s.career,{attack:intent.attack,defense:intent.defense,seed},intent.round);
 const after=settle(s.football,r.replay.result);
 const receipt:CareerReceipt={intent:{...intent},before:s.football,after,replay:r.replay};
 const participation=new Map(s.participation.map(p=>[p.athleteId,{...p}]));
 for(const player of r.replay.lineup){const prior=participation.get(player.athleteId);if(prior&&prior.team!==player.team)throw Error('PARTICIPANT_CHANGED_TEAM');participation.set(player.athleteId,{athleteId:player.athleteId,team:player.team,plays:(prior?.plays??0)+1});}
 return {session:{...s,football:after.match,career:r.state,last:receipt,participation:[...participation.values()]},receipt,duplicate:false};
}
