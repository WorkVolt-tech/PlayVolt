// P13 franchise facilities (Step 39). Provisional balance: every number here is a proposal
// to tune with playtesting. Virtual cents only; the database mirrors costs and is the
// authority for upgrades (database/facilities-staging.sql).
export const FACILITIES=['medical-center','gym','training-grounds','scouting-department','stadium','locker-room','youth-academy'] as const;
export type Facility=typeof FACILITIES[number];
export const FACILITY_MAX_LEVEL=20;

// Cost to go from level L to L+1: base × 1.25^(L−1), rounded to whole dollars.
const BASE_CENTS:Record<Facility,number>={'medical-center':60000000,gym:50000000,'training-grounds':45000000,'scouting-department':40000000,stadium:80000000,'locker-room':35000000,'youth-academy':50000000};
function integer(n:number,min:number,max:number){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
export function facilityUpgradeCost(f:Facility,from:number):number{
 if(!FACILITIES.includes(f)||!integer(from,1,FACILITY_MAX_LEVEL-1))throw Error('INVALID_FACILITY_LEVEL');
 return Math.round(BASE_CENTS[f]*1.25**(from-1)/100)*100;
}
export function facilityTotalCost(f:Facility,to:number):number{
 if(!integer(to,1,FACILITY_MAX_LEVEL))throw Error('INVALID_FACILITY_LEVEL');
 let sum=0;for(let l=1;l<to;l++)sum+=facilityUpgradeCost(f,l);return sum;
}

// Each facility level gives a diminishing share 1−0.88^(level−1) of its effect cap.
// Staff have their own separate engine effects (staff.ts), so facility effects never
// count staff again; the two multiply in the engine and stay bounded.
const share=(level:number)=>{if(!integer(level,1,FACILITY_MAX_LEVEL))throw Error('INVALID_FACILITY_LEVEL');return 1-0.88**(level-1);};
export type FacilityEffects={
 /** Faster recovery from injury (fraction of recovery time saved). */ recoverySpeed:number;
 /** Lower injury risk per exposure (fraction removed). */ injuryRisk:number;
 /** Stamina multiplier bonus (fraction). */ stamina:number;
 /** Extra training XP (fraction). */ trainingXp:number;
 /** Narrower scouting rating ranges (fraction of the range removed). */ scoutingPrecision:number;
 /** Ticket income per settled home league game, virtual cents (Step 42). */ ticketIncomeCents:number;
 /** Discipline rating points added in matches. */ discipline:number;
 /** Rating points added to rookies replacing retired AI players. */ rookieRating:number;
};
// Stadium: $150k base per home league game, up to +$450k. Locker room: up to +4 discipline. Academy: up to +8 rookie rating.
export const TICKET_BASE_CENTS=15000000;
export const EFFECT_CAPS:FacilityEffects={recoverySpeed:.3,injuryRisk:.15,stamina:.06,trainingXp:.2,scoutingPrecision:.5,ticketIncomeCents:TICKET_BASE_CENTS+45000000,discipline:4,rookieRating:8};
export type FacilityLevels=Record<Facility,number>;
export const baseFacilities=():FacilityLevels=>({'medical-center':1,gym:1,'training-grounds':1,'scouting-department':1,stadium:1,'locker-room':1,'youth-academy':1});
export function facilityEffects(levels:FacilityLevels):FacilityEffects{
 const r=(v:number)=>Math.round(v*1e4)/1e4;
 const medical=share(levels['medical-center']);
 return {recoverySpeed:r(EFFECT_CAPS.recoverySpeed*medical),injuryRisk:r(EFFECT_CAPS.injuryRisk*medical),
  stamina:r(EFFECT_CAPS.stamina*share(levels.gym)),trainingXp:r(EFFECT_CAPS.trainingXp*share(levels['training-grounds'])),
  scoutingPrecision:r(EFFECT_CAPS.scoutingPrecision*share(levels['scouting-department'])),
  ticketIncomeCents:TICKET_BASE_CENTS+Math.round(45000000*share(levels.stadium)/100)*100,
  discipline:Math.round(4*share(levels['locker-room'])),rookieRating:Math.round(8*share(levels['youth-academy']))};
}
/** Match-time effects frozen in a career roster snapshot (missing levels = 1, no effect). */
export function matchFacilityEffects(support?:{medicalCenter?:number;gym?:number;lockerRoom?:number}){
 const e=facilityEffects({...baseFacilities(),'medical-center':support?.medicalCenter??1,gym:support?.gym??1,'locker-room':support?.lockerRoom??1});
 return {injuryReduction:e.injuryRisk,recoveryReduction:e.recoverySpeed,staminaBonus:e.stamina,disciplineBonus:e.discipline};
}
/** Training XP for a contracted athlete at a team's training grounds level (mirrors the database). */
export function trainingXpWithGrounds(base:number,groundsLevel:number){
 if(!integer(base,0,1000))throw Error('INVALID_TRAINING_XP');
 return Math.round(base*(1+facilityEffects({...baseFacilities(),'training-grounds':groundsLevel}).trainingXp));
}

