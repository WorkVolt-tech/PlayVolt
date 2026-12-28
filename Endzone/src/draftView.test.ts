import {describe,expect,it} from 'vitest';
import {draftStatusLine,pickLine,draftOddsLine,type Draft,type DraftPick} from './draftView';
const pick=(n:number,o:Partial<DraftPick>={}):DraftPick=>({pick:n,round:n>8?2:1,team:'Desert Vipers',mine:n%8===0,made:false,passed:false,auto:null,player:null,...o});
const draft=(o:Partial<Draft>={}):Draft=>({id:'d',league:6,leagueName:'Elite',status:'open',currentPick:3,totalPicks:16,onClock:false,odds:{rare:45,epic:19,legendary:4},picks:Array.from({length:16},(_,i)=>pick(i+1)),available:[],...o});
describe('draft view',()=>{
 it('says where the draft stands',()=>{
  expect(draftStatusLine('en',draft())).toBe('Elite draft · pick #3 · your next: #8');
  expect(draftStatusLine('en',draft({currentPick:8,onClock:true}))).toBe('Elite draft · you’re on the clock (#8)');
  expect(draftStatusLine('fr',draft({status:'complete',currentPick:17}))).toBe('Repêchage Elite · terminé');
  expect(draftStatusLine('fr',draft({currentPick:9,picks:draft().picks.map(p=>p.pick===8?{...p,made:true}:p)}))).toBe('Repêchage Elite · choix nº 9 · votre prochain : nº 16');
 });
 it('lists each pick',()=>{
  expect(pickLine('en',pick(1,{made:true,auto:true,player:{name:'Jalen Cross',position:'WR',rating:80,rarity:'legendary'}}))).toBe('#1 Desert Vipers — Jalen Cross · WR · 80');
  expect(pickLine('en',pick(8,{made:true,auto:true,player:{name:'Kai Reed',position:'CB',rating:64,rarity:'rare'}}))).toBe('#8 You — Kai Reed · CB · 64 (auto)');
  expect(pickLine('fr',pick(16,{made:true,passed:true}))).toBe('#16 Vous — passé');
  expect(pickLine('en',pick(8))).toBe('#8 You — to come');
 });
 it('shows the class odds',()=>{
  expect(draftOddsLine('en',draft())).toBe('Class odds: Rare 45 % · Epic 19 % · Legendary 4 %');
 });
});
