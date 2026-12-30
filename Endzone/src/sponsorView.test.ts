import {describe,expect,it} from 'vitest';
import {missing,sponsorFocus,SPONSOR_FOCUS,winsLine} from './sponsorView';
import {GEAR_CATALOG,MANUFACTURERS} from '../shared/equipment';
const team={reputation:53,wins:3,coachWins:0,cpuWins:3};
describe('sponsor view',()=>{
 it('says where the wins come from',()=>{
  expect(winsLine(team,'en')).toBe('3 (3 against computer teams, 0 against coaches)');
  expect(winsLine(team,'fr')).toBe('3 (3 contre l’ordinateur, 0 contre des entraîneurs)');
  expect(winsLine({reputation:50,wins:2},'en')).toBe('2');
 });
 it('says what each maker specializes in, true to its gear (Step 141)',()=>{
  expect(Object.keys(SPONSOR_FOCUS).sort()).toEqual(MANUFACTURERS.map(m=>m.id).sort());
  for(const m of MANUFACTURERS){const f=SPONSOR_FOCUS[m.id],gear=GEAR_CATALOG.filter(g=>g.manufacturer===m.id&&Object.keys(g.bonuses).length);
   for(const k of f.stats)expect(gear.some(g=>k in g.bonuses),m.id+' '+k).toBe(true);
   for(const p of f.players??[])expect(gear.filter(g=>g.positions.includes(p)).length,m.id+' '+p).toBeGreaterThan(1);
   if(!f.players)expect(gear.some(g=>g.positions.length===12),m.id).toBe(true);
   expect(sponsorFocus(m.id,'fr')).not.toBe(sponsorFocus(m.id,'en'));}
  expect(sponsorFocus('unknown','en')).toBe('');
 });
 it('names exactly what is missing',()=>{
  expect(missing({minReputation:52,minWins:1},team,false,'en')).toBe('');
  expect(missing({minReputation:60,minWins:4},team,false,'en')).toBe('Still needed: 7 reputation and 1 win');
  expect(missing({minReputation:50,minWins:5},team,true,'fr')).toBe('Il manque encore : 2 victoires');
  expect(missing({minReputation:52,minWins:1},team,true,'en')).toBe('Your current contract has to end first.');
 });
});
