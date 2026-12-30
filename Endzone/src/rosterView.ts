/** Step 134: words and numbers of the roster table (owner: "what is the depth thing?", "how can I see their progress?"). */
import type {Position} from '../shared/athleteProgress';
import type {PlayerStats} from '../shared/boxScore';
export const POSITION_NAMES:Record<Position,[string,string]>={QB:['Quarterback','Quart-arrière'],RB:['Running back','Porteur de ballon'],FB:['Fullback','Centre-arrière'],WR:['Wide receiver','Receveur éloigné'],TE:['Tight end','Ailier rapproché'],OL:['Offensive line','Ligne offensive'],DL:['Defensive line','Ligne défensive'],LB:['Linebacker','Secondeur'],CB:['Cornerback','Demi de coin'],S:['Safety','Maraudeur'],K:['Kicker','Botteur'],P:['Punter','Botteur de dégagement']};
export type PlayerGames={slot:number;games:number;snaps:number;xp:number;/** Step 135: football totals, from matches played since. */stats?:PlayerStats};
const whole=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>=0;
export function validGames(v:unknown):PlayerGames[]|null{
 return Array.isArray(v)&&v.every(x=>x&&whole(x.slot)&&whole(x.games)&&whole(x.snaps)&&whole(x.xp))?v as PlayerGames[]:null;
}
/** How full the bar is; how far away the point is: nextPointLine in trainingProgress.ts. */
export function growthProgress(p:{rating:number;growthXp?:number|null;pointCostXp?:number|null},lang:'en'|'fr'){
 const fr=lang==='fr';if(p.rating>=99)return {percent:100,text:fr?'Maximum atteint':'Maxed out'};
 if(!p.pointCostXp)return null;
 const have=Math.min(p.growthXp??0,p.pointCostXp);
 return {percent:Math.floor(have/p.pointCostXp*100),text:fr?`${have}/${p.pointCostXp} XP vers ${p.rating+1}`:`${have}/${p.pointCostXp} XP to ${p.rating+1}`};
}
