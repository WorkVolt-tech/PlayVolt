import React from 'react';
import {OFFENSE_FORMATIONS,autoFormation,isOffenseFormation,packageAllowed,type OffenseFormation} from '../shared/simulation';
import type {Match} from '../shared/football';
import {formationCopy} from './practiceCopy';
/** Step 115: the offensive coach's formation. "Auto" uses the situational one (named in the option); trick plays,
 * fakes and kicks keep their own alignments whatever is picked. */
export function FormationPicker({lang,match,value,disabled,onChange,audibles,onAudibles}:{lang:'en'|'fr';match:Match;value:OffenseFormation|null|undefined;disabled?:boolean;onChange:(f:OffenseFormation|undefined)=>void;/** Step 117: QB audibles (default on). */audibles?:boolean;onAudibles?:(on:boolean)=>void}){
 if(!packageAllowed(match))return null;
 const c=formationCopy[lang];
 return <label className="formation-picker" style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:6,fontSize:13,minWidth:0}}>
  <span>{lang==='en'?'Formation':'Formation'}</span>
  <select value={value??'auto'} disabled={disabled} onChange={e=>onChange(isOffenseFormation(e.target.value)?e.target.value:undefined)} style={{fontSize:13,minHeight:32,minWidth:0,flex:'1 1 9rem'}}>
   <option value="auto">{'Auto · '+c[autoFormation(match)]}</option>
   {OFFENSE_FORMATIONS.map(f=><option key={f} value={f}>{c[f]}</option>)}
  </select>
  {onAudibles&&<span className="audible-toggle" title={lang==='en'?'The QB may check a called run to a short pass against a stacked box':'Le QB peut changer une course en passe courte contre une défense chargée'} style={{display:'inline-flex',alignItems:'center',gap:3,flex:'0 0 auto'}}><input type="checkbox" checked={audibles!==false} disabled={disabled} onChange={e=>onAudibles(e.target.checked)} aria-label={lang==='en'?'QB audibles':'Audibles du QB'}/>{lang==='en'?'Audibles':'Audibles'}</span>}
 </label>;
}
