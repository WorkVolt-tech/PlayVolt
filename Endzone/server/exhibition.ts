import {settle,type Match,type Settlement} from '../shared/football';
import {simulateScrimmage,type Replay} from '../shared/simulation';
import type {Room} from '../shared/matchRoom';

// Explicit single-scrimmage exhibition scenario, not a completed full football match.
// The starting spot is a scenario setup, not a simulated kickoff.
export type CompletedPlay={round:number;before:Match;after:Settlement;replay:Replay};
import {exhibitionStart} from '../shared/exhibitionScenario';
export {exhibitionStart};
export function settleLockedPlay(room:Room,seed:number):CompletedPlay{
 if(room.phase!=='locked')throw new Error('ROUND_NOT_LOCKED');
 const offense=room.picks.offense,defense=room.picks.defense;
 if((offense!=='inside-run'&&offense!=='short-pass')||(defense!=='zone'&&defense!=='man'))throw new Error('INVALID_LOCKED_PLAYS');
 const before=exhibitionStart();
 const replay=simulateScrimmage(before,{offense,defense,seed});
 return {round:room.round,before,after:settle(before,replay.result),replay};
}
