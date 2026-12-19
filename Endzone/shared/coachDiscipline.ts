import {isBenched,type CareerState,type PlayerBehavior} from './careerScrimmage';
import {playable} from './athleteHealth';
import type {Match,Team} from './football';
import {SKILL_TREES,type CoachProgress} from './coachProgress';
export type LeadershipProfile=Pick<CoachProgress,'attributes'|'skills'>;
export const baselineLeadership=():LeadershipProfile=>({attributes:{offensiveIntelligence:50,defensiveIntelligence:50,negotiation:50,leadership:50,finance:50,development:50,scouting:50,adaptability:50},skills:{}});
export function validLeadership(v:unknown):v is LeadershipProfile{if(!v||typeof v!=='object')return false;const p=v as LeadershipProfile;return !!p.attributes&&Number.isInteger(p.attributes.leadership)&&p.attributes.leadership>=1&&p.attributes.leadership<=100&&!!p.skills&&typeof p.skills==='object'&&!Array.isArray(p.skills)&&[...SKILL_TREES.leadership,...SKILL_TREES.people].every(k=>p.skills[k]===undefined||Number.isInteger(p.skills[k])&&p.skills[k]!>=0&&p.skills[k]!<=3);}
export type PeopleSkill=typeof SKILL_TREES.leadership[number]|typeof SKILL_TREES.people[number];
export const leadershipRank=(coach:LeadershipProfile,name:PeopleSkill)=>Math.max(0,Math.min(3,coach.skills[name]??0));

export type Intervention='calm-down'|'encourage'|'warn'|'reprimand';
export type InterventionCommand={requestId:string;athleteId:string;afterPlay:number;action:Intervention};
export type InterventionReceipt=InterventionCommand&{team:Team;reaction:'receptive'|'neutral'|'resistant';frustrationDelta:number;moraleDelta:number;trustDelta:number};
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const actions:Intervention[]=['calm-down','encourage','warn','reprimand'];

