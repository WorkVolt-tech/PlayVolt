import {settleWithCoach,type Match,type Settlement} from '../shared/football';
import {runClock} from '../shared/gameClock';
import {isDefense,availableDefenses,type Replay} from '../shared/simulation';
import {simulatePlay,availableAttacks,playPackage,playFormation,chosenFormation,type Attack} from '../shared/specialTeams';
import type {DefensePackage,OffenseFormation} from '../shared/simulation';
import type {Room} from '../shared/matchRoom';

// Exhibition: a tied game goes to overtime (shared/football.ts, 2025 NFL regular-season rule) and may end tied.
// The starting spot is a scenario setup, not a simulated kickoff.
export type CompletedPlay={round:number;before:Match;after:Settlement;replay:Replay;/** Step 102: package on the field (coach's pick or the situational one). */defensePackage?:DefensePackage;/** Step 115: formation on the field. */offenseFormation?:OffenseFormation};
import {exhibitionStart} from '../shared/exhibitionScenario';
export {exhibitionStart};
export function settleLockedPlay(room:Room,seed:number,before:Match=exhibitionStart()):CompletedPlay{
 if(room.phase!=='locked')throw new Error('ROUND_NOT_LOCKED');
 const offense=room.picks.offense,defense=room.picks.defense;
 if(!offense||!availableAttacks(before).includes(offense as Attack)||(!isDefense(defense)||!availableDefenses(before).includes(defense)))throw new Error('INVALID_LOCKED_PLAYS');
 const form=chosenFormation(before,room.offenseFormation);
 const replay=simulatePlay(before,offense as Attack,defense,seed,{...(room.defensePackage?{defensePackage:room.defensePackage}:{}),...(form?{offenseFormation:form}:{}),audibles:room.audiblesOff!==true});
 return {round:room.round,before,after:runClock(before,settleWithCoach(before,replay.result),replay),replay,defensePackage:playPackage(before,offense as Attack,room.defensePackage,form),offenseFormation:playFormation(before,offense as Attack,form)};
}
