// Trusted server adapter; never expose snapshot bindings as public replay data.
import {CAREER_RUNOFF} from '../shared/gameClock';
import {startingMorale,validMorale} from '../shared/morale';
import {validMatchPersonality,type MatchPersonality} from '../shared/personality';
import {validEvolvingTraits,evolvingRatingEffects,type EvolvingTrait} from '../shared/evolvingTraits';
import {chemistryBonus} from '../shared/chemistry';
import {positions,positionAttributes,attributeCap,type Position} from '../shared/athleteProgress';
import {validMatchSkills,validMatchSpecialization,type MatchSpecialization,type MatchSkills} from '../shared/athleteSkills';
import {TRAITS,type Trait} from '../shared/athleteTraining';
import {frozenGear,effectiveGearAttributes,gearAppearance,aiMatchGear,MANUFACTURERS,type ManufacturerId} from '../shared/equipment';
import {PERSONALITIES,validLifestyleInputs,lifestyleMood,lifestyleBehavior,type Personality,type LifestyleInputs} from '../shared/lifestyleMood';
import {AI_SKIN_TONES} from '../shared/aiIdentity';
import {ageProfile,ROOKIE_AGE_MIN,type Health} from '../shared/athleteHealth';
import type {CareerPlayer,CareerRoster} from '../shared/careerScrimmage';
import {createCareerSession} from './careerSession';
import {validBehaviorProgress,validCoachRelationship,type BehaviorProgress,type CoachRelationship} from '../shared/behaviorProgress';
import {validLeadership,type LeadershipProfile,leadershipRank} from '../shared/coachDiscipline';
import type {StaffSupport} from '../shared/staff';
import type {Team} from '../shared/football';
export type AiStatOffsets={speed:number;acceleration:number;strength:number;skill:number};
export type LockedPlayer={id:string;rosterUser:string;slot:number;position:Position;depth:number;age?:number;rating:number|null;/** Step 106: a scouted computer player's stat profile (offsets around his rating); null for older players. */aiStats?:AiStatOffsets|null;contractId:string|null;athleteUser:string|null;athleteSlot:number|null;attributes:Record<string,number>|null;trait:Trait|null;progressionRevision:number|null;health:Health;healthRevision:number;behaviorProgress?:BehaviorProgress;relationship?:CoachRelationship;skills?:MatchSkills|null;level?:number|null;specialization?:number|null;specializationRank?:number|null;equipment?:unknown;aiSponsorGear?:unknown;aiOwnedGear?:unknown;aiName?:string|null;aiSkinTone?:string|null;aiLifestyle?:{personality:Personality;inputs:LifestyleInputs}|null;lifestyle?:{personality:Personality;inputs:LifestyleInputs}|null};
export type LockedMatchRoster={matchId:string;homeUser:string;awayUser:string;status:'locked'|'settled'|'aborted';home:LockedPlayer[];away:LockedPlayer[];sponsors?:Partial<Record<Team,ManufacturerId|null>>;support?:Record<Team,StaffSupport>;leadership?:Record<Team,LeadershipProfile>;
 /** Persistent morale per lineup player ID (Step 44), frozen at capture. */ morale?:Record<string,number>;
 /** Personality per lineup player ID (Step 46): discipline, composure, temperament. */ personality?:Record<string,MatchPersonality>;
 /** Earned evolving traits per lineup player ID (Step 47); players without traits are omitted. */ evolving?:Record<string,EvolvingTrait[]>;
 /** Team chemistry 0–100 per side (Step 50), frozen at capture. */ chemistry?:Record<Team,number>;
 /** Step 108: the away side is a computer team (awayUser = its team ID); its coach AI calls its plays. */ cpu?:'away'|'both';cpuTeam?:{teamId:string;name:string;coach:string;color:string;tier:number}};
