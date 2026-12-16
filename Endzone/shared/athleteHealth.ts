import type {Position} from './athleteProgress';
import type {Trait} from './athleteTraining';
// Provisional career health tuning, for trusted simulation callers only.
// Fatigue: 0 fresh, 100 exhausted. Time is measured in completed game events, not client clocks.
export type Severity='minor'|'moderate'|'serious';
export type InjuryType='bruise'|'sprain'|'strain'|'joint'|'fracture'|'ligament'|'concussion';
export type Injury={type:InjuryType;severity:Severity;remainingMatches:number;cleared:boolean};
export type Health={fatigue:number;injury:Injury|null;injuryHistory:number;lastExposure:number;lastRecoveryMatch:number};
export type Exposure={position:Position;durability:number;stamina:number;intensity:number;contact:number;workload:number;trait?:Trait|null;medicalLevel?:number;kind:'match'|'training'};
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
const bounded=(x:number,min:number,max:number)=>Number.isFinite(x)&&x>=min&&x<=max;
const serial=(x:number)=>Number.isSafeInteger(x)&&x>=0;
export function freshHealth():Health{return {fatigue:0,injury:null,injuryHistory:0,lastExposure:0,lastRecoveryMatch:0};}
export function playable(h:Health){return !h.injury||h.injury.cleared||h.injury.severity==='minor'&&h.injury.type!=='concussion';}
export function fatigueMultiplier(h:Health){return clamp(1-h.fatigue*.003-(h.injury&&!h.injury.cleared?.08:0),.62,1);}
export function injuryRisk(h:Health,e:Exposure){
 if(!bounded(h.fatigue,0,100)||!serial(h.injuryHistory)||!bounded(e.durability,1,100)||!bounded(e.stamina,1,100)||!bounded(e.intensity,0,1)||!bounded(e.contact,0,1)||!bounded(e.workload,0,1)||!bounded(e.medicalLevel??1,1,20))throw Error('INVALID_EXPOSURE');
 if(e.intensity===0&&e.contact===0)return 0;
 const trench=['OL','DL','LB','FB','RB','TE'].includes(e.position)?1.15:1;
 const trait=e.trait==='Injury Prone'?1.25:1;
 const history=1+Math.min(h.injuryHistory,5)*.06+(h.injury&&!h.injury.cleared?.35:0);
 const medical=1-Math.min(.19,((e.medicalLevel??1)-1)*.01);
 const base=e.kind==='match'?.002:.004;
 return clamp(base*(.2+e.intensity*.8+e.contact*1.5)*(1+h.fatigue/100+e.workload*.5)*(1.4-e.durability*.008)*trench*trait*history*medical,.0002,e.kind==='match'?.025:.04);
}
export function resolveExposure(h:Health,e:Exposure,event:number,roll:number,severityRoll:number):Health{
 if(!serial(event)||event<1||!bounded(roll,0,1)||roll===1||!bounded(severityRoll,0,1)||severityRoll===1)throw Error('INVALID_EVENT');
 if(event<=h.lastExposure)return h; // monotonically ordered authoritative exposure IDs
 if(!playable(h))throw Error('NOT_AVAILABLE');
 const risk=injuryRisk(h,e),fatigue=clamp(h.fatigue+(e.intensity*9+e.contact*5+e.workload*3)*(1.3-e.stamina*.006),0,100);
 let injury=h.injury,history=h.injuryHistory;
 if(roll<risk){
  const concussion=e.kind==='match'&&e.contact>=.75&&severityRoll>=.97;
  const severity:Severity=concussion||severityRoll>=.92?'serious':severityRoll>=.65?'moderate':'minor';
  const type:InjuryType=concussion?'concussion':severity==='serious'?(severityRoll>=.96?'fracture':'ligament'):severity==='moderate'?(severityRoll>=.82?'joint':'strain'):severityRoll>=.35?'sprain':'bruise';
  const remainingMatches=severity==='serious'?4+Math.min(4,Math.floor((severityRoll-.92)/.08*5)):severity==='moderate'?1+Math.min(2,Math.floor((severityRoll-.65)/.27*3)):1;
  const next={severity,type,remainingMatches,cleared:false};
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
// Called once after an eligible completed match, using its monotonic career match ordinal.
export function recoverAfterMatch(h:Health,matchOrdinal:number):Health{
 if(!serial(matchOrdinal)||matchOrdinal<1)throw Error('INVALID_MATCH');
 if(matchOrdinal<=h.lastRecoveryMatch)return h;
 if(matchOrdinal!==h.lastRecoveryMatch+1)throw Error('RECOVERY_GAP');
 const injury=h.injury&&!h.injury.cleared?{...h.injury,remainingMatches:Math.max(0,h.injury.remainingMatches-1)}:h.injury;
 return {...h,fatigue:Math.max(0,h.fatigue-45),injury,lastRecoveryMatch:matchOrdinal};
}
// Clearance is a separate trusted medical action; never inferred from a coach/player request.
export function medicalClearance(h:Health):Health{
 if(!h.injury||h.injury.cleared)return h;
 if(h.injury.remainingMatches>0)throw Error('RECOVERY_PENDING');
 return {...h,injury:{...h.injury,cleared:true}};
}
export function selectAvailable<T extends {id:string;position:Position;depth:number;health:Health}>(roster:readonly T[],position:Position,used:ReadonlySet<string>):T|null{
 return [...roster].filter(p=>p.position===position&&!used.has(p.id)&&playable(p.health)).sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id))[0]??null;
}
export type CareerAge={age:number;seasons:number;lastSeason:number};
export function initialCareerAge():CareerAge{return {age:22,seasons:0,lastSeason:0};}
export function finishCareerSeason(a:CareerAge,ordinal:number):CareerAge{
 if(!serial(ordinal)||ordinal<1)throw Error('INVALID_SEASON');
 if(ordinal<=a.lastSeason)return a;
 if(ordinal!==a.lastSeason+1)throw Error('SEASON_GAP');
 return {age:a.age+1,seasons:a.seasons+1,lastSeason:ordinal};
}
export function ageProfile(age:number,position:Position,trait?:Trait|null){
 if(!Number.isInteger(age)||age<18)throw Error('INVALID_AGE');
 const longCareer=['QB','K','P','OL'].includes(position),late=trait==='Late Bloomer'?2:0;
 const primeStart=25+late,declineStart=(longCareer?34:31)+late;
 return {stage:age<primeStart?'developing':age<declineStart?'prime':'veteran',physicalMultiplier:clamp(1-Math.max(0,age-declineStart)*.012,.75,1),retirementEligible:age>=declineStart+5};
}
