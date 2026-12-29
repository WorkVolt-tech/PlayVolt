import {isDefensePackage,isOffenseFormation,type OffenseFormation,packageAllowed,type DefensePackage} from '../shared/simulation';
// Trusted server reducer. No API exposure, no client-supplied scores/seeds/health.
import {createMatch,settle,opponent,type Match,type Team,type Settlement} from '../shared/football';
import {availableAttacks,type Attack} from '../shared/specialTeams';
import {rng,isDefense,availableDefenses,type Defense} from '../shared/simulation';
import {runClock} from '../shared/gameClock';
import {newCareerState,resolveCareerPlay,type CareerRoster,type CareerState,type CareerReplay} from '../shared/careerScrimmage';
import {playable} from '../shared/athleteHealth';
import {addPlay,emptyBoxScore,type BoxScore} from '../shared/boxScore';
export function rosterShortage(rosters:CareerRoster):Team[]{
 return (['home','away'] as const).filter(team=>rosters[team].filter(p=>playable(p.health)&&!p.disqualified).length<11);
}
export type CareerIntent={round:number;requestId:string;attack:Attack;defense:Defense;defensePackage?:DefensePackage;/** Step 115: the offensive coach's formation; absent = Auto. */offenseFormation?:OffenseFormation;/** Step 117: false = the coach turned QB audibles off. */audibles?:boolean};
export type CareerReceipt={intent:CareerIntent;before:Match;after:Settlement;replay:CareerReplay};
export type Participation={athleteId:string;team:Team;plays:number};
export type CareerSession={id:string;seed:number;football:Match;career:CareerState;last:CareerReceipt|null;participation:Participation[];/** Step 133: stats so far. Absent on matches that started before it. */box?:BoxScore;/** Step 135: send the players' football totals with the result. Only on matches created since, so a retried settlement stays identical. */statsInResult?:true};
export function createCareerSession(id:string,seed:number,rosters:CareerRoster,openingReceiver:Team='home',quarterSeconds=180):CareerSession{
 if(!id.trim()||id.length>128||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('INVALID_SESSION');
 return {id,seed,football:{...createMatch(openingReceiver,quarterSeconds),careerOvertime:true},career:newCareerState(rosters),last:null,participation:[],box:emptyBoxScore(),statsInResult:true};
}
// Must be invoked under a durable session lock after validating both coaches' locked intents.
// The most recent receipt supports retry; older rounds are rejected, never re-simulated.
export function advanceCareerSession(s:CareerSession,intent:CareerIntent):{session:CareerSession;receipt:CareerReceipt;duplicate:boolean}{
 if(typeof intent.requestId!=='string'||!intent.requestId.trim()||intent.requestId.length>128||!Number.isSafeInteger(intent.round)||intent.round<1)throw Error('INVALID_INTENT');
 if(s.last?.intent.requestId===intent.requestId){
  const prior=s.last.intent;
  if(prior.round!==intent.round||prior.attack!==intent.attack||prior.defense!==intent.defense||prior.defensePackage!==intent.defensePackage||prior.offenseFormation!==intent.offenseFormation||(prior.audibles===false)!==(intent.audibles===false))throw Error('REQUEST_CONFLICT');
  return {session:s,receipt:s.last,duplicate:true};
 }
 if(s.football.playNumber!==s.career.lastPlay||intent.round!==s.career.lastPlay+1)throw Error('STALE_OR_GAPPED_PLAY');
 if(!availableAttacks(s.football).length)throw Error('MATCH_CLOSED');
 if(!availableAttacks(s.football).includes(intent.attack)||!isDefense(intent.defense)||!availableDefenses(s.football).includes(intent.defense))throw Error('INVALID_PLAY');
 if(intent.defensePackage!==undefined&&(!isDefensePackage(intent.defensePackage)||!packageAllowed(s.football)))throw Error('INVALID_PACKAGE');
 if(intent.offenseFormation!==undefined&&(!isOffenseFormation(intent.offenseFormation)||!packageAllowed(s.football)))throw Error('INVALID_FORMATION');
 // Seed fixed by trusted session, not the caller. Independent per-round deterministic stream.
 const seed=Math.floor(rng((s.seed^Math.imul(intent.round,0x9e3779b9))>>>0)()*4294967296);
 const r=resolveCareerPlay(s.football,s.career,{attack:intent.attack,defense:intent.defense,seed,defensePackage:intent.defensePackage,offenseFormation:intent.offenseFormation,audibles:intent.audibles!==false},intent.round);
 // The clock between plays, for matches created with one (Match.runoff).
 let after=runClock(s.football,settle(s.football,r.replay.result),r.replay);
 const shortage=rosterShortage(r.state.rosters);
 // Both teams medically depleted: no winner, preserve actual score and played health.
 if(after.match.phase!=='finished'&&shortage.length===2){
  after={...after,periodEnded:true,match:{...after.match,phase:'finished',quarter:4,seconds:0,medicalNoContest:true}};
 }
 // Only a single-team shortage after a real play can settle as a forfeit.
 // Preserve the real score separately; official score is adjusted only if needed.
 if(after.match.phase!=='finished'&&shortage.length===1){
  const loser=shortage[0],winner=opponent(loser),actual={...after.match.score};
  const score={...actual,[winner]:Math.max(actual[winner],actual[loser]+1)};
  if(score[winner]>255)throw Error('FORFEIT_SCORE_LIMIT');
  after={...after,periodEnded:true,match:{...after.match,phase:'finished',quarter:4,seconds:0,score,forfeit:{loser,actualScore:actual}}};
 }
 const receipt:CareerReceipt={intent:{...intent},before:s.football,after,replay:r.replay};
 const participation=new Map(s.participation.map(p=>[p.athleteId,{...p}]));
 for(const player of r.replay.lineup){const prior=participation.get(player.athleteId);if(prior&&prior.team!==player.team)throw Error('PARTICIPANT_CHANGED_TEAM');participation.set(player.athleteId,{athleteId:player.athleteId,team:player.team,plays:(prior?.plays??0)+1});}
 return {session:{...s,football:after.match,career:r.state,last:receipt,participation:[...participation.values()],...(s.box?{box:addPlay(s.box,s.football,after,r.replay,r.replay.lineup)}:{})},receipt,duplicate:false};
}
