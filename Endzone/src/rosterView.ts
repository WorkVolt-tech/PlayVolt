/** Step 134: words and numbers of the roster table (owner: "what is the depth thing?", "how can I see their progress?"). */
import type {Position} from '../shared/athleteProgress';
import type {PlayerStats} from '../shared/boxScore';
export const POSITION_NAMES:Record<Position,[string,string]>={QB:['Quarterback','Quart-arrière'],RB:['Running back','Porteur de ballon'],FB:['Fullback','Centre-arrière'],WR:['Wide receiver','Receveur éloigné'],TE:['Tight end','Ailier rapproché'],OL:['Offensive line','Ligne offensive'],DL:['Defensive line','Ligne défensive'],LB:['Linebacker','Secondeur'],CB:['Cornerback','Demi de coin'],S:['Safety','Maraudeur'],K:['Kicker','Botteur'],P:['Punter','Botteur de dégagement']};
export type PlayerGames={slot:number;games:number;snaps:number;xp:number;/** Step 135: football totals, from matches played since. */stats?:PlayerStats};
const whole=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>=0;
export function validGames(v:unknown):PlayerGames[]|null{
 return Array.isArray(v)&&v.every(x=>x&&whole(x.slot)&&whole(x.games)&&whole(x.snaps)&&whole(x.xp))?v as PlayerGames[]:null;
}
/** How full the bar is, and what is missing for the next rating point. A match gives at most 200 XP before the coach's bonus. */
export function growthProgress(p:{rating:number;growthXp?:number|null;pointCostXp?:number|null},boost:number,lang:'en'|'fr'){
 const fr=lang==='fr';if(p.rating>=99)return {percent:100,text:fr?'Maximum atteint':'Maxed out'};
 if(!p.pointCostXp)return null;
 const have=Math.min(p.growthXp??0,p.pointCostXp),left=p.pointCostXp-have,best=Math.max(1,Math.ceil(left/(200*(1+boost/100))));
 return {percent:Math.floor(have/p.pointCostXp*100),text:fr?`${have}/${p.pointCostXp} XP vers ${p.rating+1} · au moins ${best} match${best>1?'s':''}`:`${have}/${p.pointCostXp} XP to ${p.rating+1} · at least ${best} more ${best===1?'game':'games'}`};
}
