/** Step 135 (owner: "why doesn't it show that I have a ZoneBowl season going on?"): what is open or waiting, and where. */
import type {ZbOverview} from './zoneBowlView';
import {nextGame} from './zoneBowlView';
type Lang='en'|'fr';
/** 'action' = waiting for you; 'live' = running, nothing to do right now. */
export type Activity={section:string;state:'action'|'live';code:string;n:number;slot:number|null;at:string|null};
type Copy=(n:number,when:string)=>string;
const s=(n:number)=>n===1?'':'s';
const round=(n:number,fr=false)=>n<=7?(fr?`Semaine ${n} sur 7`:`Week ${n} of 7`):n===8?(fr?'Demi-finales':'Semi-finals'):(fr?'Finale du ZoneBowl':'ZoneBowl final');
const TEXT:Record<string,[Copy,Copy]>={
 'zb-game':[n=>`Season on · ${round(n)}: your game is ready`,n=>`Saison en cours · ${round(n,true)} : votre match est prêt`],
 'zb-resume':[n=>`Season on · ${round(n)}: finish your game`,n=>`Saison en cours · ${round(n,true)} : terminez votre match`],
 'zb-round':[n=>`Season on · ${round(n)}: the other games are being played`,n=>`Saison en cours · ${round(n,true)} : les autres matchs se jouent`],
 'cpu-match':[()=>'You have an open match',()=>'Vous avez un match ouvert'],
 'challenge-open':[n=>`${n} match${n===1?'':'es'} in progress`,n=>`${n} match${s(n)} en cours`],
 'challenge-reply':[n=>`${n} challenge${s(n)} to answer`,n=>`${n} défi${s(n)} à accepter ou refuser`],
 'challenge-sent':[n=>`${n} challenge${s(n)} sent, waiting for a reply`,n=>`${n} défi${s(n)} envoyé${s(n)}, en attente de réponse`],
 'league-game':[()=>'Your league game can be played',()=>'Votre match de ligue peut se jouer'],
 'league-season':[(n,w)=>`Season on: ${n} game${s(n)} left${w?', next '+w:''}`,(n,w)=>`Saison en cours : ${n} match${s(n)} à jouer${w?', prochain '+w:''}`],
 'league-waiting':[()=>'League not started yet',()=>'Ligue pas encore commencée'],
 'practice-now':[(_,w)=>`Practice is on until ${w}`,(_,w)=>`Entraînement en cours jusqu’à ${w}`],
 'practice-next':[(_,w)=>`Practice planned: ${w}`,(_,w)=>`Entraînement prévu : ${w}`],
 'practice-reply':[(_,w)=>`Practice ${w}: are you coming?`,(_,w)=>`Entraînement ${w} : venez-vous?`],
 'practice-check-in':[(_,w)=>`Practice is on: check in before ${w}`,(_,w)=>`Entraînement en cours : confirmez votre arrivée avant ${w}`],
 'practice-talk':[n=>`${n} player${s(n)} missed practice: talk to ${n===1?'him':'them'}`,n=>`${n} absent${s(n)} à l’entraînement : parlez-${n===1?'lui':'leur'}`],
 'coach-points':[n=>`${n} point${s(n)} to spend`,n=>`${n} point${s(n)} à dépenser`],
 'athlete-points':[n=>`${n} point${s(n)} to spend`,n=>`${n} point${s(n)} à dépenser`],
 applicant:[n=>`${n} application${s(n)} to answer`,n=>`${n} candidature${s(n)} à traiter`],
 'offer-sent':[n=>`${n} offer${s(n)} sent, waiting for a reply`,n=>`${n} offre${s(n)} envoyée${s(n)}, en attente de réponse`],
 offer:[n=>`${n} contract offer${s(n)} to answer`,n=>`${n} offre${s(n)} de contrat à traiter`],
 'application-sent':[n=>`${n} application${s(n)} sent, waiting for a reply`,n=>`${n} candidature${s(n)} envoyée${s(n)}, en attente de réponse`],
 trade:[n=>`${n} trade${s(n)} to answer`,n=>`${n} échange${s(n)} à accepter ou refuser`],
 'staff-ending':[(n,w)=>`${n} staff contract${s(n)} ending soon${w?' ('+w+')':''}`,(n,w)=>`${n} contrat${s(n)} du personnel bientôt terminé${s(n)}${w?' ('+w+')':''}`],
 'gear-offer':[n=>`${n} gear offer${s(n)} to answer`,n=>`${n} offre${s(n)} d’équipement à traiter`],
 unread:[n=>`${n} unread message${s(n)}`,n=>`${n} message${s(n)} non lu${s(n)}`]};
