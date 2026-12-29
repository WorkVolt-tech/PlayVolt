import {expireClock,opponent,useTimeout,type Match,type Settlement,type Team} from './football';
import type {Replay} from './simulation';
/** Step 120: the clock between plays. On only for matches created with `runoff` (Practice and Online exhibition);
 * Career matches have no `runoff` and keep their clock, because their XP and fatigue follow the number of snaps. */
export const EXHIBITION_RUNOFF=20;
/** Seconds between plays for an offense that is short of time. */
export const HURRY_RUNOFF=3;
const margin=(m:Match,team:Team)=>m.score[team]-m.score[opponent(team)];
/** The clock keeps running only after a play that ended in bounds with the same team keeping the ball. Incompletions,
 * plays out of bounds, penalties, scores, kicks, changes of possession and the end of a period all stop it. */
export function clockRuns(before:Match,after:Settlement,replay:Pick<Replay,'result'|'endReason'>):boolean{
 const m=after.match;
 return Boolean(before.runoff)&&replay.result.kind==='dead-ball'&&replay.endReason!=='out-of-bounds'&&!after.periodEnded
  &&(after.outcome==='next-down'||after.outcome==='first-down')&&m.phase==='scrimmage'&&m.possession===before.possession&&m.seconds>0;
}
const lastPeriod=(m:Match)=>m.quarter===4;
/** End-of-half windows in seconds, sized for Endzone's 180-second quarters. */
export const LATE=35,BEFORE_HALF=25,LAST_TIMEOUTS=12;
/** The offense hurries late in a half: when it is not ahead in the last period, or whenever it has the ball before halftime. */
export const hurries=(m:Match)=>lastPeriod(m)?m.seconds<=LATE&&margin(m,m.possession)<=0:m.quarter===2&&m.seconds<=BEFORE_HALF;
/** Which bench stops the clock: a defense that is behind late in the game, or an offense almost out of time. */
export function timeoutBy(m:Match):Team|null{
 const offense=m.possession,defense=opponent(offense);
 if(lastPeriod(m)&&m.seconds<=LATE&&margin(m,defense)<0&&m.timeouts[defense]>0)return defense;
 if(m.seconds<=LAST_TIMEOUTS&&hurries(m)&&m.timeouts[offense]>0)return offense;
 return null;
}
/** Runs the clock down to the next snap. Deterministic: depends only on the match state, so every client and the server agree. */
export function runClock(before:Match,after:Settlement,replay:Pick<Replay,'result'|'endReason'>):Settlement{
 if(!clockRuns(before,after,replay))return after;
 const m=after.match,team=timeoutBy(m);
 if(team)return {...after,match:useTimeout(m,team),timeout:team};
 const seconds=Math.max(0,m.seconds-(hurries(m)?HURRY_RUNOFF:m.runoff!));
 if(seconds>0)return {...after,match:{...m,seconds}};
 return {...after,match:expireClock(m),periodEnded:true};
}
