import {roomRequest,API,RoomError} from './roomApi';
import type {RegisteredMatchController,CoachChoice,DisciplineCommand} from '../server/registeredMatchController';
export type CareerMatchSelection={invitationId:string;homeTeam:string;awayTeam:string};
export type CareerMatchState=Awaited<ReturnType<RegisteredMatchController['read']>>;
export type {CoachChoice,DisciplineCommand};
export const careerPath=(id:string,action:'start'|'state'|'choose'|'discipline')=>{
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw Error('INVALID_MATCH');
 return '/career/matches/'+id+'/'+action;
};
export async function careerRequest(id:string,action:'start'|'state'|'choose'|'discipline',accessToken:string,signal:AbortSignal,command?:CoachChoice|DisciplineCommand){
 if(!API||!accessToken)throw new RoomError('CAREER_DISABLED',503);
 if((action==='choose'||action==='discipline')&&!command)throw Error('INVALID_CHOICE');
 const r=await roomRequest<{state:CareerMatchState}>(API,careerPath(id,action),{accountToken:accessToken,signal,body:action==='state'?undefined:action==='start'?{}:command});
 if(!r.state||r.state.matchId!==id||!['home','away'].includes(r.state.team)||!Array.isArray(r.state.available)||!Number.isSafeInteger(r.state.football?.playNumber)||r.state.round!==r.state.football.playNumber+1)throw Error('INVALID_STATE');
 return r.state;
}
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
