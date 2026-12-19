import React,{useEffect,useState} from 'react';
import {db} from './db';
import {chemistryLabel} from '../shared/chemistry';
import {validMyChemistry,chemistryAdvice,type MyChemistry} from './chemistryView';
// Coach view of team chemistry (Step 50). Read-only: it moves only from settled matches.
export function TeamChemistry({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';
 const [c,setC]=useState<MyChemistry|null|'unavailable'>(null);
 useEffect(()=>{let on=true;void db.rpc('endzone_team_chemistry').then(({data,error})=>{if(on)setC(error||!validMyChemistry(data)?'unavailable':data);});return()=>{on=false;};},[userId]);
 if(c===null||c==='unavailable')return null;
 return <div className="career-panel team-chemistry"><small>{fr?'Chimie d’équipe':'Team chemistry'}</small> <strong>{c.chemistry}/100 · {chemistryLabel(c.chemistry,lang)}</strong>
  <progress max={100} value={c.chemistry} aria-label={fr?'Chimie d’équipe':'Team chemistry'}/>
  <small>{fr?'Exécution en match ':'Match execution '}{c.bonus>0?'+':''}{c.bonus} · {fr?'noyau':'core'} {c.coreSize} · {chemistryAdvice(c,lang)}</small></div>;
}
