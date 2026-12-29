import React,{useEffect,useRef,useState} from 'react';
import {opponent,type Team} from '../shared/football';
import type {Uniforms} from '../shared/teamUniform';
import {headline,playerLine,playerName,quarterScores,scoreText,statRows,story,type Story} from './matchReportView';
/**
 * Step 133 (owner: "I see no victory screen or announcements... there should be a stats screen or something like in the news").
 * Opens by itself when the last play has been shown; the coach closes it to look at the field and can open it again.
 */
export function MatchReport({lang,story:s,uniforms,onBack,children}:{lang:'en'|'fr';story:Story;uniforms?:Uniforms;onBack:()=>void;children?:React.ReactNode}){
 const fr=lang==='fr',[open,setOpen]=useState(true),close=useRef<HTMLButtonElement>(null),again=useRef<HTMLButtonElement>(null),was=useRef(open);
 useEffect(()=>{if(open)close.current?.focus({preventScroll:true});else if(was.current)again.current?.focus({preventScroll:true});was.current=open;},[open]);
 if(!open)return <button ref={again} className="match-report-open" onClick={()=>setOpen(true)}>{fr?'Voir le résumé du match':'Show match report'}</button>;
 const r=s.report,won=s.result==='win',sides:Team[]=['home','away'],q=r?quarterScores(r.scoring,s.score,s.overtime):null,them=opponent(s.side);
 const banner=won?(fr?'VICTOIRE':'VICTORY'):s.result==='loss'?(fr?'DÉFAITE':'DEFEAT'):s.result==='tie'?(fr?'ÉGALITÉ':'TIE GAME'):(fr?'SANS RÉSULTAT':'NO CONTEST');
 const color=(t:Team)=>uniforms?.[t].jersey??(t==='home'?'#245dc6':'#c62f3b');
 return <div className={'match-report '+s.result} role="dialog" aria-modal="true" aria-label={fr?'Résumé du match':'Match report'} onKeyDown={e=>{if(e.key==='Escape')setOpen(false);}}>
  {won&&<div className="match-report-confetti" aria-hidden="true">{Array.from({length:26},(_,i)=><i key={i} style={{left:(i*37)%100+'%',background:i%3===0?'#ffd84a':i%3===1?color(s.side):'#f4f7fa',animationDelay:(i*53%17)/10+'s',animationDuration:2.6+(i*29%13)/10+'s'}}/>)}</div>}
  <article>
   <p className="match-report-banner">{banner}</p>
   <div className="match-report-score">{sides.map(t=><React.Fragment key={t}>{t==='away'&&<span aria-hidden="true">–</span>}<div className={t===s.side?'mine':undefined}><i style={{background:color(t)}} aria-hidden="true"/><small>{s.names[t]}{t===s.side?(fr?' (vous)':' (you)'):''}</small><b>{s.score[t]}</b></div></React.Fragment>)}</div>
   <h2>{headline(s,lang)}</h2>
   <p className="match-report-story">{story(s,lang)}</p>
   {r?.star&&<section className="match-report-star"><small>{fr?'Joueur du match':'Player of the match'}</small><strong>{playerName(r.star,lang)} · {r.star.position}</strong><span>{playerLine(r.star,lang)}</span></section>}
   {children}
   {q&&<div className="match-report-scroll"><table><thead><tr><th>{fr?'Équipe':'Team'}</th>{q.cols.map(c=><th key={c}>{c}</th>)}<th>{fr?'Total':'Final'}</th></tr></thead><tbody>{sides.map(t=><tr key={t}><th scope="row">{s.names[t]}</th>{q[t].map((n,i)=><td key={i}>{n}</td>)}</tr>)}</tbody></table></div>}
   {r&&<div className="match-report-columns">
    <section><h3>{fr?'Statistiques':'Team stats'}</h3><table className="match-report-stats"><thead><tr><th/>{sides.map(t=><th key={t}>{s.names[t]}</th>)}</tr></thead><tbody>{statRows(r.teams,lang).map(([label,h,a])=><tr key={label}><th scope="row">{label}</th><td>{h}</td><td>{a}</td></tr>)}</tbody></table></section>
    <section><h3>{fr?'Meneurs':'Leaders'}</h3>{[s.side,them].map(t=><div key={t}><strong>{s.names[t]}</strong><ul>{(['passing','rushing','receiving','defense'] as const).map(k=>{const p=r.leaders[t][k];return p&&<li key={k}><span>{playerName(p,lang)} · {p.position}</span><small>{playerLine(p,lang,k)}</small></li>;})}</ul></div>)}</section>
    <section><h3>{fr?'Points marqués':'Scoring'}</h3>{r.scoring.length?<ul>{r.scoring.map((x,i)=><li key={i}><span>{x.overtime?'OT':(fr?'Q':'Q')+x.quarter} · {s.names[x.team]}</span><small>{scoreText(x,lang)} · {x.home}–{x.away}</small></li>)}</ul>:<p>{fr?'Aucun point.':'No points scored.'}</p>}</section>
   </div>}
   {!r&&s.result!=='no-contest'&&<p><small>{fr?'Les statistiques détaillées ne sont pas disponibles pour ce match.':'Detailed stats aren’t available for this match.'}</small></p>}
   <div className="match-report-actions"><button className="primary" onClick={onBack}>{fr?'Continuer':'Continue'}</button><button ref={close} onClick={()=>setOpen(false)}>{fr?'Voir le terrain':'See the field'}</button></div>
  </article>
 </div>;
}
