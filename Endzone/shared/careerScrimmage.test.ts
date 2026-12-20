import {describe,it,expect} from 'vitest';
import {makeStartingRoster,validateRoster} from './coachRoster';
import {createMatch,settle,type Match} from './football';
import {changeBench,intervene,baselineLeadership,validLeadership} from './coachDiscipline';
import {aiCareerRoster,newCareerState,chooseCareerLineup,resolveCareerScrimmage,recordMisconduct} from './careerScrimmage';
const start=():Match=>settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
const setup=()=>newCareerState({home:aiCareerRoster('home-franchise',makeStartingRoster()),away:aiCareerRoster('away-franchise',makeStartingRoster())});
const opts={offense:'inside-run',defense:'zone',seed:123} as const;
describe('career roster scrimmage adapter',()=>{
 it('matches both real formations with 32-player rosters and revised rookie payroll',()=>{const p=makeStartingRoster();expect(p).toHaveLength(32);expect(validateRoster(p).valid).toBe(true);expect(validateRoster(p).payrollCents).toBe(p.reduce((sum,x)=>sum+x.salaryCents,0));expect(validateRoster(p).payrollCents).toBeLessThan(480000000);const s=setup(),m=start(),line=chooseCareerLineup(m,s.rosters);expect(line).toHaveLength(22);expect(new Set(line.map(x=>x.athleteId)).size).toBe(22);expect(line.filter(x=>x.team==='away'&&x.position==='S')).toHaveLength(2);expect(chooseCareerLineup({...m,possession:'away',ball:75},s.rosters).filter(x=>x.team==='home'&&x.position==='S')).toHaveLength(2);});
 it('prefers a healthy natural backup and then uses an emergency substitute',()=>{const s=setup(),qbs=s.rosters.home.filter(x=>x.position==='QB');qbs[0].health.injury={type:'concussion',severity:'serious',remainingMatches:5,cleared:false};expect(chooseCareerLineup(start(),s.rosters).find(x=>x.slot==='O1')?.athleteId).toBe(qbs[1].id);qbs[1].health.injury={type:'strain',severity:'moderate',remainingMatches:2,cleared:false};const line=chooseCareerLineup(start(),s.rosters),replacement=line.find(x=>x.slot==='O1')!;expect(replacement.position).not.toBe('QB');expect(replacement.assignedPosition).toBe('QB');expect(new Set(line.map(x=>x.athleteId)).size).toBe(22);expect(replacement.ratings.skill).toBeLessThan(s.rosters.home.find(x=>x.id===replacement.athleteId)!.ratings.skill);expect(line.filter(x=>x.team==='home'&&x.position===x.assignedPosition)).toHaveLength(10);});
 it('produces deterministic contacts, stable athlete assignments and immutable carried health',()=>{const s=setup(),before=structuredClone(s),m=start(),r=resolveCareerScrimmage(m,s,opts,1,0);expect(resolveCareerScrimmage(m,s,opts,1,0)).toEqual(r);expect(s).toEqual(before);expect(r.replay.lineup).toHaveLength(22);expect(r.replay.contacts).toBeDefined();expect(r.state.rosters.home.filter(x=>x.health.lastExposure===1)).toHaveLength(11);expect(r.state.rosters.away.filter(x=>x.health.lastExposure===1)).toHaveLength(11);expect(r.state.rosters.home.some(x=>x.health.fatigue>0)).toBe(true);expect(()=>resolveCareerScrimmage(m,r.state,opts,1)).toThrow('STALE_OR_GAPPED_PLAY');});
 it('keeps identity when possession flips and does not apply exposure to inactive players',()=>{const s=setup(),m=start(),r=resolveCareerScrimmage(m,s,opts,1,0),flipped={...m,possession:'away' as const,ball:75};const line=chooseCareerLineup(flipped,r.state.rosters);expect(line.find(x=>x.slot==='O1')?.athleteId.startsWith('away-franchise:')).toBe(true);expect(r.state.rosters.home.filter(x=>x.health.lastExposure===0)).toHaveLength(21);});
});

it('refuses a lineup with fewer than eleven medically eligible players',()=>{const s=setup();s.rosters.home.slice(10).forEach(p=>p.health.injury={type:'concussion',severity:'serious',remainingMatches:5,cleared:false});expect(()=>chooseCareerLineup(start(),s.rosters)).toThrow('NO_ELIGIBLE_PLAYER:home:');});

