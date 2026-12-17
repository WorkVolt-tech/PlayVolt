import type {CareerState,PlayerBehavior} from './careerScrimmage';
import type {Match,Team} from './football';
import type {CoachProgress} from './coachProgress';

export type Intervention='calm-down'|'encourage'|'warn'|'reprimand';
export type InterventionCommand={requestId:string;athleteId:string;afterPlay:number;action:Intervention};
export type InterventionReceipt=InterventionCommand&{team:Team;reaction:'receptive'|'neutral'|'resistant';frustrationDelta:number;moraleDelta:number;trustDelta:number};
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const actions:Intervention[]=['calm-down','encourage','warn','reprimand'];

// Internal pure reducer: caller must authenticate coach/team and supply trusted coach
// progression. Persist the returned state atomically with the match, never accept
// ratings or player behavior from the client.
export function intervene(state:CareerState,match:Match,team:Team,coach:CoachProgress,cmd:InterventionCommand):{state:CareerState;receipt:InterventionReceipt;duplicate:boolean}{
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
 const b:PlayerBehavior=player.behavior??{frustration:player.ratings.frustration??0,flags:0,personalFlags:0,deliberateFlags:0,recent:[]};
 const last=history.filter(r=>r.athleteId===player.id&&r.team===team).at(-1);
 if(last&&state.lastPlay-last.afterPlay<3)throw Error('INTERVENTION_COOLDOWN');
 if(history.filter(r=>r.team===team&&r.afterPlay===state.lastPlay).length>=2)throw Error('INTERVENTION_LIMIT');
 const relevant=b.recent.some(r=>r.play>=state.lastPlay-4&&r.intent!=='technical');
 if((cmd.action==='warn'||cmd.action==='reprimand')&&!relevant)throw Error('NO_RECENT_MISCONDUCT');
 const deliberate=b.recent.some(r=>r.play>=state.lastPlay-4&&r.intent==='deliberate');
 const morale=b.morale??70,trust=b.trust??60;
 const leadership=clamp(coach.attributes.leadership);
 const rank=(name:'Motivator'|'Discipline Master'|'Pressure Manager')=>Math.max(0,Math.min(3,coach.skills[name]??0));
 const firm=cmd.action==='warn'||cmd.action==='reprimand';
 const reception=leadership*.35+trust*.30+(player.ratings.temperament??70)*.25+(player.trait==='Natural Leader'?8:0)-b.frustration*.24+(firm?rank('Discipline Master'):rank('Pressure Manager'))*3;
 const reaction=reception>=48?'receptive':reception>=30?'neutral':'resistant';
 let frustration=b.frustration,nextMorale=morale,nextTrust=trust,focus=b.focus??0;
 if(cmd.action==='calm-down'){
  frustration-=reaction==='resistant'?4:reaction==='neutral'?9:16;
  frustration-=rank('Pressure Manager')*2;focus+=reaction==='resistant'?1:5;
 }else if(cmd.action==='encourage'){
  frustration-=3;nextMorale+=reaction==='resistant'?2:6+rank('Motivator')*2;focus+=3;
 }else if(cmd.action==='warn'){
  frustration+=reaction==='resistant'?5:-3;focus+=reaction==='resistant'?0:5+rank('Discipline Master');nextTrust+=reaction==='resistant'?-2:1;
 }else{
  frustration+=reaction==='resistant'?10:reaction==='neutral'?2:-5;
  nextMorale-=reaction==='resistant'?7:2;
  nextTrust+=deliberate&&reaction==='receptive'?2:-4;
  focus+=reaction==='resistant'?0:7+rank('Discipline Master');
 }
 const behavior:PlayerBehavior={...b,frustration:clamp(frustration),morale:clamp(nextMorale),trust:clamp(nextTrust),focus:Math.max(0,Math.min(15,focus))};
 const receipt:InterventionReceipt={...cmd,team,reaction,frustrationDelta:behavior.frustration-b.frustration,moraleDelta:behavior.morale!-morale,trustDelta:behavior.trust!-trust};
 return {state:{...state,rosters:{...state.rosters,[team]:state.rosters[team].map(p=>p.id===player.id?{...p,behavior}:p)},interventions:[...history,receipt]},receipt,duplicate:false};
}
