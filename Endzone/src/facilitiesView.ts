import {FACILITIES,FACILITY_MAX_LEVEL,facilityEffects,type Facility,type FacilityLevels} from '../shared/facilities';
export type FacilityRow={facility:Facility;level:number;nextCostCents:number|null};
type Lang='en'|'fr';
export function validFacilities(x:unknown):x is FacilityRow[]{
 return Array.isArray(x)&&x.length===FACILITIES.length&&x.every((r,i)=>r&&typeof r==='object'&&r.facility===FACILITIES[i]
  &&Number.isSafeInteger(r.level)&&r.level>=1&&r.level<=FACILITY_MAX_LEVEL
  &&(r.level===FACILITY_MAX_LEVEL?r.nextCostCents===null:Number.isSafeInteger(r.nextCostCents)&&r.nextCostCents>0));
}
export const facilityName=(f:Facility,lang:Lang)=>({
 'medical-center':lang==='fr'?'Centre médical':'Medical centre',gym:lang==='fr'?'Salle de musculation':'Gym',
 'training-grounds':lang==='fr'?'Terrains d’entraînement':'Training grounds','scouting-department':lang==='fr'?'Service de dépistage':'Scouting department'})[f];
const pct=(v:number)=>(Math.round(v*1000)/10)+' %';
/** Planned effect of one facility at its current level (facility share only, staff not included). */
export function facilityEffectLine(rows:FacilityRow[],f:Facility,lang:Lang){
 const levels=Object.fromEntries(rows.map(r=>[r.facility,r.level])) as FacilityLevels;
 const e=facilityEffects(levels),fr=lang==='fr';
 switch(f){
  case 'medical-center':return (fr?'Récupération ':'Recovery ')+'+'+pct(e.recoverySpeed)+' · '+(fr?'risque de blessure ':'injury risk ')+'−'+pct(e.injuryRisk);
  case 'gym':return (fr?'Endurance ':'Stamina ')+'+'+pct(e.stamina);
  case 'training-grounds':return (fr?'XP d’entraînement ':'Training XP ')+'+'+pct(e.trainingXp);
  case 'scouting-department':return (fr?'Précision du dépistage ':'Scouting precision ')+'+'+pct(e.scoutingPrecision);
 }
}
