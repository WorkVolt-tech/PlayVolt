import {describe,it,expect} from 'vitest';
import {lifestyleMood,lifestyleBehavior,lifestyleInputs,PERSONALITIES} from './lifestyleMood';
const luxury={vehicleComfort:3,vehiclePrestige:8,homeComfort:8,homePrestige:9,homeStability:6};
const family={vehicleComfort:4,vehiclePrestige:2,homeComfort:8,homePrestige:4,homeStability:8};
const empty={vehicleComfort:0,vehiclePrestige:0,homeComfort:0,homePrestige:0,homeStability:0};
describe('lifestyle moods',()=>{
 it('responds differently to prestige and stability',()=>{
  expect(lifestyleMood('flashy',luxury).satisfaction).toBeGreaterThan(lifestyleMood('flashy',family).satisfaction);
  expect(lifestyleMood('family-oriented',family).satisfaction).toBeGreaterThan(lifestyleMood('family-oriented',luxury).satisfaction);
  expect(lifestyleMood('flashy',luxury).ego).toBeGreaterThan(lifestyleMood('humble',luxury).ego);
 });
 it('keeps empty lifestyles neutral and effects bounded',()=>{
  for(const p of PERSONALITIES){
   expect(lifestyleMood(p,empty).happiness).toBe(50);
   expect(lifestyleBehavior(lifestyleMood(p,empty))).toEqual({composure:0,confidence:0,egoPressure:0});
   const m=lifestyleMood(p,{vehicleComfort:10,vehiclePrestige:10,homeComfort:10,homePrestige:10,homeStability:10});
   expect(m.happiness).toBeLessThanOrEqual(74);
   expect(Object.values(lifestyleBehavior(m)).every(n=>n>=0&&n<=3)).toBe(true);
  }
 });
 it('ignores inactive assets',()=>{
  expect(lifestyleInputs({vehicles:[{id:'car',name:'Car',nameFr:'Auto',paidCents:1,purchasedAt:'2026-12-17',comfort:10,prestige:10}],properties:[],primaryVehicle:null,primaryResidence:null,revision:0})).toEqual(empty);
  expect(()=>lifestyleMood('humble',{...empty,homeComfort:11})).toThrow();
 });
});
