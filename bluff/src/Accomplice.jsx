import React,{useState} from 'react';
import {t} from './i18n.js';

export const ALLY_RULE="Find the Imposter, secretly identify them during discussion, and redirect votes toward innocents. Neither of you knows the other’s identity.";
export function AccompliceRules(){return <section className="panel accomplice-info"><h3>🐍 {t('Accomplice')}</h3><p>{t(ALLY_RULE)}</p><small>{t('Identify correctly +1 · Strictly fewest votes among innocents +2 · Zero votes +1 more if the protection bonus is earned.')}</small></section>}
export function AllySelection({players,viewer,target,phase,disabled=false,onLock,error=''}){
 const [choice,setChoice]=useState('');
 if(!['discussion','vote','guess'].includes(phase))return null;
 const candidates=players.filter(p=>!p.spectator&&p.id!==viewer);
 return <section className="panel ally-selection"><h3>🐍 {t('Find your ally')}</h3>{error&&<p className="online-error" role="alert">{t(error)}</p>}{target?<><strong>{t('Locked suspect:')} {players.find(p=>p.id===target)?.name||t('Player')}</strong><p className="notice">{t('Your choice stays private. You will find out if you are right at the end of the round.')}</p></>:phase==='discussion'?<><p>{t('Choose who you believe is the Imposter. This is not your final vote. You get one choice and no immediate feedback.')}</p>{candidates.map(p=><button type="button" key={p.id} className={'vote '+(choice===p.id?'selected':'')} aria-pressed={choice===p.id} disabled={disabled} onClick={()=>setChoice(p.id)}><span>{p.emoji||'🎭'}</span><b>{p.name}</b><span>{choice===p.id?'✓':'›'}</span></button>)}<button type="button" className="button" disabled={disabled||!choice} onClick={()=>onLock(choice)}>{t('Lock ally identification')}</button></>:<p className="notice">{t('Ally identification has closed.')}</p>}</section>
}
export function AllyResultText({row,players}){return <><span>{row.base?t('Correct ally identification'):t('No correct ally identification')}{row.allyTarget?' · '+(players.find(p=>p.id===row.allyTarget)?.name||t('Player')):''}</span>{row.bonus>=2&&<small>+2 {t('Protection bonus')}{row.bonus===3?' · +1 '+t('Zero votes bonus'):''}</small>}</>}
export function AllyResults({players,results}){const row=results.find(r=>r.role==='accomplice');if(!row)return null;return <section className="panel accomplice-info"><h3>🐍 {t('Accomplice revealed')}</h3><strong>{players.find(p=>p.id===row.id)?.name||t('Player')} · +{row.points}</strong><AllyResultText row={row} players={players}/></section>}
