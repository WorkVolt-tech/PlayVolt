// Coach reputation (Step 49): emerges from verified coaching choices and results, never chosen.
// Mirrors database/coach-reputation-staging.sql; parity cases in both test suites.
import type {CareerState} from './careerScrimmage';
import type {Team} from './football';
export const COACHING_KEYS=['calm','encourage','warn','reprimand','bench','reinstate','receptive','resistant'] as const;
export type CoachingEvidence=Record<typeof COACHING_KEYS[number],number>;
export const REPUTATION_STYLES=['unknown','inspirational','supportive','strict','respected','toxic','balanced'] as const;
export type ReputationStyle=typeof REPUTATION_STYLES[number];
export type ReputationRecord={matches:number;support:number;strict:number;friction:number;winning:number};
export const freshReputation=():ReputationRecord=>({matches:0,support:0,strict:0,friction:0,winning:0});
/** What this coach did to one player during the match (deduplicated receipts only). Null when nothing happened. */
export function coachingEvidence(state:CareerState,team:Team,athleteId:string):CoachingEvidence|null{
 const e:CoachingEvidence={calm:0,encourage:0,warn:0,reprimand:0,bench:0,reinstate:0,receptive:0,resistant:0};
 const actions:{action:string;reaction?:string}[]=[...(state.interventions??[]).filter(r=>r.team===team&&r.athleteId===athleteId),...(state.benchActions??[]).filter(r=>r.team===team&&r.athleteId===athleteId)];
 for(const a of actions){
  const key=({'calm-down':'calm',encourage:'encourage',warn:'warn',reprimand:'reprimand',bench:'bench',reinstate:'reinstate'} as const)[a.action as 'bench'];
  if(key)e[key]++;
  if(a.reaction==='receptive')e.receptive++;else if(a.reaction==='resistant')e.resistant++;
 }
 return actions.length?e:null;
}
export function validCoachingEvidence(x:unknown):x is CoachingEvidence{
 return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===COACHING_KEYS.length&&COACHING_KEYS.every(k=>Number.isInteger((x as Record<string,unknown>)[k])&&((x as Record<string,number>)[k])>=0&&((x as Record<string,number>)[k])<=500);
}
const r3=(n:number)=>Math.round(n*1000)/1000;
/** One settled match for the coach's team: totals of all its players' evidence. No-contests are skipped by the caller. */
export function nextReputation(r:ReputationRecord,team:CoachingEvidence,result:'win'|'loss'|'tie'):ReputationRecord{
 return {matches:r.matches+1,support:r3(r.support*.85+team.calm+team.encourage+team.reinstate),strict:r3(r.strict*.85+team.warn+team.reprimand+team.bench),
  friction:r3(r.friction*.85+team.resistant),winning:r3(r.winning*.85+(result==='win'?1:result==='tie'?.5:0))};
}
export function reputationStyle(r:ReputationRecord):ReputationStyle{
 if(r.matches<5)return 'unknown';
 const interactions=r.support+r.strict;
 if(r.friction>=3&&r.friction*2>=interactions)return 'toxic';
 if(r.support>=4&&r.support>=r.strict*2&&r.winning>=4)return 'inspirational';
 if(r.support>=3&&r.support>=r.strict*1.5)return 'supportive';
 if(r.strict>=3&&r.strict>=r.support*1.5)return 'strict';
 if(r.winning>=3.5&&r.friction<1)return 'respected';
 return 'balanced';
}
/** Percent change to what AI free agents and AI renewals ask this coach. */
export function reputationAskPct(style:ReputationStyle){return ({inspirational:-5,respected:-3,supportive:-2,toxic:10} as Partial<Record<ReputationStyle,number>>)[style]??0;}
export const STYLE_LABELS:Record<ReputationStyle,[string,string]>={unknown:['New coach','Nouvel entraîneur'],inspirational:['Inspirational','Inspirant'],supportive:['Supportive','Bienveillant'],strict:['Strict','Strict'],respected:['Respected','Respecté'],toxic:['Toxic','Toxique'],balanced:['Balanced','Équilibré']};
