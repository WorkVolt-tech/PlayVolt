import {describe,it,expect} from 'vitest';
import {guides} from './PlayDiagram';
import {playCategories} from '../shared/playbook';
describe('play diagram guides',()=>{
 it('explains every play in both languages and includes a valid diagram',()=>{
  for(const p of Object.values(playCategories).flat()){
   const g=guides[p];expect(g.en.length).toBeGreaterThan(10);expect(g.fr.length).toBeGreaterThan(10);expect(g.paths.length).toBeGreaterThan(0);
   expect(g.paths.every(path=>path.startsWith('M'))).toBe(true);
   for(const i of g.pass??[])expect(i).toBeLessThan(g.paths.length);
  }
 });
 it('shows the RB receiving a direct snap in Wildcat',()=>{expect(guides.wildcat.direct).toBe(true);});
});
