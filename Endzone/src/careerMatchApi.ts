import {roomRequest,API,RoomError} from './roomApi';
import type {RegisteredMatchController,CoachChoice,CoachCommand,DisciplineCommand} from '../server/registeredMatchController';
export type CareerMatchSelection={invitationId:string;homeTeam:string;awayTeam:string};
export type CareerMatchState=Awaited<ReturnType<RegisteredMatchController['read']>>;
export type {CoachChoice,CoachCommand,DisciplineCommand};
export const careerPath=(id:string,action:'start'|'state'|'choose'|'discipline')=>{
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw Error('INVALID_MATCH');
 return '/career/matches/'+id+'/'+action;
};
export async function careerRequest(id:string,action:'start'|'state'|'choose'|'discipline',accessToken:string,signal:AbortSignal,command?:CoachCommand|DisciplineCommand){
 if(!API||!accessToken)throw new RoomError('CAREER_DISABLED',503);
 if((action==='choose'||action==='discipline')&&!command)throw Error('INVALID_CHOICE');
 const r=await roomRequest<{state:CareerMatchState}>(API,careerPath(id,action),{accountToken:accessToken,signal,body:action==='state'?undefined:action==='start'?{}:command});
 if(!r.state||r.state.matchId!==id||!['home','away'].includes(r.state.team)||!Array.isArray(r.state.available)||!Number.isSafeInteger(r.state.football?.playNumber)||r.state.round!==r.state.football.playNumber+1)throw Error('INVALID_STATE');
 return r.state;
}
/** Every answer carries the last play again: keep the copy already on screen, or its replay would start over. */
export function keepReplay(prior:CareerMatchState|null,next:CareerMatchState):CareerMatchState{
 return prior?.last&&next.last&&prior.last.round===next.last.round?{...next,last:prior.last}:next;
}
// Step 125: Auto coach — once the play is over the coach AI calls the next one after AUTO_COACH_MS; a coach who starts
// choosing gets AUTO_COACH_ENGAGED_MS. On by default, like Practice; remembered on the device.
export const AUTO_COACH_MS=8000,AUTO_COACH_ENGAGED_MS=20000;
const AUTO_KEY='endzone-career-autoplay';
export function autoCoachRemembered(){try{return localStorage.getItem(AUTO_KEY)!=='off';}catch{return true;}}
export function rememberAutoCoach(on:boolean){try{localStorage.setItem(AUTO_KEY,on?'on':'off');}catch{/* private browsing */}}
export function pendingChoice(state:Pick<CareerMatchState,'round'|'ownChoice'|'rewardState'>,pending:CoachChoice|null){
 return pending&&state.rewardState==='in-progress'&&state.round===pending.round&&!state.ownChoice?pending:null;
}
export function careerResult(state:Pick<CareerMatchState,'football'|'team'|'rewardState'>){
 if(state.rewardState==='overtime-pending')return 'overtime';
 if(state.football.phase!=='finished')return null;
 if(state.football.medicalNoContest)return 'no-contest';
 const {home,away}=state.football.score;
 return home===away?'tie':(home>away?'home':'away')===state.team?'win':'loss';
}
