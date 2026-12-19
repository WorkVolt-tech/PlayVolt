import {describe,it,expect} from 'vitest';
import {neutralPersonality,validPersonality,validMatchPersonality,notableTraits,PERSONALITY_TRAITS} from './personality';
describe('personality',()=>{
 it('validates full and match profiles',()=>{
  expect(validPersonality(neutralPersonality())).toBe(true);
  expect(validPersonality({...neutralPersonality(),loyalty:101})).toBe(false);
  expect(validPersonality({...neutralPersonality(),extra:5})).toBe(false);
  expect(validMatchPersonality({discipline:40,composure:99,temperament:70})).toBe(true);
  expect(validMatchPersonality({discipline:40,composure:99})).toBe(false);
  expect(validMatchPersonality({discipline:40,composure:99,temperament:7.5})).toBe(false);
  expect(PERSONALITY_TRAITS).toHaveLength(10);
 });
 it('lists strongest and weakest traits only',()=>{
  expect(notableTraits(neutralPersonality(),'en')).toEqual([]);
  const p={...neutralPersonality(),temperament:42,leadership:97,discipline:88,loyalty:49};
  expect(notableTraits(p,'en').map(x=>x.label)).toEqual(['Natural leader','Hothead','Disciplined']);
  expect(notableTraits(p,'fr',4).map(x=>x.label)).toEqual(['Leader né','Tête brûlée','Discipliné','Mercenaire']);
 });
});
