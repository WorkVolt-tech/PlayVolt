// Evolving traits (Step 47): earned and lost from verified match evidence only, never chosen.
// Mirrors database/evolving-traits-staging.sql (endzone_next_trait_record); parity cases in both tests.
import {played} from './playingTime';
export const EVOLVING_TRAITS=['Professional','Resilient','Hothead','Troublemaker','Selfish'] as const;
export type EvolvingTrait=typeof EVOLVING_TRAITS[number];
/** selfish (Step 53): decaying forced-throw score. */
export type TraitRecord={heat:number;dqScore:number;cleanStreak:number;cleanLosses:number;traits:EvolvingTrait[];selfish:number};
export type TraitEvidence={plays:number;personalFlags:number;deliberateFlags:number;disqualified:boolean;forcedThrows?:number};
export const freshTraitRecord=():TraitRecord=>({heat:0,dqScore:0,cleanStreak:0,cleanLosses:0,traits:[],selfish:0});
const r2=(n:number)=>Math.round(n*100)/100;
/** mentor: the player's coach's Mentor rank (Step 48); heat cools faster (×0.80 → 0.75/0.70/0.65). */
export function nextTraitRecord(prior:TraitRecord,e:TraitEvidence,result:'win'|'loss'|'tie'|'none',mentor=0):TraitRecord{
 if(result==='none'||!played(e.plays))return {...prior,traits:[...prior.traits]};
 const clean=e.personalFlags===0&&e.deliberateFlags===0&&!e.disqualified;
 const heat=r2(prior.heat*(.8-.05*Math.max(0,Math.min(3,mentor)))+e.personalFlags*3+e.deliberateFlags*4+(e.disqualified?8:0));
 const dqScore=r2(prior.dqScore*.85+(e.disqualified?1:0));
 const cleanStreak=clean?prior.cleanStreak+1:0;
 const cleanLosses=!clean?0:prior.cleanLosses+(result==='loss'?1:0);
 const had=(t:EvolvingTrait)=>prior.traits.includes(t);
 const hothead=heat>=10||had('Hothead')&&heat>=5;
 const troublemaker=dqScore>=1.6||had('Troublemaker')&&dqScore>=.8;
 const selfish=r2(prior.selfish*.8+(e.forcedThrows??0));
 const selfishTrait=selfish>=3||had('Selfish')&&selfish>=1.5;
 const professional=!hothead&&!selfishTrait&&(cleanStreak>=10||had('Professional')&&cleanStreak>0);
 const resilient=cleanLosses>=3||had('Resilient')&&clean;
 const traits=EVOLVING_TRAITS.filter(t=>({Professional:professional,Resilient:resilient,Hothead:hothead,Troublemaker:troublemaker,Selfish:selfishTrait})[t]);
 return {heat,dqScore,cleanStreak,cleanLosses,traits,selfish};
}
export function validEvolvingTraits(x:unknown):x is EvolvingTrait[]{
 return Array.isArray(x)&&x.length<=EVOLVING_TRAITS.length&&x.every(t=>EVOLVING_TRAITS.includes(t))&&new Set(x).size===x.length;
}
/** Bounded match effects. Professional has none on ratings (clean play already earns discipline/composure bonuses); it only helps coaching reception. */
export function evolvingRatingEffects(traits:readonly EvolvingTrait[]){
 return {discipline:traits.includes('Troublemaker')?-6:0,composure:traits.includes('Resilient')?4:0,temperament:traits.includes('Hothead')?-8:0,reception:traits.includes('Professional')?6:0};
}
export const EVOLVING_LABELS:Record<EvolvingTrait,{en:string;fr:string;positive:boolean}>={
 Professional:{en:'Professional',fr:'Professionnel',positive:true},
 Resilient:{en:'Resilient',fr:'Résilient',positive:true},
 Hothead:{en:'Hothead',fr:'Tête brûlée',positive:false},
 Troublemaker:{en:'Troublemaker',fr:'Fauteur de troubles',positive:false},
 Selfish:{en:'Selfish',fr:'Égoïste',positive:false},
};
