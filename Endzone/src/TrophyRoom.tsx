import React,{useEffect,useState} from 'react';
import {db} from './db';
import {finalLine,roomSummary,trophyName,validTrophyCase,type TrophyCase} from './trophyRoomView';

/** Step 113: the coach's trophy room — every ZoneBowl and league title with its final and rings. */
function Cup({league}:{league:boolean}){
 const metal=league?'#c9d3df':'#f2c14e',shade=league?'#8f9bab':'#b8862a';
 return <svg className="trophy-cup" viewBox="0 0 40 48" width="40" height="48" aria-hidden="true">
  <path d="M10 4h20v10c0 7-4.5 12-10 12S10 21 10 14z" fill={metal} stroke={shade} strokeWidth="1.5"/>
  <path d="M10 7H5c0 6 2.5 9 6 9M30 7h5c0 6-2.5 9-6 9" fill="none" stroke={shade} strokeWidth="2"/>
  <rect x="18" y="26" width="4" height="9" fill={shade}/>
  <rect x="11" y="35" width="18" height="5" rx="1" fill={metal} stroke={shade} strokeWidth="1.2"/>
  <rect x="8" y="40" width="24" height="5" rx="1" fill="#22324a"/>
  {league?<path d="M15 12h10M20 8v9" stroke={shade} strokeWidth="1.6"/>:<path d="M20 8l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill={shade}/>}
 </svg>;
}

export function TrophyRoom({lang}:{lang:'en'|'fr'}){
 const fr=lang==='fr',[data,setData]=useState<TrophyCase|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;db.rpc('endzone_trophy_case').then(({data:d,error})=>{if(!live)return;const c=error?null:validTrophyCase(d);if(c)setData(c);else setFailed(true);},()=>{if(live)setFailed(true);});return()=>{live=false;};},[]);
 if(failed)return null;
 return <details className="career-panel trophy-room">
  <summary>{fr?'Salle des trophées':'Trophy room'}{data&&data.trophies.length>0&&<> · {data.trophies.length}</>}</summary>
  {!data?<small>{fr?'Chargement…':'Loading…'}</small>:<>
   <small>{roomSummary(data,lang)}</small>
   {data.trophies.length>0&&<ul className="trophy-shelf">{data.trophies.map(t=><li key={t.seasonId} className={'trophy-item trophy-'+t.kind} data-kind={t.kind}>
    <Cup league={t.kind==='league'}/>
    <span><strong>{trophyName(t,lang)}</strong><small>{new Date(t.wonAt).toLocaleDateString(fr?'fr-CA':'en-CA',{year:'numeric',month:'short',day:'numeric'})} · {t.team}</small><small>{finalLine(t,lang)}</small>{typeof t.rings==='number'&&<small>💍 {fr?`${t.rings} bagues remises`:`${t.rings} rings awarded`}</small>}</span>
   </li>)}</ul>}
  </>}
 </details>;
}
