import React,{useEffect,useState} from 'react';
import {db} from './db';
import {STYLE_LABELS} from '../shared/coachReputation';
import {validMyReputation,reputationAdvice,type MyReputation} from './reputationView';
// Coach's own reputation (Step 49). Read-only: it builds from settled matches on the server.
export function CoachReputation({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';
 const [r,setR]=useState<MyReputation|null|'unavailable'>(null);
 useEffect(()=>{let on=true;void db.rpc('endzone_coach_reputation').then(({data,error})=>{if(on)setR(error||!validMyReputation(data)?'unavailable':data);});return()=>{on=false;};},[userId]);
 if(r===null||r==='unavailable')return null;
 const bars:[string,string,number,number][]=[['Support','Soutien',r.support,8],['Strictness','Rigueur',r.strict,8],['Friction','Friction',r.friction,8],['Winning','Victoires',r.winning,6.7]];
 return <div className={'career-panel coach-reputation rep-'+r.style}>
  <small>{fr?'Réputation':'Reputation'}</small> <strong className={'reputation-chip rep-'+r.style}>{STYLE_LABELS[r.style][fr?1:0]}</strong>
  <div className="reputation-bars">{bars.map(([en,frl,v,max])=><label key={en}><small>{fr?frl:en}</small><progress max={max} value={Math.min(max,v)} aria-label={fr?frl:en}/></label>)}</div>
  <small>{reputationAdvice(r,lang)}</small>
 </div>;
}
