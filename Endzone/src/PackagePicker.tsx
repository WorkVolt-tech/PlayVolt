import React from 'react';
import {DEFENSE_PACKAGES,defensePackage,isDefensePackage,packageAllowed,type DefensePackage} from '../shared/simulation';
import type {Match} from '../shared/football';
import {packageCopy} from './practiceCopy';
/** Step 102: the defensive coach's personnel package. "Auto" keeps the situational one (Step 101), named in the option. */
export function PackagePicker({lang,match,value,disabled,onChange}:{lang:'en'|'fr';match:Match;value:DefensePackage|null|undefined;disabled?:boolean;onChange:(p:DefensePackage|undefined)=>void}){
 if(!packageAllowed(match))return null;
 const c=packageCopy[lang];
 return <label className="package-picker" style={{display:'flex',alignItems:'center',gap:6,fontSize:13,minWidth:0}}>
  <span>{lang==='en'?'Personnel':'Personnel'}</span>
  <select value={value??'auto'} disabled={disabled} onChange={e=>onChange(isDefensePackage(e.target.value)?e.target.value:undefined)} style={{fontSize:13,minHeight:32,minWidth:0,flex:'1 1 auto'}}>
   <option value="auto">{(lang==='en'?'Auto · ':'Auto · ')+c[defensePackage(match)]}</option>
   {DEFENSE_PACKAGES.map(p=><option key={p} value={p}>{c[p]}</option>)}
  </select>
 </label>;
}
