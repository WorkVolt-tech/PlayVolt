import type {DefensePackage,OffenseFormation} from './simulation';
import {playPackage,playFormation,chosenFormation} from './specialTeams';
import type {EvolvingTrait} from './evolvingTraits';
// Shared career play adapter. No public room activation or database writes.
import {playerExperience,formation,rng,type Rating,type Options,type Replay} from './simulation';
import type {Match,Team,PenaltyCode} from './football';
import {simulatePlay,availableAttacks,type Attack} from './specialTeams';
import {specializationBoosts,matchSkillRank,type MatchSpecialization} from './athleteSkills';
import type {GearAppearance} from './equipment';
import type {Position} from './athleteProgress';
import type {Trait} from './athleteTraining';
import {matchFacilityEffects} from './facilities';
import {moraleComposure} from './morale';
import {freshHealth,selectAvailable,resolveExposure,restBetweenPlays,fatigueMultiplier,playable,type Health} from './athleteHealth';
import {trainerStamina,type StaffSupport} from './staff';
import type {RosterPlayer} from './coachRoster';
import type {BehaviorProgress,CoachRelationship} from './behaviorProgress';
import type {InterventionReceipt,BenchReceipt,BenchStatus} from './coachDiscipline';
export type MisconductRecord={play:number;tick:number;athleteId:string;team:Team;code:PenaltyCode;spot:number;intent:'technical'|'undetermined'|'deliberate'};
export type Disqualification={athleteId:string;team:Team;play:number;reason:'repeated-unsportsmanlike'|'flagrant-misconduct'};
export type PlayerBehavior={/** Selfish play (Step 53): forced throws this match. */forcedThrows?:number;unsportsmanlikeFlags?:number;frustration:number;flags:number;personalFlags:number;deliberateFlags:number;recent:MisconductRecord[];morale?:number;trust?:number;focus?:number};
const clampBehavior=(v:number)=>Math.max(0,Math.min(100,v));
const freshBehavior=(p:CareerPlayer):PlayerBehavior=>({frustration:p.ratings.frustration??0,flags:0,personalFlags:0,deliberateFlags:0,recent:[],trust:p.relationship?.trust??60,...(p.lifestyleMorale!==undefined?{morale:p.lifestyleMorale}:{})});
export type CareerPlayer={/** Evolving traits (Step 47), frozen at capture. */evolving?:EvolvingTrait[];id:string;name?:string;age?:number;position:Position;depth:number;ratings:Rating;stamina:number;durability:number;trait?:Trait|null;specialization?:MatchSpecialization;appearance?:GearAppearance;health:Health;behavior?:PlayerBehavior;behaviorProgress?:BehaviorProgress;relationship?:CoachRelationship;lifestyleMorale?:number;bench?:BenchStatus;disqualified?:Disqualification;/** Step 103: sitting out to recover from fatigue (rotation). */resting?:true;/** Step 103: snaps played this match. */snaps?:number};
export type CareerRoster=Record<Team,CareerPlayer[]>;
/** Effective stamina: physical trainer (staff) then gym (facility), capped at 100. */
export function supportStamina(stamina:number,support?:StaffSupport){return Math.min(100,trainerStamina(stamina,support?.trainerLevel??1)*(1+matchFacilityEffects(support).staminaBonus));}
export type CareerState={rosters:CareerRoster;lastPlay:number;lastSeed:number|null;support?:Record<Team,StaffSupport>;interventions?:InterventionReceipt[];benchActions?:BenchReceipt[]};
export type Assignment={slot:string;athleteId:string;team:Team;position:Position;assignedPosition?:Position;ratings:Rating;appearance?:GearAppearance;emergencyBenchRecall?:true};
export type CareerReplay=Replay&{lineup:Assignment[];injuries:{athleteId:string;team:Team;health:Health}[];misconduct?:MisconductRecord[];disqualifications?:Disqualification[]};
export function aiCareerRoster(teamId:string,players:readonly RosterPlayer[]):CareerPlayer[]{
 if(!teamId.trim())throw Error('INVALID_TEAM');
 if(players.some(p=>p.human))throw Error('REGISTERED_ROSTER_ADAPTER_REQUIRED');
 return players.map(p=>({id:teamId+':ai:'+p.slot,name:p.name,...(p.skinTone?{appearance:{skinTone:p.skinTone}}:{}),position:p.position,depth:p.depth,ratings:{speed:p.rating,acceleration:p.rating,strength:p.rating,skill:p.rating},stamina:50,durability:50,health:freshHealth()}));
}
export function newCareerState(rosters:CareerRoster):CareerState{
 const ids=[...rosters.home,...rosters.away].map(p=>p.id);
 if(ids.some(x=>!x.trim())||new Set(ids).size!==ids.length)throw Error('DUPLICATE_ATHLETE');
 const fresh=structuredClone(rosters);
 for(const p of [...fresh.home,...fresh.away]){delete p.bench;delete p.disqualified;p.behavior=freshBehavior(p);}
 return {rosters:fresh,lastPlay:0,lastSeed:null};
}
export function isBenched(p:CareerPlayer,m:Match):boolean{
 const b=p.bench;if(!b)return false;
 if(b.duration==='manual')return true;
 if(b.duration==='quarter')return b.quarter===m.quarter&&b.overtimePeriod===(m.overtimePeriod??0);
 return m.playNumber<(b.throughPlay??0);
}
/** Step 103: fatigue rotation. A tired player sits while a fresher teammate at his position can take his
 * snaps, and comes back once recovered (thresholds by position below). Owner 2026-12-27: quarterbacks, kickers and punters
 * rotate too when a second one is on the roster (worn-down fatigue thresholds), and share snaps like everyone else. */
