import {createMatch,type Match} from './football';
import {EXHIBITION_RUNOFF} from './gameClock';
// Shared scrimmage setup for the reward-free practice and server exhibition.
export function exhibitionStart():Match{
 const initial=createMatch();
 return {...initial,runoff:EXHIBITION_RUNOFF,phase:'scrimmage',possession:'home',ball:25,lineToGain:35,down:1};
}
