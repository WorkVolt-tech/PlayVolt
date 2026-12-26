import {describe,it,expect} from 'vitest';
import {createMatch} from '../shared/football';
import {periodLabel,finalLine} from './practiceCopy';
describe('overtime scoreboard and final line',()=>{
 const m=createMatch();
 it('labels the overtime period OT',()=>{expect(periodLabel(m)).toBe('Q1');expect(periodLabel({...m,quarter:4,overtimePeriod:1})).toBe('OT');});
 it('reads a win, an overtime win and a tie in both languages',()=>{
  expect(finalLine('en',{...m,phase:'finished',score:{home:24,away:21}},'Home','Away')).toBe('Final · Home wins 24–21');
  expect(finalLine('en',{...m,phase:'finished',overtimePeriod:1,score:{home:17,away:20}},'Home','Away')).toBe('Final (OT) · Away wins 17–20');
  expect(finalLine('en',{...m,phase:'finished',overtimePeriod:1,score:{home:10,away:10}},'Home','Away')).toBe('Final (OT) · Tie 10–10');
  expect(finalLine('fr',{...m,phase:'finished',overtimePeriod:1,score:{home:10,away:10}},'Domicile','Visiteurs')).toBe('Final (prol.) · Match nul 10–10');
 });
});