describe('career misconduct history',()=>{
 it('deduplicates flags, binds athletes and never assumes deliberate intent',()=>{
  const state=setup(),line=chooseCareerLineup(start(),state.rosters);
  const slot=line.find(x=>x.team==='home')!;
  const base={tick:2,kind:'penalty' as const,player:slot.slot,spot:25,foul:{code:'offensive-holding' as const,team:slot.team,player:slot.slot,spot:25}};
  const records=recordMisconduct(state.rosters,line,{seed:1,frames:[],events:[base,base,{...base,tick:3,foul:{...base.foul,code:'unsportsmanlike',intent:'deliberate'}}],result:{kind:'dead-ball',spot:25,elapsed:1},endReason:'penalty'},1);
  expect(records.map(r=>r.athleteId)).toEqual([slot.athleteId,slot.athleteId]);
  expect(records.map(r=>r.intent)).toEqual(['undetermined','deliberate']);
  const p=state.rosters.home.find(p=>p.id===slot.athleteId)!;
  expect(p.behavior?.flags).toBe(2);expect(p.behavior?.personalFlags).toBe(1);expect(p.behavior?.deliberateFlags).toBe(1);
  expect(p.behavior?.frustration).toBe(8);
 });
});

describe('coach benching',()=>{
 it('uses a replacement, expires a one-play bench and preserves retry receipts',()=>{
  const s=setup(),m={...start(),playNumber:0};const p=chooseCareerLineup(m,s.rosters).find(x=>x.slot==='O1')!;
  const cmd={requestId:'bench-test-01',athleteId:p.athleteId,afterPlay:s.lastPlay,action:'bench' as const,duration:'next-play' as const};
  const b=changeBench(s,{...m,playNumber:s.lastPlay},'home',cmd);
  expect(chooseCareerLineup(m,b.state.rosters).find(x=>x.slot==='O1')?.athleteId).not.toBe(p.athleteId);
  expect(chooseCareerLineup({...m,playNumber:1},b.state.rosters).find(x=>x.slot==='O1')?.athleteId).toBe(p.athleteId);
  expect(changeBench(b.state,{...m,playNumber:s.lastPlay},'home',cmd).duplicate).toBe(true);
  expect(s.rosters.home.find(x=>x.id===p.athleteId)?.bench).toBeUndefined();
 });
 it('rejects benching an opposing athlete and allows reinstatement',()=>{
  const s=setup(),m={...start(),playNumber:0};const p=chooseCareerLineup(m,s.rosters).find(x=>x.slot==='O1')!;
  const cmd={requestId:'bench-test-02',athleteId:p.athleteId,afterPlay:0,action:'bench' as const,duration:'manual' as const};
  expect(()=>changeBench(s,m,'away',cmd)).toThrow('ATHLETE_NOT_OWNED');
  const b=changeBench(s,m,'home',cmd);
  const r=changeBench(b.state,m,'home',{requestId:'bench-test-03',athleteId:p.athleteId,afterPlay:0,action:'reinstate'});
  expect(chooseCareerLineup(m,r.state.rosters).find(x=>x.slot==='O1')?.athleteId).toBe(p.athleteId);
 });
});

describe('referee disqualification',()=>{
 it('ejects for repeated unsportsmanlike conduct and blocks coach reinstatement',()=>{
  const s=setup(),m={...start(),playNumber:0};
  const line=chooseCareerLineup(m,s.rosters),slot=line.find(x=>x.slot==='O1')!;
  const e={tick:2,kind:'penalty' as const,player:slot.slot,spot:25,foul:{code:'unsportsmanlike' as const,team:slot.team,player:slot.slot,spot:25}};
  const replay={seed:1,frames:[],events:[e],result:{kind:'dead-ball' as const,spot:25,elapsed:1},endReason:'penalty' as const};
  recordMisconduct(s.rosters,line,replay,1);
  const p=s.rosters.home.find(p=>p.id===slot.athleteId)!;
  expect(p.disqualified).toBeUndefined();
  recordMisconduct(s.rosters,line,replay,2);
  expect(p.disqualified?.reason).toBe('repeated-unsportsmanlike');
  expect(chooseCareerLineup(m,s.rosters).some(x=>x.athleteId===p.id)).toBe(false);
  expect(()=>changeBench(s,m,'home',{requestId:'eject-test-01',athleteId:p.id,afterPlay:0,action:'reinstate'})).toThrow('ATHLETE_DISQUALIFIED');
  expect(newCareerState(s.rosters).rosters.home.find(x=>x.id===p.id)?.disqualified).toBeUndefined();
 });
});

describe('bench personality reactions',()=>{
 it('distinguishes receptive and resistant players without changing earned ratings',()=>{
  const s=setup(),m={...start(),playNumber:0},p=s.rosters.home[0];
  p.ratings.temperament=100;
  p.behavior={frustration:20,flags:1,personalFlags:1,deliberateFlags:1,morale:70,trust:90,recent:[{play:0,tick:2,athleteId:p.id,team:'home',code:'unsportsmanlike',spot:25,intent:'deliberate'}]};
  const cmd={requestId:'reaction-test-01',athleteId:p.id,afterPlay:0,action:'bench' as const,duration:'manual' as const};
  const accepted=changeBench(s,m,'home',cmd);
  expect(accepted.receipt.reaction).toBe('receptive');
  expect(accepted.receipt.frustrationDelta).toBeLessThan(0);
  expect(accepted.state.rosters.home[0].ratings).toEqual(p.ratings);
  const hostile=structuredClone(s);hostile.rosters.home[0].ratings.temperament=10;
  hostile.rosters.home[0].behavior={...p.behavior,frustration:80,trust:10};
  const resisted=changeBench(hostile,m,'home',cmd);
  expect(resisted.receipt.reaction).toBe('resistant');
  expect(resisted.receipt.frustrationDelta).toBeGreaterThan(0);
  expect(resisted.receipt.moraleDelta).toBeLessThan(0);
  expect(changeBench(resisted.state,m,'home',cmd).duplicate).toBe(true);
  const back=changeBench(resisted.state,m,'home',{requestId:'reaction-test-02',athleteId:p.id,afterPlay:0,action:'reinstate'});
  expect(back.receipt.moraleDelta).toBe(0);
  expect(back.receipt.trustDelta).toBe(0);
 });
});

