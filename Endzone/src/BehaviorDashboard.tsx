import React,{useEffect,useState} from 'react';
import {db} from './db';
import {validBehaviorProgress,validCoachRelationship,type BehaviorProgress,type CoachRelationship} from '../shared/behaviorProgress';
type RelationshipRow={coach:string;team:string;current:boolean;relationship:CoachRelationship};
type AthleteData={progress:BehaviorProgress;relationships:RelationshipRow[]};
type CoachRow={slot:number;name:string;position:string;depth:number;progress:BehaviorProgress;relationship:CoachRelationship};
type Data=AthleteData|CoachRow[];
function Progress({p,lang}:{p:BehaviorProgress;lang:'en'|'fr'}){
 const fr=lang==='fr';
 return <><div className="coach-metrics"><div><small>{fr?'Discipline acquise':'Learned discipline'}</small><strong>+{p.disciplineBonus}/10</strong></div><div><small>{fr?'Sang-froid acquis':'Learned composure'}</small><strong>+{p.composureBonus}/10</strong></div><div><small>{fr?'Professionnalisme':'Professionalism'}</small><strong>{p.professionalism}/100</strong></div></div><small>{p.matches} {fr?'matchs admissibles':'qualifying matches'}</small></>;
}
function Relationship({r,lang}:{r:CoachRelationship;lang:'en'|'fr'}){
 const fr=lang==='fr';
 return <><div className="coach-metrics"><div><small>{fr?'Confiance':'Trust'}</small><strong>{r.trust}/100</strong><progress aria-label={fr?'Confiance':'Trust'} max={100} value={r.trust}/></div><div><small>{fr?'Respect':'Respect'}</small><strong>{r.respect}/100</strong><progress aria-label={fr?'Respect':'Respect'} max={100} value={r.respect}/></div></div><small>{r.matches} {fr?'matchs ensemble':'matches together'}</small></>;
}
export function BehaviorDashboard({lang,userId,slot}:{lang:'en'|'fr';userId:string;slot?:number}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading'),[data,setData]=useState<Data|null>(null),[reload,setReload]=useState(0),[selected,setSelected]=useState<number|null>(null);
 useEffect(()=>{
  if(!open)return;
  let active=true;setStatus('loading');
  void(async()=>{
   try{
    const {data:session,error:authError}=await db.auth.getSession();if(authError||session.session?.user.id!==userId)throw Error('ACCOUNT_REQUIRED');
    const result=slot===undefined?await db.rpc('endzone_coach_behavior_snapshot'):await db.rpc('endzone_athlete_behavior_snapshot',{p_slot:slot});
    if(result.error)throw result.error;
    const v=result.data;
    if(slot===undefined){if(!Array.isArray(v)||!v.every(x=>x&&Number.isInteger(x.slot)&&typeof x.name==='string'&&typeof x.position==='string'&&validBehaviorProgress(x.progress)&&validCoachRelationship(x.relationship)))throw Error('INVALID_PROFILE');}
    else if(!v||!validBehaviorProgress(v.progress)||!Array.isArray(v.relationships)||!v.relationships.every((x:RelationshipRow)=>x&&typeof x.coach==='string'&&typeof x.team==='string'&&typeof x.current==='boolean'&&validCoachRelationship(x.relationship)))throw Error('INVALID_PROFILE');
    if(active){setData(v);setStatus('ready');}
   }catch{if(active){setData(null);setStatus('unavailable');}}
  })();
  return()=>{active=false;};
 },[open,slot,userId,reload]);
 const player=Array.isArray(data)?data.find(x=>x.slot===selected):null;
 return <section className="career-panel">
  <button aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{fr?'Comportement et relations':'Behavior & relationships'}</button>
  {open&&<>
   <small>{fr?'Progression durable après les matchs, distincte des émotions temporaires.':'Long-term post-match progression, separate from temporary match emotions.'}</small>
   <button disabled={status==='loading'} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>
   {status==='loading'&&<p role="status">{fr?'Chargement…':'Loading…'}</p>}
   {status==='unavailable'&&<p role="status">{fr?'Données indisponibles ou non activées.':'Behavior data unavailable or not activated.'}</p>}
   {status==='ready'&&data&&(Array.isArray(data)?<>
    {data.length===0?<p>{fr?'Aucun athlète sous contrat.':'No contracted athletes.'}</p>:<label>{fr?'Athlète':'Athlete'}<select value={selected??''} onChange={e=>setSelected(e.target.value?Number(e.target.value):null)}><option value="">{fr?'Sélectionner':'Select player'}</option>{data.map(p=><option key={p.slot} value={p.slot}>{p.name} · {p.position} #{p.depth}</option>)}</select></label>}
    {player&&<><Progress p={player.progress} lang={lang}/><Relationship r={player.relationship} lang={lang}/></>}
   </>:<>
    <Progress p={data.progress} lang={lang}/>
    <h4>{fr?'Relations avec les entraîneurs':'Coach relationships'}</h4>
    {data.relationships.length===0&&<small>{fr?'Aucune relation enregistrée.':'No saved relationships yet.'}</small>}
    {data.relationships.map((r,i)=><div className="career-panel" key={i}><strong>{r.coach} · {r.team}</strong><small>{r.current?(fr?'Actuel':'Current'):(fr?'Précédent':'Previous')}</small><Relationship r={r.relationship} lang={lang}/></div>)}
   </>)}
  </>}
 </section>;
}