export type PlayerBinding={id:string;team:Team;rosterUser:string;slot:number;contractId:string|null;athleteUser:string|null;athleteSlot:number|null;healthRevision:number;progressionRevision:number|null};
const number=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const integer=(x:unknown,min:number,max:number)=>number(x,min,max)&&Number.isSafeInteger(x);
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function validHealth(h:Health){return !!h&&number(h.fatigue,0,100)&&integer(h.injuryHistory,0,Number.MAX_SAFE_INTEGER)&&integer(h.lastExposure,0,Number.MAX_SAFE_INTEGER)&&integer(h.lastRecoveryMatch,0,Number.MAX_SAFE_INTEGER)&&(h.injury===null||!!h.injury&&integer(h.injury.remainingMatches,0,8)&&typeof h.injury.cleared==='boolean'&&(!h.injury.cleared||h.injury.remainingMatches===0)&&({minor:['bruise','sprain'],moderate:['strain','joint'],serious:['fracture','ligament','concussion']}[h.injury.severity]??[]).includes(h.injury.type));}
const skillKeys:Record<Position,readonly string[]>={QB:['throwAccuracy','awareness'],RB:['ballSecurity','elusiveness','agility'],FB:['blocking','power','ballSecurity'],WR:['catching','routes','jumping'],TE:['catching','blocking','routes'],OL:['passBlocking','runBlocking','footwork'],DL:['passRush','blockShedding','tackling'],LB:['tackling','reaction','coverage'],CB:['coverage','interception','reaction'],S:['coverage','awareness','tackling'],K:['kickAccuracy','consistency','composure'],P:['placement','consistency','composure']};
export function adaptLockedRoster(snapshot:LockedMatchRoster){
 if(snapshot.morale!==undefined){
  const ids=new Set([...snapshot.home,...snapshot.away].map(p=>p.id));
  if(!snapshot.morale||typeof snapshot.morale!=='object'||Array.isArray(snapshot.morale)||Object.entries(snapshot.morale).some(([k,v])=>!ids.has(k)||!validMorale(v)))throw Error('INVALID_MORALE_SNAPSHOT');
 }
 if(snapshot.evolving!==undefined){
  const ids=new Set([...snapshot.home,...snapshot.away].map(p=>p.id));
  if(!snapshot.evolving||typeof snapshot.evolving!=='object'||Array.isArray(snapshot.evolving)||Object.entries(snapshot.evolving).some(([k,v])=>!ids.has(k)||!validEvolvingTraits(v)||v.length===0))throw Error('INVALID_EVOLVING_TRAITS');
 }
 if(snapshot.personality!==undefined){
  const ids=new Set([...snapshot.home,...snapshot.away].map(p=>p.id));
  if(!snapshot.personality||typeof snapshot.personality!=='object'||Array.isArray(snapshot.personality)||Object.entries(snapshot.personality).some(([k,v])=>!ids.has(k)||!validMatchPersonality(v)))throw Error('INVALID_PERSONALITY_SNAPSHOT');
 }
 if(!uuid(snapshot.matchId)||!uuid(snapshot.homeUser)||!uuid(snapshot.awayUser)||snapshot.homeUser===snapshot.awayUser||snapshot.status!=='locked')throw Error('INVALID_LOCKED_MATCH');
 if(snapshot.cpu!==undefined&&(!['away','both'].includes(snapshot.cpu)||snapshot.away.some(p=>p.contractId!==null)||snapshot.cpu==='both'&&snapshot.home.some(p=>p.contractId!==null)))throw Error('INVALID_LOCKED_MATCH');
 if(snapshot.sponsors!==undefined&&(!snapshot.sponsors||typeof snapshot.sponsors!=='object'||Array.isArray(snapshot.sponsors)||Object.entries(snapshot.sponsors).some(([side,brand])=>!['home','away'].includes(side)||brand!==null&&!MANUFACTURERS.some(m=>m.id===brand))))throw Error('INVALID_TEAM_SPONSOR');
 const rosters:CareerRoster={home:[],away:[]},bindings:PlayerBinding[]=[],athletes=new Set<string>(),contracts=new Set<string>();
 for(const team of ['home','away'] as const){
  const rows=snapshot[team],owner=team==='home'?snapshot.homeUser:snapshot.awayUser,slots=new Set<number>(),depths=new Set<string>();
  if(!Array.isArray(rows)||rows.length<22||rows.length>53)throw Error('INVALID_ROSTER');
  for(const p of rows){
   if(!p||!integer(p.slot,1,53)||p.id!==snapshot.matchId+':'+team+':'+p.slot||p.rosterUser!==owner||!positions.includes(p.position)||!integer(p.depth,1,53)||slots.has(p.slot)||depths.has(p.position+':'+p.depth)||!validHealth(p.health)||!integer(p.healthRevision,0,Number.MAX_SAFE_INTEGER))throw Error('INVALID_ROSTER_PLAYER');
   if(p.age!==undefined&&!integer(p.age,ROOKIE_AGE_MIN,Number.MAX_SAFE_INTEGER))throw Error('INVALID_ROSTER_PLAYER');
   slots.add(p.slot);depths.add(p.position+':'+p.depth);
   let player:CareerPlayer;
   if(p.contractId===null){
    if(p.equipment!=null||p.specialization!=null||p.specializationRank!=null||p.skills!=null||p.athleteUser!==null||p.athleteSlot!==null||p.attributes!==null||p.trait!==null||p.progressionRevision!==null||!number(p.rating,1,100))throw Error('INVALID_AI_BINDING');
    const rating=p.rating!;
    // Step 106: a scouted computer player's own stat profile; older computer players have none (all stats = rating).
    if(p.aiStats!=null&&!validAiStats(p.aiStats))throw Error('INVALID_AI_BINDING');
    const o=p.aiStats??{speed:0,acceleration:0,strength:0,skill:0};
    const gear=aiMatchGear(p.position,rating,p.aiSponsorGear,p.aiOwnedGear),b=gear.bonuses;
    const cap=(value:number)=>Math.max(1,Math.min(100,value));
    const skillBonus=skillKeys[p.position].reduce((n,k)=>n+(b[k]??0),0)/skillKeys[p.position].length;
    player={id:p.id,position:p.position,depth:p.depth,appearance:gear.appearance,ratings:{speed:cap(rating+o.speed+(b.speed??0)),acceleration:cap(rating+o.acceleration+(b.acceleration??b.agility??b.reaction??b.footwork??b.speed??0)),strength:cap(rating+o.strength+(p.position==='K'||p.position==='P'?b.kickPower??0:p.position==='QB'?b.throwPower??0:b.strength??0)),skill:cap(rating+o.skill+skillBonus+(b.intelligence??0)*.5),discipline:cap(70+(b.discipline??0)),composure:cap(70+(b.composure??0)+(b.confidence??0)*.5),catching:cap(rating+(b.catching??0)),jumping:cap(rating+(b.jumping??0)),interception:cap(rating+(b.interception??0)),agility:cap(rating+(b.agility??0)),power:cap(rating+(b.power??0)),ballSecurity:cap(rating+(b.ballSecurity??0)),elusiveness:cap(rating+(b.elusiveness??0)),...(p.position==='QB'?{awareness:cap(rating+o.skill+(b.awareness??0)+(b.intelligence??0)*.5)}:{})},stamina:cap(50+(b.stamina??0)),durability:cap(50+(b.durability??0)),health:structuredClone(p.health)};
   }else{
    if(p.aiSponsorGear!=null||p.aiOwnedGear!=null||p.aiLifestyle!=null||!uuid(p.contractId)||!uuid(p.athleteUser)||!integer(p.athleteSlot,1,3)||p.rating!==null||!p.attributes||!integer(p.progressionRevision,0,Number.MAX_SAFE_INTEGER)||p.trait!==null&&!TRAITS.includes(p.trait))throw Error('INVALID_ATHLETE_BINDING');
    const identity=p.athleteUser+':'+p.athleteSlot;
    if(athletes.has(identity)||contracts.has(p.contractId))throw Error('DUPLICATE_ATHLETE');
    athletes.add(identity);contracts.add(p.contractId);
    if(p.skills!==undefined&&!validMatchSkills(p.position,p.level??0,p.skills))throw Error('INVALID_ATHLETE_SKILLS');
    if((p.specialization!==undefined||p.specializationRank!==undefined)&&!validMatchSpecialization(p.level??0,p.specialization,p.specializationRank))throw Error('INVALID_ATHLETE_SPECIALIZATION');
    const specialization=p.specialization!=null?{path:p.specialization,rank:p.specializationRank} as MatchSpecialization:undefined;
    const base=p.attributes,keys=['stamina','discipline','durability','confidence','intelligence','strength','speed',...positionAttributes[p.position]];
    if(Object.keys(base).length!==keys.length||keys.some(k=>!integer(base[k],1,attributeCap(p.position,k))))throw Error('INVALID_ATTRIBUTES');
    const loadout=p.equipment==null?{}:frozenGear(p.equipment,p.position,p.level??0);
    if(p.equipment!=null&&!integer(p.level,1,100))throw Error('INVALID_EQUIPMENT_LEVEL');
    const attrs=effectiveGearAttributes(base,loadout,p.position,p.level??1);
    const skill=skillKeys[p.position].reduce((n,k)=>n+attrs[k],0)/skillKeys[p.position].length;
    const acceleration=attrs.acceleration??attrs.agility??attrs.reaction??attrs.footwork??attrs.speed;
    player={id:p.id,position:p.position,depth:p.depth,specialization,appearance:gearAppearance(loadout),ratings:{skills:p.skills??undefined,speed:attrs.speed,acceleration,strength:attrs.kickPower??attrs.throwPower??attrs.strength,skill:Math.min(100,skill+(attrs.intelligence-base.intelligence)*.5),discipline:attrs.discipline,composure:Math.min(100,(attrs.composure??70)+(attrs.confidence-base.confidence)*.5),agility:attrs.agility,...(p.position==='LB'?{pursuit:attrs.pursuit}:p.position==='S'?{pursuit:attrs.awareness}:{}),jumping:attrs.jumping,catching:attrs.catching,interception:attrs.interception,elusiveness:attrs.elusiveness,power:attrs.power,ballSecurity:attrs.ballSecurity,...(p.position==='QB'?{awareness:Math.min(100,attrs.awareness+(attrs.intelligence-base.intelligence)*.5)}:{})},stamina:attrs.stamina,durability:attrs.durability,trait:p.trait,health:structuredClone(p.health)};
   }
   // Only the locked, server-captured age is used. Apply once to the effective
   // match ratings after equipment; never modify earned attributes or skill,
   // accuracy/composure/discipline, health revisions or durability.
   if(p.age!==undefined){
    player.age=p.age;
    const factor=ageProfile(p.age,player.position,player.trait,{durability:player.durability,conditioning:player.stamina,injuryHistory:player.health.injuryHistory}).physicalMultiplier;
    for(const key of ['speed','acceleration','strength','agility','jumping','power','elusiveness'] as const){
     const value=player.ratings[key];if(value!==undefined)player.ratings[key]=Math.max(1,value*factor);
    }
    player.stamina=Math.max(1,player.stamina*factor);
   }
   if(p.aiName!=null||p.aiSkinTone!=null){
    if(p.contractId!==null||(p.aiName!=null&&(typeof p.aiName!=='string'||p.aiName.length<2||p.aiName.length>40))||(p.aiSkinTone!=null&&!AI_SKIN_TONES.some(t=>t===p.aiSkinTone)))throw Error('INVALID_AI_IDENTITY');
    if(p.aiName!=null)player.name=p.aiName;
    if(p.aiSkinTone!=null)player.appearance={...player.appearance,skinTone:p.aiSkinTone};
   }
   // Personality baseline (Step 46) before lifestyle mood adjusts composure/temperament on top.
   const persona=snapshot.personality?.[p.id];
   if(persona){player.ratings.discipline=persona.discipline;player.ratings.composure=persona.composure;player.ratings.temperament=persona.temperament;
    if(persona.ambition!==undefined&&persona.respect!==undefined){player.ratings.ambition=persona.ambition;player.ratings.respect=persona.respect;}}
   const evolving=snapshot.evolving?.[p.id];
   if(evolving){
    const fx=evolvingRatingEffects(evolving),bound=(v:number)=>Math.max(0,Math.min(100,v));
    player.evolving=[...evolving];
    if(fx.discipline)player.ratings.discipline=bound((player.ratings.discipline??70)+fx.discipline);
    if(fx.composure)player.ratings.composure=bound((player.ratings.composure??70)+fx.composure);
    if(fx.temperament)player.ratings.temperament=bound((player.ratings.temperament??70)+fx.temperament);
   }
   if(p.lifestyle!=null&&p.contractId===null)throw Error('INVALID_LIFESTYLE_SNAPSHOT');
   const lifestyle=p.contractId===null?p.aiLifestyle:p.lifestyle;
   if(lifestyle!=null){
    if(!PERSONALITIES.includes(lifestyle.personality)||!validLifestyleInputs(lifestyle.inputs))throw Error('INVALID_LIFESTYLE_SNAPSHOT');
    const mood=lifestyleMood(lifestyle.personality,lifestyle.inputs),effect=lifestyleBehavior(mood);
    player.ratings.composure=Math.min(100,(player.ratings.composure??70)+effect.composure);
    player.ratings.temperament=Math.max(0,(player.ratings.temperament??70)-effect.egoPressure*3);
    player.lifestyleMorale=Math.min(100,70+effect.confidence+Math.floor((mood.happiness-50)/8));
   }
   if(snapshot.morale!==undefined)player.lifestyleMorale=startingMorale(snapshot.morale[p.id],player.lifestyleMorale);
   if(p.behaviorProgress!==undefined){if(!validBehaviorProgress(p.behaviorProgress))throw Error('INVALID_BEHAVIOR_PROGRESS');player.behaviorProgress=structuredClone(p.behaviorProgress);}
   if(p.relationship!==undefined){if(!validCoachRelationship(p.relationship))throw Error('INVALID_COACH_RELATIONSHIP');player.relationship=structuredClone(p.relationship);}
   rosters[team].push(player);bindings.push({id:p.id,team,rosterUser:owner,slot:p.slot,contractId:p.contractId,athleteUser:p.athleteUser,athleteSlot:p.athleteSlot,healthRevision:p.healthRevision,progressionRevision:p.progressionRevision});
  }
 }
 if(snapshot.chemistry!==undefined){
  const c=snapshot.chemistry;
  if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).length!==2||!(['home','away'] as const).every(side=>integer(c[side],0,100)))throw Error('INVALID_CHEMISTRY_SNAPSHOT');
  // Team chemistry (Step 50): execution bonus −2…+3 on every player's skill rating.
  for(const side of ['home','away'] as const){const bonus=chemistryBonus(c[side]);if(bonus)for(const p of rosters[side])p.ratings.skill=Math.max(0,Math.min(100,p.ratings.skill+bonus));}
 }
 if(snapshot.leadership!==undefined){for(const side of ['home','away'] as const)if(!validLeadership(snapshot.leadership?.[side]))throw Error('INVALID_LEADERSHIP_PROFILE');
  // Mental Preparation (Step 48): the whole team starts composed, +1 composure per rank.
  for(const side of ['home','away'] as const){const prep=leadershipRank(snapshot.leadership![side],'Mental Preparation');
   if(prep>0)for(const p of rosters[side])p.ratings.composure=Math.min(100,(p.ratings.composure??70)+prep);}}
 if(snapshot.support!==undefined){for(const side of ['home','away'] as const){const s=snapshot.support?.[side];if(!s||!integer(s.medicalLevel,1,20)||!integer(s.trainerLevel,1,20)
   ||(s.medicalCenter!==undefined&&!integer(s.medicalCenter,1,20))||(s.gym!==undefined&&!integer(s.gym,1,20))||(s.lockerRoom!==undefined&&!integer(s.lockerRoom,1,20))
   ||Object.keys(s).some(k=>!['medicalLevel','trainerLevel','medicalCenter','gym','lockerRoom'].includes(k)))throw Error('INVALID_STAFF_SUPPORT');}}
 return {rosters,bindings};
}
export function createRegisteredCareerSession(snapshot:LockedMatchRoster,seed:number,openingReceiver:Team='home',quarterSeconds=180){
 const {rosters,bindings}=adaptLockedRoster(snapshot);
 const session=createCareerSession(snapshot.matchId,seed,rosters,openingReceiver,quarterSeconds);
 session.football.runoff=CAREER_RUNOFF;
 if(snapshot.support)session.career.support=structuredClone(snapshot.support);
 return {session,bindings,homeUser:snapshot.homeUser,awayUser:snapshot.awayUser};
}

const AI_STAT_KEYS=['speed','acceleration','strength','skill'] as const;
export function validAiStats(v:unknown):v is AiStatOffsets{
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===4&&AI_STAT_KEYS.every(k=>Number.isInteger((v as Record<string,unknown>)[k])&&Math.abs((v as Record<string,number>)[k])<=15);
}
