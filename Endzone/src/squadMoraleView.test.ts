import {describe,it,expect} from 'vitest';
import {validSquad,squadSummary,moraleLabel,type SquadRow} from './squadMoraleView';
const row=(slot:number,morale:number,human=false):SquadRow=>({slot,name:'P'+slot,position:'QB',depth:1,human,morale});
describe('squad morale view',()=>{
 it('validates rows and rejects duplicates or bad morale',()=>{
  expect(validSquad([row(1,70),row(2,40,true)])).toBe(true);
  expect(validSquad([row(1,70),row(1,60)])).toBe(false);
  expect(validSquad([row(1,101)])).toBe(false);expect(validSquad([{...row(1,70),human:'yes'}])).toBe(false);expect(validSquad(null)).toBe(false);
 });
 it('summarises average, low count and the lowest players',()=>{
  const s=squadSummary([row(1,80),row(2,45),row(3,30),row(4,45),row(5,90)],3);
  expect(s).toEqual({average:58,low:3,lowest:[row(3,30),row(2,45),row(4,45)]});
  expect(squadSummary([]).average).toBe(70);
  expect([85,65,45,20].map(m=>moraleLabel(m,'en'))).toEqual(['High','Steady','Low','Very low']);
 });
});
