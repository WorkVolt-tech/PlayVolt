import React,{useEffect,useState} from 'react';
import {db} from './db';
import {validMorale,moraleComposure} from '../shared/morale';
import {validEvolvingTraits,EVOLVING_LABELS,type EvolvingTrait} from '../shared/evolvingTraits';
// Owner view of one athlete's persistent morale (Step 44). Read-only: morale only moves from
// settled career matches on the server.
export function AthleteMorale({lang,slot}:{lang:'en'|'fr';slot:number}){
 const fr=lang==='fr';
 const [d,setD]=useState<{morale:number;matches:number;traits:EvolvingTrait[]}|null|'unavailable'>(null);
 useEffect(()=>{let on=true;void db.rpc('endzone_athlete_morale',{p_slot:slot}).then(({data,error})=>{if(!on)return;
  if(error||!data||!validMorale(data.morale)||!Number.isSafeInteger(data.matches)||data.traits!==undefined&&!validEvolvingTraits(data.traits))setD('unavailable');else setD({morale:data.morale,matches:data.matches,traits:data.traits??[]});});
  return()=>{on=false;};},[slot]);
 if(d===null||d==='unavailable')return null;
 const c=moraleComposure(d.morale),label=d.morale>=80?(fr?'Excellent':'High'):d.morale>=60?(fr?'Stable':'Steady'):d.morale>=40?(fr?'Bas':'Low'):(fr?'Très bas':'Very low');
 return <div className="career-panel athlete-morale"><small>{fr?'Moral':'Morale'}</small> <strong>{d.morale}/100 · {label}</strong>
  <progress max={100} value={d.morale} aria-label={fr?'Moral':'Morale'}/>
  <small>{fr?'Sang-froid en match ':'Match composure '}{c>0?'+':''}{c} · {d.matches} {fr?'matchs':'matches'} · {fr?'Monte avec les victoires et le temps de jeu, baisse avec les défaites.':'Rises with wins and playing time, falls with losses.'}</small>
  {d.traits.length>0&&<span className="persona-traits" aria-label={fr?'Traits acquis':'Earned traits'}>{d.traits.map(t=><span key={t} className={'persona-chip earned '+(EVOLVING_LABELS[t].positive?'good':'bad')}>★ {EVOLVING_LABELS[t][lang]}</span>)}</span>}</div>;
}
