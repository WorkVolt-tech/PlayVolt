/** Step 136 (owner: "I want to better their attitude for the team"): words and rules of attitude coaching. Mirrors database/attitude-coaching-staging.sql. */
import type {Personality} from '../shared/personality';
type Lang='en'|'fr';
export const ATTITUDES=['professionalism','discipline','composure'] as const;
export type AttitudeTrait=typeof ATTITUDES[number];
/** gained: points won through coaching (0-20 each), already inside the personality. comes: chance in % to come to a practice. */
export type Attitude={focus:AttitudeTrait|null;gained:Record<AttitudeTrait,number>;comes:number;leader:string|null};
export type AbsentPlayer={practiceId:string;slot:number;name:string;position:string;respect:number;temperament:number;loyalty:number;talk:TalkResult|null};
export type Approach='supportive'|'strict';
export type TalkResult={approach:Approach;reaction:'receptive'|'neutral'|'resistant';gain:number;morale:number};
export const ATTITUDE_LABELS:Record<AttitudeTrait,[string,string]>={professionalism:['Professionalism','Professionnalisme'],discipline:['Discipline','Discipline'],composure:['Composure','Sang-froid']};
export const ATTITUDE_WHY:Record<AttitudeTrait,[string,string]>={professionalism:['comes to practice more often','vient plus souvent à l’entraînement'],discipline:['fewer penalties','moins de pénalités'],composure:['stays calm under pressure','garde son calme sous pression']};
const int=(v:unknown):v is number=>Number.isSafeInteger(v);
export function validAttitude(v:unknown):v is Attitude{
 const a=v as Attitude;
 return !!a&&(a.focus===null||ATTITUDES.includes(a.focus))&&!!a.gained&&ATTITUDES.every(t=>int(a.gained[t])&&a.gained[t]>=0&&a.gained[t]<=20)&&int(a.comes)&&(a.leader===null||typeof a.leader==='string');
}
/** Someone who often skips practice needs professionalism first; otherwise the weaker of the two match traits. */
export function recommendedAttitude(p:Personality,a:Attitude):AttitudeTrait{
 return a.comes<85&&a.gained.professionalism<20?'professionalism':p.discipline<=p.composure?'discipline':'composure';
}
export const validTalkResult=(t:unknown):t is TalkResult=>{const x=t as TalkResult;return !!x&&['supportive','strict'].includes(x.approach)&&['receptive','neutral','resistant'].includes(x.reaction)&&int(x.gain)&&int(x.morale);};
export function validAbsent(v:unknown):AbsentPlayer[]|null{
 return Array.isArray(v)&&v.every(p=>p&&typeof p.practiceId==='string'&&int(p.slot)&&typeof p.name==='string'&&typeof p.position==='string'&&int(p.respect)&&int(p.temperament)&&int(p.loyalty)&&(p.talk===null||validTalkResult(p.talk)))?v as AbsentPlayer[]:null;
}
/** What his character says about each approach, before morale and the coach's skills. */
export function talkAdvice(p:Pick<AbsentPlayer,'respect'|'temperament'|'loyalty'>):Approach{
 const strict=400+4*(p.respect-70)+3*(p.temperament-70),support=430+3*(p.respect-70)+3*(p.loyalty-70),step=(n:number)=>n>=450?2:n>=300?1:0;
 return step(strict)>0&&step(strict)>=step(support)?'strict':'supportive';
}
export function adviceLine(p:Pick<AbsentPlayer,'respect'|'temperament'|'loyalty'>,lang:Lang){
 const fr=lang==='fr';
 return talkAdvice(p)==='strict'?(fr?'Il accepte la fermeté : soyez strict.':'He can take it: be strict.'):p.temperament<60||p.respect<60?(fr?'Il se braque vite : soyez compréhensif.':'He takes criticism badly: be supportive.'):(fr?'Il tient à l’équipe : soyez compréhensif.':'He cares about the team: be supportive.');
}
const REACTION:Record<TalkResult['reaction'],[string,string]>={receptive:['He took it to heart','Il a bien compris'],neutral:['He listened','Il a écouté'],resistant:['He shrugged it off','Il n’a rien voulu entendre']};
export function talkLine(t:TalkResult,lang:Lang){
 const fr=lang==='fr',n=(v:number)=>(v>0?'+':v<0?'−':'')+Math.abs(v),out=[REACTION[t.reaction][fr?1:0]];
 if(t.gain)out.push((fr?'professionnalisme ':'professionalism ')+n(t.gain));
 if(t.morale)out.push((fr?'moral ':'morale ')+n(t.morale));
 return out.join(' · ');
}
