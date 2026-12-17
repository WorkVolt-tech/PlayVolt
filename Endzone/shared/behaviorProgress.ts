// Separate learned behavior from earned attribute points and temporary match emotions.
export type BehaviorProgress={disciplineBonus:number;composureBonus:number;professionalism:number;matches:number};
export type BehaviorEvidence={plays:number;flags:number;personalFlags:number;deliberateFlags:number;disqualified:boolean};
export const freshBehaviorProgress=():BehaviorProgress=>({disciplineBonus:0,composureBonus:0,professionalism:50,matches:0});
export function validBehaviorProgress(p:unknown):p is BehaviorProgress{
 if(!p||typeof p!=='object')return false;
 const x=p as BehaviorProgress;
 return Number.isInteger(x.disciplineBonus)&&x.disciplineBonus>=0&&x.disciplineBonus<=10&&Number.isInteger(x.composureBonus)&&x.composureBonus>=0&&x.composureBonus<=10&&Number.isInteger(x.professionalism)&&x.professionalism>=0&&x.professionalism<=100&&Number.isSafeInteger(x.matches)&&x.matches>=0&&x.matches<1000000;
}
export function advanceBehaviorProgress(p:BehaviorProgress,e:BehaviorEvidence):BehaviorProgress{
 if(!validBehaviorProgress(p)||![e.plays,e.flags,e.personalFlags,e.deliberateFlags].every(n=>Number.isSafeInteger(n)&&n>=0)||e.personalFlags>e.flags||e.deliberateFlags>e.flags||e.flags>e.plays*2||typeof e.disqualified!=='boolean')throw Error('INVALID_BEHAVIOR_EVIDENCE');
 // No participation, no progression. No loss of earned attributes or punishment for
 // a human's offline/simulated choices. Poor matches simply do not earn a clean-play bonus.
 if(e.plays<5)return {...p};
 const clean=e.personalFlags===0&&e.deliberateFlags===0&&!e.disqualified;
 const composed=clean&&e.flags<=Math.floor(e.plays/10);
 const matches=Math.min(999999,p.matches+1);
 return {...p,matches,professionalism:Math.min(100,p.professionalism+Number(clean)),disciplineBonus:Math.min(10,p.disciplineBonus+Number(composed&&matches!==p.matches&&matches%3===0)),composureBonus:Math.min(10,p.composureBonus+Number(clean&&matches!==p.matches&&matches%4===0))};
}
