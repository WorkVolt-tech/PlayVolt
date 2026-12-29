/* eslint-disable @typescript-eslint/no-explicit-any -- test harness over raw SQL rows and stored match records */
// Career matches end to end on a disposable database: real SQL (invite, accept, prepare, settle), the real match object
// and the real database bridge; sign-in is simulated and AI picks both coaches' plays. Every saved result is recomputed.
// Usage: node coach-match.mjs <database> <coach matches> <computer matches>   (PG* variables choose the server)
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {EndzoneRegisteredMatch} from '../server/registeredMatchObject';
import {careerBridge} from '../server/careerDbBridge';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
const [,,DB,N,C='0']=process.argv;const H='10000000-0000-4000-8000-000000000001',A='10000000-0000-4000-8000-000000000002',P='10000000-0000-4000-8000-000000000003';
const raw=(sql:string)=>execFileSync('psql',['-d',DB,'-At','-q','-v','ON_ERROR_STOP=1','-v','VERBOSITY=terse'],{input:sql,encoding:'utf8',maxBuffer:1e9,stdio:['pipe','pipe','pipe']}).trim();
const q=(v:unknown)=>v===null?'null':typeof v==='number'?String(v):typeof v==='object'?`'${JSON.stringify(v).replace(/'/g,"''")}'::jsonb`:`'${String(v).replace(/'/g,"''")}'`;
const as=(u:string,sql:string)=>raw(`set role authenticated;\nselect set_config('request.jwt.claim.sub','${u}',false) \\g /dev/null\n${sql};`);
const js=(s:string)=>JSON.parse(s);const rows=(sql:string):any[]=>js(raw(`select coalesce(jsonb_agg(t),'[]') from (${sql}) t`));
let checks=0,bench=0;const bad:string[]=[];const ok=(c:unknown,m:string)=>{checks++;if(!c&&m.endsWith('BENCH-RULE'))bench++;else if(!c&&bad.length<40)bad.push(m);};
let clock=Date.now();const realNow=Date.now;Date.now=()=>clock; // virtual play clock
let dropSettle=false;const rpcs:Record<string,number>={};
const dbFetch=async(u:any,init:any)=>{const rpc=String(u).split('/').pop()!,a=JSON.parse(init.body);rpcs[rpc]=(rpcs[rpc]??0)+1;
 try{const out=raw(`set role service_role;\nselect to_jsonb(public.${rpc}(${Object.entries(a).map(([k,v])=>`${k}=>${q(v)}`).join(',')}));`);
  if(rpc==='endzone_runtime_settle'&&dropSettle){dropSettle=false;throw Object.assign(Error('lost'),{lost:1});}
  return new Response(out,{status:200});}
 catch(e:any){if(e.lost)throw e;const m=/ERROR: +(.*)/.exec(e.stderr??'')?.[1]??'x';console.error(DB,'RPC error',rpc,m);return Response.json({message:m},{status:400});}};
const env:any={ENDZONE_AUTH_PUBLIC_KEY:'t',ENDZONE_ACCOUNT_KEY:'a'.repeat(64),ENDZONE_CAREER_ENABLED:'true',ENDZONE_CAREER_DB:{fetch:(r:Request)=>careerBridge(r,{ENDZONE_DB_SERVICE_KEY:'k'},dbFetch as any)}};
const auth:any=async(_:any,i:any)=>{const t=new Headers(i.headers).get('Authorization');return Response.json({id:t==='Bearer h.a.a'?H:t==='Bearer a.a.a'?A:P,role:'authenticated'});};
class Store{data=new Map<string,any>();alarmAt:number|null=null;
 async transaction<T>(fn:any):Promise<T>{const w=new Map<string,any>();const r=await fn({get:async(k:string)=>structuredClone(w.has(k)?w.get(k):this.data.get(k)),put:async(k:string,v:any)=>{w.set(k,structuredClone(v));}});for(const[k,v]of w)this.data.set(k,v);return r;}
 async setAlarm(t:number){this.alarmAt=t;}}
