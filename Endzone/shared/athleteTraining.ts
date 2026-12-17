import {grantXP,type AthleteProgress,type Position} from './athleteProgress';
import {ageProfile} from './athleteHealth';
export const TRAITS=['Late Bloomer','Natural Leader','Injury Prone','Quick Learner','Workhorse','Clutch Performer','Raw Talent'] as const;
export type Trait=typeof TRAITS[number];
export const AI_RARITY=[{name:'Common',weight:4000,potential:60},{name:'Uncommon',weight:3000,potential:68},{name:'Rare',weight:1800,potential:76},{name:'Epic',weight:800,potential:84},{name:'Legendary',weight:350,potential:92},{name:'Generational',weight:50,potential:98}] as const;
export const USER_POTENTIAL=75;
export const FILM_STUDY_XP=50;
export const FILM_STUDY_COOLDOWN_MS=24*60*60*1000;
// Trusted caller supplies a seeded uniform integer, not a user-controlled roll.
export function aiTalent(roll:number){if(!Number.isInteger(roll)||roll<0||roll>=10000)throw Error('INVALID_ROLL');let n=roll;for(const rarity of AI_RARITY){if(n<rarity.weight)return rarity;n-=rarity.weight;}throw Error('INVALID_DISTRIBUTION');}
export function filmStudy(p:AthleteProgress,now:number,last:number|null){
 if(!Number.isSafeInteger(now)||now<0||last!==null&&(!Number.isSafeInteger(last)||last<0||last>now))throw Error('INVALID_TIME');
 if(last!==null&&now-last<FILM_STUDY_COOLDOWN_MS)throw Error('TRAINING_COOLDOWN');
 const progress=grantXP(p,FILM_STUDY_XP);
 return {progress,awardedXP:progress.xp-p.xp,nextAt:now+FILM_STUDY_COOLDOWN_MS};
}

// Future physical workout progression: fractional gains are retained until
// the workout ledger converts them into earned progression. Mental film study
// and already-earned attributes are intentionally outside this multiplier.
export function physicalWorkoutGain(baseGain:number,age:number,position:Position,trait?:Trait|null){
 if(!Number.isFinite(baseGain)||baseGain<0)throw Error('INVALID_WORKOUT_GAIN');
 const gain=baseGain*ageProfile(age,position,trait).growthMultiplier;
 if(!Number.isFinite(gain))throw Error('INVALID_WORKOUT_GAIN');
 return gain;
}
