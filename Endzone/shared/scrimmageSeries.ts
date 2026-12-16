import type {Match} from './football';
import {nextRound,type Room} from './matchRoom';
import {availableAttacks,canPlay} from './specialTeams';

// Teams remain attached to their original seats. Offense and defense change with possession.
export function nextScrimmage(room:Room,match:Match,home:string,away:string,now:number):Room{
 if(!canPlay(match))throw new Error('SERIES_COMPLETE');
 if(match.playNumber!==room.round)throw new Error('UNSETTLED_ROUND');
 const seats=match.possession==='home'?{offense:home,defense:away}:{offense:away,defense:home};
 const next=nextRound(room,now);
 return {...next,seats,offenseOptions:availableAttacks(match)};
}
