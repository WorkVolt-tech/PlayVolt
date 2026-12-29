import {direction,opponent,yardsToGo,type Match} from './football';
import {availableAttacks,type Attack} from './specialTeams';
import {LATE} from './gameClock';
import {availableDefenses,rng,type Defense,type Rating} from './simulation';
export type CoachRatings={qb?:Rating;rb?:Rating;kicker?:Rating;receiver?:Rating};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
// Deliberately uses public game situation and own personnel only, never opponent choices.
export function chooseCoachAttack(m:Match,seed:number,ratings:CoachRatings={},legal:readonly Attack[]=availableAttacks(m)):Attack{
 if(!legal.length)throw Error('NO_LEGAL_ATTACK');
 const random=rng(seed>>>0),d=direction(m.possession),distance=(d===1?100-m.ball:m.ball),toGo=yardsToGo(m);
 const deficit=m.score[opponent(m.possession)]-m.score[m.possession],late=m.quarter===4&&m.seconds<=90;
 const urgent=late&&deficit>0,runStrength=(ratings.rb?.speed??80)+(ratings.rb?.skill??75)-(ratings.rb?.fatigue??0)*.5;
 const passStrength=(ratings.qb?.skill??75)+(ratings.receiver?.catching??ratings.receiver?.skill??75)-(ratings.qb?.fatigue??0)*.4;
 if(m.phase==='kickoff')return urgent&&m.seconds<=45&&legal.includes('onside-kick')?'onside-kick':legal.includes('kickoff')?'kickoff':legal[0];
 if(m.phase==='try')return late&&[2,5,8].includes(deficit)&&legal.includes('two-point')?'two-point':legal.includes('extra-point')?'extra-point':legal[0];
 if(m.phase!=='scrimmage')return legal[0];
 const fieldGoalRange=clamp(43+((ratings.kicker?.strength??75)-75)*.3,32,50);
 // End of a half: kick the field goal on any down when the clock is about to run out and it is in range (not when
 // trailing by more than a field goal in the 4th quarter).
 const halfEnding=(m.quarter===2||m.quarter>=4)&&m.seconds<=8&&m.down<4;
 if(halfEnding&&distance<=fieldGoalRange&&legal.includes('field-goal')&&!(m.quarter>=4&&deficit>3))return 'field-goal';
 if(m.down===4){
  const mustGo=urgent&&(deficit>3||m.seconds<=18&&deficit>0&&distance>fieldGoalRange);
  if(!mustGo&&distance<=fieldGoalRange&&legal.includes('field-goal')&&!(toGo<=1&&!late&&distance<=5))return 'field-goal';
  if(!mustGo&&distance>fieldGoalRange&&toGo>2&&legal.includes('punt'))return 'punt';
 }
 const short=toGo<=3,long=toGo>=7,protect=late&&deficit<0;
 const runBias=clamp((runStrength-passStrength)*.07,-3,3);
 const weights:Partial<Record<Attack,number>>={
 'inside-run':8+(short?10:0)+(protect?10:0)+runBias-(urgent?4:0)-(long&&m.down>=3?7:0),
 'short-pass':8+(long?10:0)+(urgent?9:0)-runBias-(protect?4:0),
 'play-action':4+(short?3:0)+(long?2:0)+(urgent?2:0),
 rpo:4+(short?3:0), 'read-option':3+(short?4:0)+runBias,
 'counter-run':4+(short?3:0)+runBias,'end-around':2,'jet-sweep':3+runBias,wildcat:2+(short?4:0)+runBias,
 reverse:1,'flea-flicker':urgent?3:1,'halfback-pass':1,'double-pass':1,'hook-lateral':urgent?3:1,'statue-of-liberty':1,
 'fake-punt':m.down===4&&toGo<=3&&distance>fieldGoalRange?2:0,'fake-field-goal':m.down===4&&toGo<=3&&distance<=fieldGoalRange?2:0
 };
 // Step 120: with a clock that runs between plays, a trailing offense near the end cannot afford plays that keep it running.
 if(m.runoff&&urgent&&m.seconds<=LATE)for(const p of ['inside-run','counter-run','read-option','jet-sweep','end-around','wildcat','reverse'] as const)weights[p]=(weights[p]??0)*(short?.4:.1);
 const scored=legal.map(p=>({p,w:Math.max(0,weights[p]??0)}));
 let roll=random()*scored.reduce((sum,p)=>sum+p.w,0);
 for(const p of scored)if((roll-=p.w)<0)return p.p;
 return legal[0];
}
export function chooseCoachDefense(m:Match,seed:number,ratings:{coverage?:number;tackling?:number;passRush?:number}={}):Defense{
 const legal=availableDefenses(m),toGo=yardsToGo(m),long=toGo>=7,short=toGo<=3;
 const defenseLead=m.score[opponent(m.possession)]-m.score[m.possession];
 const protect=m.quarter===4&&m.seconds<=90&&defenseLead>0;
 const coverage=ratings.coverage??75,tackling=ratings.tackling??75,rush=ratings.passRush??75;
 const weights:Record<Defense,number>={zone:7+(long?3:0)+(protect?4:0),man:6+(coverage-75)*.04,blitz:3+(m.down>=3&&toGo>=4?5:0)+(rush-75)*.06-(protect?3:0),'run-contain':3+(short?12:0)+(tackling-75)*.06,'deep-coverage':2+(long?7:0)+(protect?10:0)+(coverage-75)*.05};
 let roll=rng(seed>>>0)()*legal.reduce((sum,p)=>sum+Math.max(0,weights[p]),0);
 for(const p of legal)if((roll-=Math.max(0,weights[p]))<0)return p;
 return legal[0];
}
