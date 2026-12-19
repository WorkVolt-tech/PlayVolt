// Team chemistry (Step 50): grows from playing the same core together, helped by natural leaders
// and hurt by earned disruptors. Mirrors database/team-chemistry-staging.sql (parity cases in both).
export type ChemistryInput={core:number;shared:number;hasHistory:boolean;leaders:number;disruptors:number;result:'win'|'loss'|'tie'};
export const CHEMISTRY_BASELINE=50;
export function chemistryTarget(i:ChemistryInput){
 const continuity=i.core>0?i.shared/i.core:0;
 return Math.max(0,Math.min(100,30+50*continuity+Math.min(3,i.leaders)-Math.min(4,i.disruptors)));
}
export function nextChemistry(prev:number,i:ChemistryInput){
 if(!Number.isInteger(prev)||prev<0||prev>100||![i.core,i.shared,i.leaders,i.disruptors].every(n=>Number.isInteger(n)&&n>=0)||i.shared>i.core)throw Error('INVALID_CHEMISTRY');
 const swing=i.result==='win'?1:i.result==='loss'?-1:0;
 // First recorded match: no lineup to compare with, only the result moves it.
 const base=i.hasHistory?prev*.75+chemistryTarget(i)*.25:prev;
 return Math.max(0,Math.min(100,Math.round(base+swing)));
}
/** Team execution bonus applied to every player's skill rating: −2…+3. */
export function chemistryBonus(chem:number){return Math.max(-2,Math.min(3,Math.floor((chem-CHEMISTRY_BASELINE)/12+.5)));}
export function chemistryLabel(chem:number,lang:'en'|'fr'){const fr=lang==='fr';return chem>=80?(fr?'Soudée':'Elite'):chem>=60?(fr?'Solide':'Solid'):chem>=40?(fr?'En construction':'Building'):(fr?'Fragmentée':'Fragmented');}
