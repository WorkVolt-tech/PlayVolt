import {describe,it,expect} from 'vitest';
import {MANUFACTURERS,GEAR_CATALOG,EQUIPMENT_SLOTS,RARITIES,PRICE_TIERS,gearStatBudget,validGear,gearById,canEquip,equipmentBonuses,MAX_GEAR_BONUS_TOTAL,MAX_GEAR_BONUS_PER_ATTRIBUTE,type GearLoadout} from './equipment';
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
