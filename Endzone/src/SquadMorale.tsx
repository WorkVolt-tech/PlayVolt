import React,{useEffect,useState} from 'react';
import {db} from './db';
import {moraleComposure} from '../shared/morale';
import {validSquad,squadSummary,moraleLabel,type SquadRow} from './squadMoraleView';
// Coach view of squad morale (Step 45). Read-only: morale moves only from settled matches and
// in-match coach interventions.
export function SquadMorale({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';
 const [rows,setRows]=useState<SquadRow[]|null|'unavailable'>(null);
 useEffect(()=>{let on=true;void db.rpc('endzone_squad_morale').then(({data,error})=>{if(!on)return;setRows(error||!validSquad(data)?'unavailable':data);});return()=>{on=false;};},[userId]);
 if(rows===null||rows==='unavailable')return null;
 const s=squadSummary(rows);
 return <details className="career-panel squad-morale"><summary><strong>{fr?'Moral de l’équipe':'Squad morale'}</strong> · {s.average}/100 · {moraleLabel(s.average,lang)}</summary>
  <p><small>{s.low} {fr?'joueur(s) au moral bas (moins de 50)':s.low===1?'player with low morale (under 50)':'players with low morale (under 50)'}</small></p>
  <h4>{fr?'À surveiller':'Keep an eye on'}</h4>
  <ul className="squad-morale-list">{s.lowest.map(r=><li key={r.slot}><span>{r.name} · {r.position}{r.human?(fr?' · athlète':' · athlete'):''}</span> <strong>{r.morale}</strong> <small>{moraleLabel(r.morale,lang)} · {fr?'sang-froid':'composure'} {moraleComposure(r.morale)>0?'+':''}{moraleComposure(r.morale)}</small></li>)}</ul>
  <small>{fr?'Les victoires et le temps de jeu font monter le moral; les défaites et le banc le font baisser. Calmer ou encourager un joueur en match aide aussi.':'Wins and playing time lift morale; losses and sitting out lower it. Calming or encouraging a player during a match helps too.'}</small>
 </details>;
}
