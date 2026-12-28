import {describe,expect,it} from 'vitest';
import {createMatch,settle,type Match} from '../shared/football';
import {OFFENSE_FORMATIONS} from '../shared/simulation';
import {formationCopy,formationLine} from './practiceCopy';
const opening=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
describe('formation copy',()=>{
 it('names every formation in both languages',()=>{
  for(const f of OFFENSE_FORMATIONS)for(const lang of ['en','fr'] as const)expect(formationCopy[lang][f].length,f+lang).toBeGreaterThan(3);
  expect(formationCopy.fr.spread).toBe('Étalée (4 WR)');
 });
 it('shows a formation with down and distance, except the standard shotgun',()=>{
  expect(formationLine('en',opening)).toBe('');
  expect(formationLine('en',opening,'heavy')).toBe(' · Heavy (2 TE)');
  expect(formationLine('fr',{...opening,down:3,lineToGain:opening.ball+9} as Match)).toBe(' · Étalée (4 WR)'); // Auto on 3rd & long
  expect(formationLine('en',{...opening,phase:'try'} as Match,'heavy')).toBe('');
 });
});
