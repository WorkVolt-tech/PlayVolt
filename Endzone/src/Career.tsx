import {ActivityContext,Badge,GoingOn,WithActivity,useActivity} from './Activity';
import {forRole,pageOf} from './activityView';
import React,{useEffect,useState} from 'react';
import {db} from './db';
import './careerDashboard.css';
import {CareerInbox} from './CareerInbox';
import {LeagueOverview} from './LeagueOverview';
import {GameYear} from './GameYear';
import {CoachRoadmap} from './CoachRoadmap';
import {CoachAllocation} from './CoachAllocation';
import {StaffManagement} from './StaffManagement';
import {Facilities} from './Facilities';
import {RosterManager} from './RosterManager';
import {TeamBranding} from './TeamBranding';
import {FranchiseOverview} from './FranchiseOverview';
import {RetirementGate} from './RetirementGate';
import {AthleteDevelopment} from './AthleteDevelopment';
import {AthleteHealthPanel} from './AthleteHealthPanel';
import {Recruitment} from './Recruitment';
import {CoachChallenges} from './CoachChallenges';
import {ComputerTeams} from './ComputerTeams';
import {ZoneBowl} from './ZoneBowl';
import {TrophyRoom} from './TrophyRoom';
import {AthleteRings} from './AthleteRings';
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
import {AthleteMorale} from './AthleteMorale';
import {SquadMorale} from './SquadMorale';
import {PostMatchTalks} from './PostMatchTalks';
import {TeamPractice} from './TeamPractice';
import {TeamChemistry} from './TeamChemistry';
import {CoachReputation} from './CoachReputation';
import {SquadPersonality} from './SquadPersonality';
import {AthleteProfileFields,AthleteProfileSummary} from './AthleteProfile';
import {defaultAthleteProfile,validateAthleteProfile} from '../shared/athleteProfile';
import {DEFAULT_ROOKIE_AGE,ROOKIE_AGES,supportsRookieAgeOptions,validRookieAge} from '../shared/rookieAge';
import {positions,type Position} from '../shared/athleteProgress';
type Role='coach'|'athlete';
const coachPages=[
 ['overview','Overview','Vue d’ensemble'],['competition','Competition','Compétition'],
 ['squad','Squad','Effectif'],['development','Coaching & training','Entraînement'],
 ['recruitment','Recruitment','Recrutement'],['club','Club & business','Club et affaires'],
] as const;
const athletePages=[
 ['overview','Overview','Vue d’ensemble'],['competition','Competition','Compétition'],
 ['development','Development','Développement'],['health','Health & morale','Santé et moral'],
 ['recruitment','Contracts','Contrats'],['equipment','Equipment & sponsors','Équipement et commandites'],
 ['lifestyle','Finances & lifestyle','Finances et mode de vie'],
] as const;
type Page=typeof coachPages[number][0]|typeof athletePages[number][0]|'create';
function Pane({active,children}:{active:boolean;children:React.ReactNode}){
 return <div className="career-pane" hidden={!active}>{children}</div>;
}

type Athlete={slot:number;name:string;position:string;level:number};
type Franchise={name:string;color:string;balance_cents:number;salary_cap_cents:number};
type Coach={name:string;level:number};

