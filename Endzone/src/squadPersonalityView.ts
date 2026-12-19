import {validPersonality,notableTraits,type Personality} from '../shared/personality';
export type PersonaRow={slot:number;name:string;position:string;human:boolean;personality:Personality};
export function validPersonaSquad(x:unknown):x is PersonaRow[]{
 return Array.isArray(x)&&x.length<=53&&x.every(r=>r&&typeof r==='object'&&Number.isInteger(r.slot)&&r.slot>=1&&r.slot<=53&&typeof r.name==='string'&&typeof r.position==='string'&&typeof r.human==='boolean'&&validPersonality(r.personality))
  &&new Set(x.map(r=>r.slot)).size===x.length;
}
/** Players worth knowing about: those with at least one notable trait; problems (weak traits) first. */
export function personaHighlights(rows:PersonaRow[],lang:'en'|'fr'){
 const list=rows.filter(r=>!r.human).map(r=>({...r,traits:notableTraits(r.personality,lang)})).filter(r=>r.traits.length>0);
 const risk=(r:typeof list[number])=>r.traits.filter(t=>!t.positive).reduce((s,t)=>s+t.score,0);
 list.sort((a,b)=>risk(b)-risk(a)||a.slot-b.slot);
 const hotheads=rows.filter(r=>!r.human&&r.personality.temperament<=50).length;
 const leaders=rows.filter(r=>!r.human&&r.personality.leadership>=85).length;
 return {list,hotheads,leaders};
}
