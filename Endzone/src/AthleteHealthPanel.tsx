import React,{useEffect,useState} from 'react';
import {db} from './db';
import {playable,type Health} from '../shared/athleteHealth';
const names:Record<string,string>={bruise:'Contusion',sprain:'Entorse',strain:'Élongation',joint:'Articulation',fracture:'Fracture',ligament:'Ligament',concussion:'Commotion'};
export function HealthStatus({health,lang}:{health:Health;lang:'en'|'fr'}){
 const fr=lang==='fr',i=health.injury,eligible=playable(health);
 return <small style={{display:'block'}}>{fr?'Fatigue':'Fatigue'} {Math.round(health.fatigue)}% · {eligible?(i&&!i.cleared?(fr?'Blessure mineure':'Minor injury'):(fr?'Disponible':'Available')):(fr?'Indisponible':'Unavailable')}{i&&!i.cleared&&<> · {fr?(names[i.type]??i.type):i.type} · {i.remainingMatches>0?(fr?'Matchs restants : ':'Matches remaining: ')+i.remainingMatches:(fr?'Autorisation médicale requise':'Medical clearance required')}</>}</small>;
}
export function AthleteHealthPanel({lang,slot}:{lang:'en'|'fr';slot:number}){
 const fr=lang==='fr',[health,setHealth]=useState<Health|null>(null),[status,setStatus]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[reload,setReload]=useState(0);
 useEffect(()=>{let active=true;setStatus('loading');void(async()=>{try{const {data,error}=await db.rpc('endzone_athlete_health',{p_slot:slot});if(!active)return;if(error){setStatus(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}if(!data?.health||typeof data.health.fatigue!=='number'){setStatus('error');return;}setHealth(data.health);setStatus('ready');}catch{if(active)setStatus('error');}})();return()=>{active=false;};},[slot,reload]);
 useEffect(()=>{const update=(event:Event)=>{if((event as CustomEvent).detail===slot)setReload(n=>n+1);};window.addEventListener('endzone-health-updated',update);return()=>window.removeEventListener('endzone-health-updated',update);},[slot]);
 return <details><summary>{fr?'Santé et récupération':'Health and recovery'}</summary>{status==='ready'&&health?<><HealthStatus health={health} lang={lang}/><small>{fr?'Antécédents de blessure':'Injury history'}: {health.injuryHistory}</small></>:<small>{status==='missing'?(fr?'Activation de la base requise.':'Database activation required.'):status==='loading'?(fr?'Chargement…':'Loading…'):(fr?'Santé indisponible.':'Health unavailable.')}</small>}<button onClick={()=>setReload(n=>n+1)} disabled={status==='loading'}>{fr?'Actualiser':'Refresh'}</button></details>;
}