describe('coach leadership effects',()=>{
 it('uses actual leadership and learned skills, not a fixed baseline',()=>{
  const s=setup(),m={...start(),playNumber:0},p=s.rosters.home[0];
  p.behavior={frustration:40,flags:0,personalFlags:0,deliberateFlags:0,recent:[],morale:60,trust:60};
  const rookie=baselineLeadership(),expert=baselineLeadership();
  expert.attributes.leadership=100;expert.skills={'Motivator':3,'Team Builder':3,'Pressure Manager':3,'Discipline Master':3,'Locker Room Leader':3};
  const cmd={requestId:'leadership-test-01',athleteId:p.id,afterPlay:0,action:'encourage' as const};
  const low=intervene(s,m,'home',rookie,cmd),high=intervene(s,m,'home',expert,cmd);
  expect(high.receipt.moraleDelta).toBeGreaterThan(low.receipt.moraleDelta);
  expect(high.receipt.trustDelta).toBeGreaterThan(low.receipt.trustDelta);
  expect(validLeadership(expert)).toBe(true);
  expect(validLeadership({...expert,skills:{Motivator:4}})).toBe(false);
  expect(s.rosters.home[0].behavior?.morale).toBe(60);
 });
 it('People Management skills change intervention outcomes (Step 48)',()=>{
  const go=(skills:Record<string,number>,action:'calm-down'|'warn'|'reprimand',frustration=30,trust=60)=>{const s=setup(),m={...start(),playNumber:2},p=s.rosters.home[0];
   p.behavior={frustration,flags:1,personalFlags:1,deliberateFlags:0,recent:[{play:2,tick:1,athleteId:p.id,team:'home',code:'late-hit',spot:30,intent:'undetermined'}],morale:70,trust};
   s.lastPlay=2;const coach=baselineLeadership();coach.skills=skills as never;
   return intervene(s,m,'home',coach,{requestId:'people-skill-01',athleteId:p.id,afterPlay:2,action}).receipt;};
  expect(go({},'warn').reaction).toBe('neutral');expect(go({Authority:3},'warn').reaction).toBe('receptive');
  expect(go({'Anger Management':3},'calm-down').frustrationDelta).toBeLessThan(go({},'calm-down').frustrationDelta-8);
  expect(go({},'reprimand',75,40).reaction).toBe('resistant');
  expect(go({'Anger Management':3},'reprimand',75,40).frustrationDelta).toBe(4);expect(go({},'reprimand',75,40).frustrationDelta).toBe(10);
  expect(go({Mediator:3},'reprimand',75,40).trustDelta).toBe(-1);expect(go({},'reprimand',75,40).trustDelta).toBe(-4);
  expect(validLeadership({...baselineLeadership(),skills:{Mentor:4}})).toBe(false);
 });
 it('a Professional (earned trait) takes coaching better (Step 47)',()=>{
  const reaction=(evolving?:('Professional')[])=>{const s=setup(),m={...start(),playNumber:0},p=s.rosters.home[0];
   p.behavior={frustration:30,flags:0,personalFlags:0,deliberateFlags:0,recent:[],morale:70,trust:60};if(evolving)p.evolving=evolving;
   return intervene(s,m,'home',baselineLeadership(),{requestId:'professional-01',athleteId:p.id,afterPlay:0,action:'calm-down'}).receipt.reaction;};
  expect(reaction()).toBe('neutral');expect(reaction(['Professional'])).toBe('receptive');
 });
 it('counts forced throws per athlete from replay events (Step 53)',()=>{
  const s=setup(),m={...start(),playNumber:0};
  const lineup=chooseCareerLineup(m,s.rosters,'short-pass');
  const qb=lineup.find(x=>x.slot==='O1')!;
  recordMisconduct(s.rosters,lineup,{events:[{tick:3,kind:'forced-throw',player:'O1',spot:30},{tick:4,kind:'throw',player:'O1',spot:30}]} as never,1);
  recordMisconduct(s.rosters,lineup,{events:[{tick:2,kind:'forced-throw',player:'O1',spot:30}]} as never,2);
  const p=s.rosters[qb.team].find(x=>x.id===qb.athleteId)!;
  expect(p.behavior?.forcedThrows).toBe(2);expect(p.behavior?.flags).toBe(0);
 });
});
