import React from 'react';
import {OFFENSE_FORMATIONS,autoFormation,isOffenseFormation,packageAllowed,type OffenseFormation} from '../shared/simulation';
import type {Match} from '../shared/football';
import {formationCopy} from './practiceCopy';
/** Step 115: the offensive coach's formation. "Auto" uses the situational one (named in the option); trick plays,
 * fakes and kicks keep their own alignments whatever is picked. */
export function FormationPicker({lang,match,value,disabled,onChange}:{lang:'en'|'fr';match:Match;value:OffenseFormation|null|undefined;disabled?:boolean;onChange:(f:OffenseFormation|undefined)=>void}){
 if(!packageAllowed(match))return null;
 const c=formationCopy[lang];
 return <label className="formation-picker" style={{display:'flex',alignItems:'center',gap:6,fontSize:13,minWidth:0}}>
  <span>{lang==='en'?'Formation':'Formation'}</span>
  <select value={value??'auto'} disabled={disabled} onChange={e=>onChange(isOffenseFormation(e.target.value)?e.target.value:undefined)} style={{fontSize:13,minHeight:32,minWidth:0,flex:'1 1 auto'}}>
   <option value="auto">{'Auto · '+c[autoFormation(match)]}</option>
   {OFFENSE_FORMATIONS.map(f=><option key={f} value={f}>{c[f]}</option>)}
  </select>
 </label>;
}
