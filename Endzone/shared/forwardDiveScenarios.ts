// Test support (Step 63): find a replay with a forward dive ending a given way, instead of pinning seeds that engine
// tuning keeps retiring. Deterministic: first match over run calls × looks × seeds.
import {settle,type Match} from './football';
import {simulateScrimmage,FORWARD_DIVE_TICKS,type Offense} from './simulation';

const DIVE_CALLS=['inside-run','read-option','counter-run'] as const,DIVE_LOOKS=['zone','man','blitz','run-contain'] as const;
/** First replay (run call × look × seed) where the carrier makes a forward dive that ends with this outcome. */
export function findDive(m:Match,outcome:string,endReason:string){
 for(let seed=1;seed<=600;seed++)for(const offense of DIVE_CALLS)for(const defense of DIVE_LOOKS){
  const o={offense:offense as Offense,defense,seed},r=simulateScrimmage(m,o),ev=r.events.find(e=>e.kind==='forward-dive');if(!ev)continue;
  const last=r.frames.at(-1)!;if(r.endReason!==endReason||r.result.kind!=='dead-ball'||last.ball.holder!==ev.player||settle(m,r.result).outcome!==outcome)continue;
  if(last.players.find(p=>p.id===ev.player)?.contactPose!=='down')continue;const dt=last.tick-ev.tick;if(dt<=0||dt>FORWARD_DIVE_TICKS)continue;
  return o;}
 return undefined;
}