// Internal pure reducer: caller must authenticate coach/team and supply trusted coach
// progression. Persist the returned state atomically with the match, never accept
// ratings or player behavior from the client.
export function intervene(state:CareerState,match:Match,team:Team,coach:LeadershipProfile,cmd:InterventionCommand):{state:CareerState;receipt:InterventionReceipt;duplicate:boolean}{
 if(!/^[a-zA-Z0-9_-]{8,100}$/.test(cmd.requestId)||!actions.includes(cmd.action))throw Error('INVALID_INTERVENTION');
 const history=state.interventions??[];
 const prior=history.find(r=>r.requestId===cmd.requestId&&r.team===team);
 if(prior){
  if(prior.athleteId!==cmd.athleteId||prior.action!==cmd.action||prior.afterPlay!==cmd.afterPlay)throw Error('INTERVENTION_ID_CONFLICT');
  return {state,receipt:prior,duplicate:true};
 }
 if(match.phase!=='scrimmage'||match.seconds<=0||cmd.afterPlay!==state.lastPlay||match.playNumber!==state.lastPlay)throw Error('INTERVENTION_WINDOW_CLOSED');
 const player=state.rosters[team].find(p=>p.id===cmd.athleteId);
 if(!player)throw Error('ATHLETE_NOT_OWNED');
 if(player.disqualified)throw Error('ATHLETE_DISQUALIFIED');
 const b:PlayerBehavior=player.behavior??{frustration:player.ratings.frustration??0,flags:0,personalFlags:0,deliberateFlags:0,recent:[]};
 const last=history.filter(r=>r.athleteId===player.id&&r.team===team).at(-1);
 if(last&&state.lastPlay-last.afterPlay<3)throw Error('INTERVENTION_COOLDOWN');
 if(history.filter(r=>r.team===team&&r.afterPlay===state.lastPlay).length>=2)throw Error('INTERVENTION_LIMIT');
 const relevant=b.recent.some(r=>r.play>=state.lastPlay-4&&r.intent!=='technical');
 if((cmd.action==='warn'||cmd.action==='reprimand')&&!relevant)throw Error('NO_RECENT_MISCONDUCT');
 const deliberate=b.recent.some(r=>r.play>=state.lastPlay-4&&r.intent==='deliberate');
 const morale=b.morale??70,trust=b.trust??60;
 const leadership=clamp(coach.attributes.leadership);
 const rank=(name:PeopleSkill)=>leadershipRank(coach,name);
 const firm=cmd.action==='warn'||cmd.action==='reprimand';
 const reception=leadership*.35+trust*.30+(player.ratings.temperament??70)*.25+(player.evolving?.includes('Professional')?6:0)+(player.trait==='Natural Leader'?8:0)-b.frustration*.24+(firm?rank('Discipline Master')+rank('Authority'):rank('Pressure Manager'))*3+rank('Locker Room Leader')*2;
 const reaction=reception>=48?'receptive':reception>=30?'neutral':'resistant';
 let frustration=b.frustration,nextMorale=morale,nextTrust=trust,focus=b.focus??0;
 if(cmd.action==='calm-down'){
  frustration-=reaction==='resistant'?4:reaction==='neutral'?9:16;
  frustration-=rank('Pressure Manager')*2+rank('Anger Management')*3;focus+=reaction==='resistant'?1:5;
 }else if(cmd.action==='encourage'){
  frustration-=3;nextMorale+=reaction==='resistant'?2:6+rank('Motivator')*2+rank('Team Builder');focus+=3;nextTrust+=reaction==='resistant'?0:rank('Locker Room Leader');
 }else if(cmd.action==='warn'){
  frustration+=reaction==='resistant'?5:-3;focus+=reaction==='resistant'?0:5+rank('Discipline Master');nextTrust+=reaction==='resistant'?-2:1;
 }else{
  frustration+=reaction==='resistant'?Math.max(4,10-rank('Anger Management')*2):reaction==='neutral'?2:-5;
  nextMorale-=reaction==='resistant'?7:2;
  nextTrust+=deliberate&&reaction==='receptive'?2:-Math.max(1,4-rank('Mediator'));
  focus+=reaction==='resistant'?0:7+rank('Discipline Master');
  if(reaction!=='resistant')nextTrust+=rank('Locker Room Leader');
 }
 const behavior:PlayerBehavior={...b,frustration:clamp(frustration),morale:clamp(nextMorale),trust:clamp(nextTrust),focus:Math.max(0,Math.min(15,focus))};
 const receipt:InterventionReceipt={...cmd,team,reaction,frustrationDelta:behavior.frustration-b.frustration,moraleDelta:behavior.morale!-morale,trustDelta:behavior.trust!-trust};
 return {state:{...state,rosters:{...state.rosters,[team]:state.rosters[team].map(p=>p.id===player.id?{...p,behavior}:p)},interventions:[...history,receipt]},receipt,duplicate:false};
}

export type BenchDuration='next-play'|'three-plays'|'quarter'|'manual';
export type BenchStatus={duration:BenchDuration;afterPlay:number;quarter:number;overtimePeriod:number;throughPlay?:number};
export type BenchCommand={requestId:string;athleteId:string;afterPlay:number;action:'bench'|'reinstate';duration?:BenchDuration};
export type BenchReceipt=BenchCommand&{team:Team;status:BenchStatus|null;reaction?:'receptive'|'neutral'|'resistant';frustrationDelta?:number;moraleDelta?:number;trustDelta?:number};
const durations:BenchDuration[]=['next-play','three-plays','quarter','manual'];

