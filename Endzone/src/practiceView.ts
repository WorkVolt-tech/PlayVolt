import {practicePhase,PRACTICE_FOCUS,type PracticeOutcome,type PracticePhase,type Rsvp} from '../shared/practice';
export type Comer={slot:number;name:string;position:string;came:boolean};
export type HumanComer={name:string;position:string;response:Rsvp|null;checkedIn:boolean;outcome:PracticeOutcome|null};
export type CoachPractice={/** Step 135: computer players by name once practice has started, and human athletes who replied or came. */players?:Comer[]|null;athletes?:HumanComer[];/** Step 134: when the attendance result is written. */resultAt?:string;practiceId:string;startsAt:string;focus:'team'|'discipline';status:'scheduled'|'final';summary:null|{punctual:number;late:number;noShow:number;excused:number;aiAttended:number;aiTotal:number;chemistry:number;/** Step 135: XP each computer player who came earned. */xp?:number};replies:{attending:number;excused:number;checkedIn:number}};
export type AthletePractice={practiceId:string;slot:number;name:string;team:string;startsAt:string;focus:'team'|'discipline';status:'scheduled'|'final';response:Rsvp|null;checkedInAt:string|null;outcome:PracticeOutcome|null};
export type PracticeOverview={/** Step 134: human athletes and computer players on the coach's team. */humans?:number;computers?:number;now:string;coach:CoachPractice[]|null;athlete:AthletePractice[]};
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

/** Step 134 (owner: "0 attending... so will anyone show?"): what a planned practice is waiting for, in plain words. */
export function coachPracticeLine(p:CoachPractice,serverNow:number,o:Pick<PracticeOverview,'humans'|'computers'>,lang:'en'|'fr',when:(ms:number)=>string){
 const fr=lang==='fr',start=Date.parse(p.startsAt),end=start+2*3600_000,result=p.resultAt?Date.parse(p.resultAt):end+12*3600_000,replied=p.replies.attending+p.replies.excused+p.replies.checkedIn>0;
 const computers=o.computers?(fr?`Vos ${o.computers} joueurs IA`:`Your ${o.computers} computer players`):(fr?'Vos joueurs IA':'Your computer players');
 const out=[serverNow<start?(fr?`${computers} décident eux-mêmes de venir : ils ne répondent pas à l’avance.`:`${computers} decide for themselves whether to come; they don’t reply in advance.`):serverNow<end?(fr?'En cours.':'Happening now.'):(fr?'Terminé.':'Finished.')];
 if(o.humans||replied)out.push(fr?`Athlètes humains : ${p.replies.attending} présents annoncés, ${p.replies.excused} excusés, ${p.replies.checkedIn} arrivés.`:`Human athletes: ${p.replies.attending} said they’ll come, ${p.replies.excused} excused, ${p.replies.checkedIn} checked in.`);
 out.push(result<=serverNow?(fr?'Résultat après votre match en cours.':'Result after your current match.'):(fr?`Résultat : ${when(result)}`:`Result: ${when(result)}`));
 return out.join(' ');
}

/** Step 135 (owner: "I can't see who came"): the names, those who came first. Null before practice starts or on an older database. */
export function whoCame(p:CoachPractice){
 if(!Array.isArray(p.players))return null;
 const name=(x:{name:string;position:string})=>`${x.name} (${x.position})`,humans=p.athletes??[];
 return {came:[...humans.filter(h=>h.checkedIn).map(name),...p.players.filter(x=>x.came).map(name)],
  missed:[...humans.filter(h=>!h.checkedIn).map(name),...p.players.filter(x=>!x.came).map(name)]};
}
