// Separate learned behavior from earned attribute points and temporary match emotions.
import {played} from './playingTime';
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
 if(!played(e.plays))return {...p};
 const clean=e.personalFlags===0&&e.deliberateFlags===0&&!e.disqualified;
 const composed=clean&&e.flags<=Math.floor(e.plays/10);
 const matches=Math.min(999999,p.matches+1);
 return {...p,matches,professionalism:Math.min(100,p.professionalism+Number(clean)),disciplineBonus:Math.min(10,p.disciplineBonus+Number(composed&&matches!==p.matches&&matches%3===0)),composureBonus:Math.min(10,p.composureBonus+Number(clean&&matches!==p.matches&&matches%4===0))};
}

 // A relationship belongs to an athlete and a particular coach, not to a roster slot.
export type CoachRelationship={trust:number;respect:number;matches:number};
export const freshCoachRelationship=():CoachRelationship=>({trust:60,respect:60,matches:0});
export function validCoachRelationship(v:unknown):v is CoachRelationship{
 if(!v||typeof v!=='object')return false;
 const r=v as CoachRelationship;
 return [r.trust,r.respect].every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&Number.isSafeInteger(r.matches)&&r.matches>=0&&r.matches<=999999;
}
export function advanceCoachRelationship(prior:CoachRelationship,plays:number,matchTrust:number):CoachRelationship{
 if(!validCoachRelationship(prior)||!Number.isSafeInteger(plays)||plays<0||!Number.isFinite(matchTrust)||matchTrust<0||matchTrust>100)throw Error('INVALID_COACH_RELATIONSHIP');
 if(plays===0)return {...prior};
 const delta=Math.max(-3,Math.min(3,Math.trunc((matchTrust-prior.trust)/2)));
 return {trust:Math.max(0,Math.min(100,prior.trust+delta)),respect:Math.max(0,Math.min(100,prior.respect+Math.sign(delta))),matches:Math.min(999999,prior.matches+1)};
}
