import React from 'react';
import type {Position} from '../shared/athleteProgress';
import type {PlayerStats} from '../shared/boxScore';
import {notableTraits} from '../shared/personality';
import {EVOLVING_LABELS} from '../shared/evolvingTraits';
import {RECOMMENDED,STATS,STAT_LABELS,focusLine,totalsLine,type PlayerCard,type Stat} from './playerCard';
/** Step 135: one computer player — stats, training focus, football totals, character. */
export function PlayerCardView({lang,name,position,card,totals,busy,onFocus}:{lang:'en'|'fr';name:string;position:Position;card:PlayerCard;totals?:PlayerStats;busy:boolean;onFocus:(focus:Stat|null)=>void}){
 const fr=lang==='fr',i=fr?1:0,[best,en,french]=RECOMMENDED[position],line=totalsLine(totals,lang),traits=notableTraits(card.personality,lang);
 return <div className="player-card">
  <div className="player-stats">{STATS.map(k=><div key={k} className={card.focus===k?'focused':undefined}><span>{STAT_LABELS[k][i]}{card.focus===k?' ▲':''}</span><progress max={100} value={card.stats[k]} aria-label={STAT_LABELS[k][i]}/><strong>{card.stats[k]}</strong></div>)}</div>
  <div className="player-focus"><label>{fr?'À travailler':'Train'} <select disabled={busy} aria-label={(fr?'À travailler : ':'Training focus: ')+name} value={card.focus??''} onChange={e=>onFocus((e.target.value||null) as Stat|null)}><option value="">{fr?'Équilibré':'Balanced'}</option>{STATS.map(k=><option key={k} value={k}>{STAT_LABELS[k][i]}{k===best?(fr?' (conseillé)':' (recommended)'):''}</option>)}</select></label>
   <small>{focusLine(card,lang)}</small>
   {card.focus!==best&&<small>{fr?`Conseil : ${STAT_LABELS[best][1].toLowerCase()}. Un ${position} plus fort ici ${french}.`:`Recommended: ${STAT_LABELS[best][0].toLowerCase()}. A ${position} who is better at it ${en}.`}</small>}</div>
  <small>{card.age!==null&&<>{fr?`${card.age} ans`:`Age ${card.age}`}</>}{card.morale!==null&&<> · {fr?'Moral':'Morale'} {Math.round(card.morale)}/100</>}</small>
  {(traits.length>0||card.traits.length>0)&&<span className="persona-traits">{card.traits.map(t=><span key={t} className={'persona-chip earned '+(EVOLVING_LABELS[t].positive?'good':'bad')}>★ {EVOLVING_LABELS[t][lang]}</span>)}{traits.map(t=><span key={t.trait} className={'persona-chip '+(t.positive?'good':'bad')}>{t.label} {t.value}</span>)}</span>}
  <small>{line||(fr?'Ses verges, touchés et plaqués s’ajouteront ici à partir de votre prochain match.':'His yards, touchdowns and tackles add up here from your next match.')}</small>
 </div>;
}
