import React,{useEffect,useState} from 'react';
import {db} from './db';
import {CoachRoadmap} from './CoachRoadmap';
import {CoachAllocation} from './CoachAllocation';
import {StaffManagement} from './StaffManagement';
import {RosterManager} from './RosterManager';
import {TeamBranding} from './TeamBranding';
import {FranchiseOverview} from './FranchiseOverview';
import {AthleteDevelopment} from './AthleteDevelopment';
import {AthleteHealthPanel} from './AthleteHealthPanel';
import {Recruitment} from './Recruitment';
import {CoachChallenges} from './CoachChallenges';
import type {CareerMatchSelection} from './careerMatchApi';
import {PersonalAssetInventory} from './PersonalAssetInventory';
import {RealEstateMarketplace} from './RealEstateMarketplace';
import {VehicleDealership} from './VehicleDealership';
import {AthleteWallet} from './AthleteWallet';
import {EquipmentCatalog} from './EquipmentCatalog';
import {LifestyleSponsorships} from './LifestyleSponsorships';
import {Sponsorships} from './Sponsorships';
import {TeamGear} from './TeamGear';
import {AthleteDiscipline} from './AthleteDiscipline';
import {BehaviorDashboard} from './BehaviorDashboard';
import {AthleteProfileFields,AthleteProfileSummary} from './AthleteProfile';
import {defaultAthleteProfile,validateAthleteProfile} from '../shared/athleteProfile';
import {positions,type Position} from '../shared/athleteProgress';
type Role='coach'|'athlete';
type Athlete={slot:number;name:string;position:string;level:number};
type Franchise={name:string;color:string;balance_cents:number;salary_cap_cents:number};
type Coach={name:string;level:number};

