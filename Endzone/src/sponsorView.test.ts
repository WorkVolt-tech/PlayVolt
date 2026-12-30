import {describe,expect,it} from 'vitest';
import {missing,winsLine} from './sponsorView';
const team={reputation:53,wins:3,coachWins:0,cpuWins:3};
describe('sponsor view',()=>{
 it('says where the wins come from',()=>{
  expect(winsLine(team,'en')).toBe('3 (3 against computer teams, 0 against coaches)');
  expect(winsLine(team,'fr')).toBe('3 (3 contre l’ordinateur, 0 contre des entraîneurs)');
  expect(winsLine({reputation:50,wins:2},'en')).toBe('2');
 });
 it('names exactly what is missing',()=>{
  expect(missing({minReputation:52,minWins:1},team,false,'en')).toBe('');
  expect(missing({minReputation:60,minWins:4},team,false,'en')).toBe('Still needed: 7 reputation and 1 win');
  expect(missing({minReputation:50,minWins:5},team,true,'fr')).toBe('Il manque encore : 2 victoires');
  expect(missing({minReputation:52,minWins:1},team,true,'en')).toBe('Your current contract has to end first.');
 });
});
