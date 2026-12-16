import {createMatch,settle,type Match,type Settlement} from '../shared/football';
import {simulateScrimmage,type Replay} from '../shared/simulation';
import type {Room} from '../shared/matchRoom';

// Explicit single-scrimmage exhibition scenario, not a completed full football match.
// The starting spot is a scenario setup, not a simulated kickoff.
export type CompletedPlay={round:number;before:Match;after:Settlement;replay:Replay};
export function exhibitionStart():Match{
 const initial=createMatch();
 return {...initial,phase:'scrimmage',possession:'home',ball:25,lineToGain:35,down:1};
}
export function settleLockedPlay(room:Room,seed:number):CompletedPlay{
 if(room.phase!=='locked')throw new Error('ROUND_NOT_LOCKED');
 const offense=room.picks.offense,defense=room.picks.defense;
 if((offense!=='inside-run'&&offense!=='short-pass')||(defense!=='zone'&&defense!=='man'))throw new Error('INVALID_LOCKED_PLAYS');
 const before=exhibitionStart();
 const replay=simulateScrimmage(before,{offense,defense,seed});
 return {round:room.round,before,after:settle(before,replay.result),replay};
}