// Called only inside the authenticated coach's serialized match transaction.
export function changeBench(state:CareerState,match:Match,team:Team,cmd:BenchCommand,coach:LeadershipProfile=baselineLeadership()):{state:CareerState;receipt:BenchReceipt;duplicate:boolean}{
 if(!/^[a-zA-Z0-9_-]{8,100}$/.test(cmd.requestId)||!['bench','reinstate'].includes(cmd.action)|| (cmd.action==='bench'?!durations.includes(cmd.duration!):cmd.duration!==undefined))throw Error('INVALID_BENCH_COMMAND');
 const history=state.benchActions??[];
 const prior=history.find(r=>r.team===team&&r.requestId===cmd.requestId);
 if(prior){
  if(prior.athleteId!==cmd.athleteId||prior.action!==cmd.action||prior.afterPlay!==cmd.afterPlay||prior.duration!==cmd.duration)throw Error('BENCH_ID_CONFLICT');
  return {state,receipt:prior,duplicate:true};
 }
 if(match.phase!=='scrimmage'||match.seconds<=0||cmd.afterPlay!==state.lastPlay||match.playNumber!==state.lastPlay)throw Error('BENCH_WINDOW_CLOSED');
 const player=state.rosters[team].find(p=>p.id===cmd.athleteId);
 if(!player)throw Error('ATHLETE_NOT_OWNED');
 if(player.disqualified)throw Error('ATHLETE_DISQUALIFIED');
 if(history.filter(r=>r.team===team&&r.afterPlay===state.lastPlay).length>=4)throw Error('BENCH_ACTION_LIMIT');
 let status:BenchStatus|null=null;
 if(cmd.action==='bench'){
  if(isBenched(player,match))throw Error('ALREADY_BENCHED');
  if(!playable(player.health))throw Error('ATHLETE_UNAVAILABLE');
  if(state.rosters[team].filter(p=>p.id!==player.id&&!p.disqualified&&playable(p.health)&&!isBenched(p,match)).length<11)throw Error('NO_ELIGIBLE_REPLACEMENT');
  const duration=cmd.duration!;
  status={duration,afterPlay:state.lastPlay,quarter:match.quarter,overtimePeriod:match.overtimePeriod??0,...(duration==='next-play'||duration==='three-plays'?{throughPlay:state.lastPlay+(duration==='next-play'?1:3)}:{})};
 }else if(!isBenched(player,match))throw Error('NOT_BENCHED');
 const b:PlayerBehavior=player.behavior??{frustration:player.ratings.frustration??0,flags:0,personalFlags:0,deliberateFlags:0,recent:[]};
 const morale=b.morale??70,trust=b.trust??60;
 const recent=b.recent.filter(f=>f.play>=state.lastPlay-4);
 // A single ambiguous foul is not proof of misconduct. Repeated personal
 // incidents or explicit deliberate conduct make a disciplinary bench more understandable.
 const personal=['facemask','unnecessary-roughness','roughing-passer','unsportsmanlike','late-hit','roughing-kicker'];
 const justified=recent.some(f=>f.intent==='deliberate')||recent.filter(f=>personal.includes(f.code)).length>=2;
 const previous=history.filter(r=>r.athleteId===player.id&&r.team===team).at(-1);
 const freshReaction=!previous||state.lastPlay-previous.afterPlay>=3;
 const rank=Math.max(0,Math.min(3,coach.skills['Discipline Master']??0));
 const reception=clamp(coach.attributes.leadership)*.3+trust*.3+(player.ratings.temperament??70)*.3-b.frustration*.3+rank*3+(player.evolving?.includes('Professional')?6:0)+(player.trait==='Natural Leader'?6:0)+(justified?12:-5)+leadershipRank(coach,'Locker Room Leader')*2+leadershipRank(coach,'Mediator')*3;
 const reaction=reception>=48?'receptive':reception>=30?'neutral':'resistant';
 let frustration=b.frustration,nextMorale=morale,nextTrust=trust;
 if(freshReaction&&cmd.action==='bench'){
  frustration+=reaction==='receptive'?-6:reaction==='neutral'?3:12;
  nextMorale-=reaction==='receptive'?1:reaction==='neutral'?4:8;
  nextTrust+=justified&&reaction==='receptive'?2:justified?-2:-5;
 }else if(freshReaction&&cmd.action==='reinstate'){
  frustration-=reaction==='resistant'?2:6;
  nextMorale+=reaction==='resistant'?1:4+leadershipRank(coach,'Team Builder');
  nextTrust+=reaction==='resistant'?0:2;
 }
 const behavior:PlayerBehavior={...b,frustration:clamp(frustration),morale:clamp(nextMorale),trust:clamp(nextTrust)};
 const receipt:BenchReceipt={...cmd,team,status,reaction,frustrationDelta:behavior.frustration-b.frustration,moraleDelta:behavior.morale!-morale,trustDelta:behavior.trust!-trust};
 const roster=state.rosters[team].map(p=>{
  if(p.id!==player.id)return p;
  const next={...p,behavior};
  if(status)next.bench=status;else delete next.bench;
  return next;
 });
 return {state:{...state,rosters:{...state.rosters,[team]:roster},benchActions:[...history,receipt]},receipt,duplicate:false};
}
