// Football realism harness (Step 55): measures simulated outcome distributions per play/defense
// and scores the distance from realistic bands. Used by tests to stop engine changes making the
// game less like football; numbers are deliberately broad (one rating-neutral opening down).
import {createMatch,settle,type Match} from './football';
import {simulatePlay,type Attack} from './specialTeams';
export type Band=[number,number];
export type Targets={avg:Band;big:Band;neg:Band;incomplete?:Band;penalty:Band};
export const RUN:Targets={avg:[3,6],big:[.03,.15],neg:[.05,.25],penalty:[.03,.12]};
export const PASS:Targets={avg:[4,9],big:[.05,.2],neg:[0,.12],incomplete:[.25,.45],penalty:[.03,.12]};
export type Sample={play:Attack;defense:string;n:number;avg:number;big:number;neg:number;incomplete:number;penalty:number;turnover:number};
export function openingDown():Match{return settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;}
/** Gains for the offense on 1st & 10 at its own 25 over `seeds` seeded plays (penalties and turnovers counted separately). */
export function sample(play:Attack,defense:string,seeds:number,m=openingDown()):Sample{
 let sum=0,big=0,neg=0,inc=0,pen=0,to=0,n=0;
 for(let seed=1;seed<=seeds;seed++){
  // Step 59b: alignment comes from the game state, so vary it per seed on this one fixed down.
  const r=simulatePlay(m,play,defense as never,seed,{alignmentSeed:seed}).result as {kind:string;spot?:number};
  if(r.kind==='penalty'||r.kind==='offsetting'){pen++;continue;}
  if(r.kind==='turnover'){to++;continue;}
  if(r.kind!=='dead-ball'&&r.kind!=='incomplete')continue;
  const g=r.kind==='incomplete'?0:Math.min(100,r.spot!)-m.ball;n++;sum+=g;if(g>=15)big++;if(g<-.5)neg++;if(r.kind==='incomplete')inc++;
 }
 return {play,defense,n,avg:n?sum/n:0,big:n?big/n:0,neg:n?neg/n:0,incomplete:n?inc/n:0,penalty:pen/seeds,turnover:to/seeds};
}
const off=(v:number,[lo,hi]:Band)=>v<lo?lo-v:v>hi?v-hi:0;
/** Normalised distance from the bands (0 = realistic). Yards scale by 1/3, rates by ×10. */
export function realismScore(s:Sample,t:Targets){
 return off(s.avg,t.avg)/3+10*(off(s.big,t.big)+off(s.neg,t.neg)+(t.incomplete?off(s.incomplete,t.incomplete):0)+off(s.penalty,t.penalty));
}
export const CORE_RUNS:Attack[]=['inside-run','counter-run','end-around','jet-sweep','read-option'];
export const CORE_PASSES:Attack[]=['short-pass','play-action'];
export const CORE_DEFENSES=['zone','man','blitz','run-contain','deep-coverage'];
export function realismReport(seeds=300){
 const rows:{s:Sample;score:number}[]=[];
 for(const d of CORE_DEFENSES){for(const p of CORE_RUNS){const s=sample(p,d,seeds);rows.push({s,score:realismScore(s,RUN)});}for(const p of CORE_PASSES){const s=sample(p,d,seeds);rows.push({s,score:realismScore(s,PASS)});}}
 return {rows,total:rows.reduce((a,r)=>a+r.score,0)};
}
/** Same report, yielding between pairs: a long synchronous run blocks the test worker, and on a slow CI runner vitest's
 * worker RPC timed out ("Timeout calling onTaskUpdate") although every test passed. */
export async function realismReportAsync(seeds=300){
 const rows:{s:Sample;score:number}[]=[];const pause=()=>new Promise<void>(r=>setTimeout(r,0));
 for(const d of CORE_DEFENSES){for(const p of CORE_RUNS){const s=sample(p,d,seeds);rows.push({s,score:realismScore(s,RUN)});await pause();}for(const p of CORE_PASSES){const s=sample(p,d,seeds);rows.push({s,score:realismScore(s,PASS)});await pause();}}
 return {rows,total:rows.reduce((a,r)=>a+r.score,0)};
}
