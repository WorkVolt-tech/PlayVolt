import {attributeCap,type AthleteProgress} from './athleteProgress';
import {physicalWorkoutGain,type Trait} from './athleteTraining';
export const PHYSICAL_WORKOUT_ATTRIBUTES=['speed','strength','stamina','acceleration','agility','jumping','power','throwPower','kickPower','elusiveness'] as const;
export const PHYSICAL_COOLDOWN_HOURS=24,WORKOUT_FATIGUE=20,MAX_WORKOUT_FATIGUE=60,RECOVERY_FATIGUE=30,WORKOUT_XP=50;
export function physicalTrainingAttributes(p:AthleteProgress){return PHYSICAL_WORKOUT_ATTRIBUTES.filter(k=>Object.hasOwn(p.attributes,k)).map(k=>({key:k,value:p.attributes[k],cap:attributeCap(p.position,k)}));}
export function workoutGrowthUnits(age:number,position:AthleteProgress['position'],trait?:Trait|null){return Math.round(physicalWorkoutGain(100,age,position,trait));}
export function workoutProjection(value:number,cap:number,carry:number,units:number){
 if(![value,cap,carry,units].every(Number.isSafeInteger)||value<1||cap<value||cap>100||carry<0||carry>99||units<70||units>135)throw Error('INVALID_WORKOUT');
 const total=carry+units,points=Math.min(cap-value,Math.floor(total/100));return {points,carry:value+points===cap?0:total%100};
}