const kkey=`select r.player_kind,r.user_id,r.slot,k.k_user,k.k_slot`;
{raw(`insert into auth.users values('${P}') on conflict do nothing`);
as(H,`select public.endzone_create_career('coach','Coach H','Home Team','#123456','QB',1)`);
as(A,`select public.endzone_create_career('coach','Coach A','Away Team','#123456','QB',1)`);
as(P,`select public.endzone_create_career('athlete','Human QB','','#123456','QB',1)`);
as(P,`select public.endzone_list_free_agent(1,100000000,true)`);
}
const team=(n:string,u:string)=>as(u,`select x->>'teamId' from jsonb_array_elements(public.endzone_trade_teams(null)) x where x->>'name'='${n}'`);
{const homeId=js(as(P,`select public.endzone_recruitment_teams(null)`)).find((x:any)=>x.name==='Home Team').teamId,ap=randomUUID(),of=randomUUID();
as(P,`select public.endzone_apply_team(1,'${homeId}','${ap}')`);
as(H,`select public.endzone_propose_contract('${ap}','${of}',0,120000000,3,20000000,'starter')`);
as(P,`select public.endzone_respond_contract('${ap}','${of}','agree');select public.endzone_sign_contract('${ap}','${of}')`);
}
const base=+raw(`select coalesce(max(matches),0) from endzone_private.endzone_team_chemistry`);
/** Step 119: coach H has the development skills, coach A has none. The growth bonus is recomputed here from the written
 * rules (docs in AGENTS.md); only the world year and the rating cost table come from the database. */
