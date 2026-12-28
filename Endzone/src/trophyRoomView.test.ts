import {describe,expect,it} from 'vitest';
import {finalLine,ringsLine,roomSummary,trophyName,validTrophyCase,type Trophy} from './trophyRoomView';

const t=(o:Partial<Trophy>={}):Trophy=>({kind:'league',seasonId:'s',title:'Friday League',team:'Bears B',opponent:'Comets C',score:{you:28,them:17},wonAt:'2026-12-27T00:00:00Z',rings:33,...o});

describe('trophy room view',()=>{
 it('keeps well-formed entries, newest first',()=>{
  const c=validTrophyCase({trophies:[t({seasonId:'a',wonAt:'2026-01-01T00:00:00Z'}),{kind:'other'},t({seasonId:'b',kind:'zonebowl'})],coachRings:2,athleteRings:[{slot:1,wonAt:'2026-01-01'},{slot:'x'}]});
  expect(c?.trophies.map(x=>x.seasonId)).toEqual(['b','a']);expect(c?.coachRings).toBe(2);expect(c?.athleteRings).toHaveLength(1);
  expect(validTrophyCase(null)).toBeNull();
  expect(validTrophyCase({})).toEqual({trophies:[],coachRings:0,athleteRings:[]});
 });
 it('names ZoneBowl and league titles',()=>{
  expect(trophyName(t(),'en')).toBe('League title · Friday League');
  expect(trophyName(t({kind:'zonebowl',title:'Elite'}),'fr')).toBe('ZoneBowl · Elite');
  expect(trophyName(t({kind:'zonebowl',title:null}),'en')).toBe('ZoneBowl');
 });
 it('gives the final, or says it was voided',()=>{
  expect(finalLine(t(),'en')).toBe('Final 28–17 vs Comets C');
  expect(finalLine(t({score:{}}),'en')).toBe('Final voided, title to the higher seed vs Comets C');
  expect(finalLine(t({score:null}),'fr')).toMatch(/^Finale annulée/);
 });
 it('summarises the room',()=>{
  expect(roomSummary({trophies:[],coachRings:0,athleteRings:[]},'en')).toMatch(/^No titles yet/);
  expect(roomSummary({trophies:[t(),t({kind:'zonebowl'})],coachRings:2,athleteRings:[]},'en')).toBe('2 title(s) · ZoneBowl 1 · Leagues 1 · Coach rings 2');
 });
 it('lists an athlete’s rings',()=>{
  expect(ringsLine([{slot:1,player:'A',position:'QB',team:'Bears B',kind:'league',title:'Friday League',wonAt:'2026-12-27T00:00:00Z'},{slot:1,player:'A',position:'QB',team:'Bears B',kind:'zonebowl',title:null,wonAt:'2026-06-01T00:00:00Z'}],'en'))
   .toBe('League title · Friday League 2026 (Bears B), ZoneBowl 2026 (Bears B)');
 });
});
