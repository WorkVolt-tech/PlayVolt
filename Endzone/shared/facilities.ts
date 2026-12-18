// P13 franchise facilities (Step 39). Provisional balance: every number here is a proposal
// to tune with playtesting. Virtual cents only; the database mirrors costs and is the
// authority for upgrades (database/facilities-staging.sql).
import {STAFF_MAX_LEVEL} from './staff';

export const FACILITIES=['medical-center','gym','training-grounds','scouting-department'] as const;
export type Facility=typeof FACILITIES[number];
export const FACILITY_MAX_LEVEL=20;

// Cost to go from level L to L+1: base × 1.25^(L−1), rounded to whole dollars.
const BASE_CENTS:Record<Facility,number>={'medical-center':60000000,gym:50000000,'training-grounds':45000000,'scouting-department':40000000};
function integer(n:number,min:number,max:number){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
export function facilityUpgradeCost(f:Facility,from:number):number{
 if(!FACILITIES.includes(f)||!integer(from,1,FACILITY_MAX_LEVEL-1))throw Error('INVALID_FACILITY_LEVEL');
 return Math.round(BASE_CENTS[f]*1.25**(from-1)/100)*100;
}
export function facilityTotalCost(f:Facility,to:number):number{
 if(!integer(to,1,FACILITY_MAX_LEVEL))throw Error('INVALID_FACILITY_LEVEL');
 let sum=0;for(let l=1;l<to;l++)sum+=facilityUpgradeCost(f,l);return sum;
}

// Each source (facility level, matching staff level) gives a diminishing share
// 1−0.88^(level−1) of its own cap; facility and staff then combine as independent
// reductions of the remaining gap, so the total never exceeds the effect cap.
const share=(level:number,max:number)=>{if(!integer(level,1,max))throw Error('INVALID_FACILITY_LEVEL');return 1-0.88**(level-1);};
export type FacilityEffects={
 /** Faster recovery from injury (fraction of recovery time saved). */ recoverySpeed:number;
 /** Lower injury risk per exposure (fraction removed). */ injuryRisk:number;
 /** Stamina multiplier bonus (fraction). */ stamina:number;
 /** Extra training XP (fraction). */ trainingXp:number;
 /** Narrower scouting rating ranges (fraction of the range removed). */ scoutingPrecision:number;
};
export const EFFECT_CAPS:FacilityEffects={recoverySpeed:.3,injuryRisk:.15,stamina:.06,trainingXp:.2,scoutingPrecision:.5};
export type FacilityLevels=Record<Facility,number>;
export const baseFacilities=():FacilityLevels=>({'medical-center':1,gym:1,'training-grounds':1,'scouting-department':1});
export function facilityEffects(levels:FacilityLevels,staff:{medicalLevel:number;trainerLevel:number}={medicalLevel:1,trainerLevel:1}):FacilityEffects{
 const combine=(a:number,b:number,cap:number)=>Math.round(cap*(1-(1-a*.7)*(1-b*.3))*1e4)/1e4;
 const medical=share(levels['medical-center'],FACILITY_MAX_LEVEL),gym=share(levels.gym,FACILITY_MAX_LEVEL);
 const grounds=share(levels['training-grounds'],FACILITY_MAX_LEVEL),scouting=share(levels['scouting-department'],FACILITY_MAX_LEVEL);
 const med=share(staff.medicalLevel,STAFF_MAX_LEVEL),trainer=share(staff.trainerLevel,STAFF_MAX_LEVEL);
 // Facility carries 70% of each effect, the matching staff member 30%; scouting has no staff role yet.
 return {recoverySpeed:combine(medical,med,EFFECT_CAPS.recoverySpeed),injuryRisk:combine(medical,med,EFFECT_CAPS.injuryRisk),
  stamina:combine(gym,trainer,EFFECT_CAPS.stamina),trainingXp:combine(grounds,trainer,EFFECT_CAPS.trainingXp),
  scoutingPrecision:combine(scouting,0,EFFECT_CAPS.scoutingPrecision)};
}
