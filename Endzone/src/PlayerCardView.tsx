import React from 'react';
import type {Position} from '../shared/athleteProgress';
import type {PlayerStats} from '../shared/boxScore';
import {notableTraits} from '../shared/personality';
import {EVOLVING_LABELS} from '../shared/evolvingTraits';
import {ATTITUDES,ATTITUDE_LABELS,ATTITUDE_WHY,recommendedAttitude,type AttitudeTrait} from './attitude';
import {RECOMMENDED,STATS,STAT_LABELS,focusLine,totalsLine,type PlayerCard,type Stat} from './playerCard';
/** Step 135: one computer player — stats, training focus, football totals, character. */
export function PlayerCardView({lang,name,position,card,totals,busy,onFocus,onAttitude}:{lang:'en'|'fr';name:string;position:Position;card:PlayerCard;totals?:PlayerStats;busy:boolean;onFocus:(focus:Stat|null)=>void;onAttitude:(focus:AttitudeTrait|null)=>void}){
 const fr=lang==='fr',i=fr?1:0,[best,en,french]=RECOMMENDED[position],line=totalsLine(totals,lang),traits=notableTraits(card.personality,lang),a=card.attitude,want=a&&recommendedAttitude(card.personality,a);
 return <div className="player-card">
  <div className="player-stats">{STATS.map(k=><div key={k} className={card.focus===k?'focused':undefined}><span>{STAT_LABELS[k][i]}{card.focus===k?' ▲':''}</span><progress max={100} value={card.stats[k]} aria-label={STAT_LABELS[k][i]}/><strong>{card.stats[k]}</strong></div>)}</div>
  <div className="player-focus"><label>{fr?'À travailler':'Train'} <select disabled={busy} aria-label={(fr?'À travailler : ':'Training focus: ')+name} value={card.focus??''} onChange={e=>onFocus((e.target.value||null) as Stat|null)}><option value="">{fr?'Équilibré':'Balanced'}</option>{STATS.map(k=><option key={k} value={k}>{STAT_LABELS[k][i]}{k===best?(fr?' (conseillé)':' (recommended)'):''}</option>)}</select></label>
   <small>{focusLine(card,lang)}</small>
   {card.focus!==best&&<small>{fr?`Conseil : ${STAT_LABELS[best][1].toLowerCase()}. Un ${position} plus fort ici ${french}.`:`Recommended: ${STAT_LABELS[best][0].toLowerCase()}. A ${position} who is better at it ${en}.`}</small>}</div>
  {a&&<div className="player-attitude"><strong>{fr?'Attitude':'Attitude'}</strong>
   <div className="player-stats">{ATTITUDES.map(t=><div key={t} className={a.focus===t?'focused':undefined}><span>{ATTITUDE_LABELS[t][i]}{a.focus===t?' ▲':''}</span><progress max={100} value={card.personality[t]} aria-label={ATTITUDE_LABELS[t][i]}/><strong>{card.personality[t]}{a.gained[t]>0&&<em> +{a.gained[t]}</em>}</strong></div>)}</div>
   <small>{fr?`Vient à l’entraînement : environ ${a.comes} % du temps.`:`Comes to practice: about ${a.comes}% of the time.`}</small>
   <div className="player-focus"><label>{fr?'Attitude à travailler':'Work on'} <select disabled={busy} aria-label={(fr?'Attitude à travailler : ':'Attitude focus: ')+name} value={a.focus??''} onChange={e=>onAttitude((e.target.value||null) as AttitudeTrait|null)}><option value="">{fr?'Rien':'Nothing'}</option>{ATTITUDES.map(t=><option key={t} value={t}>{ATTITUDE_LABELS[t][i]}{t===want?(fr?' (conseillé)':' (recommended)'):''}</option>)}</select></label>
    <small>{a.focus?(a.gained[a.focus]>=20?(fr?'Il a atteint sa limite ici : choisissez autre chose.':'He has reached his limit here: pick something else.'):(fr?`+2 par entraînement où il vient, +1 par match sans faute personnelle, jusqu’à +20. Effet : ${ATTITUDE_WHY[a.focus][1]}.`:`+2 for each practice he comes to, +1 for each match without a personal foul, up to +20. Effect: ${ATTITUDE_WHY[a.focus][0]}.`)):(fr?`Conseil : ${ATTITUDE_LABELS[want!][1].toLowerCase()} (${ATTITUDE_WHY[want!][1]}).`:`Recommended: ${ATTITUDE_LABELS[want!][0].toLowerCase()} (${ATTITUDE_WHY[want!][0]}).`)}</small>
    {a.leader&&<small>{fr?`${a.leader} montre l’exemple à son poste : +1 de plus chaque fois.`:`${a.leader} sets the example at his position: 1 extra each time.`}</small>}</div></div>}
  <small>{card.age!==null&&<>{fr?`${card.age} ans`:`Age ${card.age}`}</>}{card.morale!==null&&<> · {fr?'Moral':'Morale'} {Math.round(card.morale)}/100</>}</small>
  {(traits.length>0||card.traits.length>0)&&<span className="persona-traits">{card.traits.map(t=><span key={t} className={'persona-chip earned '+(EVOLVING_LABELS[t].positive?'good':'bad')}>★ {EVOLVING_LABELS[t][lang]}</span>)}{traits.map(t=><span key={t.trait} className={'persona-chip '+(t.positive?'good':'bad')}>{t.label} {t.value}</span>)}</span>}
  <small>{line||(fr?'Ses verges, touchés et plaqués s’ajouteront ici à partir de votre prochain match.':'His yards, touchdowns and tackles add up here from your next match.')}</small>
 </div>;
}
