import {beforeEach,describe,it,expect,vi} from 'vitest';
import {RegisteredMatchController} from '../server/registeredMatchController';
import type {CareerStore,CareerTransaction} from '../server/careerSessionStore';
import type {LockedMatchRoster,LockedPlayer} from '../server/registeredCareerRoster';
import {makeStartingRoster} from '../shared/coachRoster';
import {freshHealth} from '../shared/athleteHealth';
class Store implements CareerStore{
 data=new Map<string,unknown>();tail:Promise<unknown>=Promise.resolve();failNext=false;
 transaction<T>(fn:(tx:CareerTransaction)=>Promise<T>):Promise<T>{
  const run=this.tail.then(async()=>{const draft=new Map([...this.data].map(([k,v])=>[k,structuredClone(v)]));
   const result=await fn({get:async<T>(k:string)=>draft.get(k) as T|undefined,put:async<T>(k:string,v:T)=>{draft.set(k,structuredClone(v));}});
   if(this.failNext){this.failNext=false;throw Error('STORAGE_FAILURE');}this.data=draft;return result;});
  this.tail=run.catch(()=>{});return run;
 }
}
const home='10000000-0000-4000-8000-000000000001',away='10000000-0000-4000-8000-000000000002',third='10000000-0000-4000-8000-000000000003',id='10000000-0000-4000-8000-000000000100';
const env={ENDZONE_AUTH_PUBLIC_KEY:'test',ENDZONE_ACCOUNT_KEY:'a'.repeat(64)};
const auth=async(_url:RequestInfo|URL,init?:RequestInit)=>{
 const token=new Headers(init?.headers).get('Authorization'),u=token==='Bearer h.a.a'?home:token==='Bearer a.a.a'?away:third;
 return Response.json({id:u,role:'authenticated',is_anonymous:token==='Bearer g.a.a'});
};
const fixture=():LockedMatchRoster=>{
 const rows=(side:'home'|'away',owner:string):LockedPlayer[]=>makeStartingRoster().map(p=>({id:id+':'+side+':'+p.slot,rosterUser:owner,slot:p.slot,position:p.position,depth:p.depth,rating:p.rating,contractId:null,athleteUser:null,athleteSlot:null,attributes:null,trait:null,progressionRevision:null,health:freshHealth(),healthRevision:0}));
 return {matchId:id,homeUser:home,awayUser:away,status:'locked',home:rows('home',home),away:rows('away',away)};
};
// Step 139: a fixed match seed. With a random one the opening kickoff was now and then returned for a touchdown and the
// tests that need a down from scrimmage next failed.
beforeEach(()=>{vi.restoreAllMocks();const real=crypto.getRandomValues.bind(crypto);vi.spyOn(crypto,'getRandomValues').mockImplementation((a=>a instanceof Uint32Array?a.fill(7):real(a as never)) as typeof crypto.getRandomValues);});
const kick={round:1,requestId:'kick',choice:'kickoff'} as const,def={round:1,requestId:'def',choice:'zone'} as const;
async function setup(){const db=new Store(),controller=new RegisteredMatchController(db,env,auth);await controller.initialize(fixture());return {db,controller};}
describe('registered match coordinator',()=>{
 it('authenticates both coaches, hides locked choices and survives reconnect',async()=>{
  const {db,controller:c}=await setup();
  await expect(c.read('g.a.a',id)).rejects.toThrow('ACCOUNT_REQUIRED');await expect(c.read('x.a.a',id)).rejects.toThrow('MATCH_REQUIRED');
  await expect(c.choose('h.a.a',id,kick)).rejects.toThrow('INVALID_CHOICE');
  const first=await c.choose('a.a.a',id,kick);expect(first.ownChoice).toBe('kickoff');expect(first.football.playNumber).toBe(0);
  const restored=new RegisteredMatchController(db,env,auth),other=await restored.read('h.a.a',id);
  expect(other.ownChoice).toBeNull();expect(other.opponentReady).toBe(true);expect(other.available).toEqual(['zone','man']);
  expect(JSON.stringify(other)).not.toContain(away);expect(other).not.toHaveProperty('seed');
  await restored.initialize(fixture());expect((await restored.read('a.a.a',id)).ownChoice).toBe('kickoff');
  const next=await restored.choose('h.a.a',id,def);expect(next.football.playNumber).toBe(1);expect(next.last?.round).toBe(1);
  expect(next.last?.replay).not.toHaveProperty('seed');expect(next.last?.replay).not.toHaveProperty('lineup');
  expect((await restored.choose('a.a.a',id,kick)).duplicate).toBe(true);
  await expect(restored.choose('a.a.a',id,{...kick,choice:'punt'})).rejects.toThrow('REQUEST_CONFLICT');
 });
 it('serializes simultaneous choices and duplicate submissions',async()=>{
  const {db,controller:c}=await setup();
  const [a,b,d]=await Promise.all([c.choose('h.a.a',id,def),c.choose('a.a.a',id,kick),c.choose('a.a.a',id,kick)]);
  expect([a.duplicate,b.duplicate,d.duplicate]).toEqual([false,false,true]);
  expect((await c.read('h.a.a',id)).football.playNumber).toBe(1);
  expect([...db.data.keys()].filter(k=>k.startsWith('endzone_registered_round:'))).toHaveLength(1);
  await expect(c.choose('h.a.a',id,{...def,requestId:'late'})).rejects.toThrow('STALE_OR_CLOSED_ROUND');
 });
 it('rolls back failed persistence, preserves first locked choice and rejects premature rewards',async()=>{
  const {db,controller:c}=await setup();await c.choose('h.a.a',id,def);
  db.failNext=true;await expect(c.choose('a.a.a',id,kick)).rejects.toThrow('STORAGE_FAILURE');
  expect((await c.read('h.a.a',id)).ownChoice).toBe('zone');expect((await c.read('a.a.a',id)).ownChoice).toBeNull();
  await c.choose('a.a.a',id,kick);let calls=0;await expect(c.settle(id,async()=>{calls++;return true;})).rejects.toThrow('MATCH_NOT_FINISHED');expect(calls).toBe(0);
 });
 it('sends each player\'s coaching evidence with the settlement (Step 49)',async()=>{
  const {db,controller:c}=await setup();await c.choose('a.a.a',id,kick);await c.choose('h.a.a',id,def);
  const record=db.data.get('endzone_registered_match') as any;
  const final={...record.session.football,phase:'finished',quarter:4,seconds:0,score:{home:21,away:14}};
  record.session.football=final;record.session.last.after.match=final;record.rewardState='awaiting-settlement';
  (db.data.get('endzone_registered_round:1') as any).receipt=structuredClone(record.session.last);
  const target=record.session.career.rosters.home[0].id;
  record.session.career.rosters.home[1].behavior={...(record.session.career.rosters.home[1].behavior??{frustration:0,flags:0,personalFlags:0,deliberateFlags:0,recent:[]}),forcedThrows:3};
  record.session.career.interventions=[{requestId:'coach-evidence-1',athleteId:target,afterPlay:1,action:'encourage',team:'home',reaction:'receptive',frustrationDelta:-3,moraleDelta:6,trustDelta:0}];
  let payload:any;await c.settle(id,async p=>{payload=p;return true;});
  const withCoaching=payload.p_players.filter((x:any)=>x.coaching);
  expect(withCoaching).toEqual([expect.objectContaining({id:target,coaching:{calm:0,encourage:1,warn:0,reprimand:0,bench:0,reinstate:0,receptive:1,resistant:0}})]);
  // Step 53: forced throws travel in the verified behaviour evidence, only when non-zero.
  expect(payload.p_players.find((x:any)=>x.id===record.session.career.rosters.home[1].id).behaviorEvidence.forcedThrows).toBe(3);
  expect(payload.p_players.filter((x:any)=>'forcedThrows' in x.behaviorEvidence)).toHaveLength(1);
 });
 it('retries an ambiguous DB settlement using exact persisted payload, then marks settled',async()=>{
  const {db,controller:c}=await setup();await c.choose('a.a.a',id,kick);await c.choose('h.a.a',id,def);
  // Synthetic final record for the settlement transport test; actual full game/OT remains separate.
  const record=db.data.get('endzone_registered_match') as any;
  const final={...record.session.football,phase:'finished',quarter:4,seconds:0,score:{home:21,away:14}};
  record.session.football=final;record.session.last.after.match=final;record.rewardState='awaiting-settlement';
  (db.data.get('endzone_registered_round:1') as any).receipt=structuredClone(record.session.last);
  let saved='';await expect(c.settle(id,async p=>{saved=JSON.stringify(p);throw Error('LOST_RESPONSE');})).rejects.toThrow('LOST_RESPONSE');
  expect((await c.read('h.a.a',id)).rewardState).toBe('awaiting-settlement');
  expect(await c.settle(id,async p=>{expect(JSON.stringify(p)).toBe(saved);return false;})).toBe(true);
  expect((await c.read('a.a.a',id)).rewardState).toBe('settled');
  expect(await c.settle(id,async()=>{throw Error('should not call');})).toBe(false);
 });
});