/** Positions that rotate often in real football (defensive line, backs, receivers, linebackers, corners) come out at
 * lower fatigue; the offensive line and safeties only when worn down. */
const HEAVY_ROTATION=new Set<Position>(['DL','RB','WR','TE','LB','CB']);
export function rotationThresholds(position:Position){return HEAVY_ROTATION.has(position)?{out:ROT_OUT_HEAVY,back:ROT_BACK_HEAVY}:{out:ROT_OUT,back:ROT_BACK};}
export const ROT_OUT_HEAVY=30,ROT_BACK_HEAVY=12,ROT_OUT=50,ROT_BACK=25;
/** Every position also shares snaps: the backup comes in for a play whenever a starter has played three times as
 * many snaps (about 75/25 over a match), as long as the backup is fresher. */
export const SHARE_RATIO=3;
/** Step 103: sideline recovery — a player off the field also recovers during the play itself, faster than in the huddle
 * (sitting, water, the trainer's care). Physical trainer level speeds it up. */
export function sidelineRecovery(trainerLevel=1){return 1.5+(Math.max(1,Math.min(20,trainerLevel))-1)*.05;}
function rotationRest(slots:readonly {team:Team;position:Position}[],available:CareerRoster):{rest:Set<string>;tired:Set<string>}{
 const rest=new Set<string>(),tiredOut=new Set<string>();
 for(const team of ['home','away'] as const){
  const need=new Map<Position,number>();
  for(const s of slots)if(s.team===team)need.set(s.position,(need.get(s.position)??0)+1);
  for(const [position,count] of need){
   const group=available[team].filter(p=>p.position===position);
   const {out,back}=rotationThresholds(position);
   const tired=group.filter(p=>p.health.fatigue>=out||p.resting&&p.health.fatigue>back)
    .sort((a,b)=>b.health.fatigue-a.health.fatigue||a.depth-b.depth||a.id.localeCompare(b.id));
   for(const p of tired){
    const others=group.filter(q=>q.id!==p.id&&!rest.has(q.id));
    if(others.length<count)break;
    // Only for someone clearly fresher: two equally tired players do not swap back and forth.
    if(!others.some(q=>q.health.fatigue<=p.health.fatigue-10))continue;
    rest.add(p.id);tiredOut.add(p.id);
   }
   // Owner 2026-12-27: every position shares snaps when there is a 2nd (or 3rd) player; the backup with the fewest snaps
   // comes in, so a 3rd player gets his turn too.
   const ready=group.filter(p=>!rest.has(p.id)).sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id));
   const starters=ready.slice(0,count),backup=ready.slice(count).sort((a,b)=>(a.snaps??0)-(b.snaps??0)||a.depth-b.depth||a.id.localeCompare(b.id))[0];
   if(!backup)continue;
   const starter=[...starters].sort((a,b)=>(b.snaps??0)-(a.snaps??0)||a.depth-b.depth)[0];
   if(starter&&(starter.snaps??0)>=SHARE_RATIO*((backup.snaps??0)+1)&&backup.health.fatigue<=starter.health.fatigue){
    rest.add(starter.id);
    // The lineup fills by depth chart, so higher backups sit this one play and the chosen backup gets the snap.
    for(const q of ready.slice(count))if(q.id!==backup.id&&q.depth<=backup.depth)rest.add(q.id);
   }
  }
 }
 return {rest,tired:tiredOut};
}
export function chooseCareerLineup(m:Match,rosters:CareerRoster,attack?:Attack,support?:CareerState['support'],defensePackage?:DefensePackage,offenseFormation?:OffenseFormation):Assignment[]{return careerLineup(m,rosters,attack,support,defensePackage,offenseFormation).lineup;}
function careerLineup(m:Match,rosters:CareerRoster,attack?:Attack,support?:CareerState['support'],defensePackage?:DefensePackage,offenseFormation?:OffenseFormation):{lineup:Assignment[];resting:Set<string>;tired:Set<string>}{
 // Coach benching must never cause a medical forfeit. If injuries leave fewer
 // than eleven available, recall only the minimum number of healthy benched athletes.
 const recalled=new Set<string>();
 const available={} as CareerRoster;
 for(const team of ['home','away'] as const){
  const healthy=rosters[team].filter(p=>playable(p.health)&&!p.disqualified);
  available[team]=healthy.filter(p=>!isBenched(p,m));
  if(available[team].length<11){
   const reserve=healthy.filter(p=>isBenched(p,m)).sort((a,b)=>(a.bench!.afterPlay-b.bench!.afterPlay)||a.depth-b.depth||a.id.localeCompare(b.id));
   for(const p of reserve){if(available[team].length>=11)break;available[team].push(p);recalled.add(p.id);}
  }
 }
 const used=new Set<string>();
 // Step 115: the formation decides who fills O10/O11 (a second tight end, a fourth receiver).
 const slots=formation(m,undefined,playPackage(m,attack,defensePackage,offenseFormation),playFormation(m,attack,offenseFormation)).map(slot=>({...slot,position:(slot.id==='O1'&&(attack==='punt'||attack==='fake-punt')?'P':slot.id==='O1'&&(attack==='kickoff'||attack==='onside-kick'||attack==='field-goal'||attack==='fake-field-goal'||attack==='extra-point')?'K':slot.role) as Position}));
 const {rest:resting,tired}=rotationRest(slots,available);
 for(const team of ['home','away'] as const)available[team]=available[team].filter(p=>!resting.has(p.id));
 const selected=new Map<string,CareerPlayer>();
 // Step 101: the box (D5–D7) is filled after the secondary, so in a nickel or dime the starting corners and safeties
 // keep their spots and any shortage of defensive backs falls on the package's extra back, not the deep safety.
 const order=[...slots].sort((a,b)=>Number(/^D[5-7]$/.test(a.id))-Number(/^D[5-7]$/.test(b.id)));
 // Reserve every healthy natural-position starter before assigning emergency backups.
 for(const slot of order){
  const p=selectAvailable(available[slot.team],slot.position,used);
  if(p){selected.set(slot.id,p);used.add(p.id);}
 }
 const alternatives:Record<Position,Position[]>={QB:['RB','WR','P'],RB:['FB','WR','TE'],FB:['RB','TE','LB'],WR:['TE','RB','CB','S'],TE:['FB','WR','OL'],OL:['DL','TE'],DL:['OL','LB'],LB:['DL','S','FB'],CB:['S','WR'],S:['CB','LB','WR'],K:['P','QB'],P:['K','QB']};
 for(const slot of order){
  if(selected.has(slot.id))continue;
  const p=alternatives[slot.position].map(pos=>selectAvailable(available[slot.team],pos,used)).find(Boolean)
   ??available[slot.team].filter(p=>!used.has(p.id)&&playable(p.health)).sort((a,b)=>b.ratings.skill-a.ratings.skill||a.id.localeCompare(b.id))[0];
  if(!p)throw Error('NO_ELIGIBLE_PLAYER:'+slot.team+':'+slot.position);
  selected.set(slot.id,p);used.add(p.id);
 }
 const lineup=slots.map(slot=>{
  const p=selected.get(slot.id)!;
  const emergency=p.position!==slot.position;
  const factor=fatigueMultiplier(p.health)*(emergency?.65:1);
  const clutch=!emergency&&m.quarter===4&&m.seconds<=120&&Math.abs(m.score.home-m.score.away)<=8&&p.health.fatigue<85?matchSkillRank(p.ratings.skills,'Clutch Factor'):0;
  const ratings:Rating={...(p.position==='QB'&&!emergency?{experience:playerExperience(p.age,p.behaviorProgress?.matches),awareness:p.ratings.awareness}:{}),...(p.ratings.ambition!==undefined&&p.ratings.respect!==undefined?{ambition:p.ratings.ambition,respect:p.ratings.respect}:{}),clutch,skills:emergency?undefined:p.ratings.skills,fatigue:p.health.fatigue,jumping:p.ratings.jumping,catching:p.ratings.catching,interception:p.ratings.interception,...(p.ratings.pursuit!==undefined&&!emergency?{pursuit:p.ratings.pursuit*factor}:{}),agility:p.ratings.agility,elusiveness:p.ratings.elusiveness,power:p.ratings.power,ballSecurity:p.ratings.ballSecurity,discipline:clampBehavior((p.ratings.discipline??70)+(p.behaviorProgress?.disciplineBonus??0)+matchFacilityEffects(support?.[slot.team]).disciplineBonus+(p.behavior?.focus??0)),composure:clampBehavior(clutch*2+(p.ratings.composure??70)+(p.behaviorProgress?.composureBonus??0)+(p.behavior?.focus??0)*.5-(p.behavior?.frustration??p.ratings.frustration??0)*.15),temperament:p.ratings.temperament??70,frustration:p.behavior?.frustration??p.ratings.frustration??0,speed:Math.max(1,p.ratings.speed*factor),acceleration:Math.max(1,p.ratings.acceleration*factor),strength:Math.max(1,p.ratings.strength*factor),skill:Math.max(1,p.ratings.skill*factor)};
  // Morale (Step 44): the match-local value, which starts from persistent morale and moves with coach interventions.
  ratings.composure=clampBehavior((ratings.composure??70)+moraleComposure(p.behavior?.morale??p.lifestyleMorale??70));
  if(!emergency){
   const bonuses=specializationBoosts(p.position,p.specialization);
   for(const key of Object.keys(bonuses) as (keyof typeof bonuses)[])ratings[key]=Math.min(100,(ratings[key]??(key==='agility'||key==='jumping'?ratings.acceleration:key==='power'?ratings.strength:ratings.skill))+(bonuses[key]??0)*factor);
  }
  return {slot:slot.id,athleteId:p.id,team:slot.team,position:p.position,assignedPosition:slot.position,ratings,...(p.appearance?{appearance:p.appearance}:{}),...(recalled.has(p.id)?{emergencyBenchRecall:true as const}:{})};
 });
 return {lineup,resting,tired};
}
/** With a clock that runs between plays a match has about 66 plays instead of 218, so each play tires
 * players a little more: 4th-quarter fatigue stays at about 31 on average, as before (measured over 150 matches). */