raw(`update public.endzone_coaches set attributes=attributes||'{"development":100}',skills='{"Training Specialist":3,"Rookie Developer":2,"Superstar Maker":1}' where user_id='${H}'`);
// Six more world years make everyone a veteran; the players in odd slots start over as rookies, so both ages are checked.
raw(`insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) select coalesce((select max(year_no) from endzone_private.endzone_world_years),0)+g,now(),now()+interval '1 day' from generate_series(1,6) g;
update endzone_private.endzone_ai_sponsor_profiles set debut_world_year=endzone_private.endzone_current_world_year() where roster_slot%2=1`);
const growth=()=>rows(`select r.user_id u,r.slot s,r.rating,r.growth,r.growth_xp,p.debut_age+endzone_private.endzone_current_world_year()-p.debut_world_year age from public.endzone_roster_players r left join endzone_private.endzone_ai_sponsor_profiles p on p.coach_user=r.user_id and p.roster_slot=r.slot`);
let boosted=0,rookies=0,ratingUps=0;
function checkGrowth(old:any[],gains:{u:string;s:number;xp:number}[]){
 const now=growth(),find=(l:any[],x:{u:string;s:number})=>l.find(y=>y.u===x.u&&y.s===x.s);
 const want=js(raw(`select coalesce(jsonb_agg(to_jsonb(g)||jsonb_build_object('u',v.u,'s',v.s)),'[]') from (values ${gains.map(x=>{const o=find(old,x),pct=x.u===H?Math.min(100,20+15+(o.age!==null&&o.age<=23?30:0)+(o.rating>=80?10:0)):0,bank=x.xp+Math.floor(x.xp*pct/100);if(pct)boosted++;if(pct>=65)rookies++;return `('${x.u}'::uuid,${x.s},${o.rating},'${o.growth}',${o.growth_xp+bank}::bigint)`;}).join(',')}) v(u,s,rating,growth,xp), lateral endzone_private.endzone_ai_grow_values(v.rating,v.growth,v.xp) g`));
 for(const w of want){const n=find(now,w),o=find(old,w);if(n.rating>o.rating)ratingUps++;ok(n.rating===w.rating&&n.growth_xp===w.banked,`growth slot ${w.s}: ${n.rating}/${n.growth_xp} expected ${w.rating}/${w.banked}`);}
}
/** Step 123: a finished countdown always means cleared, so nobody stays out after healing. */
const stuck=()=>+raw(`select count(*) from (select health from public.endzone_roster_players union all select health from public.endzone_athletes union all select health from endzone_private.endzone_cpu_players) h where health->'injury'<>'null'::jsonb and (health->'injury'->>'remainingMatches')::int=0 and not (health->'injury'->>'cleared')::boolean`);
const summary:any[]=[];
for(let g=0;g<+N;g++){
 const id=randomUUID(),store=new Store();let o=new EndzoneRegisteredMatch({storage:store} as any,env,auth);
 const [inv,acc]=g%2?[A,H]:[H,A],tok=(side:string)=>(side==='home'?inv:acc)===H?'h.a.a':'a.a.a';
 as(inv,`select public.endzone_invite_coach('${team(inv===H?'Away Team':'Home Team',inv)}','${id}')`);
 const call=async(path:string,t:string,body?:any)=>{const r=await o.fetch(new Request(`https://endzone.internal/${id}/${path}`,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+t},body:body===undefined?undefined:JSON.stringify(body)}));return {status:r.status,body:await r.json() as any};};
 ok((await call('start',tok('home'),{})).status===409,'started before opponent accepted');
 as(acc,`select public.endzone_respond_match_invitation('${id}','accept')`);
 const before=rows(`select 'ai' kind,user_id u,slot s,xp,health,0 lvl from public.endzone_roster_players union all select 'athlete',user_id,slot,xp,health,level from public.endzone_athletes`);
 const grown=growth(),mor=rows(`select * from endzone_private.endzone_morale`),tr=rows(`select * from endzone_private.endzone_trait_records`),fr0=rows(`select user_id,wins,losses,points_for,xp,balance_cents from public.endzone_franchises`),co0=rows(`select user_id,xp,level from public.endzone_coaches`);
 const st=await call('start',tok('home'),{});ok(st.status===200,'start '+JSON.stringify(st.body));if(st.status!==200)break;
 ok((await call('start',tok('away'),{})).status===200,'second coach start');
 ok((await call('state','x.a.a')).status===404,'stranger can read match');
 const snap=store.data.get('endzone_registered_match').snapshot;
 let punts=0,fgs=0,auto=0,lastQ=1,lastS=1e9,n=0,err='';
 dropSettle=g===0;
 for(;n<400;n++){
  clock+=6000;const h=await call('state',tok('home')),a=await call('state',tok('away'));
  if(h.status!==200||a.status!==200){err='state '+h.status+a.status;break;}
  const m=h.body.state.football;
  if(h.body.state.rewardState!=='in-progress')break;
  ok(m.runoff===20,'short clock off');const per=m.quarter+(m.overtimePeriod??0);ok(per>lastQ||m.seconds<=lastS,'clock went up');
  lastQ=per;lastS=m.seconds;
  const round=h.body.state.round,seed=(realNow()+n*7919+Math.floor(Math.random()*1e9))>>>0;
  const pick=(side:string,v:any)=>side===m.possession?chooseCoachAttack(m,seed,{},v.available):chooseCoachDefense(m,seed^5);
  const off=pick(m.possession,(m.possession==='home'?h:a).body.state);if(off==='punt')punts++;if(off==='field-goal')fgs++;
  const absent=n%11===10; // the away coach misses this call
  const first=await call('choose',tok('home'),{round,requestId:'h'+round,choice:pick('home',h.body.state)});
  if(first.status!==200){err='choose '+JSON.stringify(first.body);break;}
  const peek=await call('state',tok('away'));ok(peek.body.state.round!==round||peek.body.state.opponentReady&&peek.body.state.ownChoice===null,'choice privacy');
  if(absent){clock=Math.max(clock,store.data.get('endzone_registered_match').deadline)+1;try{await o.alarm();}catch(e){const armed=store.alarmAt!>clock;ok(g===0&&store.data.get('endzone_registered_match').rewardState==='awaiting-settlement'&&armed,'alarm failed '+e);console.error(DB,'lost reply hit the deadline alarm; retry armed',armed);}auto++;
   ok(store.data.get('endzone_registered_match').session.football.playNumber===round,'deadline did not fill the missing call');}
  else{const body={round,requestId:'a'+round,choice:pick('away',a.body.state)},s=await call('choose',tok('away'),body);if(s.status!==200){err='choose2 '+JSON.stringify(s.body);break;}
   ok(s.body.state.football.playNumber===round,'round did not resolve');
   if(n%7===0)ok((await call('choose',tok('away'),body)).body.state?.duplicate===true,'duplicate tap');}
  if(n===20)o=new EndzoneRegisteredMatch({storage:store} as any,env,auth); // server restart mid-match
 }
 ok(!err,err);
 let rec=store.data.get('endzone_registered_match');
 if(g===0){ok(rec.rewardState==='awaiting-settlement'||rec.rewardState==='settled','lost reply state '+rec.rewardState);clock+=31000;await o.alarm();rec=store.data.get('endzone_registered_match');}
 const m=rec.session.football;
 ok(rec.rewardState==='settled','not settled: '+rec.rewardState);
 if(rec.rewardState!=='settled')break;
 const recs=rows(`${kkey},r.player_id,r.team,r.plays,r.xp_awarded,r.health_before,r.health_after from endzone_private.endzone_match_player_receipts r left join lateral endzone_private.endzone_morale_key(r.player_kind,r.user_id,r.slot) k on true where match_id='${id}'`);
 const pos:Record<string,any>={};for(const p of [...snap.home,...snap.away])pos[p.id]=p;
 ok(recs.length===snap.home.length+snap.away.length,'player count '+recs.length);
 for(const t of ['home','away'])ok(recs.filter(r=>r.team===t).reduce((s,r)=>s+r.plays,0)===11*m.playNumber,'11 players a play '+t);
 const winner=m.medicalNoContest?null:m.score.home>m.score.away?'home':'away';
 const mor1=rows(`select * from endzone_private.endzone_morale`),tr1=rows(`select * from endzone_private.endzone_trait_records`),after=rows(`select 'ai' kind,user_id u,slot s,xp,health,0 lvl from public.endzone_roster_players union all select 'athlete',user_id,slot,xp,health,level from public.endzone_athletes`);
 const f=(l:any[],k:string,u:string,s:number)=>l.find(x=>(x.player_kind??x.kind)===k&&(x.user_id??x.u)===u&&(x.slot??x.s)===s);
 let untracked=0,low=0,zero=0,newInj=0,fat=0;const special:any[]=[];
 for(const r of recs){const inj=r.health_before.injury,avail=!inj||inj.cleared||inj.severity==='minor';
  const xp=Math.min(200,(avail||r.plays>0?50+(r.team===winner?50:0):0)+Math.ceil(100*r.plays/m.playNumber));
  ok(xp===r.xp_awarded,`xp ${r.player_id} ${xp} ${r.xp_awarded}`);
  const b=f(before,r.player_kind,r.user_id,r.slot),c=f(after,r.player_kind,r.user_id,r.slot);
  ok(c.xp-b.xp===r.xp_awarded,`saved xp ${r.player_kind} ${b.xp}->${c.xp} +${r.xp_awarded}`);
  ok(JSON.stringify(c.health)===JSON.stringify(r.health_after),'health saved');
  if(r.health_after.injuryHistory>r.health_before.injuryHistory)newInj++;
  const endF=rec.session.career.rosters[r.team].find((p:any)=>p.id===r.player_id).health.fatigue;if(r.plays>=m.playNumber/3)fat=Math.max(fat,endF);
  if(!r.k_user){untracked++;}else{
   const pm=f(mor,r.player_kind,r.k_user,r.k_slot)?.morale??70,am=f(mor1,r.player_kind,r.k_user,r.k_slot);
   const res=winner===null?'none':r.team===winner?'win':'loss';let x=pm+(res==='win'?4:res==='loss'?-3:0)+(res==='none'?0:r.plays>=1?1:-1);x=Math.max(0,Math.min(100,x+(x>70?-1:x<70?1:0)));
   ok(am.morale===x,`morale ${pos[r.player_id].position} plays ${r.plays} ${pm}->${am.morale} expected ${x}`+(am.morale===x-2&&r.plays===0&&+raw(`select count(*) from endzone_private.endzone_ai_bench_streaks b join endzone_private.endzone_ai_sponsor_profiles p using(identity_id) where p.coach_user='${r.user_id}' and p.roster_slot=${r.slot} and b.streak=2 and b.last_match='${id}'`)===1?' BENCH-RULE':''));
   const pt=f(tr,r.player_kind,r.k_user,r.k_slot)?.matches??0,at=f(tr1,r.player_kind,r.k_user,r.k_slot)?.matches??0;
   ok(at-pt===(winner&&r.plays>=1?1:0),`trait matches ${pos[r.player_id].position} plays ${r.plays}`);}
  if(r.plays===0)zero++;else if(r.plays<5)low++;
  if(['P','K'].includes(pos[r.player_id].position))special.push(pos[r.player_id].position+(r.team==='home'?'h':'a')+r.plays);
 }
 ok(stuck()===0,'healed players not cleared');
 checkGrowth(grown,recs.filter(r=>r.player_kind==='ai').map(r=>({u:r.user_id,s:r.slot,xp:r.xp_awarded})));
 let returned=0;for(const r of recs){const i=r.health_before.injury,j=r.health_after.injury;if(i&&!i.cleared&&i.remainingMatches===1&&r.health_after.injuryHistory===r.health_before.injuryHistory){ok(j.cleared&&j.remainingMatches===0,'healed player not cleared');returned++;}}
 let topicsLow=0;const out=[...rec.session.career.rosters.home,...rec.session.career.rosters.away].filter((p:any)=>p.health.injury&&!p.health.injury.cleared&&p.health.injury.severity!=='minor').length;for(const [u,side] of [[inv,'home'],[acc,'away']]){
  const rw=js(as(u,`select public.endzone_match_rewards('${id}')`));
  ok(rw.status==='settled'&&rw.kind==='coach'&&rw.score.you===m.score[side]&&rw.players.length===snap[side].length&&rw.coachXp>0&&rw.franchiseXp>0,'rewards '+JSON.stringify({...rw,players:rw.players.length}));
  ok(rw.players.reduce((s:number,p:any)=>s+p.xp,0)===recs.filter(r=>r.team===side).reduce((s,r)=>s+r.xp_awarded,0),'reward screen xp total');
  const F0=fr0.find(x=>x.user_id===u),F1=rows(`select * from public.endzone_franchises where user_id='${u}'`)[0],C0=co0.find(x=>x.user_id===u),C1=rows(`select * from public.endzone_coaches where user_id='${u}'`)[0];
  ok(F1.wins-F0.wins===(winner===side?1:0)&&F1.losses-F0.losses===(winner&&winner!==side?1:0)&&F1.points_for-F0.points_for===m.score[side],'record');
  ok(C1.xp-C0.xp===rw.coachXp&&F1.xp-F0.xp===rw.franchiseXp,`coach/franchise xp ${C1.xp-C0.xp}/${rw.coachXp} ${F1.xp-F0.xp}/${rw.franchiseXp}`);
  const opt=js(as(u,`select public.endzone_post_match_options()`));ok(opt.matchId===id,'talk match');
  for(const p of opt.players){const r=recs.find(r=>r.team===side&&pos[r.player_id].slot===p.slot)!;
   ok(p.topics.includes('playing-time')===(r.plays===0),`talk topic ${p.position} plays ${r.plays} ${p.topics}`);if(r.plays>0&&r.plays<5)topicsLow++;}
  const cand=opt.players.find((p:any)=>['P','K'].includes(p.position)&&p.topics.includes('praise'));
  if(cand){const t=as(u,`select public.endzone_post_match_talk(${cand.slot},'praise','${randomUUID()}')`);ok(t,'talk '+t);}
 }
 ok(+raw(`select count(*) from endzone_private.endzone_match_roster_locks`)===0,'rosters still locked');
 ok(+raw(`select count(*) from public.endzone_franchise_results where match_id='${id}'`)===2,'franchise results rows');
 const chem=rows(`select coach_user,chemistry,matches from endzone_private.endzone_team_chemistry`);ok(chem.length===2&&chem.every(c=>c.matches===base+g+1),'chemistry '+JSON.stringify(chem));
 // a repeated alarm and a repeated state read never pay twice
 const xpSum=raw(`select sum(xp) from public.endzone_roster_players`);clock+=31000;await o.alarm();await call('state',tok('away'));ok(raw(`select sum(xp) from public.endzone_roster_players`)===xpSum,'paid twice');
 const hu=recs.find(r=>r.player_kind==='athlete');ok(hu&&hu.user_id===P,'human athlete in match');
 summary.push({returned,out,startOut:recs.filter(r=>r.health_before.injury&&!r.health_before.injury.cleared&&r.health_before.injury.severity!=='minor').length,score:m.score.home+'-'+m.score.away,plays:m.playNumber,ot:m.overtimePeriod,punts,fgs,auto,special:special.join(' '),low,zero,newInj,maxFatigue:Math.round(fat),humanPlays:hu?.plays,humanXp:hu?.xp_awarded,untracked,topicsLow,noContest:m.medicalNoContest,forfeit:!!m.forfeit||undefined});
}
// Computer matches in a row against one team: nobody follows, the alarm plays both sides.
const cpu:any[]=[];
const T=+C?raw(`select team_id from endzone_private.endzone_cpu_teams where tier=4 order by name limit 1`):'';
for(let g=0;g<+C;g++){
 const id=js(as(H,`select public.endzone_challenge_cpu('${T}','${randomUUID()}')`)).matchId,store=new Store(),o=new EndzoneRegisteredMatch({storage:store} as any,env,auth);
 const r=await o.fetch(new Request(`https://endzone.internal/${id}/start`,{method:'POST',headers:{Authorization:'Bearer h.a.a'}}));ok(r.status===200,'computer match start '+r.status);if(r.status!==200)break;
 const grown=growth(),snap=store.data.get('endzone_registered_match').snapshot;
 let rec=store.data.get('endzone_registered_match');
 for(let n=0;n<500&&rec.rewardState!=='settled';n++){clock=Math.max(clock,store.alarmAt!,rec.deadline??0)+1;await o.alarm();rec=store.data.get('endzone_registered_match');}
 ok(rec.rewardState==='settled','computer match '+rec.rewardState);ok(stuck()===0,'healed players not cleared (computer match)');
 const res=rows(`select results->'players' p from endzone_private.endzone_cpu_matches where match_id='${id}'`)[0].p;
 checkGrowth(grown,snap.home.filter((p:any)=>!p.contractId).map((p:any)=>({u:H,s:p.slot,xp:res.find((x:any)=>x.id===p.id).xp})));
 cpu.push({plays:rec.session.football.playNumber,out:rows(`select count(*) n from (select health from public.endzone_roster_players where user_id='${H}' union all select health from endzone_private.endzone_cpu_players where team_id='${T}') h where health->'injury'<>'null'::jsonb and not (health->'injury'->>'cleared')::boolean and health->'injury'->>'severity'<>'minor'`)[0].n});
}
console.log(JSON.stringify({db:DB,checks,bench,boosted,rookies,ratingUps,bad,summary,cpu}));
if(bad.length||summary.length<+N||cpu.length<+C)process.exit(1);