it('suspends an insufficient starting roster without accepting choices or paying rewards',async()=>{
 const db=new Store(),c=new RegisteredMatchController(db,env,auth),snapshot=fixture();
 snapshot.home.slice(10).forEach(p=>p.health.injury={type:'concussion',severity:'serious',remainingMatches:5,cleared:false});
 await c.initialize(snapshot);
 const state=await c.read('h.a.a',id);expect(state.rewardState).toBe('roster-review');expect(state.available).toEqual([]);expect(state.football.playNumber).toBe(0);
 await expect(c.choose('a.a.a',id,kick)).rejects.toThrow('STALE_OR_CLOSED_ROUND');
 await expect(c.settle(id,async()=>{throw Error('unexpected payout');})).rejects.toThrow('MATCH_NOT_FINISHED');
 expect((await new RegisteredMatchController(db,env,auth).read('a.a.a',id)).rewardState).toBe('roster-review');
});

it('freezes unplayed medical suspension, retries lost abort response, never settles rewards',async()=>{
 const db=new Store(),c=new RegisteredMatchController(db,env,auth),snapshot=fixture();
 snapshot.home.slice(10).forEach(p=>p.health.injury={type:'concussion',severity:'serious',remainingMatches:5,cleared:false});
 await c.initialize(snapshot);
 await expect(c.abortUnplayed(id,async()=>{throw Error('LOST_RESPONSE');})).rejects.toThrow('LOST_RESPONSE');
 const restored=new RegisteredMatchController(db,env,auth);
 expect((await restored.read('h.a.a',id)).rewardState).toBe('aborting');
 await expect(restored.choose('a.a.a',id,kick)).rejects.toThrow('STALE_OR_CLOSED_ROUND');
 expect(await restored.abortUnplayed(id,async match=>{expect(match).toBe(id);return false;})).toBe(true);
 expect((await restored.read('a.a.a',id)).rewardState).toBe('aborted');
 expect(await restored.abortUnplayed(id,async()=>{throw Error('unexpected repeat');})).toBe(false);
 await expect(restored.settle(id,async()=>true)).rejects.toThrow('MATCH_NOT_FINISHED');
});
it('rejects abort for an ordinary in-progress match',async()=>{const {controller:c}=await setup();await expect(c.abortUnplayed(id,async()=>true)).rejects.toThrow('ABORT_NOT_ALLOWED');});

