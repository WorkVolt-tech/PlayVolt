import {describe,it,expect} from 'vitest';
import {FACILITIES,FACILITY_MAX_LEVEL,EFFECT_CAPS,baseFacilities,facilityEffects,facilityTotalCost,facilityUpgradeCost,matchFacilityEffects,trainingXpWithGrounds} from './facilities';
describe('facility costs',()=>{
 it('grow 25% per level in whole dollars and match the database reference values',()=>{
  expect(facilityUpgradeCost('medical-center',1)).toBe(60000000);
  expect(facilityUpgradeCost('medical-center',10)).toBe(447034800);
  expect(facilityUpgradeCost('gym',19)).toBe(2775557600);
  expect(facilityUpgradeCost('training-grounds',2)).toBe(56250000);
  expect(facilityTotalCost('medical-center',20)).toBe(16413345400);
  for(const f of FACILITIES)for(let l=1;l<FACILITY_MAX_LEVEL;l++){const c=facilityUpgradeCost(f,l);expect(c%100).toBe(0);if(l>1)expect(c).toBeGreaterThan(facilityUpgradeCost(f,l-1));}
 });
 it('rejects invalid levels and facilities',()=>{
  expect(()=>facilityUpgradeCost('gym',20)).toThrow('INVALID_FACILITY_LEVEL');
  expect(()=>facilityUpgradeCost('gym',0)).toThrow();
  expect(()=>facilityUpgradeCost('pool' as 'gym',1)).toThrow();
  expect(facilityTotalCost('gym',1)).toBe(0);
 });
});
describe('facility effects',()=>{
 it('start at zero, rise with diminishing returns and never pass the caps',()=>{
  const zero=facilityEffects(baseFacilities());
  expect({...zero,ticketIncomeCents:0}).toEqual({recoverySpeed:0,injuryRisk:0,stamina:0,trainingXp:0,signingDiscountPct:0,ticketIncomeCents:0,discipline:0,rookieRating:0});
  expect(zero.ticketIncomeCents).toBe(15000000);
  const at=(l:number)=>facilityEffects({...baseFacilities(),'medical-center':l}).recoverySpeed;
  expect(at(2)).toBeGreaterThan(0);
  expect(at(11)-at(10)).toBeLessThan(at(2)-at(1));
  const max=facilityEffects({'medical-center':20,gym:20,'training-grounds':20,'scouting-department':20,stadium:20,'locker-room':20,'youth-academy':20});
  for(const k of Object.keys(EFFECT_CAPS) as (keyof typeof EFFECT_CAPS)[]){expect(max[k]).toBeGreaterThan(0);expect(max[k]).toBeLessThanOrEqual(EFFECT_CAPS[k]);}
 });
 it('gives the match engine only medical centre and gym effects, none at level 1',()=>{
  expect(matchFacilityEffects()).toEqual({injuryReduction:0,recoveryReduction:0,staminaBonus:0,disciplineBonus:0});
  const top=matchFacilityEffects({medicalCenter:20,gym:20});
  expect(top.injuryReduction).toBeGreaterThan(.13);expect(top.injuryReduction).toBeLessThanOrEqual(EFFECT_CAPS.injuryRisk);
  expect(top.recoveryReduction).toBeLessThanOrEqual(EFFECT_CAPS.recoverySpeed);expect(top.staminaBonus).toBeLessThanOrEqual(EFFECT_CAPS.stamina);
  expect(()=>facilityEffects({...baseFacilities(),gym:21})).toThrow();
 });
});

