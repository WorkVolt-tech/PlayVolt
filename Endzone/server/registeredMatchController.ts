import {matchReport} from '../shared/boxScore';
import {isDefensePackage,isOffenseFormation,packageAllowed,type DefensePackage,type OffenseFormation} from '../shared/simulation';
import {playPackage,playFormation,chosenFormation} from '../shared/specialTeams';
// Private registered match coordinator. A trusted match-acceptance service must obtain
// the locked roster from the DB; never accept a roster, seed or reward payload from a client.
// CareerStore.transaction must be durable/serializable (one Durable Object per match).
import {verifiedAccount,type AccountEnv} from './accountAuth';
import {createRegisteredCareerSession,type LockedMatchRoster} from './registeredCareerRoster';
import {advanceCareerSession,rosterShortage,type CareerSession,type CareerReceipt} from './careerSession';
import type {CareerStore,CareerTransaction} from './careerSessionStore';
import {registeredSettlementPayload} from './registeredSettlement';
import {opponent,type Team} from '../shared/football';
import {availableAttacks,type Attack} from '../shared/specialTeams';
import {isDefense,availableDefenses,type Defense} from '../shared/simulation';
import {intervene,changeBench,baselineLeadership,type InterventionCommand,type BenchCommand} from '../shared/coachDiscipline';
import {isBenched,chooseCareerLineup} from '../shared/careerScrimmage';
import {chooseCoachAttack,chooseCoachDefense} from '../shared/coachPlayAI';
import {playable} from '../shared/athleteHealth';
export type DisciplineCommand=InterventionCommand|BenchCommand;
export type AthleteResponse='acknowledge'|'accept-feedback'|'request-discussion';
export type AthleteResponseCommand={noticeId:string;response:AthleteResponse};
export type DiscussionCommand={noticeId:string;requestId:string;message:'explain-decision'|'offer-support'|'agree-improvement'|'explain-perspective'|'ask-clarification'|'accept-plan'|'resolve'};
export type DiscussionEntry=DiscussionCommand&{author:'coach'|'athlete';at:number};
type Discussion={noticeId:string;athleteId:string;entries:DiscussionEntry[];resolved:boolean};
const coachMessages=['explain-decision','offer-support','agree-improvement','resolve'];
const athleteMessages=['explain-perspective','ask-clarification','accept-plan','resolve'];
function discussionView(r:MatchRecord,noticeId:string,athleteId:string){
 const d=r.discussions?.find(x=>x.noticeId===noticeId&&x.athleteId===athleteId);
 return {entries:d?.entries??[],resolved:d?.resolved??false,available:r.session.football.phase==='finished'&&r.rewardState!=='aborted'};
}
type AthleteReply={noticeId:string;athleteId:string;response:AthleteResponse};
function athleteNotices(r:MatchRecord,user:string){
 const owned=[...r.snapshot.home,...r.snapshot.away].filter(p=>p.athleteUser===user&&p.contractId!==null);
 if(!owned.length)throw Error('MATCH_REQUIRED');
 return owned.flatMap(p=>{
  const career=r.session.career;
  const notes=[
   ...(career.interventions??[]).filter(x=>x.athleteId===p.id).map(x=>({id:'intervention:'+x.team+':'+x.requestId,action:x.action,play:x.afterPlay,duration:null})),
   ...(career.benchActions??[]).filter(x=>x.athleteId===p.id).map(x=>({id:'bench:'+x.team+':'+x.requestId,action:x.action,play:x.afterPlay,duration:x.duration??null}))
  ];
  return notes.map(n=>({...n,athleteSlot:p.athleteSlot,position:p.position,response:r.athleteReplies?.find(x=>x.noticeId===n.id&&x.athleteId===p.id)?.response??null,discussion:discussionView(r,n.id,p.id)}));
 }).sort((a,b)=>b.play-a.play||a.id.localeCompare(b.id));
}
export type CoachChoice={round:number;requestId:string;choice:Attack|Defense;/** Step 102: defense only, downs from scrimmage. */defensePackage?:DefensePackage;/** Step 115: offense only, downs from scrimmage. */offenseFormation?:OffenseFormation;/** Step 117: offense only; false turns QB audibles off for this call. */audibles?:boolean;/** Step 125: the coach left this call to his coach AI. */auto?:true};
/** Step 125: what a coach sends; 'auto' asks the server's coach AI to make his call now. */
export type CoachCommand=Omit<CoachChoice,'choice'|'auto'>&{choice:CoachChoice['choice']|'auto'};
type Choices=Partial<Record<Team,CoachChoice>>;
export const CAREER_CHOICE_MS=45000;
/**
 * Owner request 2026-12-23: plays are smart autoplay whether the coaches are online or offline; a coach following the
 * game can call his own. A coach counts as following while his client has read the match in the last FOLLOW_WINDOW_MS.
 * With nobody following, the AI's calls go in after AUTOPLAY_MS instead of the full CAREER_CHOICE_MS; a coach who starts
 * following mid-countdown gets at least FOLLOW_GRACE_MS to make his call.
 */
