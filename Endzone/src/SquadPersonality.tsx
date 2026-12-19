import React,{useEffect,useState} from 'react';
import {db} from './db';
import {validPersonaSquad,personaHighlights,type PersonaRow} from './squadPersonalityView';
// Coach view of squad personalities (Step 46). Read-only; AI personalities are fixed per person,
// human athletes start neutral and develop through play.
export function SquadPersonality({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';
 const [rows,setRows]=useState<PersonaRow[]|null|'unavailable'>(null);
 useEffect(()=>{let on=true;void db.rpc('endzone_squad_personality').then(({data,error})=>{if(!on)return;setRows(error||!validPersonaSquad(data)?'unavailable':data);});return()=>{on=false;};},[userId]);
 if(rows===null||rows==='unavailable')return null;
 const h=personaHighlights(rows,lang);
 return <details className="career-panel squad-personality"><summary><strong>{fr?'Personnalités':'Personalities'}</strong> · {h.hotheads} {fr?(h.hotheads>1?'têtes brûlées':'tête brûlée'):(h.hotheads===1?'hothead':'hotheads')} · {h.leaders} {fr?(h.leaders>1?'leaders':'leader'):(h.leaders===1?'leader':'leaders')}</summary>
  {h.list.length===0?<p><small>{fr?'Aucun trait marquant dans l’effectif.':'No standout personalities on the roster.'}</small></p>:
  <ul className="squad-morale-list">{h.list.slice(0,10).map(r=><li key={r.slot}><span>{r.name} · {r.position}</span> <span className="persona-traits">{r.earned.map(t=><span key={'e-'+t.trait} className={'persona-chip earned '+(t.positive?'good':'bad')}>★ {t.label}</span>)}{r.traits.map(t=><span key={t.trait} className={'persona-chip '+(t.positive?'good':'bad')}>{t.label} {t.value}</span>)}</span></li>)}</ul>}
  <small>{fr?'La discipline, le sang-froid et le calme influencent les fautes et la réaction aux interventions. Les athlètes humains commencent neutres et évoluent en jouant. Les traits ★ se gagnent sur le terrain et peuvent se perdre.':'Discipline, composure and temperament affect penalties and how players respond to your interventions. Human athletes start neutral and develop through play. ★ traits are earned on the field and can be lost.'}</small>
 </details>;
}
