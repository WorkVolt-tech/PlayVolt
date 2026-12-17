// P08 roster planning. No persisted contracts or authority granted by this module.
import {franchiseLimits} from './coachProgress';
import type {Position} from './athleteProgress';
export const STARTING_POSITION_COUNTS={QB:2,RB:2,FB:1,WR:4,TE:2,OL:7,DL:4,LB:3,CB:3,S:2,K:1,P:1} as const satisfies Record<Position,number>;
export const STARTER_COUNTS={QB:1,RB:1,FB:0,WR:3,TE:1,OL:5,DL:4,LB:3,CB:2,S:2,K:1,P:1} as const satisfies Record<Position,number>;
// The default defensive package is 4-3-2-2 (11); future nickel/dime packages require suitable reserves.
export type RosterPlayer={slot:number;position:Position;name:string;rating:number;salaryCents:number;depth:number;human?:boolean};
const order=Object.keys(STARTING_POSITION_COUNTS) as Position[];
const salary:Record<Position,number>={QB:95_000_000,RB:55_000_000,FB:40_000_000,WR:65_000_000,TE:55_000_000,OL:65_000_000,DL:65_000_000,LB:55_000_000,CB:60_000_000,S:55_000_000,K:35_000_000,P:35_000_000};
export function makeStartingRoster():RosterPlayer[]{
 let slot=0;
 return order.flatMap(position=>Array.from({length:STARTING_POSITION_COUNTS[position]},(_,i)=>({slot:++slot,position,name:position+' '+(i+1),rating:Math.max(50,65-i*3),salaryCents:salary[position],depth:i+1})));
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
