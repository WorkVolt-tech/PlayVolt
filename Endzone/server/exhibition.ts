import {settleWithCoach,type Match,type Settlement} from '../shared/football';
import {isDefense,availableDefenses,type Replay} from '../shared/simulation';
import {simulatePlay,availableAttacks,type Attack} from '../shared/specialTeams';
import type {Room} from '../shared/matchRoom';

// Regulation exhibition: overtime is still pending.
// The starting spot is a scenario setup, not a simulated kickoff.
export type CompletedPlay={round:number;before:Match;after:Settlement;replay:Replay};
import {exhibitionStart} from '../shared/exhibitionScenario';
export {exhibitionStart};
export function settleLockedPlay(room:Room,seed:number,before:Match=exhibitionStart()):CompletedPlay{
 if(room.phase!=='locked')throw new Error('ROUND_NOT_LOCKED');
 const offense=room.picks.offense,defense=room.picks.defense;
 if(!offense||!availableAttacks(before).includes(offense as Attack)||(!isDefense(defense)||!availableDefenses(before).includes(defense)))throw new Error('INVALID_LOCKED_PLAYS');
 const replay=simulatePlay(before,offense as Attack,defense,seed);
 return {round:room.round,before,after:settleWithCoach(before,replay.result),replay};
}
