/* eslint-disable @typescript-eslint/no-explicit-any -- test harness over raw SQL rows and stored match records */
// Step 124: whole league years with no coach online, on a disposable database: the real background runner, database
// bridge, match objects and SQL. Only the calendar is moved forward and the play clock is virtual.
// Usage: node game-year.mjs <database> <years>   (PG* variables choose the server)
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {EndzoneRegisteredMatch} from '../server/registeredMatchObject';
import {careerBridge} from '../server/careerDbBridge';
import {runLeagues} from '../server/leagueRunner';
const [,,DB,YEARS='2']=process.argv;
const raw=(sql:string)=>execFileSync('psql',['-d',DB,'-At','-q','-v','ON_ERROR_STOP=1','-v','VERBOSITY=terse'],{input:sql,encoding:'utf8',maxBuffer:1e9,stdio:['pipe','pipe','pipe']}).trim();
const q=(v:unknown)=>v===null?'null':typeof v==='number'?String(v):typeof v==='object'?`'${JSON.stringify(v).replace(/'/g,"''")}'::jsonb`:`'${String(v).replace(/'/g,"''")}'`;
const as=(u:string,sql:string)=>raw(`set role authenticated;\nselect set_config('request.jwt.claim.sub','${u}',false) \\g /dev/null\n${sql};`);
const num=(sql:string)=>Number(raw(sql));
let checks=0;const bad:string[]=[];const ok=(c:unknown,m:string)=>{checks++;if(!c)bad.push(m);};
let clock=Date.now();Date.now=()=>clock;
const dbFetch=async(u:any,init:any)=>{const rpc=String(u).split('/').pop()!,a=JSON.parse(init.body);
 try{return new Response(raw(`set role service_role;\nselect to_jsonb(public.${rpc}(${Object.entries(a).map(([k,v])=>`${k}=>${q(v)}`).join(',')}));`),{status:200});}
 catch(e:any){const m=/ERROR: +(.*)/.exec(e.stderr??'')?.[1]??'x';bad.push(rpc+': '+m);return Response.json({message:m},{status:400});}};
class Store{data=new Map<string,any>();alarmAt:number|null=null;
 async transaction<T>(fn:any):Promise<T>{const w=new Map<string,any>();const r=await fn({get:async(k:string)=>structuredClone(w.has(k)?w.get(k):this.data.get(k)),put:async(k:string,v:any)=>{w.set(k,structuredClone(v));}});for(const[k,v]of w)this.data.set(k,v);return r;}
 async setAlarm(t:number){this.alarmAt=t;}}
const objects=new Map<string,{store:Store;o:EndzoneRegisteredMatch}>();
const env:any={ENDZONE_CAREER_ENABLED:'true',ENDZONE_AUTH_PUBLIC_KEY:'t',ENDZONE_ACCOUNT_KEY:'a'.repeat(64),ENDZONE_CAREER_DB:{fetch:(r:Request)=>careerBridge(r,{ENDZONE_DB_SERVICE_KEY:'k'},dbFetch as any)}};
env.ENDZONE_REGISTERED_MATCHES={idFromName:(n:string)=>n,get:(n:string)=>{if(!objects.has(n)){const store=new Store();objects.set(n,{store,o:new EndzoneRegisteredMatch({storage:store} as any,env)});}return objects.get(n)!.o;}};
/** Play every started match to its saved result by firing its alarms, as Cloudflare would. */
async function playAll(){for(const [n,{store,o}] of objects){for(let i=0;i<600&&store.alarmAt!==null;i++){clock=Math.max(clock,store.alarmAt)+1;store.alarmAt=null;await o.alarm();}
 ok(store.data.get('endzone_registered_match')?.rewardState==='settled',n+' '+store.data.get('endzone_registered_match')?.rewardState);objects.delete(n);played++;}}
const pass=(i:string)=>raw(`update endzone_private.endzone_world_years set starts_at=starts_at-interval '${i}',ends_at=ends_at-interval '${i}',closed_at=closed_at-interval '${i}';
update endzone_private.endzone_season_fixtures f set not_before=not_before-interval '${i}' where not exists(select 1 from endzone_private.endzone_match_rosters r where r.match_id=f.match_id and r.status='settled')`);
let played=0;const tick=async()=>{const r=await runLeagues(env);ok(r.enabled&&!r.errors.length,'runner '+r.errors.join());await playAll();return r;};
const coaches=[1,2,3,4].map(n=>`20000000-0000-4000-8000-00000000000${n}`);
raw(`delete from endzone_private.endzone_world_years y where not exists(select 1 from endzone_private.endzone_league_seasons s where s.world_year=y.year_no);insert into auth.users values ${coaches.map(c=>`('${c}')`).join()}`);
coaches.forEach((c,i)=>as(c,`select public.endzone_create_career('coach','Coach ${i}','Year Team ${i}','#123456','QB',1)`));
await tick();ok(num('select count(*) from endzone_private.endzone_world_years')===1,'the runner opens year 1');
const log:any[]=[];
for(let y=1;y<=+YEARS;y++){
 ok(num('select endzone_private.endzone_current_world_year()')===y,'year '+y);
 const l=JSON.parse(as(coaches[0],`select public.endzone_create_league('${randomUUID()}','Year ${y}',4,'single')->'active'`));
 coaches.slice(1).forEach(c=>as(c,`select public.endzone_join_league('${l.inviteCode}')`));
 as(coaches[0],`select public.endzone_start_league('${l.leagueId}')`);
 const season=raw(`select season_id from endzone_private.endzone_leagues where league_id='${l.leagueId}'`),closed=()=>num(`select count(*) from endzone_private.endzone_league_rollovers where season_id='${season}'`)===1;
 const paid=()=>num(`select -coalesce(sum(amount_cents),0) from public.endzone_financial_ledger where kind='salary' and user_id in (${coaches.map(q).join()})`),payroll=num(`select sum(salary_cents) from public.endzone_roster_players where user_id in (${coaches.map(q).join()})`),before=paid(),start=played;
 // Odd years: the league finishes in time. Even years: nothing happens until the year is over, so everything is late.
 if(y%2===0)await(async()=>{pass('13 days 23 hours 50 minutes');})();
 let days=0;for(;days<40&&!closed();days++){pass(y%2?'25 hours':'61 minutes');await tick();}
 ok(closed(),`year ${y} league closed (${raw(`select coalesce(rollover_error,'-') from endzone_private.endzone_league_seasons where season_id='${season}'`)})`);
 ok(played-start===9,'9 games, played '+(played-start));ok(paid()-before===payroll,'every salary paid once');
 ok(raw(`select champion_user is not null from endzone_private.endzone_leagues where league_id='${l.leagueId}'`)==='t','champion');
 const age=num('select sum(age) from endzone_private.endzone_cpu_players where age<37');
 for(let i=0;i<20&&num('select endzone_private.endzone_current_world_year()')===y;i++){pass('1 day');await tick();}
 ok(num('select endzone_private.endzone_current_world_year()')===y+1,'new year after '+y);
 ok(num(`select count(*) from endzone_private.endzone_ai_sponsor_profiles a where coach_user='${coaches[0]}' and debut_world_year=1 and endzone_private.endzone_ai_age(a.coach_user,a.roster_slot)=a.debut_age+${y}`)>=32,'own players aged');
 log.push({y,rounds:days,games:played-start,age});
}
console.log(JSON.stringify({db:DB,checks,played,log,bad:bad.slice(0,12)}));process.exit(bad.length?1:0);
