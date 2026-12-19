import {validPersonality,notableTraits,type Personality} from '../shared/personality';
import {validEvolvingTraits,EVOLVING_LABELS,type EvolvingTrait} from '../shared/evolvingTraits';
export type PersonaRow={slot:number;name:string;position:string;human:boolean;personality:Personality;/** Earned evolving traits (Step 47). */traits?:EvolvingTrait[]};
export function validPersonaSquad(x:unknown):x is PersonaRow[]{
 return Array.isArray(x)&&x.length<=53&&x.every(r=>r&&typeof r==='object'&&Number.isInteger(r.slot)&&r.slot>=1&&r.slot<=53&&typeof r.name==='string'&&typeof r.position==='string'&&typeof r.human==='boolean'&&validPersonality(r.personality)&&(r.traits===undefined||validEvolvingTraits(r.traits)))
  &&new Set(x.map(r=>r.slot)).size===x.length;
}
/** Players worth knowing about: notable personality (AI) or any earned trait (anyone); problems first. */
export function personaHighlights(rows:PersonaRow[],lang:'en'|'fr'){
 const list=rows.map(r=>({...r,earned:(r.traits??[]).map(t=>({trait:t,label:EVOLVING_LABELS[t][lang],positive:EVOLVING_LABELS[t].positive})),traits:r.human?[]:notableTraits(r.personality,lang)}))
  .filter(r=>r.traits.length>0||r.earned.length>0);
 const risk=(r:typeof list[number])=>r.traits.filter(t=>!t.positive).reduce((s,t)=>s+t.score,0)+r.earned.filter(t=>!t.positive).length*20;
 list.sort((a,b)=>risk(b)-risk(a)||a.slot-b.slot);
 const hotheads=rows.filter(r=>!r.human&&r.personality.temperament<=50||r.traits?.includes('Hothead')).length;
 const leaders=rows.filter(r=>!r.human&&r.personality.leadership>=85).length;
 return {list,hotheads,leaders};
}
