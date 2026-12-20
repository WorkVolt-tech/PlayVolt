// Slow-changing personality (Step 46). 0–100, higher is better (temperament = emotional control).
// Distinct from physical/skill ratings. The server (SQL) is authoritative: AI people get a fixed
// profile derived from their identity; human athletes start neutral (70) so every user starts equal.
export const PERSONALITY_TRAITS=['discipline','composure','temperament','professionalism','focus','respect','ambition','loyalty','leadership','adaptability'] as const;
export type PersonalityTrait=typeof PERSONALITY_TRAITS[number];
export type Personality=Record<PersonalityTrait,number>;
/** Only these three reach the match engine; the rest feed later systems (renewals, chemistry). */
export const MATCH_TRAITS=['discipline','composure','temperament'] as const;
/** ambition/respect (Step 53) are optional so snapshots captured before them stay valid. */
export type MatchPersonality=Record<typeof MATCH_TRAITS[number],number>&{ambition?:number;respect?:number};
export const neutralPersonality=():Personality=>Object.fromEntries(PERSONALITY_TRAITS.map(t=>[t,70])) as Personality;
const trait=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=100;
export function validPersonality(x:unknown):x is Personality{
 return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===PERSONALITY_TRAITS.length&&PERSONALITY_TRAITS.every(t=>trait((x as Record<string,unknown>)[t]));
}
export function validMatchPersonality(x:unknown):x is MatchPersonality{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const keys=Object.keys(x),o=x as Record<string,unknown>;
 const drive=keys.length===MATCH_TRAITS.length+2&&trait(o.ambition)&&trait(o.respect);
 return (keys.length===MATCH_TRAITS.length||drive)&&MATCH_TRAITS.every(t=>trait(o[t]));
}
const LABELS:Record<PersonalityTrait,{en:[string,string];fr:[string,string]}>={
 discipline:{en:['Disciplined','Undisciplined'],fr:['Discipliné','Indiscipliné']},
 composure:{en:['Ice cold','Rattles easily'],fr:['Sang-froid','Se déstabilise']},
 temperament:{en:['Even-tempered','Hothead'],fr:['Calme','Tête brûlée']},
 professionalism:{en:['Professional','Unprofessional'],fr:['Professionnel','Peu professionnel']},
 focus:{en:['Focused','Easily distracted'],fr:['Concentré','Distrait']},
 respect:{en:['Respectful','Disrespectful'],fr:['Respectueux','Irrespectueux']},
 ambition:{en:['Ambitious','Content'],fr:['Ambitieux','Sans ambition']},
 loyalty:{en:['Loyal','Mercenary'],fr:['Loyal','Mercenaire']},
 leadership:{en:['Natural leader','Follower'],fr:['Leader né','Suiveur']},
 adaptability:{en:['Adaptable','Set in his ways'],fr:['Adaptable','Rigide']},
};
/** Strong traits (≥85) and weak ones (≤50), strongest/weakest first, at most `max`. */
export function notableTraits(p:Personality,lang:'en'|'fr',max=3){
 const out=PERSONALITY_TRAITS.flatMap(t=>p[t]>=85?[{trait:t,value:p[t],positive:true,score:p[t]-85}]:p[t]<=50?[{trait:t,value:p[t],positive:false,score:50-p[t]}]:[]);
 return out.sort((a,b)=>b.score-a.score||PERSONALITY_TRAITS.indexOf(a.trait)-PERSONALITY_TRAITS.indexOf(b.trait)).slice(0,max).map(x=>({...x,label:LABELS[x.trait][lang][x.positive?0:1]}));
}
