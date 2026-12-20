import {practicePhase,PRACTICE_FOCUS,type PracticeOutcome,type PracticePhase,type Rsvp} from '../shared/practice';
export type CoachPractice={practiceId:string;startsAt:string;focus:'team'|'discipline';status:'scheduled'|'final';summary:null|{punctual:number;late:number;noShow:number;excused:number;aiAttended:number;aiTotal:number;chemistry:number};replies:{attending:number;excused:number;checkedIn:number}};
export type AthletePractice={practiceId:string;slot:number;name:string;team:string;startsAt:string;focus:'team'|'discipline';status:'scheduled'|'final';response:Rsvp|null;checkedInAt:string|null;outcome:PracticeOutcome|null};
export type PracticeOverview={now:string;coach:CoachPractice[]|null;athlete:AthletePractice[]};
const time=(s:unknown)=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const n=(x:unknown)=>Number.isInteger(x)&&(x as number)>=0;
export function validOverview(x:unknown):x is PracticeOverview{
 const o=x as PracticeOverview;
 return !!o&&time(o.now)&&(o.coach===null||Array.isArray(o.coach)&&o.coach.every(p=>typeof p.practiceId==='string'&&time(p.startsAt)&&PRACTICE_FOCUS.includes(p.focus)&&['scheduled','final'].includes(p.status)
   &&!!p.replies&&n(p.replies.attending)&&n(p.replies.excused)&&n(p.replies.checkedIn)&&(p.summary===null||!!p.summary&&n(p.summary.aiAttended)&&n(p.summary.aiTotal))))
  &&Array.isArray(o.athlete)&&o.athlete.every(p=>typeof p.practiceId==='string'&&Number.isInteger(p.slot)&&time(p.startsAt)&&PRACTICE_FOCUS.includes(p.focus)
   &&(p.response===null||['attending','excused'].includes(p.response))&&(p.checkedInAt===null||time(p.checkedInAt)));
}
/** What an athlete can do right now, judged against the server clock (the server re-checks everything). */
export function athleteActions(p:AthletePractice,serverNow:number):{phase:PracticePhase;actions:('attending'|'excused'|'check-in'|'excuse-late')[]}{
 const phase=p.status==='final'?'closed':practicePhase(serverNow,Date.parse(p.startsAt));
 if(phase==='upcoming')return {phase,actions:p.response==='attending'?['excused']:p.response==='excused'?['attending']:['attending','excused']};
 if(phase==='open')return {phase,actions:p.checkedInAt?[]:['check-in']};
 if(phase==='grace')return {phase,actions:p.response==='attending'&&!p.checkedInAt?['excuse-late']:[]};
 return {phase,actions:[]};
}
/** Earliest valid start for the schedule form (server now + 61 minutes), as a datetime-local value in local time. */
export function earliestStartInput(serverNow:number){const d=new Date(serverNow+61*60_000);d.setSeconds(0,0);return new Date(d.getTime()-d.getTimezoneOffset()*60_000).toISOString().slice(0,16);}
