import {describe,it,expect} from 'vitest';
import {validOverview,athleteActions,type AthletePractice} from './practiceView';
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