it('fills only missing choices on expiry and persists one round across reconnect',async()=>{
 let now=1000;const db=new Store(),c=new RegisteredMatchController(db,env,auth,()=>now);
 await c.initialize(fixture());await c.choose('h.a.a',id,{...def,choice:'man'});
 expect(await c.advanceExpired(id)).toBe(false);now+=45000;
 const restored=new RegisteredMatchController(db,env,auth,()=>now);
 expect(await Promise.all([restored.advanceExpired(id),restored.advanceExpired(id)])).toEqual([true,false]);
 const journal=db.data.get('endzone_registered_round:1') as any;
 expect(journal.choices.home.choice).toBe('man');expect(journal.choices.away.choice).toBe('kickoff');
 expect((await restored.read('h.a.a',id)).football.playNumber).toBe(1);
 expect((await restored.choose('h.a.a',id,{...def,choice:'man'})).duplicate).toBe(true);
});

describe('athlete disciplinary inbox',()=>{
 it('only exposes notices to the bound athlete, records responses once, and never changes bench status',async()=>{
  const {db,controller:c}=await setup();
  // Synthetic locked binding for the authorization test; roster capture is separately tested.
  const r=db.data.get('endzone_registered_match') as any;
  const athlete=r.snapshot.home[0];
  athlete.athleteUser=third;athlete.athleteSlot=1;athlete.contractId='contract-fixture';
  r.session.football={...r.session.football,phase:'scrimmage',ball:25,lineToGain:35,possession:'home'};
  const command={requestId:'notice-test-01',athleteId:athlete.id,afterPlay:0,action:'bench' as const,duration:'manual' as const};
  await c.discipline('h.a.a',id,command);
  const inbox=await c.athleteInbox('x.a.a',id);
  expect(inbox.notices).toHaveLength(1);
  expect(inbox.notices[0]).toMatchObject({action:'bench',duration:'manual',athleteSlot:1,response:null});
  await expect(c.athleteInbox('a.a.a',id)).rejects.toThrow('MATCH_REQUIRED');
  await expect(c.athleteInbox('h.a.a',id)).rejects.toThrow('MATCH_REQUIRED');
  const response={noticeId:inbox.notices[0].id,response:'request-discussion' as const};
  expect((await c.athleteRespond('x.a.a',id,response)).notices[0].response).toBe('request-discussion');
  expect(await c.athleteRespond('x.a.a',id,response)).toEqual(await c.athleteInbox('x.a.a',id));
  await expect(c.athleteRespond('x.a.a',id,{...response,response:'acknowledge'})).rejects.toThrow('RESPONSE_ALREADY_RECORDED');
  const coach=await c.read('h.a.a',id);
  expect(coach.roster.find(p=>p.id===athlete.id)?.benched).toBe(true);
  expect(coach.athleteFeedback).toHaveLength(1);
  expect((await c.read('a.a.a',id)).athleteFeedback).toEqual([]);
 });
});

