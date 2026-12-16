import {settle,type Match,type Settlement} from '../shared/football';
import {simulateScrimmage,type Replay} from '../shared/simulation';
import type {Room} from '../shared/matchRoom';

// Scrimmage-only exhibition: stop at any non-scrimmage phase until special teams are simulated.
// The starting spot is a scenario setup, not a simulated kickoff.
export type CompletedPlay={round:number;before:Match;after:Settlement;replay:Replay};
import {exhibitionStart} from '../shared/exhibitionScenario';
export {exhibitionStart};
export function settleLockedPlay(room:Room,seed:number,before:Match=exhibitionStart()):CompletedPlay{
 if(room.phase!=='locked')throw new Error('ROUND_NOT_LOCKED');
 const offense=room.picks.offense,defense=room.picks.defense;
 if((offense!=='inside-run'&&offense!=='short-pass')||(defense!=='zone'&&defense!=='man'))throw new Error('INVALID_LOCKED_PLAYS');
 if(before.phase!=='scrimmage')throw new Error('SPECIAL_TEAMS_PENDING');
 const replay=simulateScrimmage(before,{offense,defense,seed});
 return {round:room.round,before,after:settle(before,replay.result),replay};
}
