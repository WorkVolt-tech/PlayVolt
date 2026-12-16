import React,{useEffect,useState} from 'react';
import {db} from './db';
import {CoachRoadmap} from './CoachRoadmap';
import {CoachAllocation} from './CoachAllocation';
import {RosterManager} from './RosterManager';
import {TeamBranding} from './TeamBranding';
import {FranchiseOverview} from './FranchiseOverview';
import {AthleteDevelopment} from './AthleteDevelopment';
type Role='coach'|'athlete';
type Athlete={slot:number;name:string;position:string;level:number};
type Franchise={name:string;color:string;balance_cents:number;salary_cap_cents:number};
type Coach={name:string;level:number};
const positions=['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P'];
export function Career({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';const [role,setRole]=useState<Role|null>(null),[choice,setChoice]=useState<Role|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState(''),[team,setTeam]=useState(''),[color,setColor]=useState('#1689d9'),[position,setPosition]=useState('QB'),[athletes,setAthletes]=useState<Athlete[]>([]),[franchise,setFranchise]=useState<Franchise|null>(null),[coach,setCoach]=useState<Coach|null>(null);
 const [reload,setReload]=useState(0);
 useEffect(()=>{let active=true;setReady(false);setError('');void(async()=>{try{
 const [a,b,c,d]=await Promise.all([db.from('endzone_accounts').select('career').eq('user_id',userId).maybeSingle(),db.from('endzone_athletes').select('slot,name,position,level').eq('user_id',userId).order('slot'),db.from('endzone_franchises').select('name,color,balance_cents,salary_cap_cents').eq('user_id',userId).maybeSingle(),db.from('endzone_coaches').select('name,level').eq('user_id',userId).maybeSingle()]);
 if(!active)return;if(a.error||b.error||c.error||d.error)throw new Error('load');
 setRole(a.data?.career??null);setChoice(a.data?.career??null);setAthletes(b.data??[]);setFranchise(c.data);setCoach(d.data);setReady(true);
 }catch{if(active)setError('load');}})();return()=>{active=false;};},[userId,reload]);
 const slot=[1,2,3].find(s=>!athletes.some(a=>a.slot===s));
 async function create(e:React.FormEvent){e.preventDefault();if(!choice||busy||!ready)return;setBusy(true);setError('');
 try{const {error}=await db.rpc('endzone_create_career',{p_career:choice,p_name:name.trim(),p_team:team.trim(),p_color:color,p_position:position,p_slot:slot??1});if(error)throw error;setName('');setTeam('');setReload(n=>n+1);}catch{setError('create');}finally{setBusy(false);}}
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 if(!ready)return <><p role="status">{error?(fr?'Données indisponibles.':'Career data unavailable.'):(fr?'Chargement…':'Loading career…')}</p>{error&&<button onClick={()=>setReload(n=>n+1)}>{fr?'Réessayer':'Retry'}</button>}</>;
 return <><h1>{fr?'Votre carrière':'Your career'}</h1><p>{fr?'Aperçu de développement • monnaie virtuelle':'Development preview • virtual currency'}</p>
 {!role&&<section><button className="career" aria-pressed={choice==='coach'} onClick={()=>setChoice('coach')}><strong>{fr?'Entraîneur':'Coach'}</strong>{fr?'Une franchise':'One franchise'}</button><button className="career" aria-pressed={choice==='athlete'} onClick={()=>setChoice('athlete')}><strong>{fr?'Athlète':'Athlete'}</strong>{fr?'Jusqu’à trois joueurs':'Up to three players'}</button></section>}
 {franchise&&coach&&<div className="career-panel"><h2 style={{color:franchise.color}}>{franchise.name}</h2><p>{coach.name} · {fr?'Niveau':'Level'} {coach.level}</p><p>{fr?'Solde':'Balance'}: {money(franchise.balance_cents)}</p><p>{fr?'Plafond salarial':'Salary cap'}: {money(franchise.salary_cap_cents)}</p></div>}
 {franchise&&coach&&<><FranchiseOverview key={'overview-'+userId} lang={lang}/><TeamBranding key={'branding-'+userId} lang={lang} name={franchise.name} color={franchise.color} onSaved={(name,color)=>setFranchise(f=>f?{...f,name,color}:f)}/><CoachAllocation key={userId} lang={lang} userId={userId}/><RosterManager key={userId} lang={lang}/><CoachRoadmap level={coach.level} lang={lang}/></>}
 {role==='athlete'&&<><p>{athletes.length}/3 {fr?'athlètes':'athletes'}</p>{athletes.map(a=><div className="career-panel" key={a.slot}><strong>{a.name}</strong> · {a.position} · {fr?'Niveau':'Level'} {a.level}<p>{fr?'Agent libre':'Free agent'}</p><AthleteDevelopment key={userId+'-'+a.slot} lang={lang} slot={a.slot}/></div>)}</>}
 {choice&&(!role||(role==='athlete'&&slot))&&!franchise&&<form className="auth-form" onSubmit={create}><label>{fr?'Nom':'Name'}<input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={40}/></label>{choice==='coach'?<><label>{fr?'Équipe':'Team'}<input required minLength={2} maxLength={40} value={team} onChange={e=>setTeam(e.target.value)}/></label><label>{fr?'Couleur':'Color'}<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label></>:<label>Position<select value={position} onChange={e=>setPosition(e.target.value)}>{positions.map(p=><option key={p}>{p}</option>)}</select></label>}{!role&&<p>{fr?'Ce choix verrouille votre type de carrière.':'This choice locks your career type.'}</p>}<button className="primary" disabled={busy} type="submit">{fr?'Créer':'Create'}</button></form>}
 {error==='create'&&<p role="alert">{fr?'Création refusée. Actualisez et réessayez.':'Creation rejected. Refresh and try again.'}</p>}</>;
}