export function Career({lang,userId,onMatch}:{lang:'en'|'fr';userId:string;onMatch:(selection:CareerMatchSelection)=>void}){
 const fr=lang==='fr';const [role,setRole]=useState<Role|null>(null),[choice,setChoice]=useState<Role|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState(''),[team,setTeam]=useState(''),[color,setColor]=useState('#1689d9'),[position,setPosition]=useState<Position>('QB'),[athletes,setAthletes]=useState<Athlete[]>([]),[franchise,setFranchise]=useState<Franchise|null>(null),[coach,setCoach]=useState<Coach|null>(null);
 const [reload,setReload]=useState(0),[profile,setProfile]=useState(()=>defaultAthleteProfile('QB')),[customAvailable,setCustomAvailable]=useState(false);
 useEffect(()=>{let active=true;void(async()=>{try{const {error}=await db.rpc('endzone_athlete_profile',{p_slot:0});if(active)setCustomAvailable(!error);}catch{}})();return()=>{active=false;};},[userId]);
 useEffect(()=>{let active=true;setReady(false);setError('');void(async()=>{try{
 const [a,b,c,d]=await Promise.all([db.from('endzone_accounts').select('career').eq('user_id',userId).maybeSingle(),db.from('endzone_athletes').select('slot,name,position,level').eq('user_id',userId).order('slot'),db.from('endzone_franchises').select('name,color,balance_cents,salary_cap_cents').eq('user_id',userId).maybeSingle(),db.from('endzone_coaches').select('name,level').eq('user_id',userId).maybeSingle()]);
 if(!active)return;if(a.error||b.error||c.error||d.error)throw new Error('load');
 setRole(a.data?.career??null);setChoice(a.data?.career??null);setAthletes(b.data??[]);setFranchise(c.data);setCoach(d.data);setReady(true);
 }catch{if(active)setError('load');}})();return()=>{active=false;};},[userId,reload]);
 const slot=[1,2,3].find(s=>!athletes.some(a=>a.slot===s));
 async function create(e:React.FormEvent){e.preventDefault();if(!choice||busy||!ready)return;setBusy(true);setError('');
 try{if(choice==='athlete'&&customAvailable&&validateAthleteProfile(position,profile))throw Error('INVALID_PROFILE');const {error}=choice==='athlete'&&customAvailable?await db.rpc('endzone_create_custom_athlete',{p_name:name.trim(),p_position:position,p_slot:slot??1,p_height:profile.heightCm,p_weight:profile.weightKg,p_jersey:profile.jersey,p_body:profile.body,p_hair:profile.hair,p_skin:profile.skin,p_style:profile.style}):await db.rpc('endzone_create_career',{p_career:choice,p_name:name.trim(),p_team:team.trim(),p_color:color,p_position:position,p_slot:slot??1});if(error)throw error;setName('');setTeam('');setReload(n=>n+1);}catch{setError('create');}finally{setBusy(false);}}
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 if(!ready)return <><p role="status">{error?(fr?'Données indisponibles.':'Career data unavailable.'):(fr?'Chargement…':'Loading career…')}</p>{error&&<button onClick={()=>setReload(n=>n+1)}>{fr?'Réessayer':'Retry'}</button>}</>;
 return <><h1>{fr?'Votre carrière':'Your career'}</h1><p>{fr?'Aperçu de développement • monnaie virtuelle':'Development preview • virtual currency'}</p>
 {!role&&<section><button className="career" aria-pressed={choice==='coach'} onClick={()=>setChoice('coach')}><strong>{fr?'Entraîneur':'Coach'}</strong>{fr?'Une franchise':'One franchise'}</button><button className="career" aria-pressed={choice==='athlete'} onClick={()=>setChoice('athlete')}><strong>{fr?'Athlète':'Athlete'}</strong>{fr?'Jusqu’à trois joueurs':'Up to three players'}</button></section>}
 {franchise&&coach&&<div className="career-panel"><h2 style={{color:franchise.color}}>{franchise.name}</h2><p>{coach.name} · {fr?'Niveau':'Level'} {coach.level}</p><p>{fr?'Solde':'Balance'}: {money(franchise.balance_cents)}</p><p>{fr?'Plafond salarial':'Salary cap'}: {money(franchise.salary_cap_cents)}</p></div>}
 {franchise&&coach&&<><FranchiseOverview key={'overview-'+userId} lang={lang}/><Sponsorships key={'sponsors-'+userId} lang={lang} onChanged={()=>{void db.from('endzone_franchises').select('balance_cents').eq('user_id',userId).maybeSingle().then(({data,error})=>{if(!error&&data)setFranchise(f=>f?{...f,balance_cents:data.balance_cents}:f);});window.dispatchEvent(new Event('endzone-franchise-updated'));}}/><TeamGear key={'team-gear-'+userId} lang={lang}/><TeamBranding key={'branding-'+userId} lang={lang} name={franchise.name} color={franchise.color} onSaved={(name,color)=>setFranchise(f=>f?{...f,name,color}:f)}/><CoachAllocation key={userId} lang={lang} userId={userId}/><StaffManagement key={'staff-'+userId} lang={lang} userId={userId} balance={franchise.balance_cents} onBalanceChanged={()=>{void db.from('endzone_franchises').select('balance_cents').eq('user_id',userId).maybeSingle().then(({data,error})=>{if(!error&&data)setFranchise(f=>f?{...f,balance_cents:data.balance_cents}:f);});}}/><RosterManager key={userId} lang={lang}/><BehaviorDashboard key={'coach-behavior-'+userId} lang={lang} userId={userId}/><Recruitment key={'recruit-'+userId} lang={lang}/><CoachChallenges key={'challenges-'+userId} lang={lang} onMatch={onMatch}/><CoachRoadmap level={coach.level} lang={lang}/></>}
 {role==='athlete'&&<><p>{athletes.length}/3 {fr?'athlètes':'athletes'}</p>{athletes.map(a=><div className="career-panel" key={a.slot}><strong>{a.name}</strong> · {a.position} · {fr?'Niveau':'Level'} {a.level}<AthleteProfileSummary key={'profile-'+userId+'-'+a.slot} lang={lang} slot={a.slot} position={a.position as Position}/><BehaviorDashboard key={'behavior-'+userId+'-'+a.slot} lang={lang} userId={userId} slot={a.slot}/><AthleteDiscipline key={'discipline-'+userId+'-'+a.slot} lang={lang} userId={userId} slot={a.slot}/><AthleteHealthPanel key={'health-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><AthleteDevelopment key={userId+'-'+a.slot} lang={lang} slot={a.slot}/><Recruitment key={'recruit-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><EquipmentCatalog key={'equipment-'+userId+'-'+a.slot} lang={lang} position={a.position as Position} level={a.level} athleteSlot={a.slot} onWalletChanged={()=>window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:a.slot}))}/><Sponsorships key={'sponsors-'+userId+'-'+a.slot} lang={lang} slot={a.slot} onChanged={()=>{window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:a.slot}));window.dispatchEvent(new CustomEvent('endzone-equipment-updated',{detail:a.slot}));}}/><TeamGear key={'team-gear-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><AthleteWallet key={'wallet-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><VehicleDealership key={'vehicles-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><RealEstateMarketplace key={'properties-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><PersonalAssetInventory key={'assets-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><LifestyleSponsorships key={'lifestyle-sponsors-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/></div>)}</>}
 {choice&&(!role||(role==='athlete'&&slot))&&!franchise&&<form className="auth-form" onSubmit={create}><label>{fr?'Nom':'Name'}<input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={40}/></label>{choice==='coach'?<><label>{fr?'Équipe':'Team'}<input required minLength={2} maxLength={40} value={team} onChange={e=>setTeam(e.target.value)}/></label><label>{fr?'Couleur':'Color'}<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label></>:<><label>Position<select value={position} onChange={e=>{const p=e.target.value as Position;setPosition(p);setProfile(defaultAthleteProfile(p));}}>{positions.map(p=><option key={p}>{p}</option>)}</select></label>{customAvailable?<AthleteProfileFields lang={lang} position={position} value={profile} onChange={setProfile}/>:<small>{fr?'Personnalisation avancée après activation de la base.':'Advanced customization awaits database activation.'}</small>}</>}{!role&&<p>{fr?'Ce choix verrouille votre type de carrière.':'This choice locks your career type.'}</p>}<button className="primary" disabled={busy||(choice==='athlete'&&customAvailable&&!!validateAthleteProfile(position,profile))} type="submit">{fr?'Créer':'Create'}</button></form>}
 {error==='create'&&<p role="alert">{fr?'Création refusée. Actualisez et réessayez.':'Creation rejected. Refresh and try again.'}</p>}</>;
}