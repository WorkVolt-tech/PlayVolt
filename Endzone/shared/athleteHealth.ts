import type {Position} from './athleteProgress';
import type {Trait} from './athleteTraining';
// Provisional career health tuning, for trusted simulation callers only.
// Fatigue: 0 fresh, 100 exhausted. Time is measured in completed game events, not client clocks.
export type Severity='minor'|'moderate'|'serious';
export type InjuryType='bruise'|'sprain'|'strain'|'joint'|'fracture'|'ligament'|'concussion';
export type Injury={type:InjuryType;severity:Severity;remainingMatches:number;cleared:boolean};
export type Health={fatigue:number;injury:Injury|null;injuryHistory:number;lastExposure:number;lastRecoveryMatch:number};
export type Exposure={position:Position;durability:number;stamina:number;intensity:number;contact:number;workload:number;trait?:Trait|null;medicalLevel?:number;kind:'match'|'training';
 /** Medical centre (P13): fraction of injury risk removed (0–0.15) and of new injury length removed (0–0.3). */
 facilityInjury?:number;facilityRecovery?:number;
 /** Fatigue gained per play relative to the original clock (1 when absent). Injury risk does not use it directly. */
 fatigueLoad?:number};
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
const bounded=(x:number,min:number,max:number)=>Number.isFinite(x)&&x>=min&&x<=max;
const serial=(x:number)=>Number.isSafeInteger(x)&&x>=0;
export function freshHealth():Health{return {fatigue:0,injury:null,injuryHistory:0,lastExposure:0,lastRecoveryMatch:0};}
export function playable(h:Health){return !h.injury||h.injury.cleared||h.injury.severity==='minor'&&h.injury.type!=='concussion';}
export function fatigueMultiplier(h:Health){return clamp(1-h.fatigue*.003-(h.injury&&!h.injury.cleared?.08:0),.62,1);}
export function injuryRisk(h:Health,e:Exposure){
 if(!bounded(h.fatigue,0,100)||!serial(h.injuryHistory)||!bounded(e.durability,1,100)||!bounded(e.stamina,1,100)||!bounded(e.intensity,0,1)||!bounded(e.contact,0,1)||!bounded(e.workload,0,1)||!bounded(e.medicalLevel??1,1,20)||!bounded(e.facilityInjury??0,0,.15)||!bounded(e.facilityRecovery??0,0,.3)||!bounded(e.fatigueLoad??1,.5,4))throw Error('INVALID_EXPOSURE');
 if(e.intensity===0&&e.contact===0)return 0;
 const trench=['OL','DL','LB','FB','RB','TE'].includes(e.position)?1.15:1;
 const trait=e.trait==='Injury Prone'?1.25:1;
 const history=1+Math.min(h.injuryHistory,5)*.06+(h.injury&&!h.injury.cleared?.35:0);
 const medical=(1-Math.min(.19,((e.medicalLevel??1)-1)*.01))*(1-(e.facilityInjury??0));
 const base=e.kind==='match'?.002:.004;
 return clamp(base*(.2+e.intensity*.8+e.contact*1.5)*(1+h.fatigue/100+e.workload*.5)*(1.4-e.durability*.008)*trench*trait*history*medical,.0002,e.kind==='match'?.025:.04);
}
export function resolveExposure(h:Health,e:Exposure,event:number,roll:number,severityRoll:number):Health{
 if(!serial(event)||event<1||!bounded(roll,0,1)||roll===1||!bounded(severityRoll,0,1)||severityRoll===1)throw Error('INVALID_EVENT');
 if(event<=h.lastExposure)return h; // monotonically ordered authoritative exposure IDs
 if(!playable(h))throw Error('NOT_AVAILABLE');
 const risk=injuryRisk(h,e),fatigue=clamp(h.fatigue+(e.intensity*9+e.contact*5+e.workload*3)*(1.3-e.stamina*.006)*(e.fatigueLoad??1),0,100);
 let injury=h.injury,history=h.injuryHistory;
 if(roll<risk){
  const concussion=e.kind==='match'&&e.contact>=.75&&severityRoll>=.97;
  const severity:Severity=concussion||severityRoll>=.92?'serious':severityRoll>=.65?'moderate':'minor';
  const type:InjuryType=concussion?'concussion':severity==='serious'?(severityRoll>=.96?'fracture':'ligament'):severity==='moderate'?(severityRoll>=.82?'joint':'strain'):severityRoll>=.35?'sprain':'bruise';
  const remainingMatches=severity==='serious'?4+Math.min(4,Math.floor((severityRoll-.92)/.08*5)):severity==='moderate'?1+Math.min(2,Math.floor((severityRoll-.65)/.27*3)):1;
  // A better medical centre shortens new injuries; at least one match is always missed.
  const next={severity,type,remainingMatches:Math.max(1,Math.round(remainingMatches*(1-(e.facilityRecovery??0)))),cleared:false};
  // A new minor injury cannot shorten an existing recovery.
  injury=injury&&!injury.cleared&&injury.remainingMatches>next.remainingMatches?injury:next;
  history++;
 }
 return {...h,fatigue,injury,injuryHistory:history,lastExposure:event};
}
export function restBetweenPlays(h:Health,stamina:number,restSeconds:number):Health{
 if(!bounded(stamina,1,100)||!bounded(restSeconds,0,120))throw Error('INVALID_REST');
 return {...h,fatigue:clamp(h.fatigue-restSeconds*(.03+stamina*.001),0,100)};
}
// Called once after an eligible completed match, using its monotonic career match ordinal. Step 123: the match that ends
// the countdown clears the injury. Mirrors endzone_recover_injury (database/injury-clearance-staging.sql).
export function recoverAfterMatch(h:Health,matchOrdinal:number):Health{
 if(!serial(matchOrdinal)||matchOrdinal<1)throw Error('INVALID_MATCH');
 if(matchOrdinal<=h.lastRecoveryMatch)return h;
 if(matchOrdinal!==h.lastRecoveryMatch+1)throw Error('RECOVERY_GAP');
 const injury=h.injury&&!h.injury.cleared?{...h.injury,remainingMatches:Math.max(0,h.injury.remainingMatches-1),cleared:h.injury.remainingMatches<=1}:h.injury;
 return {...h,fatigue:Math.max(0,h.fatigue-45),injury,lastRecoveryMatch:matchOrdinal};
}
// Clears an injury whose countdown is already over; never earlier, and never on a coach's or player's request.
export function medicalClearance(h:Health):Health{
 if(!h.injury||h.injury.cleared)return h;
 if(h.injury.remainingMatches>0)throw Error('RECOVERY_PENDING');
 return {...h,injury:{...h.injury,cleared:true}};
}
export function selectAvailable<T extends {id:string;position:Position;depth:number;health:Health}>(roster:readonly T[],position:Position,used:ReadonlySet<string>):T|null{
 return [...roster].filter(p=>p.position===position&&!used.has(p.id)&&playable(p.health)).sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id))[0]??null;
}
// Age bands agreed with the owner. These are game balance rules, not medical or real-life predictions.
export const ROOKIE_AGE_MIN=19;
export const ROOKIE_AGE_MAX=23;
export const PRIME_AGE_START=24;
export const DECLINE_AGE_START=35;
export const RETIREMENT_WINDOW_START=38;
export const RETIREMENT_WINDOW_END=40;
export type CareerAge={age:number;seasons:number;lastSeason:number};
export function initialCareerAge(age=22):CareerAge{
 if(!Number.isSafeInteger(age)||age<ROOKIE_AGE_MIN||age>ROOKIE_AGE_MAX)throw Error('INVALID_ROOKIE_AGE');
 return {age,seasons:0,lastSeason:0};
}
// Legacy in-memory progression helper. Its ordinal must be a trusted WORLD year,
// never a local league's fixture count. Persistent age uses ageAtWorldYear.
export function finishCareerSeason(a:CareerAge,ordinal:number):CareerAge{
 if(!serial(ordinal)||ordinal<1)throw Error('INVALID_SEASON');
 if(ordinal<=a.lastSeason)return a;
 if(ordinal!==a.lastSeason+1)throw Error('SEASON_GAP');
 return {age:a.age+1,seasons:a.seasons+1,lastSeason:ordinal};
}
// A scouted veteran's debut year can lie before year 1 (Step 124).
export function ageAtWorldYear(debutAge:number,debutYear:number,currentYear:number){
 if(!Number.isSafeInteger(debutAge)||debutAge<ROOKIE_AGE_MIN||debutAge>ROOKIE_AGE_MAX||!Number.isSafeInteger(debutYear)||debutYear<=-60||!Number.isSafeInteger(currentYear)||currentYear<debutYear||!Number.isSafeInteger(debutAge+currentYear-debutYear))throw Error('INVALID_CAREER_YEAR');
 return debutAge+currentYear-debutYear;
}
export type AgingContext={durability?:number;conditioning?:number;injuryHistory?:number};
const annualDecline:Record<Position,number>={QB:.009,RB:.019,FB:.016,WR:.018,TE:.014,OL:.011,DL:.014,LB:.016,CB:.018,S:.015,K:.006,P:.006};
export type AgePhase='rookie'|'earlyPrime'|'establishedVeteran'|'decline'|'retirementWindow'|'extendedCareer';
export type AgeProfile={stage:'developing'|'prime'|'veteran'|'retirement';phase:AgePhase;physicalMultiplier:number;growthMultiplier:number;retirementEligible:boolean;suggestedRetirementAge:number;retirementWindowEnd:number};
export function ageProfile(age:number,position:Position,trait?:Trait|null,context:AgingContext={}):AgeProfile{
 if(!Number.isSafeInteger(age)||age<ROOKIE_AGE_MIN||!Object.prototype.hasOwnProperty.call(annualDecline,position))throw Error('INVALID_AGE');
 const durability=context.durability??50,conditioning=context.conditioning??50,injuries=context.injuryHistory??0;
 if(!bounded(durability,1,100)||!bounded(conditioning,1,100)||!serial(injuries))throw Error('INVALID_AGING_CONTEXT');
 const phase=age<24?'rookie':age<29?'earlyPrime':age<35?'establishedVeteran':age<38?'decline':age<=40?'retirementWindow':'extendedCareer';
 const stage=age<24?'developing':age<35?'prime':age<38?'veteran':'retirement';
 // Physical decline starts at 35, not at 31 for skill positions. Conditioning,
 // durability and injury history soften or accelerate decline without moving the age band.
 const recoveryFactor=clamp(1-(durability-50)*.004-(conditioning-50)*.004+Math.min(injuries,10)*.025+(trait==='Injury Prone'?.12:0),.6,1.65);
 const rate=annualDecline[position]*recoveryFactor*(trait==='Late Bloomer'?.85:1);
 const physicalMultiplier=clamp(1-Math.max(0,age-34)*rate,.65,1);
 const growthMultiplier=age<24?(trait==='Late Bloomer'?1.35:1.25):age<=34?(trait==='Late Bloomer'&&age<=26?1.12:1):age<=37?.85:.7;
 const suggestedRetirementAge=['K','P','QB','OL'].includes(position)?40:['RB','WR','CB'].includes(position)?38:39;
 return {stage,phase,physicalMultiplier,growthMultiplier,retirementEligible:age>=RETIREMENT_WINDOW_START,suggestedRetirementAge,retirementWindowEnd:RETIREMENT_WINDOW_END};
}
// Apply only to physical performance, never erase earned XP, permanent stats,
// skills, accuracy, awareness, intelligence, discipline, or career records.
export function ageAdjustedAttributes(attributes:Readonly<Record<string,number>>,physicalMultiplier:number){
 if(!bounded(physicalMultiplier,.65,1))throw Error('INVALID_AGE_MULTIPLIER');
 const physical=new Set(['speed','acceleration','strength','stamina','agility','jumping','power','throwPower','kickPower','elusiveness']);
 return Object.fromEntries(Object.entries(attributes).map(([k,v])=>[k,physical.has(k)?Math.max(1,v*physicalMultiplier):v]));
}