export function Career({lang,userId,onMatch}:{lang:'en'|'fr';userId:string;onMatch:(selection:CareerMatchSelection)=>void}){
 const fr=lang==='fr';const [role,setRole]=useState<Role|null>(null),[choice,setChoice]=useState<Role|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState(''),[team,setTeam]=useState(''),[color,setColor]=useState('#1689d9'),[position,setPosition]=useState<Position>('QB'),[athletes,setAthletes]=useState<Athlete[]>([]),[franchise,setFranchise]=useState<Franchise|null>(null),[coach,setCoach]=useState<Coach|null>(null);
 const [rookieAge,setRookieAge]=useState(DEFAULT_ROOKIE_AGE),[ageStatus,setAgeStatus]=useState<'loading'|'available'|'legacy'|'error'>('loading'),[ageProbe,setAgeProbe]=useState(0);
 useEffect(()=>{let active=true;setAgeStatus('loading');void(async()=>{try{
  const {data,error}=await db.rpc('endzone_rookie_age_options');
  if(!active)return;
  setAgeStatus(error?(['PGRST202','42883'].includes(error.code)?'legacy':'error'):supportsRookieAgeOptions(data)?'available':'error');
 }catch{if(active)setAgeStatus('error');}})();return()=>{active=false;};},[userId,ageProbe]);
 // Keep hidden panes mounted so drafts, pending requests and cross-panel events survive navigation.
 const [page,setPage]=useState<Page>('overview'),[activeSlot,setActiveSlot]=useState<number|null>(null);
 const activity=useActivity(ready&&!!role,page);
 const [reload,setReload]=useState(0),[profile,setProfile]=useState(()=>defaultAthleteProfile('QB')),[customAvailable,setCustomAvailable]=useState(false);
 useEffect(()=>{let active=true;void(async()=>{try{const {error}=await db.rpc('endzone_athlete_profile',{p_slot:0});if(active)setCustomAvailable(!error);}catch{}})();return()=>{active=false;};},[userId]);
 useEffect(()=>{let active=true;setReady(false);setError('');void(async()=>{try{
 const [a,b,c,d]=await Promise.all([db.from('endzone_accounts').select('career').eq('user_id',userId).maybeSingle(),db.from('endzone_athletes').select('slot,name,position,level').eq('user_id',userId).order('slot'),db.from('endzone_franchises').select('name,color,balance_cents,salary_cap_cents').eq('user_id',userId).maybeSingle(),db.from('endzone_coaches').select('name,level').eq('user_id',userId).maybeSingle()]);
 if(!active)return;if(a.error||b.error||c.error||d.error)throw new Error('load');
 setRole(a.data?.career??null);setChoice(a.data?.career??null);setAthletes(b.data??[]);setFranchise(c.data);setCoach(d.data);setReady(true);
 }catch{if(active)setError('load');}})();return()=>{active=false;};},[userId,reload]);
 const profileAvailable=customAvailable||ageStatus==='available';
 const slot=[1,2,3].find(s=>!athletes.some(a=>a.slot===s));
 async function create(e:React.FormEvent){
  e.preventDefault();if(!choice||busy||!ready||choice==='athlete'&&(ageStatus==='loading'||ageStatus==='error'))return;
  setBusy(true);setError('');
  try{
   if(choice==='athlete'&&profileAvailable&&validateAthleteProfile(position,profile))throw Error('INVALID_PROFILE');
   const custom={p_name:name.trim(),p_position:position,p_slot:slot??1,p_height:profile.heightCm,p_weight:profile.weightKg,p_jersey:profile.jersey,p_body:profile.body,p_hair:profile.hair,p_skin:profile.skin,p_style:profile.style};
   if(choice==='athlete'&&ageStatus==='available'&&!validRookieAge(rookieAge))throw Error('INVALID_ROOKIE_AGE');
   const {error}=choice==='athlete'&&ageStatus==='available'?await db.rpc('endzone_create_rookie_athlete',{...custom,p_age:rookieAge}):choice==='athlete'&&customAvailable?await db.rpc('endzone_create_custom_athlete',custom):await db.rpc('endzone_create_career',{p_career:choice,p_name:name.trim(),p_team:team.trim(),p_color:color,p_position:position,p_slot:slot??1});
   if(error)throw error;if(choice==='athlete')setActiveSlot(slot??1);setPage('overview');setName('');setTeam('');setRookieAge(DEFAULT_ROOKIE_AGE);setReload(n=>n+1);
  }catch{setError('create');}finally{setBusy(false);}
 }
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 if(!ready)return <><p role="status">{error?(fr?'Données indisponibles.':'Career data unavailable.'):(fr?'Chargement…':'Loading career…')}</p>{error&&<button onClick={()=>setReload(n=>n+1)}>{fr?'Réessayer':'Retry'}</button>}</>;
 const selectedAthlete=athletes.find(a=>a.slot===activeSlot)??athletes[0];
 const pages=role==='coach'?coachPages:athletePages;
 const currentPage=page==='create'&&role==='athlete'&&slot?'create':pages.some(p=>p[0]===page)?page:'overview';
 const activityItems=role?forRole(activity.items,role,selectedAthlete?.slot):[];
 function navigate(next:Page){setPage(next);}
 function refreshBalance(){void db.from('endzone_franchises').select('balance_cents').eq('user_id',userId).maybeSingle().then(({data,error})=>{if(!error&&data)setFranchise(f=>f?{...f,balance_cents:data.balance_cents}:f);});}
 const creationForm=choice&&(!role||(role==='athlete'&&slot))&&!franchise&&<form className="auth-form" onSubmit={create}><label>{fr?'Nom':'Name'}<input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={40}/></label>{choice==='coach'?<><label>{fr?'Équipe':'Team'}<input required minLength={2} maxLength={40} value={team} onChange={e=>setTeam(e.target.value)}/></label><label>{fr?'Couleur':'Color'}<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label></>:<><label>Position<select value={position} onChange={e=>{const p=e.target.value as Position;setPosition(p);setProfile(defaultAthleteProfile(p));}}>{positions.map(p=><option key={p}>{p}</option>)}</select></label>{ageStatus==='available'&&<><label>{fr?'Âge de début':'Rookie age'}<select value={rookieAge} disabled={busy} onChange={e=>setRookieAge(Number(e.target.value))}>{ROOKIE_AGES.map(age=><option value={age} key={age}>{age} {fr?'ans':'years old'}</option>)}</select></label><small>{fr?'Choix permanent. Les recrues partent avec les mêmes attributs et le même potentiel; l’âge progresse d’un an par année de carrière.':'Permanent choice. Rookies start with the same attributes and potential; age advances one year per career year.'}</small></>}
 {ageStatus==='loading'&&<small role="status">{fr?'Vérification de la sélection d’âge…':'Checking age selection…'}</small>}
 {ageStatus==='legacy'&&<small>{fr?'Âge de début par défaut : 22 ans (sélection après activation).':'Default rookie age: 22 (selection awaits activation).'}</small>}
 {ageStatus==='error'&&<p role="alert">{fr?'Sélection d’âge indisponible.':'Age selection unavailable.'} <button type="button" onClick={()=>setAgeProbe(n=>n+1)}>{fr?'Réessayer':'Retry'}</button></p>}
 {profileAvailable?<AthleteProfileFields lang={lang} position={position} value={profile} onChange={setProfile}/>:<small>{fr?'Personnalisation avancée après activation de la base.':'Advanced customization awaits database activation.'}</small>}</>}{!role&&<p>{fr?'Ce choix verrouille votre type de carrière.':'This choice locks your career type.'}</p>}<button className="primary" disabled={busy||choice==='athlete'&&(ageStatus==='loading'||ageStatus==='error'||profileAvailable&&!!validateAthleteProfile(position,profile))} type="submit">{fr?'Créer':'Create'}</button></form>;
 if(!role)return <><h1>{fr?'Votre carrière':'Your career'}</h1><p>{fr?'Aperçu de développement • monnaie virtuelle':'Development preview • virtual currency'}</p>
 <section><button className="career" aria-pressed={choice==='coach'} onClick={()=>setChoice('coach')}><strong>{fr?'Entraîneur':'Coach'}</strong>{fr?'Une franchise':'One franchise'}</button><button className="career" aria-pressed={choice==='athlete'} onClick={()=>setChoice('athlete')}><strong>{fr?'Athlète':'Athlete'}</strong>{fr?'Jusqu’à trois joueurs':'Up to three players'}</button></section>
 {creationForm}
 {error==='create'&&<p role="alert">{fr?'Création refusée. Actualisez et réessayez.':'Creation rejected. Refresh and try again.'}</p>}
 </>;
 return <ActivityContext.Provider value={{items:activityItems,soon:activity.soon}}><div className="career-dashboard">
  <div className="career-dashboard-heading">
   <div><p className="career-role-label">{fr?'Carrière':'Career'} · {role==='coach'?(fr?'Entraîneur':'Coach'):(fr?'Athlète':'Athlete')}</p>
    <h1>{role==='coach'&&franchise?franchise.name:role==='athlete'&&selectedAthlete?selectedAthlete.name:(fr?'Votre carrière':'Your career')}</h1>
    {role==='coach'&&coach&&<p>{coach.name} · {fr?'Niveau':'Level'} {coach.level}</p>}
    {role==='athlete'&&selectedAthlete&&<p>{selectedAthlete.position} · {fr?'Niveau':'Level'} {selectedAthlete.level}</p>}
   </div>
   {role==='coach'&&franchise&&<div className="career-header-stats"><div><small>{fr?'Solde':'Cash balance'}</small><strong>{money(franchise.balance_cents)}</strong></div><div><small>{fr?'Plafond salarial':'Salary cap'}</small><strong>{money(franchise.salary_cap_cents)}</strong></div></div>}
  </div>
  <GameYear key={'year-'+userId} lang={lang}/>
  <div className="career-dashboard-layout">
   <aside className="career-sidebar">
    {role==='athlete'&&<div className="career-athlete-picker"><label htmlFor="career-athlete">{fr?'Athlètes':'Athletes'} ({athletes.length}/3)</label>
      {athletes.length>0&&<select id="career-athlete" value={selectedAthlete?.slot??''} onChange={e=>{setActiveSlot(Number(e.target.value));if(currentPage==='create')navigate('overview');}}>{athletes.map(a=><option key={a.slot} value={a.slot}>{a.name} · {a.position}{forRole(activity.items,'athlete',a.slot).some(x=>x.section!=='inbox'&&x.state==='action')?' ●':''}</option>)}</select>}
      {slot&&<button className="career-add-athlete" aria-pressed={currentPage==='create'} onClick={()=>navigate('create')}>+ {fr?'Nouvel athlète':'New athlete'}</button>}
    </div>}
    <nav aria-label={fr?'Menu carrière':'Career menu'} className="career-navigation">
     {pages.map(([id,en,french])=><button key={id} type="button" aria-current={currentPage===id?'page':undefined} onClick={()=>navigate(id)}>{fr?french:en}<Badge lang={lang} items={activityItems.filter(a=>pageOf(a,role)===id)}/></button>)}
    </nav>
   </aside>
   <div className="career-workspace">
    <h2 className="career-page-title">{currentPage==='create'?(fr?'Nouvel athlète':'New athlete'):pages.find(p=>p[0]===currentPage)?.[fr?2:1]}</h2>
    <Pane active={currentPage==='overview'}>
     <div className="career-wide"><GoingOn role={role} lang={lang} onGo={p=>navigate(p as Page)}/><WithActivity section="inbox" lang={lang}><CareerInbox key={'career-inbox-'+userId} lang={lang}/></WithActivity></div>
     {role==='coach'&&franchise&&coach&&<>
      <FranchiseOverview key={'overview-'+userId} lang={lang}/>
      <TeamBranding key={'branding-'+userId} lang={lang} name={franchise.name} color={franchise.color} onSaved={(name,color)=>setFranchise(f=>f?{...f,name,color}:f)}/>
      <CoachReputation key={'coach-reputation-'+userId} lang={lang} userId={userId}/>
      <TeamChemistry key={'team-chemistry-'+userId} lang={lang} userId={userId}/>
     </>}
    </Pane>
    <Pane active={currentPage==='competition'}>
     <div className="career-wide"><WithActivity section="league" lang={lang}><LeagueOverview key={'league-'+userId} lang={lang} onPlay={role==='coach'?onMatch:undefined}/></WithActivity></div>
     {role==='coach'&&franchise&&coach&&<>
      <WithActivity section="zonebowl" lang={lang}><ZoneBowl key={'zb-'+userId} lang={lang} onMatch={onMatch}/></WithActivity>
      <WithActivity section="computer" lang={lang}><ComputerTeams key={'cpu-'+userId} lang={lang} onMatch={onMatch}/></WithActivity>
      <WithActivity section="challenges" lang={lang}><CoachChallenges key={'challenges-'+userId} lang={lang} onMatch={onMatch}/></WithActivity>
      <TrophyRoom key={'trophies-'+userId} lang={lang}/>
     </>}
    </Pane>
    {role==='coach'&&franchise&&coach&&<>
     <Pane active={currentPage==='squad'}>
      <div className="career-wide"><WithActivity section="roster" lang={lang}><RosterManager key={userId} lang={lang} userId={userId}/></WithActivity></div>
      <SquadMorale key={'squad-morale-'+userId} lang={lang} userId={userId}/>
      <SquadPersonality key={'squad-personality-'+userId} lang={lang} userId={userId}/>
      <PostMatchTalks key={'post-match-'+userId} lang={lang} userId={userId}/>
      <BehaviorDashboard key={'coach-behavior-'+userId} lang={lang} userId={userId}/>
     </Pane>
     <Pane active={currentPage==='development'}>
      <WithActivity section="coaching" lang={lang}><CoachAllocation key={userId} lang={lang} userId={userId}/></WithActivity>
      <CoachRoadmap level={coach.level} lang={lang}/>
      <WithActivity section="practice" lang={lang}><TeamPractice key={'practice-'+userId} lang={lang} userId={userId}/></WithActivity>
     </Pane>
     <Pane active={currentPage==='recruitment'}>
      <div className="career-wide"><WithActivity section="recruitment" lang={lang}><Recruitment key={'recruit-'+userId} lang={lang}/></WithActivity></div>
     </Pane>
     <Pane active={currentPage==='club'}>
      <WithActivity section="staff" lang={lang}><StaffManagement key={'staff-'+userId} lang={lang} userId={userId} balance={franchise.balance_cents} onBalanceChanged={()=>{refreshBalance();}}/></WithActivity>
      <Facilities key={'facilities-'+userId} lang={lang} userId={userId} onBalanceChanged={()=>{refreshBalance();window.dispatchEvent(new Event('endzone-franchise-updated'));}}/>
      <Sponsorships key={'sponsors-'+userId} lang={lang} onChanged={()=>{refreshBalance();window.dispatchEvent(new Event('endzone-franchise-updated'));}}/>
      <TeamGear key={'team-gear-'+userId} lang={lang}/>
     </Pane>
    </>}
    {role==='athlete'&&athletes.map(a=><div className="career-athlete-dashboard" key={a.slot} hidden={selectedAthlete?.slot!==a.slot||currentPage==='competition'||currentPage==='create'}>
     <div className="career-panel" hidden={currentPage!=='overview'}><h3>{fr?'Profil de l’athlète':'Athlete profile'}</h3><p>{a.name} · {a.position} · {fr?'Niveau':'Level'} {a.level}</p><AthleteRings key={'rings-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/></div>
     <RetirementGate key={'retirement-'+userId+'-'+a.slot} lang={lang} slot={a.slot} showControls={currentPage==='overview'}>
      <Pane active={currentPage==='overview'}><div className="career-panel"><AthleteProfileSummary key={'profile-'+userId+'-'+a.slot} lang={lang} slot={a.slot} position={a.position as Position}/></div></Pane>
      <Pane active={currentPage==='development'}><WithActivity section="development" lang={lang}><AthleteDevelopment key={userId+'-'+a.slot} lang={lang} slot={a.slot}/></WithActivity>
      <WithActivity section="practice" lang={lang}><TeamPractice key={'practice-'+userId+'-'+a.slot} lang={lang} userId={userId} slot={a.slot}/></WithActivity>
      <BehaviorDashboard key={'behavior-'+userId+'-'+a.slot} lang={lang} userId={userId} slot={a.slot}/></Pane>
      <Pane active={currentPage==='health'}><AthleteMorale key={'morale-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/><AthleteHealthPanel key={'health-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/>
      <AthleteDiscipline key={'discipline-'+userId+'-'+a.slot} lang={lang} userId={userId} slot={a.slot}/></Pane>
      <Pane active={currentPage==='recruitment'}><div className="career-wide"><WithActivity section="recruitment" lang={lang}><Recruitment key={'recruit-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/></WithActivity></div></Pane>
      <Pane active={currentPage==='equipment'}><EquipmentCatalog key={'equipment-'+userId+'-'+a.slot} lang={lang} position={a.position as Position} level={a.level} athleteSlot={a.slot} onWalletChanged={()=>window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:a.slot}))}/>
      <Sponsorships key={'sponsors-'+userId+'-'+a.slot} lang={lang} slot={a.slot} onChanged={()=>{window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:a.slot}));window.dispatchEvent(new CustomEvent('endzone-equipment-updated',{detail:a.slot}));}}/>
      <WithActivity section="gear" lang={lang}><TeamGear key={'team-gear-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/></WithActivity></Pane>
      <Pane active={currentPage==='lifestyle'}><AthleteWallet key={'wallet-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/>
      <VehicleDealership key={'vehicles-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/>
      <RealEstateMarketplace key={'properties-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/>
      <PersonalAssetInventory key={'assets-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/>
      <LifestyleSponsorships key={'lifestyle-sponsors-'+userId+'-'+a.slot} lang={lang} slot={a.slot}/></Pane>
     </RetirementGate>
    </div>)}
    {role==='athlete'&&slot&&<div className="career-creation" hidden={currentPage!=='create'}>{creationForm}
     {error==='create'&&<p role="alert">{fr?'Création refusée. Actualisez et réessayez.':'Creation rejected. Refresh and try again.'}</p>}
    </div>}
   </div>
  </div>
  <small className="career-disclaimer">{fr?'Aperçu de développement • monnaie virtuelle':'Development preview • virtual currency'}</small>
 </div></ActivityContext.Provider>;
}
