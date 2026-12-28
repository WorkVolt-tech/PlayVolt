// P08 roster planning. No persisted contracts or authority granted by this module.
import {aiIdentity,aiMarketSalary} from './aiIdentity';
import {franchiseLimits} from './coachProgress';
import type {Position} from './athleteProgress';
export const STARTING_POSITION_COUNTS={QB:2,RB:2,FB:1,WR:4,TE:2,OL:7,DL:4,LB:3,CB:3,S:2,K:1,P:1} as const satisfies Record<Position,number>;
export const STARTER_COUNTS={QB:1,RB:1,FB:0,WR:3,TE:1,OL:5,DL:4,LB:3,CB:2,S:2,K:1,P:1} as const satisfies Record<Position,number>;
// The default defensive package is 4-3-2-2 (11); future nickel/dime packages require suitable reserves.
export type RosterPlayer={slot:number;position:Position;name:string;rating:number;salaryCents:number;depth:number;human?:boolean;skinTone?:string;matches?:number;marketSalaryCents?:number};
const order=Object.keys(STARTING_POSITION_COUNTS) as Position[];
export function makeStartingRoster(seed=0):RosterPlayer[]{
 let slot=0;
 return order.flatMap(position=>Array.from({length:STARTING_POSITION_COUNTS[position]},(_,i)=>{const id=++slot,rating=Math.max(50,65-i*3);return {slot:id,position,...aiIdentity(id,seed),rating,salaryCents:aiMarketSalary(position,rating,0),matches:0,depth:i+1};}));
}
export function validateRoster(players:RosterPlayer[],coachLevel=1,salaryRank=0,leagueCapCents?:number){
 const limits=franchiseLimits(coachLevel,salaryRank,leagueCapCents),errors:string[]=[];
 if(players.length>limits.rosterLimit)errors.push('ROSTER_LIMIT');
 if(new Set(players.map(p=>p.slot)).size!==players.length)errors.push('DUPLICATE_SLOT');
 let payrollCents=0;
 for(const p of players){
  if(!order.includes(p.position)||!Number.isSafeInteger(p.slot)||p.slot<1||!Number.isSafeInteger(p.salaryCents)||p.salaryCents<0||!Number.isInteger(p.rating)||p.rating<1||p.rating>100||!Number.isInteger(p.depth)||p.depth<1)errors.push('INVALID_PLAYER');
  payrollCents+=p.salaryCents;
 }
 if(!Number.isSafeInteger(payrollCents)||payrollCents>limits.effectiveCapCents)errors.push('SALARY_CAP');
 for(const position of order){const group=players.filter(p=>p.position===position).sort((a,b)=>a.depth-b.depth);if(group.length<STARTER_COUNTS[position])errors.push('MISSING_'+position);if(group.some((p,i)=>p.depth!==i+1))errors.push('INVALID_DEPTH_'+position);}
 return {valid:errors.length===0,errors,payrollCents,capCents:limits.effectiveCapCents,rosterLimit:limits.rosterLimit};
}
export function moveDepth(players:RosterPlayer[],slot:number,depth:number):RosterPlayer[]{
 const p=players.find(x=>x.slot===slot);if(!p)throw Error('PLAYER_NOT_FOUND');
 const group=players.filter(x=>x.position===p.position).sort((a,b)=>a.depth-b.depth);
 if(!Number.isInteger(depth)||depth<1||depth>group.length)throw Error('INVALID_DEPTH');
 const ordered=group.filter(x=>x.slot!==slot);ordered.splice(depth-1,0,p);
 const ranks=new Map(ordered.map((x,i)=>[x.slot,i+1]));
 return players.map(x=>x.position===p.position?{...x,depth:ranks.get(x.slot)!}:x);
}

/** Step 105: a computer player's progress to his next rating point (XP banked / XP the point costs; 99 is the top). */
export function aiGrowthLine(lang:'en'|'fr',p:{rating:number;growthXp?:number|null;pointCostXp?:number|null},boostPct=0){
 if(p.rating>=99)return lang==='fr'?'Maximum atteint':'Maxed out';
 if(p.pointCostXp==null)return '';
 return (lang==='fr'?'Prochain point : ':'Next point: ')+(p.growthXp??0)+'/'+p.pointCostXp+' XP'+(boostPct>0?(lang==='fr'?' (+'+boostPct+' % entraîneur)':' (+'+boostPct+'% coach)'):'');
}
/** Step 105: XP a computer player needs for his next rating point (mirrors endzone_private.endzone_ai_point_cost). */
export function aiPointCost(rating:number){return rating>=99||rating<1?null:rating<80?800+40*Math.max(0,rating-60):1600+120*(rating-80);}

/** Step 119: the coach's growth bonus for his computer players, in one line ('' when there is none). */
export function growthBoostLine(lang:'en'|'fr',b:{development:number;trainingSpecialist:number;rookieDeveloper:number;superstarMaker:number}){
 const fr=lang==='fr',all=b.development+b.trainingSpecialist,parts:string[]=[];
 if(all>0)parts.push('+'+all+(fr?' % pour tous':'% for all'));
 if(b.rookieDeveloper>0)parts.push('+'+b.rookieDeveloper+(fr?' % de plus à 23 ans ou moins':'% more at 23 or younger'));
 if(b.superstarMaker>0)parts.push('+'+b.superstarMaker+(fr?' % de plus à 80 et plus':'% more at 80+'));
 return parts.length?(fr?'Croissance de vos joueurs IA : ':'Your computer players’ growth: ')+parts.join(' · ')+(fr?' (max +100 %)':' (max +100%)'):'';
}