describe('smart autoplay when nobody follows (owner request 2026-12-23)',()=>{
 it('with no coach following, the next play is AI-called after AUTOPLAY_MS; a following coach keeps the full window',async()=>{
  const {AUTOPLAY_MS,CAREER_CHOICE_MS,FOLLOW_GRACE_MS}=await import('./registeredMatchController');
  let now=1000;const db=new Store(),c=new RegisteredMatchController(db,env,auth,()=>now);
  await c.initialize(fixture());
  now+=CAREER_CHOICE_MS;expect(await c.advanceExpired(id)).toBe(true); // nobody ever followed: first play AI-called at the initial deadline
  const d1=(await c.read('h.a.a',id)).deadline!;expect(d1-now).toBe(AUTOPLAY_MS);
  now+=AUTOPLAY_MS;expect(await c.advanceExpired(id)).toBe(true);expect((await c.read('h.a.a',id)).football.playNumber).toBe(2);
  // The home coach opens the game mid-countdown: he gets at least FOLLOW_GRACE_MS to call the play.
  now+=1000;expect(await c.follow('h.a.a',id)).toBe(true);
  expect((await c.read('h.a.a',id)).deadline!-now).toBe(FOLLOW_GRACE_MS);
  for(let k=0;k<4;k++){now+=FOLLOW_GRACE_MS/4;await c.follow('h.a.a',id);} // his client keeps polling (every ~2 s; refresh every 5 s)
  expect(await c.advanceExpired(id)).toBe(true);
  // While he follows, the next window is the full one.
  expect((await c.read('h.a.a',id)).deadline!-now).toBe(CAREER_CHOICE_MS);
  // He stops following: after the window lapses the following play is autoplay again.
  now+=CAREER_CHOICE_MS;expect(await c.advanceExpired(id)).toBe(true);
  expect((await c.read('h.a.a',id)).deadline!-now).toBe(AUTOPLAY_MS);
 });
 it('Step 102: only the defensive coach picks a package, on downs from scrimmage',async()=>{
  const {controller:c}=await setup();
  await expect(c.choose('h.a.a',id,{...def,defensePackage:'dime'})).rejects.toThrow('INVALID_PACKAGE'); // kickoff return
  await c.choose('a.a.a',id,kick);const after=await c.choose('h.a.a',id,def);
  expect(after.football.phase).toBe('scrimmage');
  const [offense,defense]=after.football.possession==='home'?['h.a.a','a.a.a']:['a.a.a','h.a.a'];
  await expect(c.choose(offense,id,{round:2,requestId:'o2',choice:'short-pass',defensePackage:'dime'})).rejects.toThrow('INVALID_PACKAGE');
  await expect(c.choose(defense,id,{round:2,requestId:'d2',choice:'zone',defensePackage:'quarter' as never})).rejects.toThrow('INVALID_CHOICE');
  const locked=await c.choose(defense,id,{round:2,requestId:'d2',choice:'zone',defensePackage:'dime'});
  expect(locked.ownPackage).toBe('dime');expect((await c.read(offense,id)).ownPackage).toBeNull();
  await expect(c.choose(defense,id,{round:2,requestId:'d2',choice:'zone',defensePackage:'nickel'})).rejects.toThrow('REQUEST_CONFLICT');
  const played=await c.choose(offense,id,{round:2,requestId:'o2',choice:'short-pass'});
  expect(played.last?.round).toBe(2);expect(played.last?.defensePackage).toBe('dime');
  expect(played.last?.replay.frames[0].players.filter(p=>p.id.startsWith('D')).map(p=>p.role).join(' ')).toBe('DL DL DL DL CB LB S CB CB S S');
 });
 it('Step 115: only the offensive coach picks a formation, on downs from scrimmage, hidden until the play runs',async()=>{
  const {controller:c}=await setup();
  await expect(c.choose('a.a.a',id,{...kick,offenseFormation:'heavy'})).rejects.toThrow('INVALID_FORMATION'); // kickoff
  await c.choose('a.a.a',id,kick);const after=await c.choose('h.a.a',id,def);
  const [offense,defense]=after.football.possession==='home'?['h.a.a','a.a.a']:['a.a.a','h.a.a'];
  await expect(c.choose(defense,id,{round:2,requestId:'d2',choice:'zone',offenseFormation:'heavy'})).rejects.toThrow('INVALID_FORMATION');
  await expect(c.choose(offense,id,{round:2,requestId:'o2',choice:'inside-run',offenseFormation:'wishbone' as never})).rejects.toThrow('INVALID_CHOICE');
  const locked=await c.choose(offense,id,{round:2,requestId:'o2',choice:'inside-run',offenseFormation:'heavy'});
  expect(locked.ownFormation).toBe('heavy');expect((await c.read(defense,id)).ownFormation).toBeNull();
  await expect(c.choose(offense,id,{round:2,requestId:'o2',choice:'inside-run',offenseFormation:'spread'})).rejects.toThrow('REQUEST_CONFLICT');
  const played=await c.choose(defense,id,{round:2,requestId:'d2',choice:'zone'});
  expect(played.last?.offenseFormation).toBe('heavy');
  // Heavy: a second tight end in O10, and the defense on Auto answers with its base package.
  expect(played.last?.replay.frames[0].players.find(p=>p.id==='O10')!.role).toBe('TE');
  expect(played.last?.defensePackage).toBe('base');
 });
 it('Step 125: a coach can leave a call to his coach AI; it is locked, private and safe to repeat',async()=>{
  const {controller:c}=await setup(),auto={round:1,requestId:'auto-1',choice:'auto'} as const;
  const first=await c.choose('a.a.a',id,auto);expect(first.ownChoice).toBe('kickoff');expect(first.football.playNumber).toBe(0);
  expect((await c.read('h.a.a',id)).ownChoice).toBeNull();
  expect((await c.choose('a.a.a',id,auto)).duplicate).toBe(true);
  await expect(c.choose('a.a.a',id,{...auto,choice:'kickoff'})).rejects.toThrow('REQUEST_CONFLICT');
  await expect(c.choose('a.a.a',id,{...auto,requestId:'auto-2'})).rejects.toThrow('CHOICE_ALREADY_LOCKED');
  const next=await c.choose('h.a.a',id,{...auto,requestId:'auto-3'});expect(next.football.playNumber).toBe(1);
  await expect(c.choose('h.a.a',id,{...auto,requestId:'auto-4'})).rejects.toThrow('STALE_OR_CLOSED_ROUND');
 });
 it('Step 108: against a computer team its AI calls at once; nobody can sign in as the computer side',async()=>{
  const team='10000000-0000-4000-8000-0000000000cc';
  const f=fixture();const snap={...f,awayUser:team,cpu:'away' as const,away:f.away.map(p=>({...p,rosterUser:team}))};
  const db=new Store(),c=new RegisteredMatchController(db,env,auth);await c.initialize(snap);
  // The human (home) receives the opening kickoff: his defensive call alone plays the down.
  const r=await c.choose('h.a.a',id,def);
  expect(r.football.playNumber).toBe(1);expect(r.last?.round).toBe(1);
  // Second play: whichever side he is on now, his call is enough.
  const next=await c.read('h.a.a',id);
  const call=next.football.possession==='home'?{round:2,requestId:'h2',choice:'inside-run'}:{round:2,requestId:'h2',choice:'zone'};
  expect((await c.choose('h.a.a',id,call as never)).football.playNumber).toBe(2);
  await expect(c.read('a.a.a',id)).rejects.toThrow();
  // A computer snapshot never carries a real athlete on the computer side.
  const bad={...snap,away:snap.away.map((p,i)=>i===0?{...p,contractId:'10000000-0000-4000-8000-000000000999'}:p)};
  await expect(new RegisteredMatchController(new Store(),env,auth).initialize(bad)).rejects.toThrow();
 });
});
