// Background league runner (Step 37), run by the Worker's scheduled (cron) event.
// 1) Overdue league fixtures nobody started (both coaches absent) are kicked off through
//    the registered match object's binding-only `run` action, which uses the same
//    prepare/initialize/acknowledge path as a coach pressing Start. Both sides are then
//    AI-coached by the alarm until a coach joins and takes over.
// 2) Playoff brackets advance (seeding, next round, champion) without anyone opening the
//    League panel.
// Disabled unless the career runtime and its isolated DB bridge are configured.
import {CareerDbClient,type CareerDbBinding} from './careerDbClient';
export interface RunnerNamespace{idFromName(name:string):unknown;get(id:unknown):{fetch(req:Request):Promise<Response>}}
export interface RunnerEnv{ENDZONE_CAREER_ENABLED?:string;ENDZONE_CAREER_DB?:CareerDbBinding;ENDZONE_REGISTERED_MATCHES?:RunnerNamespace}
export const RUNNER_DUE_LIMIT=10,RUNNER_ADVANCE_LIMIT=20,RUNNER_ZB_LIMIT=20;
export type RunnerReport={enabled:boolean;due:number;started:number;failed:number;advanced:number;zoneBowl:number;errors:string[]};
export async function runLeagues(env:RunnerEnv):Promise<RunnerReport>{
 const report:RunnerReport={enabled:false,due:0,started:0,failed:0,advanced:0,zoneBowl:0,errors:[]};
 if(env.ENDZONE_CAREER_ENABLED!=='true'||!env.ENDZONE_CAREER_DB||!env.ENDZONE_REGISTERED_MATCHES)return report;
 report.enabled=true;
 const db=new CareerDbClient(env.ENDZONE_CAREER_DB),ns=env.ENDZONE_REGISTERED_MATCHES;
 try{
  const due=await db.leagueDue(RUNNER_DUE_LIMIT);report.due=due.length;
  for(const {matchId,coach} of due){
   try{
    // Same Durable Object name as the public career route, so coaches land in this match.
    const stub=ns.get(ns.idFromName('endzone-career-v1:'+matchId));
    const r=await stub.fetch(new Request('https://endzone.internal/'+matchId+'/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({coach})}));
    if(r.ok)report.started++;else{report.failed++;report.errors.push(matchId+':'+r.status);}
   }catch{report.failed++;report.errors.push(matchId+':error');}
  }
 }catch(e){report.errors.push('due:'+(e instanceof Error?e.message:'error'));}
 // Step 109: ZoneBowl computer-vs-computer games of each open round, played by the room with both sides AI-coached
 // (the same `run` action, prepared under the season's coach).
 try{
  for(const {matchId,coach} of await db.zoneBowlDue(RUNNER_ZB_LIMIT)){
   try{
    const stub=ns.get(ns.idFromName('endzone-career-v1:'+matchId));
    const r=await stub.fetch(new Request('https://endzone.internal/'+matchId+'/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({coach})}));
    if(r.ok)report.zoneBowl++;else{report.failed++;report.errors.push('zb:'+matchId+':'+r.status);}
   }catch{report.failed++;report.errors.push('zb:'+matchId+':error');}
  }
 }catch(e){report.errors.push('zb:'+(e instanceof Error?e.message:'error'));}
 // Independent of fixture starts: a bridge hiccup above must not stop bracket advancement.
 try{report.advanced=await db.leagueAdvance(RUNNER_ADVANCE_LIMIT);}catch(e){report.errors.push('advance:'+(e instanceof Error?e.message:'error'));}
 return report;
}
