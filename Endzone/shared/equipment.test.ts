import {describe,it,expect} from 'vitest';
import {MANUFACTURERS,GEAR_CATALOG,EQUIPMENT_SLOTS,RARITIES,PRICE_TIERS,gearStatBudget,validGear,gearById,canEquip,equipmentBonuses,MAX_GEAR_BONUS_TOTAL,MAX_GEAR_BONUS_PER_ATTRIBUTE,type GearLoadout} from './equipment';
import {MANUFACTURER_MARKS} from './manufacturerMarks';
import {gearAppearance,selectAiEquipment,aiEquipmentLevel} from './equipment';
import {positions} from './athleteProgress';
describe('equipment catalog',()=>{
 it('uses unique IDs, covers every slot, rarity and manufacturer tier, and has valid position attributes',()=>{
  expect(new Set(GEAR_CATALOG.map(g=>g.id)).size).toBe(GEAR_CATALOG.length);
  expect(new Set(MANUFACTURERS.map(b=>b.id)).size).toBe(MANUFACTURERS.length);
  expect(GEAR_CATALOG.every(validGear)).toBe(true);
  for(const tier of PRICE_TIERS)expect(MANUFACTURERS.some(b=>b.tier===tier)).toBe(true);
  for(const rarity of RARITIES)expect(GEAR_CATALOG.some(g=>g.rarity===rarity)).toBe(true);
  for(const position of positions)for(const slot of EQUIPMENT_SLOTS)expect(GEAR_CATALOG.some(g=>g.slot===slot&&canEquip(g,position,1))).toBe(true);
 });
 it('separates rarity from price and permits cosmetic premium items',()=>{
  expect(gearById('apex-jersey')!.rarity).toBe('common');
  expect(gearById('apex-jersey')!.priceCents).toBeGreaterThan(gearById('ironfield-jersey')!.priceCents);
  expect(gearById('apex-jersey')!.bonuses).toEqual({});
  expect(canEquip(gearById('arcstrike-k')!,'P',100)).toBe(false);
  expect(canEquip(gearById('arcstrike-k')!,'K',59)).toBe(false);
  expect(canEquip(gearById('arcstrike-k')!,'K',60)).toBe(true);
 });
 it('offers all rarities at every manufacturer while luxury usually delivers superior stats',()=>{
  for(const brand of MANUFACTURERS)for(const rarity of RARITIES)expect(GEAR_CATALOG.some(g=>g.manufacturer===brand.id&&g.rarity===rarity)).toBe(true);
  const luxury=GEAR_CATALOG.filter(g=>g.manufacturer==='apex-crown');
  const total=(g:typeof GEAR_CATALOG[number])=>Object.values(g.bonuses).reduce((a,b)=>a+b,0);
  expect(luxury.filter(g=>total(g)>gearStatBudget(g.rarity,'budget')).length).toBeGreaterThan(luxury.length*.75);
  expect(total(gearById('apex-cleats')!)).toBe(7);
  expect(total(gearById('ironfield-endurance')!)).toBe(5);
  expect(gearById('ironfield-endurance')!.priceCents).toBeLessThan(gearById('apex-helmet')!.priceCents);
  expect(validGear({...gearById('apex-cleats')!,manufacturer:'ironfield'})).toBe(false);
 });
 it('rejects unowned, wrong-slot and locked equipment and caps legal bonuses',()=>{
  expect(()=>equipmentBonuses({gloves:'pocketcraft-qb'},[],'QB',20)).toThrow('INVALID_EQUIPMENT');
  expect(()=>equipmentBonuses({helmet:'pocketcraft-qb'},['pocketcraft-qb'],'QB',20)).toThrow('INVALID_EQUIPMENT');
  expect(()=>equipmentBonuses({gloves:'pocketcraft-qb'},['pocketcraft-qb'],'WR',20)).toThrow('INVALID_EQUIPMENT');
  expect(()=>equipmentBonuses({gloves:'pocketcraft-qb'},['pocketcraft-qb'],'QB',14)).toThrow('INVALID_EQUIPMENT');
  expect(equipmentBonuses({gloves:'pocketcraft-qb'},['pocketcraft-qb'],'QB',15)).toEqual({throwAccuracy:3});
  const loadout:GearLoadout={helmet:'aegis-titan','shoulder-pads':'aegis-guard','protective-gear':'aegis-impact',cleats:'apex-cleats',visor:'pocketcraft-elite',gloves:'pocketcraft-qb',pants:'gridline-pants','wrist-arm':'velocity-arm'};
  const bonuses=equipmentBonuses(loadout,Object.values(loadout),'QB',100);
  expect(bonuses.durability).toBe(MAX_GEAR_BONUS_PER_ATTRIBUTE);
  expect(Object.values(bonuses).reduce((s,n)=>s+n,0)).toBeLessThanOrEqual(MAX_GEAR_BONUS_TOTAL);
 });
});

describe('AI equipment policy',()=>{
 it('is deterministic, position legal, capped and within allowance for every position and rating tier',()=>{
  for(const p of positions)for(const rating of [0,54,55,65,78,90,100])for(const budget of [0,50000,250000,2000000]){
   const loadout=selectAiEquipment(p,rating,budget),ids=Object.values(loadout);
   expect(selectAiEquipment(p,rating,budget)).toEqual(loadout);
   expect(ids.reduce((sum,id)=>sum+gearById(id)!.priceCents,0)).toBeLessThanOrEqual(budget);
   expect(Object.values(equipmentBonuses(loadout,ids,p,aiEquipmentLevel(rating))).reduce((sum,n)=>sum+n,0)).toBeLessThanOrEqual(MAX_GEAR_BONUS_TOTAL);
  }
 });
 it('does not grant free or locked equipment and favors position-specific gear',()=>{
  expect(selectAiEquipment('QB',100,0)).toEqual({});
  expect(selectAiEquipment('QB',50,2000000).gloves).not.toBe('apex-command');
  expect(selectAiEquipment('QB',95,2000000).gloves).toBe('apex-command');
  expect(()=>selectAiEquipment('QB',101,100)).toThrow('INVALID_AI_RATING');
  expect(()=>selectAiEquipment('QB',80,-1)).toThrow('INVALID_AI_EQUIPMENT');
 });
});

describe('manufacturer branding',()=>{
 it('derives brand from actual catalog equipment, keeps colors and ignores invalid slots',()=>{
  expect(gearAppearance({})).toEqual({});
  expect(gearAppearance({helmet:'aegis-titan',jersey:'apex-jersey',cleats:'pocketcraft-grip'})).toEqual({helmet:'#667085',jersey:'#e1c16e',brands:{helmet:'aegis-athletics',jersey:'apex-crown'}});
  expect(Object.keys(MANUFACTURER_MARKS).sort()).toEqual(MANUFACTURERS.map(m=>m.id).sort());
  expect(new Set(Object.values(MANUFACTURER_MARKS)).size).toBe(8);
 });
});