import {injuryRisk,resolveExposure,freshHealth} from './athleteHealth';
import {supportStamina} from './careerScrimmage';
describe('facility effects in the match engine',()=>{
 const e={position:'RB' as const,durability:60,stamina:60,intensity:.8,contact:.9,workload:.4,kind:'match' as const};
 it('the medical centre lowers injury risk on top of medical staff, within bounds',()=>{
  const base=injuryRisk(freshHealth(),{...e,medicalLevel:10});
  const fx=matchFacilityEffects({medicalCenter:20});
  const better=injuryRisk(freshHealth(),{...e,medicalLevel:10,facilityInjury:fx.injuryReduction});
  expect(better).toBeLessThan(base);expect(better/base).toBeCloseTo(1-fx.injuryReduction,6);
  expect(()=>injuryRisk(freshHealth(),{...e,facilityInjury:.2})).toThrow('INVALID_EXPOSURE');
 });
 it('shortens new injuries but always costs at least one match',()=>{
  // roll 0 forces an injury; severity 0.99 → serious, 8 matches without a medical centre.
  const plain=resolveExposure(freshHealth(),e,1,0,.99).injury!;
  const fx=matchFacilityEffects({medicalCenter:20});
  const treated=resolveExposure(freshHealth(),{...e,facilityRecovery:fx.recoveryReduction},1,0,.99).injury!;
  expect(plain.remainingMatches).toBe(8);expect(treated.remainingMatches).toBe(Math.round(8*(1-fx.recoveryReduction)));
  expect(treated.severity).toBe(plain.severity);expect(treated.type).toBe(plain.type);
  expect(resolveExposure(freshHealth(),{...e,facilityRecovery:.3},1,0,.1).injury!.remainingMatches).toBe(1);
 });
 it('the gym adds stamina after the trainer, capped at 100',()=>{
  expect(supportStamina(60,{medicalLevel:1,trainerLevel:1})).toBe(60);
  const gym=supportStamina(60,{medicalLevel:1,trainerLevel:1,gym:20});
  expect(gym).toBeGreaterThan(60);expect(gym).toBeLessThanOrEqual(60*(1+EFFECT_CAPS.stamina));
  expect(supportStamina(99,{medicalLevel:1,trainerLevel:20,gym:20})).toBe(100);
  expect(supportStamina(60)).toBe(60);
 });
});

import {advanceStaff,hireStaff} from './staff';
describe('training grounds and staff work (Step 41)',()=>{
 it('boosts 50 base training XP by level, matching the database values',()=>{
  expect([1,2,5,10,20].map(l=>trainingXpWithGrounds(50,l))).toEqual([50,51,54,57,59]);
  expect(()=>trainingXpWithGrounds(50,21)).toThrow();expect(()=>trainingXpWithGrounds(-1,1)).toThrow();
 });
 it('one unit of staff work is 28 XP at potential 70, as the database awards it',()=>{
  const {staff}=hireStaff('s','medical',[],10**10);
  expect(advanceStaff(staff,{ordinal:1,kind:'match-medical',units:1}).xp).toBe(28);
 });
});

import {chooseCareerLineup,newCareerState,aiCareerRoster} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {settle,createMatch} from './football';
describe('stadium, locker room and youth academy (Step 42)',()=>{
 it('stadium tickets, locker discipline and academy rookie bonus match the database values',()=>{
  const at=(l:number)=>facilityEffects({...baseFacilities(),stadium:l,'locker-room':l,'youth-academy':l});
  expect([1,2,10,20].map(l=>at(l).ticketIncomeCents)).toEqual([15000000,20400000,45758500,56033700]);
  expect([1,10,20].map(l=>at(l).rookieRating)).toEqual([0,5,7]);
  expect(at(20).discipline).toBe(4);
 });
 it('the locker room adds discipline to every player in the lineup, only for its own team',()=>{
  const st=newCareerState({home:aiCareerRoster('home-franchise',makeStartingRoster()),away:aiCareerRoster('away-franchise',makeStartingRoster())});
  const m=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
  const plain=chooseCareerLineup(m,st.rosters);
  const boosted=chooseCareerLineup(m,st.rosters,undefined,{home:{medicalLevel:1,trainerLevel:1,lockerRoom:20},away:{medicalLevel:1,trainerLevel:1}});
  for(const [i,p] of plain.entries()){
   const d=(boosted[i].ratings.discipline??0)-(p.ratings.discipline??0);
   expect(d).toBe(p.team==='home'&&(p.ratings.discipline??0)<=96?4:p.team==='home'?d:0);
  }
  expect(plain.some(p=>p.team==='home')).toBe(true);
 });
});

describe('scouting department (Step 43, option C)',()=>{
 it('discounts AI free-agent asking prices by up to 9%, matching the database',()=>{
  expect([1,2,5,10,20].map(l=>facilityEffects({...baseFacilities(),'scouting-department':l}).signingDiscountPct)).toEqual([0,1,4,7,9]);
 });
});

