// P08 provisional franchise reward rules. Only trusted career match settlement may apply them.
export const STARTING_REPUTATION=50;
export type RecordStats={wins:number;losses:number;ties:number;pointsFor:number;pointsAgainst:number;reputation:number};
export function matchReward(pointsFor:number,pointsAgainst:number){
 if(![pointsFor,pointsAgainst].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=255))throw Error('INVALID_SCORE');
 const won=pointsFor>pointsAgainst,tied=pointsFor===pointsAgainst;
 return {coachXP:150+(won?250:0),franchiseXP:150+(won?200:tied?50:0),reputation:won?2:tied?0:-1,outcome:won?'win':tied?'tie':'loss'} as const;
}
export function recordResult(record:RecordStats,pointsFor:number,pointsAgainst:number):RecordStats{
 const reward=matchReward(pointsFor,pointsAgainst);
 return {wins:record.wins+Number(reward.outcome==='win'),losses:record.losses+Number(reward.outcome==='loss'),ties:record.ties+Number(reward.outcome==='tie'),pointsFor:record.pointsFor+pointsFor,pointsAgainst:record.pointsAgainst+pointsAgainst,reputation:Math.max(0,Math.min(100,record.reputation+reward.reputation))};
}
export function financeSummary(balanceCents:number,capCents:number,payrollCents:number){
 if(![balanceCents,capCents,payrollCents].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('INVALID_FINANCE');
 return {balanceCents,capCents,payrollCents,capSpaceCents:capCents-payrollCents,overCap:payrollCents>capCents};
}
