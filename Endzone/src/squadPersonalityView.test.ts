import {describe,it,expect} from 'vitest';
import {validPersonaSquad,personaHighlights,type PersonaRow} from './squadPersonalityView';
import {neutralPersonality} from '../shared/personality';
const row=(slot:number,over:Partial<ReturnType<typeof neutralPersonality>>={},human=false):PersonaRow=>({slot,name:'P'+slot,position:'LB',human,personality:{...neutralPersonality(),...over}});
describe('squad personality view',()=>{
 it('validates rows',()=>{
  expect(validPersonaSquad([row(1),row(2,{},true)])).toBe(true);
  expect(validPersonaSquad([row(1),row(1)])).toBe(false);
  expect(validPersonaSquad([{...row(1),personality:{discipline:70}}])).toBe(false);
 });
 it('puts problem players first, skips neutral and human players, counts hotheads and leaders',()=>{
  const h=personaHighlights([row(1,{leadership:95}),row(2),row(3,{temperament:41}),row(4,{temperament:30},true),row(5,{discipline:45,leadership:90})],'en');
  expect(h.list.map(r=>r.slot)).toEqual([3,5,1]);
  expect(h.list[0].traits[0].label).toBe('Hothead');
  expect(h).toMatchObject({hotheads:1,leaders:2});
 });
 it('includes earned traits for anyone, human athletes too, and counts earned hotheads (Step 47)',()=>{
  const h=personaHighlights([row(1,{leadership:95}),{...row(2),traits:['Professional']},{...row(4,{},true),traits:['Hothead']}],'fr');
  expect(h.list.map(r=>r.slot)).toEqual([4,1,2]);
  expect(h.list[0].earned[0]).toEqual({trait:'Hothead',label:'Tête brûlée',positive:false});
  expect(h.hotheads).toBe(1);
  expect(validPersonaSquad([{...row(1),traits:['Diva']}])).toBe(false);
 });
});