/** Step 109: a computer-vs-computer game nobody plays in runs a play a second (about 3 minutes a game). */
export const CPU_ONLY_MS=1000;
export const FOLLOW_WINDOW_MS=15000,AUTOPLAY_MS=4000,FOLLOW_GRACE_MS=20000,FOLLOW_REFRESH_MS=5000;
type RoundJournal={round:number;choices:Choices;receipt:CareerReceipt};
type MatchRecord={version:1;snapshot:LockedMatchRoster;session:CareerSession;pending:Choices;following?:Partial<Record<Team,number>>;athleteReplies?:AthleteReply[];discussions?:Discussion[];deadline?:number;rewardState:'in-progress'|'awaiting-settlement'|'settled'|'overtime-pending'|'roster-review'|'aborting'|'aborted'};
const key='endzone_registered_match';
const journalKey=(round:number)=>'endzone_registered_round:'+round;
const requestKey=(side:Team,id:string)=>'endzone_registered_request:'+side+':'+id;
const packageOf=(c?:CoachChoice)=>c?.defensePackage?{defensePackage:c.defensePackage}:{};
const formationOf=(c?:CoachChoice)=>({...(c?.offenseFormation?{offenseFormation:c.offenseFormation}:{}),...(c?.audibles===false?{audibles:false}:{})});
/** The coach AI's calls for this round (deadline fill-in and the computer team's side). */
function aiCalls(s:CareerSession,round:number,attacks:Attack[]){
 const lineup=chooseCareerLineup(s.football,s.career.rosters,undefined,s.career.support);
 const ratings=(id:string)=>lineup.find(p=>p.slot===id)?.ratings;
 const kicker=chooseCareerLineup(s.football,s.career.rosters,'field-goal',s.career.support).find(p=>p.slot==='O1')?.ratings;
 const aiSeed=(Math.imul(round,0x9e3779b9)^s.football.ball*100^s.football.seconds)>>>0;
 const attack=chooseCoachAttack(s.football,aiSeed,{qb:ratings('O1'),rb:ratings('O2'),receiver:ratings('O8'),kicker},attacks);
 const defense=chooseCoachDefense(s.football,aiSeed^0x444546,{coverage:ratings('D8')?.skill,tackling:ratings('D5')?.skill});
 return {attack,defense};
}
const same=(a:CoachChoice,b:CoachCommand)=>a.round===b.round&&a.requestId===b.requestId&&(a.auto?'auto':a.choice)===b.choice&&a.defensePackage===b.defensePackage&&a.offenseFormation===b.offenseFormation&&(a.audibles===false)===(b.audibles===false);
export type RegisteredSettlementWriter=(payload:ReturnType<typeof registeredSettlementPayload>)=>Promise<boolean>;
async function load(tx:CareerTransaction,matchId:string){
 const r=await tx.get<MatchRecord>(key);
 if(!r||r.version!==1||r.session.id!==matchId)throw Error('MATCH_REQUIRED');
 return r;
}
function sideFor(r:MatchRecord,user:string):Team{
 if(r.snapshot.cpu==='both')throw Error('MATCH_REQUIRED'); // nobody plays in a computer-vs-computer game
 if(user===r.snapshot.homeUser)return 'home';
 if(user===r.snapshot.awayUser&&r.snapshot.cpu!=='away')return 'away';
 throw Error('MATCH_REQUIRED');
}
function view(r:MatchRecord,side:Team){
 const s=r.session,round=s.football.playNumber+1;
 // Return only the caller's pending choice. Neither seeds nor private roster bindings leave the service.
 return {matchId:s.id,team:side,football:structuredClone(s.football),round,rewardState:r.rewardState,deadline:r.deadline??null,sponsors:structuredClone(r.snapshot.sponsors??{}),/** Step 128: a computer opponent's team colour. */opponentColor:side==='home'?r.snapshot.cpuTeam?.color??null:null,
 ownChoice:r.pending[side]?.choice??null,ownPackage:r.pending[side]?.defensePackage??null,ownFormation:r.pending[side]?.offenseFormation??null,ownRequestId:r.pending[side]?.requestId??null,opponentReady:!!r.pending[opponent(side)],
 athleteFeedback:(r.athleteReplies??[]).filter(x=>s.career.rosters[side].some(p=>p.id===x.athleteId)).map(x=>({athleteId:x.athleteId,noticeId:x.noticeId,response:x.response,discussion:discussionView(r,x.noticeId,x.athleteId)})),
 leadership:r.snapshot.leadership?.[side]?.attributes.leadership??50,
 disciplineOpen:r.rewardState==='in-progress'&&s.football.phase==='scrimmage'&&s.football.seconds>0&&!r.pending[side],
 roster:s.career.rosters[side].map(p=>({id:p.id,position:p.position,depth:p.depth,frustration:p.behavior?.frustration??p.ratings.frustration??0,morale:p.behavior?.morale??70,trust:p.behavior?.trust??60,flags:p.behavior?.flags??0,personalFlags:p.behavior?.personalFlags??0,recent:(p.behavior?.recent??[]).map(({code,play,intent})=>({code,play,intent})),benched:isBenched(p,s.football),disqualified:!!p.disqualified,healthy:playable(p.health),fatigue:Math.round(p.health.fatigue),resting:!!p.resting,snaps:p.snaps??0})),
 /** Step 133: the box score, once the match is over. */report:s.box&&s.football.phase==='finished'?matchReport(s.box,s.career.rosters,s.football.score.home===s.football.score.away?null:s.football.score.home>s.football.score.away?'home':'away'):null,
 available:r.rewardState==='in-progress'?(side===s.football.possession?availableAttacks(s.football):availableDefenses(s.football)):[],
 last:s.last?{round:s.last.intent.round,before:s.last.before,after:s.last.after,defensePackage:playPackage(s.last.before,s.last.intent.attack,s.last.intent.defensePackage,chosenFormation(s.last.before,s.last.intent.offenseFormation)),offenseFormation:playFormation(s.last.before,s.last.intent.attack,chosenFormation(s.last.before,s.last.intent.offenseFormation)),disqualifications:(s.last.replay.disqualifications??[]).map(d=>({team:d.team,slot:s.last!.replay.lineup.find(p=>p.athleteId===d.athleteId)?.slot??'',reason:d.reason})),replay:{frames:s.last.replay.frames,events:s.last.replay.events,result:s.last.replay.result,endReason:s.last.replay.endReason,...(s.last.replay.motion?{motion:s.last.replay.motion}:{})}}:null};
}
export class RegisteredMatchController {
 constructor(private readonly store:CareerStore,private readonly env:AccountEnv,private readonly fetcher:typeof fetch=fetch,private readonly now:()=>number=Date.now){}
 private async authenticate(jwt:string){const u=await verifiedAccount(jwt,this.env,this.fetcher);if(!u)throw Error('ACCOUNT_REQUIRED');return u;}
 // Trusted initialization only. The caller must verify both coaches accepted the match
 // and retrieve the authoritative locked snapshot. No user-facing route for this method.
 async initialize(snapshot:LockedMatchRoster):Promise<void>{
  await this.store.transaction(async tx=>{
   const old=await tx.get<MatchRecord>(key);
   if(old){
    if(old.version!==1||old.session.id!==snapshot.matchId||old.snapshot.homeUser!==snapshot.homeUser||old.snapshot.awayUser!==snapshot.awayUser)throw Error('MATCH_CONFLICT');
    return; // preserve original seed, locked snapshot and any existing plays
   }
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];
   const {session}=createRegisteredCareerSession(snapshot,seed);
   await tx.put<MatchRecord>(key,{version:1,snapshot:structuredClone(snapshot),session,pending:{},deadline:this.now()+(snapshot.cpu==='both'?CPU_ONLY_MS:CAREER_CHOICE_MS),rewardState:rosterShortage(session.career.rosters).length?'roster-review':'in-progress'});
  });
 }
 /** Full window while a coach is following, the short autoplay window when nobody is. */
 private nextDeadline(r:MatchRecord,now:number){
  if(r.snapshot.cpu==='both')return now+CPU_ONLY_MS;
  const following=Object.values(r.following??{}).some(t=>t!==undefined&&now-t<FOLLOW_WINDOW_MS);
  return now+(following?CAREER_CHOICE_MS:AUTOPLAY_MS);
 }
 /** The coach's client read the match: he is following. Writes at most every FOLLOW_REFRESH_MS per side. */
 async follow(jwt:string,matchId:string){
  const user=await this.authenticate(jwt);
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId),side=sideFor(r,user),now=this.now(),prior=r.following?.[side];
   if(prior!==undefined&&now-prior<FOLLOW_REFRESH_MS)return false;
   const arriving=prior===undefined||now-prior>=FOLLOW_WINDOW_MS;
   const deadline=arriving&&r.rewardState==='in-progress'&&r.deadline!==undefined&&!r.pending[side]?Math.max(r.deadline,now+FOLLOW_GRACE_MS):r.deadline;
   await tx.put<MatchRecord>(key,{...r,following:{...r.following,[side]:now},deadline});return true;
  });
 }
 async read(jwt:string,matchId:string){
  const user=await this.authenticate(jwt);
  return this.store.transaction(async tx=>{const r=await load(tx,matchId);return view(r,sideFor(r,user));});
 }
 async athleteInbox(jwt:string,matchId:string){
  const user=await this.authenticate(jwt);
  return this.store.transaction(async tx=>({matchId,notices:athleteNotices(await load(tx,matchId),user)}));
 }
 async athleteRespond(jwt:string,matchId:string,command:AthleteResponseCommand){
  const user=await this.authenticate(jwt);
  if(!command||typeof command.noticeId!=='string'||command.noticeId.length>160||!['acknowledge','accept-feedback','request-discussion'].includes(command.response))throw Error('INVALID_ATHLETE_RESPONSE');
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId),notices=athleteNotices(r,user),notice=notices.find(n=>n.id===command.noticeId);
   if(!notice)throw Error('NOTICE_NOT_FOUND');
   if(notice.response!==null){
    if(notice.response!==command.response)throw Error('RESPONSE_ALREADY_RECORDED');
    return {matchId,notices};
   }
   const binding=[...r.snapshot.home,...r.snapshot.away].find(p=>p.athleteUser===user&&p.athleteSlot===notice.athleteSlot&&p.contractId!==null)!;
   const next={...r,athleteReplies:[...(r.athleteReplies??[]),{noticeId:command.noticeId,athleteId:binding.id,response:command.response}]};
   await tx.put(key,next);
   return {matchId,notices:athleteNotices(next,user)};
  });
 }
 async discuss(jwt:string,matchId:string,cmd:DiscussionCommand){
  const user=await this.authenticate(jwt);
  if(!cmd||typeof cmd.noticeId!=='string'||cmd.noticeId.length>160||typeof cmd.requestId!=='string'||!/^[A-Za-z0-9_-]{8,96}$/.test(cmd.requestId)||typeof cmd.message!=='string')throw Error('INVALID_DISCUSSION');
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId);
   const reply=r.athleteReplies?.find(x=>x.noticeId===cmd.noticeId&&x.response==='request-discussion');
   const p=reply&&[...r.snapshot.home,...r.snapshot.away].find(x=>x.id===reply.athleteId&&x.contractId!==null);
   if(!reply||!p)throw Error('NOTICE_NOT_FOUND');
   const author=user===p.athleteUser?'athlete':user===p.rosterUser?'coach':null;
   if(!author)throw Error('NOTICE_NOT_FOUND');
   if(!(author==='coach'?coachMessages:athleteMessages).includes(cmd.message))throw Error('INVALID_DISCUSSION');
   const previous=r.discussions?.find(x=>x.noticeId===cmd.noticeId&&x.athleteId===p.id);
   const d:Discussion=previous??{noticeId:cmd.noticeId,athleteId:p.id,entries:[],resolved:false};
   const prior=d.entries.find(e=>e.requestId===cmd.requestId&&e.author===author);
   if(prior){if(prior.message!==cmd.message)throw Error('DISCUSSION_CONFLICT');return discussionView(r,cmd.noticeId,p.id);}
   if(r.session.football.phase!=='finished'||r.rewardState==='aborted')throw Error('DISCUSSION_NOT_READY');
   if(d.resolved||d.entries.length>=24)throw Error('DISCUSSION_CLOSED');
   if(d.entries.at(-1)?.author===author)throw Error('DISCUSSION_WAITING');
   if(cmd.message==='resolve'&&(!d.entries.some(e=>e.author==='coach')||!d.entries.some(e=>e.author==='athlete')))throw Error('DISCUSSION_WAITING');
   const resolved=cmd.message==='resolve'&&d.entries.at(-1)?.message==='resolve';
   const nextDiscussion:Discussion={...d,resolved,entries:[...d.entries,{noticeId:cmd.noticeId,requestId:cmd.requestId,message:cmd.message,author,at:this.now()}]};
   const next={...r,discussions:[...(r.discussions??[]).filter(x=>x!==previous),nextDiscussion]};
   await tx.put(key,next);return discussionView(next,cmd.noticeId,p.id);
  });
 }
 async discipline(jwt:string,matchId:string,command:DisciplineCommand){
  const user=await this.authenticate(jwt);
  if(!command||typeof command.requestId!=='string'||typeof command.athleteId!=='string'||!Number.isSafeInteger(command.afterPlay)||!['bench','reinstate','calm-down','encourage','warn','reprimand'].includes(command.action))throw Error('INVALID_DISCIPLINE');
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId),side=sideFor(r,user),s=r.session;
   const bench=command.action==='bench'||command.action==='reinstate';
   const prior=(bench?s.career.benchActions:s.career.interventions)?.find(x=>x.team===side&&x.requestId===command.requestId);
   if(!prior&&(r.rewardState!=='in-progress'||r.pending[side]||this.now()>=(r.deadline??Infinity)))throw Error('DISCIPLINE_WINDOW_CLOSED');
   // Match-start snapshot is authoritative; old saved matches use the baseline.
   const coach=r.snapshot.leadership?.[side]??baselineLeadership();
   const result=bench?changeBench(s.career,s.football,side,command as BenchCommand,coach):intervene(s.career,s.football,side,coach,command as InterventionCommand);
   if(result.duplicate)return {...view(r,side),duplicate:true};
   const next={...r,session:{...s,career:result.state}};
   await tx.put(key,next);
   return {...view(next,side),duplicate:false};
  });
 }
 async choose(jwt:string,matchId:string,input:CoachCommand){
  let command=input as CoachChoice;
  const user=await this.authenticate(jwt);
  if(!command||!Number.isSafeInteger(command.round)||command.round<1||typeof command.requestId!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(command.requestId)||typeof command.choice!=='string'||command.defensePackage!==undefined&&!isDefensePackage(command.defensePackage)||command.offenseFormation!==undefined&&!isOffenseFormation(command.offenseFormation)||command.audibles!==undefined&&typeof command.audibles!=='boolean')throw Error('INVALID_CHOICE');
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId),side=sideFor(r,user),s=r.session;
   const previous=await tx.get<CoachChoice>(requestKey(side,command.requestId));
   if(previous){
    if(!same(previous,input))throw Error('REQUEST_CONFLICT');
    return {...view(r,side),duplicate:true};
   }
   if(r.rewardState!=='in-progress'||command.round!==s.football.playNumber+1)throw Error('STALE_OR_CLOSED_ROUND');
   if(this.now()>=(r.deadline??Infinity))throw Error('SELECTION_CLOSED');
   if(r.pending[side])throw Error('CHOICE_ALREADY_LOCKED');
   const offense=s.football.possession;
   if(input.choice==='auto'){const ai=aiCalls(s,command.round,availableAttacks(s.football));command={...command,choice:side===offense?ai.attack:ai.defense,auto:true};}
   if(side===offense?!availableAttacks(s.football).includes(command.choice as Attack):(!isDefense(command.choice)||!availableDefenses(s.football).includes(command.choice)))throw Error('INVALID_CHOICE');
   if(command.defensePackage!==undefined&&(side===offense||!packageAllowed(s.football)))throw Error('INVALID_PACKAGE');
   if(command.offenseFormation!==undefined&&(side!==offense||!packageAllowed(s.football)))throw Error('INVALID_FORMATION');
   if(command.audibles!==undefined&&side!==offense)throw Error('INVALID_AUDIBLES');
   const pending={...r.pending,[side]:{round:command.round,requestId:command.requestId,choice:command.choice,...(command.defensePackage?{defensePackage:command.defensePackage}:{}),...(command.offenseFormation?{offenseFormation:command.offenseFormation}:{}),...(command.audibles===false?{audibles:false}:{}),...(command.auto?{auto:true as const}:{})}};
   await tx.put(requestKey(side,command.requestId),pending[side]!);
   // Step 108: against a computer team, its coach AI calls at once (no waiting out the play clock).
   const cpu=r.snapshot.cpu==='away'?'away' as const:undefined;
   if(cpu&&cpu!==side&&!pending[cpu]){const ai=aiCalls(s,command.round,availableAttacks(s.football));pending[cpu]={round:command.round,requestId:'ai-'+cpu+'-'+command.round,choice:cpu===offense?ai.attack:ai.defense};}
   if(!pending.home||!pending.away){
    const next={...r,pending};await tx.put(key,next);return {...view(next,side),duplicate:false};
   }
   const result=advanceCareerSession(s,{round:command.round,requestId:'round-'+command.round,attack:pending[offense]!.choice as Attack,defense:pending[opponent(offense)]!.choice as Defense,...packageOf(pending[opponent(offense)]),...formationOf(pending[offense])});
   if(result.duplicate)throw Error('UNEXPECTED_DUPLICATE_ROUND');
   const phase=result.session.football.phase;
   const next:MatchRecord={...r,session:result.session,pending:{},deadline:this.nextDeadline(r,this.now()),rewardState:phase==='finished'?'awaiting-settlement':phase==='overtime-pending'?'overtime-pending':rosterShortage(result.session.career.rosters).length?'roster-review':'in-progress'};
   // Round choices, authoritative replay, health, participation and session head commit together.
   await tx.put<RoundJournal>(journalKey(command.round),{round:command.round,choices:pending,receipt:result.receipt});
   await tx.put(key,next);
   return {...view(next,side),duplicate:false};
  });
 }
 // Private scheduler projection; no identities or roster data needed by alarm.
 async scheduledMatch(){
  return this.store.transaction(async tx=>{
   const r=await tx.get<MatchRecord>(key);
   return r?{id:r.session.id,deadline:r.deadline??null,rewardState:r.rewardState,plays:r.session.football.playNumber}:null;
  });
 }
 // Trusted clock only. Preserve submitted choices and fill missing sides with legal AI calls.
 async advanceExpired(matchId:string):Promise<boolean>{
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId),s=r.session;
   if(r.rewardState!=='in-progress')return false;
   const now=this.now();
   if(r.deadline===undefined){await tx.put(key,{...r,deadline:now+CAREER_CHOICE_MS});return false;}
   if(now<r.deadline)return false;
   const round=s.football.playNumber+1,offense=s.football.possession;
   const attacks=availableAttacks(s.football);
   if(!attacks.length)return false;
   const {attack,defense}=aiCalls(s,round,attacks);
   const pending={...r.pending};
   for(const side of ['home','away'] as const)if(!pending[side])pending[side]={round,requestId:'ai-'+side+'-'+round,choice:side===offense?attack:defense};
   const result=advanceCareerSession(s,{round,requestId:'round-'+round,attack:pending[offense]!.choice as Attack,defense:pending[opponent(offense)]!.choice as Defense,...packageOf(pending[opponent(offense)]),...formationOf(pending[offense])});
   const phase=result.session.football.phase;
   const next:MatchRecord={...r,session:result.session,pending:{},deadline:this.nextDeadline(r,now),rewardState:phase==='finished'?'awaiting-settlement':phase==='overtime-pending'?'overtime-pending':rosterShortage(result.session.career.rosters).length?'roster-review':'in-progress'};
   await tx.put<RoundJournal>(journalKey(round),{round,choices:pending,receipt:result.receipt});
   await tx.put(key,next);return true;
  });
 }
 // Binding-only recovery: freeze the durable record before invoking any database abort.
 // Only zero-play medical suspensions qualify; never discard played health or rewards.
 async abortUnplayed(matchId:string,write:(id:string)=>Promise<boolean>):Promise<boolean>{
  const pending=await this.store.transaction(async tx=>{
   const r=await load(tx,matchId);
   if(r.rewardState==='aborted')return false;
   if(!['roster-review','aborting'].includes(r.rewardState)||r.session.football.playNumber!==0||r.session.career.lastPlay!==0||r.session.last||r.session.participation.length||Object.keys(r.pending).length||!rosterShortage(r.session.career.rosters).length)throw Error('ABORT_NOT_ALLOWED');
   await tx.put<MatchRecord>(key,{...r,rewardState:'aborting'});return true;
  });
  if(!pending)return false;
  const result=await write(matchId);
  if(typeof result!=='boolean')throw Error('ABORT_UNCONFIRMED');
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId);
   if(r.rewardState==='aborted')return false;
   if(r.rewardState!=='aborting'||r.session.football.playNumber!==0)throw Error('ABORT_CONFLICT');
   await tx.put<MatchRecord>(key,{...r,rewardState:'aborted'});return true;
  });
 }
 // Internal only. SQL writer must call the private idempotent settlement transaction.
 // Do NOT do a network call inside a retriable storage transaction. A lost response is
 // retried with the exact same durable payload; DB false means exact prior settlement.
 async settle(matchId:string,write:RegisteredSettlementWriter):Promise<boolean>{
  const payload=await this.store.transaction(async tx=>{
   const r=await load(tx,matchId);
   if(r.rewardState==='settled')return null;
   if(r.rewardState!=='awaiting-settlement'||r.session.football.phase!=='finished')throw Error('MATCH_NOT_FINISHED');
   const last=await tx.get<RoundJournal>(journalKey(r.session.football.playNumber));
   if(!last||last.round!==r.session.football.playNumber||JSON.stringify(last.receipt)!==JSON.stringify(r.session.last)||!last.choices.home||!last.choices.away)throw Error('MISSING_PLAY_JOURNAL');
   return registeredSettlementPayload(r.snapshot,r.session);
  });
  if(!payload)return false;
  const result=await write(payload);
  if(typeof result!=='boolean')throw Error('SETTLEMENT_UNCONFIRMED');
  return this.store.transaction(async tx=>{
   const r=await load(tx,matchId);
   if(r.rewardState==='settled')return false;
   if(r.rewardState!=='awaiting-settlement'||JSON.stringify(registeredSettlementPayload(r.snapshot,r.session))!==JSON.stringify(payload))throw Error('SETTLEMENT_CONFLICT');
   await tx.put<MatchRecord>(key,{...r,rewardState:'settled'});
   return true;
  });
 }
}
