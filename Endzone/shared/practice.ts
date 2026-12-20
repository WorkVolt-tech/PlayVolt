// Team practice (Step 52): explicit commitments only. Mirrors database/team-practice-staging.sql.
// Not replying and not attending is never misconduct; replying "attending" and not showing up,
// without an excuse within the grace period, is a broken commitment.
export const PRACTICE_MINUTES=120,PUNCTUAL_MINUTES=30,GRACE_HOURS=12,MIN_LEAD_MINUTES=60,MAX_DAYS_AHEAD=7,MAX_PER_WEEK=3;
export const PRACTICE_FOCUS=['team','discipline'] as const;
export type PracticeFocus=typeof PRACTICE_FOCUS[number];
export type Rsvp='attending'|'excused';
export type PracticeOutcome='punctual'|'late'|'no-show'|'excused'|'absent';
export type PracticePhase='upcoming'|'open'|'grace'|'closed';
const MIN=60_000;
export function practicePhase(now:number,startsAt:number):PracticePhase{
 const end=startsAt+PRACTICE_MINUTES*MIN;
 return now<startsAt?'upcoming':now<=end?'open':now<end+GRACE_HOURS*60*MIN?'grace':'closed';
}
export function canSchedule(now:number,startsAt:number){return startsAt>=now+MIN_LEAD_MINUTES*MIN&&startsAt<=now+MAX_DAYS_AHEAD*24*60*MIN;}
export function practiceOutcome(response:Rsvp|null,checkedInAt:number|null,startsAt:number):PracticeOutcome{
 if(checkedInAt!==null)return checkedInAt<=startsAt+PUNCTUAL_MINUTES*MIN?'punctual':'late';
 return response==='attending'?'no-show':response==='excused'?'excused':'absent';
}
export function practiceEffects(o:PracticeOutcome){return {morale:o==='punctual'||o==='late'?1:0,trust:o==='punctual'?1:o==='no-show'?-2:0};}
/** AI attendance: professionalism plus a fixed per-practice jitter (−15…+15) reaching 60. */
export function aiAttends(professionalism:number,jitter:number){return professionalism+jitter>=60;}
export function goodTurnout(attended:number,expected:number){return expected>0&&attended*4>=expected*3;}
export const OUTCOME_LABELS:Record<PracticeOutcome,[string,string]>={punctual:['On time','À l’heure'],late:['Late','En retard'],'no-show':['Missed (said attending)','Absent (avait confirmé)'],excused:['Excused','Excusé'],absent:['Did not attend','Non présent']};