export const RUNNING_CLOCK_FATIGUE=1.18;
export function resolveCareerPlay(m:Match,state:CareerState,o:{attack:Attack;defense:Options['defense'];seed:number;defensePackage?:DefensePackage;offenseFormation?:OffenseFormation;audibles?:boolean},playOrdinal:number,restSeconds=25):{state:CareerState;replay:CareerReplay}{
 if(!availableAttacks(m).includes(o.attack))throw Error('INVALID_PLAY');
 if(!Number.isSafeInteger(playOrdinal)||playOrdinal!==state.lastPlay+1)throw Error('STALE_OR_GAPPED_PLAY');
 if(!Number.isFinite(restSeconds)||restSeconds<0||restSeconds>120)throw Error('INVALID_REST');
 const rested=(p:CareerPlayer,team:Team)=>{const health=restBetweenPlays(p.health,supportStamina(p.stamina,state.support?.[team]),restSeconds);if(restSeconds>=10&&p.health.fatigue>=65&&playOrdinal%4===0)health.fatigue=Math.max(0,health.fatigue-matchSkillRank(p.ratings.skills,'Second Wind')*1.5);return {...p,health};};
 const rosters:CareerRoster={home:state.rosters.home.map(p=>rested(p,'home')),away:state.rosters.away.map(p=>rested(p,'away'))};
 const form=chosenFormation(m,o.offenseFormation);
 const {lineup,tired}=careerLineup(m,rosters,o.attack,state.support,o.defensePackage,form);
 for(const slot of lineup)if(slot.emergencyBenchRecall){const p=rosters[slot.team].find(p=>p.id===slot.athleteId)!;delete p.bench;}
 const ratings=Object.fromEntries(lineup.map(p=>[p.slot,p.ratings]));
 const replay=simulatePlay(m,o.attack,o.defense,o.seed,{ratings,trackContacts:true,...(o.defensePackage?{defensePackage:o.defensePackage}:{}),...(form?{offenseFormation:form}:{}),...(o.audibles?{audibles:true}:{})});
 const appearances=new Map(lineup.map(p=>[p.slot,p.appearance]));
 for(const f of replay.frames)for(const p of f.players){const appearance=appearances.get(p.id);if(appearance&&Object.keys(appearance).length)p.appearance={...appearance};}
 const exposureRoll=rng((o.seed^0x9e3779b9)>>>0);
 const contact=new Map<string,number>();
 for(const c of replay.contacts??[]){contact.set(c.a,Math.max(contact.get(c.a)??0,c.intensity));contact.set(c.b,Math.max(contact.get(c.b)??0,c.intensity));}
 const injuries:CareerReplay['injuries']=[];
 const misconduct=recordMisconduct(rosters,lineup,replay,playOrdinal);
 const disqualifications=[...rosters.home,...rosters.away].flatMap(p=>p.disqualified?.play===playOrdinal?[p.disqualified]:[]);
 const duration=replay.frames.at(-1)!.tick*.1;
 for(const slot of lineup){
  const player=rosters[slot.team].find(p=>p.id===slot.athleteId)!;
  const prior=player.health;
  // One exposure per actual participant per play; stable per-athlete sequence, independent of possession.
  const fx=matchFacilityEffects(state.support?.[slot.team]);
  player.health=resolveExposure(prior,{position:player.position,stamina:supportStamina(player.stamina,state.support?.[slot.team]),medicalLevel:state.support?.[slot.team].medicalLevel??1,facilityInjury:fx.injuryReduction,facilityRecovery:fx.recoveryReduction,durability:player.durability,trait:player.trait,kind:'match',...(m.runoff?{fatigueLoad:RUNNING_CLOCK_FATIGUE}:{}),intensity:Math.min(1,duration/12),contact:contact.get(slot.slot)??0,workload:Math.min(1,prior.fatigue/100)},prior.lastExposure+1,exposureRoll(),exposureRoll());
  if(player.health.injuryHistory>prior.injuryHistory)injuries.push({athleteId:player.id,team:slot.team,health:player.health});
 }
 // Step 103: players off the field recover faster than the huddle rate, during the play and between plays (sideline rate).
 // A player taken out for fatigue keeps the rotation flag until he is back under his position's return threshold, so he
 // does not hop on and off every play; a snap-share rest lasts one play.
 const onField=new Set(lineup.map(p=>p.athleteId));
 for(const team of ['home','away'] as const)for(const player of rosters[team]){
  if(!onField.has(player.id)&&playable(player.health))player.health=restBetweenPlays(player.health,supportStamina(player.stamina,state.support?.[team]),Math.min(120,(duration+restSeconds)*sidelineRecovery(state.support?.[team].trainerLevel)-restSeconds));
  if(onField.has(player.id))player.snaps=(player.snaps??0)+1;
  if(tired.has(player.id)||player.resting&&!onField.has(player.id)&&player.health.fatigue>rotationThresholds(player.position).back)player.resting=true;else delete player.resting;
 }
 return {state:{...state,rosters,lastPlay:playOrdinal,lastSeed:o.seed},replay:{...replay,lineup,injuries,misconduct,disqualifications}};
}
export function resolveCareerScrimmage(m:Match,state:CareerState,o:Pick<Options,'offense'|'defense'|'seed'>,playOrdinal:number,restSeconds=25){
 if(m.phase!=='scrimmage')throw Error('INVALID_PHASE');return resolveCareerPlay(m,state,{attack:o.offense,defense:o.defense,seed:o.seed},playOrdinal,restSeconds);
}
export function unavailableAthletes(state:CareerState){return [...state.rosters.home,...state.rosters.away].filter(p=>!playable(p.health)||p.disqualified).map(p=>p.id);}

 // Flags are recorded as called, not as proof of intent or accepted enforcement.
 // Replay journal keeps full history; player summary retains the latest twelve.
