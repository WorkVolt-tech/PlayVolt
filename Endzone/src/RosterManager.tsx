import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {ScoutingReport} from './ScoutingReport';
import {DraftRoom} from './DraftRoom';
import {rarityCopy,type Rarity} from './scoutingView';
import {STARTER_COUNTS,aiGrowthLine,growthBoostLine,type RosterPlayer} from '../shared/coachRoster';
import {AiSalaryRenewal} from './AiSalaryRenewal';
import {AiFreeAgency} from './AiFreeAgency';
import {AiDepartureArchive} from './AiDepartureArchive';
import {AiRetirement} from './AiRetirement';
import {AiIndividualSponsors} from './AiIndividualSponsors';
import {RosterPreview} from './RosterPreview';
import type {Health} from '../shared/athleteHealth';
import {HealthStatus} from './AthleteHealthPanel';
type Snapshot={revision:number;capCents:number;reservedCents?:number;players:(RosterPlayer&{health?:Health;healthRevision?:number;human?:boolean;level?:number;xp?:number|null;growthXp?:number|null;pointCostXp?:number|null;rarity?:string|null;growth?:string|null;stats?:{speed:number;acceleration:number;strength:number;skill:number}|null})[]};
export function RosterManager({lang}:{lang:'en'|'fr'}){
 const fr=lang==='fr', [snapshot,setSnapshot]=useState<Snapshot|null>(null),[status,setStatus]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[expanded,setExpanded]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(false),[reload,setReload]=useState(0);
 const lock=useRef(false);
 type Boosts={development:number;trainingSpecialist:number;rookieDeveloper:number;superstarMaker:number;players:{slot:number;boost:number}[]};
 const [boosts,setBoosts]=useState<Boosts|null>(null);
 useEffect(()=>{let live=true;void(async()=>{try{const{data,error}=await db.rpc('endzone_growth_boosts');if(live&&!error&&data&&Array.isArray((data as Boosts).players))setBoosts(data as Boosts);}catch{/* optional: the roster works without it */}})();return()=>{live=false;};},[reload]);
 const boostOf=(slot:number)=>boosts?.players.find(x=>x.slot===slot)?.boost??0;
 useEffect(()=>{let active=true;setStatus('loading');void(async()=>{try{
  const {data,error}=await db.rpc('endzone_roster_snapshot');
  if(!active)return;
  if(error){setStatus(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
  if(!data||!Array.isArray(data.players)||!Number.isSafeInteger(data.revision)){setStatus('error');return;}
  setSnapshot(data);setStatus('ready');
 }catch{if(active)setStatus('error');}})();return()=>{active=false;};},[reload]);
 async function move(slot:number,depth:number){
  if(!snapshot||lock.current||status!=='ready')return;lock.current=true;setBusy(true);setNotice(false);
  try{const {error}=await db.rpc('endzone_move_roster_depth',{p_slot:slot,p_depth:depth,p_expected_revision:snapshot.revision});if(error)throw error;}
  catch{setNotice(true);}
  finally{setStatus('loading');setReload(n=>n+1);lock.current=false;setBusy(false);}
 }
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 if(status==='missing')return <RosterPreview lang={lang}/>;
 if(status==='error')return <div className="career-panel"><p role="alert">{fr?'Effectif indisponible.':'Roster unavailable.'}</p><button onClick={()=>setReload(n=>n+1)}>{fr?'Réessayer':'Retry'}</button></div>;
 if(!snapshot)return <p role="status">{fr?'Chargement de l’effectif…':'Loading roster…'}</p>;
 const players=snapshot.players;
 return <div className="career-panel coach-roadmap"><h3>{fr?'Effectif':'Roster'}</h3><small>{fr?'Effectif enregistré · salaires virtuels':'Saved roster · virtual salaries'}</small><p>{players.length} · {money(players.reduce((n,p)=>n+p.salaryCents,0))} / {money(snapshot.capCents)}</p>{snapshot.reservedCents!==undefined&&<small>{fr?'Contrats réservés':'Reserved contracts'}: {money(snapshot.reservedCents)}</small>}<button disabled={busy} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>{boosts&&growthBoostLine(lang,boosts)&&<small style={{display:'block'}}>{growthBoostLine(lang,boosts)}</small>}<button onClick={()=>setExpanded(x=>!x)}>{expanded?(fr?'Masquer':'Hide'):(fr?'Voir la profondeur':'View depth chart')}</button>{expanded&&<table><thead><tr><th>{fr?'Joueur':'Player'}</th><th>{fr?'Note':'Rating'}</th><th>{fr?'Rang':'Depth'}</th></tr></thead><tbody>{[...players].sort((a,b)=>a.position.localeCompare(b.position)||a.depth-b.depth).map(p=><tr key={p.slot}><td>{!p.human&&p.skinTone&&<span aria-hidden="true" style={{display:'inline-block',width:10,height:10,borderRadius:'50%',background:p.skinTone,marginRight:5}}/>}{p.name}{p.human?' · '+(fr?'Joueur':'Human'):''}{p.depth<=STARTER_COUNTS[p.position]?' ★':''}<small style={{display:'block'}}>{fr?'Salaire':'Salary'}: {money(p.salaryCents)}{!p.human&&p.marketSalaryCents!=null&&<><br/>{fr?'Valeur estimée':'Market estimate'}: {money(p.marketSalaryCents)}</>}</small>{p.health&&<HealthStatus health={p.health} lang={lang}/>}</td><td>{p.human?'Lv '+p.level:p.rating}{!p.human&&p.matches!=null&&<small style={{display:'block'}}>{p.matches} {fr?'matchs':'games'}</small>}{!p.human&&<small style={{display:'block'}}>{aiGrowthLine(lang,p,boostOf(p.slot))}</small>}{!p.human&&p.rarity&&<small style={{display:'block'}}>{rarityCopy[lang][p.rarity as Rarity]}{p.growth?' · '+p.growth:''}</small>}</td><td><select disabled={busy||status!=='ready'} aria-label={p.name+' depth'} value={p.depth} onChange={e=>void move(p.slot,Number(e.target.value))}>{players.filter(x=>x.position===p.position).map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></td></tr>)}</tbody></table>}<AiSalaryRenewal lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><AiRetirement lang={lang} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><ScoutingReport lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><DraftRoom lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><AiFreeAgency lang={lang} players={players} revision={snapshot.revision} onChanged={()=>setReload(n=>n+1)}/><AiDepartureArchive lang={lang} revision={snapshot.revision}/><AiIndividualSponsors lang={lang} players={players}/>{notice&&<p role="status">{fr?'Changement non confirmé; effectif actualisé.':'Change not confirmed; roster refreshed.'}</p>}</div>;
}
