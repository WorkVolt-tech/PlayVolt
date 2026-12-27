import {describe,it,expect} from 'vitest';
import {growthLine,statsLine,oddsLines,rarityCopy,type ScoutingProfile} from './scoutingView';
const base:ScoutingProfile={scouting:50,level:1,talentSpotter:0,potentialReader:0,hiddenGem:0,internationalScout:0,department:1,academy:1,count:3,seesGrowth:false,legendaryUnlocked:false,odds:{rare:15,epic:2,legendary:0},ageRange:[20,29]};
describe('scouting view',()=>{
 it('names rarity, growth and stats in both languages',()=>{
  expect(rarityCopy.fr.legendary).toBe('Légendaire');
  expect(growthLine('en','S')).toBe('Growth: S · exceptional');expect(growthLine('en',null)).toContain('?');
  expect(statsLine('en',{speed:72,acceleration:70,strength:58,skill:66})).toBe('Speed 72 · Acceleration 70 · Strength 58 · Skill 66');
 });
 it('tells a new coach what unlocks better players',()=>{
  const l=oddsLines('en',base);
  expect(l[0]).toBe('Odds: Rare 15 % · Epic 2 % · Legendary coach level 20 required');
  expect(l[2]).toBe('Players per week: 3 · Age 20–29');
  expect(oddsLines('en',{...base,legendaryUnlocked:true,odds:{rare:52.6,epic:20.8,legendary:4.8},hiddenGem:2})[0]).toContain('Legendary 4.8 %');
 });
});