export function recordMisconduct(rosters:CareerRoster,lineup:Assignment[],replay:Replay,play:number):MisconductRecord[]{
 const records:MisconductRecord[]=[],seen=new Set<string>();
 const personal:PenaltyCode[]=['facemask','unnecessary-roughness','roughing-passer','unsportsmanlike','late-hit','roughing-kicker'];
 for(const slot of lineup){
  const p=rosters[slot.team].find(p=>p.id===slot.athleteId)!;
  const prior=p.behavior??freshBehavior(p);
  p.behavior={...prior,recent:[...prior.recent],frustration:clampBehavior(prior.frustration-2),focus:Math.max(0,(prior.focus??0)-5)};
 }
 for(const e of replay.events){
  if(e.kind==='forced-throw'){const slot=lineup.find(p=>p.slot===e.player);if(slot){const q=rosters[slot.team].find(p=>p.id===slot.athleteId)!;q.behavior={...(q.behavior??freshBehavior(q)),forcedThrows:(q.behavior?.forcedThrows??0)+1};}continue;}
  const f=e.foul;if(e.kind!=='penalty'||!f)continue;
  const slot=lineup.find(p=>p.slot===f.player&&p.team===f.team);if(!slot)continue;
  const key=slot.athleteId+':'+e.tick+':'+f.code;if(seen.has(key))continue;seen.add(key);
  const p=rosters[slot.team].find(p=>p.id===slot.athleteId)!;
  const b=p.behavior??freshBehavior(p);
  const unsportsmanlikeFlags=(b.unsportsmanlikeFlags??0)+Number(f.code==='unsportsmanlike');
  const intent:MisconductRecord['intent']=f.intent==='deliberate'?'deliberate':['false-start','delay-of-game','offside'].includes(f.code)?'technical':'undetermined';
  const record:MisconductRecord={play,tick:e.tick,athleteId:slot.athleteId,team:slot.team,code:f.code,spot:f.spot,intent};
  records.push(record);
  p.behavior={...b,unsportsmanlikeFlags,flags:b.flags+1,personalFlags:b.personalFlags+Number(personal.includes(f.code)),deliberateFlags:b.deliberateFlags+Number(intent==='deliberate'),frustration:clampBehavior(b.frustration+(personal.includes(f.code)?6:2)),recent:[...b.recent,record].slice(-12)};
  if(!p.disqualified&&(unsportsmanlikeFlags>=2||f.flagrant===true&&f.intent==='deliberate'&&personal.includes(f.code))){
   p.disqualified={athleteId:p.id,team:slot.team,play,reason:f.flagrant===true&&f.intent==='deliberate'&&personal.includes(f.code)?'flagrant-misconduct':'repeated-unsportsmanlike'};
   delete p.bench;
  }
 }
 return records;
}
