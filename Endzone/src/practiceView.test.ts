import {describe,it,expect} from 'vitest';
import {validOverview,athleteActions,coachPracticeLine,type AthletePractice} from './practiceView';
const start=Date.UTC(2027,0,10,14),H=3_600_000;
const p=(o:Partial<AthletePractice>={}):AthletePractice=>({practiceId:'p',slot:1,name:'Pat',team:'Team A',startsAt:new Date(start).toISOString(),focus:'team',status:'scheduled',response:null,checkedInAt:null,outcome:null,...o});
describe('practice view',()=>{
 it('validates the overview',()=>{
  expect(validOverview({now:new Date(start).toISOString(),coach:null,athlete:[p()]})).toBe(true);
  expect(validOverview({now:'nope',coach:null,athlete:[]})).toBe(false);
  expect(validOverview({now:new Date(start).toISOString(),coach:null,athlete:[p({response:'maybe' as never})]})).toBe(false);
 });
 it('offers only actions the server would accept at this time',()=>{
  expect(athleteActions(p(),start-H)).toEqual({phase:'upcoming',actions:['attending','excused']});
  expect(athleteActions(p({response:'attending'}),start-H).actions).toEqual(['excused']);
  expect(athleteActions(p(),start+H).actions).toEqual(['check-in']);
  expect(athleteActions(p({checkedInAt:new Date(start).toISOString()}),start+H).actions).toEqual([]);
  expect(athleteActions(p({response:'attending'}),start+3*H)).toEqual({phase:'grace',actions:['excuse-late']});
  expect(athleteActions(p(),start+3*H).actions).toEqual([]);
  expect(athleteActions(p({status:'final',response:'attending'}),start+3*H)).toEqual({phase:'closed',actions:[]});
 });
});
describe('Step 134: a planned practice in plain words',()=>{
 const c={practiceId:'p',startsAt:new Date(start).toISOString(),focus:'team' as const,status:'scheduled' as const,summary:null,replies:{attending:0,excused:0,checkedIn:0}},when=(ms:number)=>'@'+(ms-start)/H;
 it('names the computer players, the state and the time of the result',()=>{
  expect(coachPracticeLine({...c,resultAt:new Date(start+2*H).toISOString()},start-H,{humans:0,computers:45},'en',when)).toBe('Your 45 computer players decide for themselves whether to come; they don’t reply in advance. Result: @2');
  expect(coachPracticeLine(c,start+H,{},'en',when)).toBe('Happening now. Result: @14');
  expect(coachPracticeLine(c,start+3*H,{humans:1,computers:44},'fr',when)).toContain('Athlètes humains : 0 présents annoncés');
  expect(coachPracticeLine(c,start+15*H,{},'en',when)).toContain('after your current match');
 });
});
