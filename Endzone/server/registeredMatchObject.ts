// Dedicated SQLite-backed Durable Object. Only the gateway exposes coach state/choice.
// Initialization is binding-only and requires a trusted, accepted DB roster snapshot.
// No public initialization or settlement endpoint; no live DB credentials here.
import {RegisteredMatchController,type CoachChoice,type DisciplineCommand,type AthleteResponseCommand,type DiscussionCommand} from './registeredMatchController';
import type {CareerStore,CareerTransaction} from './careerSessionStore';
import type {LockedMatchRoster} from './registeredCareerRoster';
import {verifiedAccount,type AccountEnv} from './accountAuth';
import {CareerDbClient,type CareerDbBinding} from './careerDbClient';
export interface RegisteredStorage {
 transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>):Promise<T>;
 setAlarm?(time:number):Promise<void>;
}
export interface RegisteredContext {storage:RegisteredStorage}
export interface RegisteredEnv extends AccountEnv{ENDZONE_CAREER_ENABLED?:string;ENDZONE_CAREER_DB?:CareerDbBinding}
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status:number)=>reply({error},status);
const codes:Record<string,number>={INVALID_DISCUSSION:400,DISCUSSION_CONFLICT:409,DISCUSSION_NOT_READY:409,DISCUSSION_CLOSED:409,DISCUSSION_WAITING:409,INVALID_ATHLETE_RESPONSE:400,NOTICE_NOT_FOUND:404,RESPONSE_ALREADY_RECORDED:409,INVALID_DISCIPLINE:400,INVALID_INTERVENTION:400,INVALID_BENCH_COMMAND:400,DISCIPLINE_WINDOW_CLOSED:409,INTERVENTION_WINDOW_CLOSED:409,BENCH_WINDOW_CLOSED:409,ATHLETE_NOT_OWNED:403,ATHLETE_DISQUALIFIED:409,INTERVENTION_COOLDOWN:409,INTERVENTION_LIMIT:409,NO_RECENT_MISCONDUCT:409,INTERVENTION_ID_CONFLICT:409,BENCH_ID_CONFLICT:409,BENCH_ACTION_LIMIT:409,ALREADY_BENCHED:409,ATHLETE_UNAVAILABLE:409,NO_ELIGIBLE_REPLACEMENT:409,NOT_BENCHED:409,ACCOUNT_REQUIRED:401,MATCH_REQUIRED:404,INVALID_CHOICE:400,STALE_OR_CLOSED_ROUND:409,CHOICE_ALREADY_LOCKED:409,REQUEST_CONFLICT:409,MATCH_CONFLICT:409,INVALID_LOCKED_MATCH:400,INVALID_ROSTER:409,INVALID_ROSTER_PLAYER:409,INVALID_AI_BINDING:409,INVALID_ATHLETE_BINDING:409,DUPLICATE_ATHLETE:409,INVALID_ATTRIBUTES:409,MATCH_NOT_ACCEPTED:409,INVITATION_CLOSED:409,MATCH_CLOSED:409,ROSTER_LOCKED:409,MATCH_ALREADY_ACCEPTED:409,MATCH_NOT_PREPARED:409,BRIDGE_DISABLED:503,BRIDGE_UNAVAILABLE:503,MATCH_NOT_INITIALIZED:409};
export class EndzoneRegisteredMatch {
 private controller:RegisteredMatchController;
 constructor(private readonly ctx:RegisteredContext,private readonly env:RegisteredEnv,private readonly fetcher:typeof fetch=fetch){
  const store:CareerStore={transaction:fn=>ctx.storage.transaction(fn)};
  this.controller=new RegisteredMatchController(store,env,fetcher);
 }
 private async schedule(){
  const s=await this.controller.scheduledMatch();
  if(!s||!this.ctx.storage.setAlarm)return;
  if(!await this.ctx.storage.transaction(tx=>tx.get<boolean>('endzone_registered_acknowledged')))return;
  if(s.rewardState==='in-progress')await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,s.deadline??Date.now()+1000));
  else if(s.rewardState==='awaiting-settlement'||s.rewardState==='aborting'||s.rewardState==='roster-review'&&s.plays===0)await this.ctx.storage.setAlarm(Date.now()+30000);
 }
 /** prepare → initialize → acknowledge → alarm. Idempotent; false if already running. */
 private async begin(db:CareerDbClient,id:string,coach:string):Promise<boolean>{
  if(await this.ctx.storage.transaction(tx=>tx.get<boolean>('endzone_registered_acknowledged'))){await this.schedule();return false;}
  const snapshot=await db.prepare(id,coach);
  await this.controller.initialize(snapshot);
  await db.acknowledge(id,coach);
  await this.ctx.storage.setAlarm?.(Date.now()+1000);
  await this.ctx.storage.transaction(tx=>tx.put('endzone_registered_acknowledged',true));
  await this.schedule();
  return true;
 }
 async alarm(){
  if(this.env.ENDZONE_CAREER_ENABLED!=='true'||!this.env.ENDZONE_CAREER_DB)return;
  if(!await this.ctx.storage.transaction(tx=>tx.get<boolean>('endzone_registered_acknowledged')))return;
  const s=await this.controller.scheduledMatch();
  if(!s)return;
  const db=new CareerDbClient(this.env.ENDZONE_CAREER_DB);
  // Arm a retry before doing work so a failed DB call or interrupted event cannot strand the match.
  if(!this.ctx.storage.setAlarm)return;
  if(!['in-progress','awaiting-settlement','aborting'].includes(s.rewardState)&&!(s.rewardState==='roster-review'&&s.plays===0))return;
  await this.ctx.storage.setAlarm(Date.now()+30000);
  if(s.rewardState==='in-progress')await this.controller.advanceExpired(s.id);
  const next=await this.controller.scheduledMatch();
  if(next?.rewardState==='awaiting-settlement')await this.controller.settle(s.id,db.settle);
  else if(next&&['roster-review','aborting'].includes(next.rewardState)&&next.plays===0)await this.controller.abortUnplayed(s.id,db.abortUnplayed);
  await this.schedule();
 }
 async fetch(req:Request):Promise<Response>{
  if(this.env.ENDZONE_CAREER_ENABLED!=='true')return fail('CAREER_DISABLED',503);
  const url=new URL(req.url),route=/^\/([a-f0-9-]{36})\/(state|choose|discipline|athlete-inbox|athlete-response|discussion|initialize|start|run)$/.exec(url.pathname);
  if(url.hostname!=='endzone.internal'||!route||!uuid.test(route[1]))return fail('NOT_FOUND',404);
  const [,id,action]=route;
  if(req.method!==((action==='state'||action==='athlete-inbox')?'GET':'POST'))return fail('METHOD_NOT_ALLOWED',405);
  try{
   if(action==='initialize'){
    // This route is not forwarded from the public worker. Only trusted services with
    // the namespace binding may call it after both coaches have accepted and DB locks exist.
    const snapshot=await req.json() as LockedMatchRoster;
    if(!snapshot||snapshot.matchId!==id||snapshot.status!=='locked')return fail('INVALID_LOCKED_MATCH',400);
    await this.controller.initialize(snapshot);
    return reply({initialized:true});
   }
   if(action==='run'){
    // Background league runner only (never forwarded by the public gateway): kicks off an
    // overdue league fixture nobody started. The DB bridge returned the coach ID it may be
    // prepared under; both sides are then AI-coached by the alarm until a coach joins.
    const db=this.env.ENDZONE_CAREER_DB?new CareerDbClient(this.env.ENDZONE_CAREER_DB):null;
    if(!db)return fail('BRIDGE_DISABLED',503);
    let coach:unknown;try{coach=(await req.json() as {coach?:unknown}).coach;}catch{return fail('INVALID_LOCKED_MATCH',400);}
    if(typeof coach!=='string'||!uuid.test(coach))return fail('INVALID_LOCKED_MATCH',400);
    const started=await this.begin(db,id,coach);
    return reply({started});
   }
   const bearer=req.headers.get('Authorization')??'';
   if(!/^Bearer [-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(bearer)||bearer.length>8200)return fail('ACCOUNT_REQUIRED',401);
   const jwt=bearer.slice(7),db=this.env.ENDZONE_CAREER_DB?new CareerDbClient(this.env.ENDZONE_CAREER_DB):null;
   const acknowledged=()=>this.ctx.storage.transaction(tx=>tx.get<boolean>('endzone_registered_acknowledged'));
   if(action==='start'){
    if(!db)return fail('BRIDGE_DISABLED',503);
    const coach=await verifiedAccount(jwt,this.env,this.fetcher);if(!coach)return fail('ACCOUNT_REQUIRED',401);
    await this.begin(db,id,coach);
    return reply({state:await this.controller.read(jwt,id)});
   }
   if(db&&!(await acknowledged()))return fail('MATCH_NOT_INITIALIZED',409);
   // A successful terminal play is never rolled back by a network failure. Any later
   // authenticated state/choice retry can safely reconcile the same DB receipt.
   const reconcile=async (state:Awaited<ReturnType<RegisteredMatchController['read']>>)=>{
    if(db&&['roster-review','aborting'].includes(state.rewardState)&&state.football.playNumber===0){
     try{await this.controller.abortUnplayed(id,db.abortUnplayed);return await this.controller.read(jwt,id);}catch{return state;}
    }
    if(db&&state.rewardState==='awaiting-settlement'){
     try{await this.controller.settle(id,db.settle);return await this.controller.read(jwt,id);}catch{return state;}
    }
    return state;
   };
   if(action==='state'){
    await this.controller.read(jwt,id); // authorize before advancing server time
    await this.controller.follow(jwt,id); // a coach reading the match is following it (full play-call window)
    await this.controller.advanceExpired(id);
    const state=await reconcile(await this.controller.read(jwt,id));await this.schedule();return reply({state});
   }
   if(action==='athlete-inbox')return reply(await this.controller.athleteInbox(jwt,id));
   if(action==='discussion'){
    let command:DiscussionCommand;
    try{command=await req.json() as DiscussionCommand;}catch{return fail('INVALID_DISCUSSION',400);}
    return reply({discussion:await this.controller.discuss(jwt,id,command)});
   }
   if(action==='athlete-response'){
    let command:AthleteResponseCommand;
    try{command=await req.json() as AthleteResponseCommand;}catch{return fail('INVALID_ATHLETE_RESPONSE',400);}
    return reply(await this.controller.athleteRespond(jwt,id,command));
   }
   if(action==='discipline'){
    let command:DisciplineCommand;
    try{command=await req.json() as DisciplineCommand;}catch{return fail('INVALID_DISCIPLINE',400);}
    await this.controller.read(jwt,id);
    await this.controller.advanceExpired(id);
    const state=await this.controller.discipline(jwt,id,command);
    await this.schedule();return reply({state});
   }
   let command:CoachChoice;
   try{command=await req.json() as CoachChoice;}catch{return fail('INVALID_CHOICE',400);}
   await this.controller.read(jwt,id);
   await this.controller.advanceExpired(id);
   const state=await this.controller.choose(jwt,id,command);
   const reconciled=await reconcile(state);await this.schedule();return reply({state:{...reconciled,duplicate:state.duplicate}});
  }catch(e){
   const code=e instanceof Error?e.message:'';
   if(Object.hasOwn(codes,code))return fail(code,codes[code]);
   if(code.startsWith('NO_ELIGIBLE_PLAYER:'))return fail('ROSTER_UNAVAILABLE',409);
   return fail('CAREER_UNAVAILABLE',503);
  }
 }
}