const DRAFT:Record<Activity['state'],[string,string]>={action:['Draft: it’s your pick','Repêchage : à vous de choisir'],live:['Draft in progress','Repêchage en cours']};
export function validActivity(v:unknown):Activity[]|null{
 // Unknown codes come from a newer database: skip them.
 return Array.isArray(v)?v.filter((x):x is Activity=>!!x&&typeof x.section==='string'&&['action','live'].includes(x.state)&&Number.isSafeInteger(x.n)&&(x.slot===null||Number.isSafeInteger(x.slot))&&(x.at===null||Number.isFinite(Date.parse(x.at)))&&(x.code==='draft'||Object.hasOwn(TEXT,x.code))):null;
}
export function activityText(a:Activity,lang:Lang){
 const i=lang==='fr'?1:0;if(a.code==='draft')return DRAFT[a.state][i];
 const time:Intl.DateTimeFormatOptions={hour:'numeric',minute:'2-digit'},when=a.at?new Date(a.at).toLocaleString(i?'fr-CA':'en-CA',['practice-now','practice-check-in'].includes(a.code)?time:{weekday:'short',...time}):'';
 return TEXT[a.code][i](a.n,when);
}
export const SECTIONS:Record<string,[string,string]>={zonebowl:['ZoneBowl','ZoneBowl'],computer:['Computer team','Ordinateur'],challenges:['Coach challenges','Défis'],league:['League','Ligue'],roster:['Roster','Effectif'],practice:['Team practice','Entraînement'],coaching:['Your coach','Votre entraîneur'],development:['Development','Développement'],recruitment:['Recruitment','Recrutement'],staff:['Staff','Personnel'],gear:['Equipment','Équipement'],inbox:['Inbox','Messages']};
const COACH:Record<string,string>={zonebowl:'competition',computer:'competition',challenges:'competition',league:'competition',roster:'squad',practice:'development',coaching:'development',recruitment:'recruitment',staff:'club',inbox:'overview'};
const ATHLETE:Record<string,string>={development:'development',practice:'development',recruitment:'recruitment',gear:'equipment',inbox:'overview'};
export const pageOf=(a:Activity,role:'coach'|'athlete'):string|undefined=>(role==='coach'?COACH:ATHLETE)[a.section];
/** What this role sees; an athlete only sees the chosen athlete's items. */
export const forRole=(items:readonly Activity[],role:'coach'|'athlete',slot?:number)=>items.filter(a=>pageOf(a,role)&&(a.section==='inbox'||(role==='coach'?a.slot===null:a.slot===slot)));
/** Several separate things to answer count one by one; a game to play or points to spend is one thing. */
const COUNTED=new Set(['challenge-open','challenge-reply','applicant','offer','trade','staff-ending','gear-offer','unread']);
export function badge(items:readonly Activity[]){
 const action=items.filter(a=>a.state==='action').reduce((n,a)=>n+(COUNTED.has(a.code)?a.n:1),0);
 return action?{state:'action' as const,count:action}:items.length?{state:'live' as const,count:0}:null;
}
/** Before the database step: at least the ZoneBowl season. */
export function zoneBowlActivity(o:ZbOverview|null|undefined):Activity[]{
 const z=o?.season;if(!z||z.status!=='regular'&&z.status!=='playoffs')return [];
 const g=nextGame(z);return [{section:'zonebowl',state:g?'action':'live',code:g?'zb-game':'zb-round',n:z.round,slot:null,at:null}];
}
