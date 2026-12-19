import {validMorale} from '../shared/morale';
export type SquadRow={slot:number;name:string;position:string;depth:number;human:boolean;morale:number};
export function validSquad(x:unknown):x is SquadRow[]{
 return Array.isArray(x)&&x.length<=53&&x.every(r=>r&&typeof r==='object'&&Number.isInteger(r.slot)&&r.slot>=1&&r.slot<=53&&typeof r.name==='string'&&typeof r.position==='string'
  &&Number.isInteger(r.depth)&&typeof r.human==='boolean'&&validMorale(r.morale))&&new Set(x.map(r=>r.slot)).size===x.length;
}
/** Average (rounded), how many are low (<50), and the lowest few to keep an eye on (ties by slot). */
export function squadSummary(rows:SquadRow[],watch=6){
 const average=rows.length?Math.round(rows.reduce((s,r)=>s+r.morale,0)/rows.length):70;
 const low=rows.filter(r=>r.morale<50).length;
 const lowest=[...rows].sort((a,b)=>a.morale-b.morale||a.slot-b.slot).slice(0,watch);
 return {average,low,lowest};
}
export function moraleLabel(m:number,lang:'en'|'fr'){const fr=lang==='fr';return m>=80?(fr?'Excellent':'High'):m>=60?(fr?'Stable':'Steady'):m>=40?(fr?'Bas':'Low'):(fr?'Très bas':'Very low');}
