import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {growthLine,statsLine,oddsLines,rarityCopy,rarityColor,type ScoutingReport as Report,type Prospect} from './scoutingView';
type Slot={slot:number;name:string;position:string;salaryCents:number;human?:boolean;rating?:number|null};
type Intent={p_prospect:string;p_slot:number;p_revision:number;p_request:string};
/** Step 106: this week's private scouting list; signing replaces a computer player at the same position. */
export function ScoutingReport({lang,players,revision,onChanged}:{lang:'en'|'fr';players:Slot[];revision:number;onChanged:()=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[report,setReport]=useState<Report|null>(null),[status,setStatus]=useState('idle'),[selected,setSelected]=useState<Prospect|null>(null),[slot,setSlot]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reload,setReload]=useState(0);
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
 const reasons:Record<string,string>={SALARY_CAP:fr?'Plafond salarial dépassé.':'Over the salary cap.',INSUFFICIENT_RESERVED_CASH:fr?'Liquidités réservées insuffisantes.':'Not enough reserved cash.',SEASON_IN_PROGRESS:fr?'Signature possible entre les saisons.':'Signing is possible between seasons.',ROSTER_LOCKED:fr?'Effectif verrouillé pendant un match.':'Roster locked during a match.',STALE_ROSTER:fr?'Effectif modifié; réessayez.':'Roster changed; try again.',AI_SLOT_REQUIRED:fr?'Choisissez un joueur IA au même poste.':'Pick a computer player at the same position.',AI_RENEWAL_ACTIVE:fr?'Renouvellement en cours pour ce joueur.':'A renewal is in progress for that player.',PROSPECT_UNAVAILABLE:fr?'Joueur déjà signé.':'Player already signed.',PROSPECT_EXPIRED:fr?'Liste de la semaine passée.':'Last week’s list.'};
 useEffect(()=>{if(!open)return;let live=true;setStatus('loading');void(async()=>{try{const{data,error}=await db.rpc('endzone_scouting_report');if(!live)return;
  if(error){setStatus(['PGRST202','42883'].includes(error.code??'')?'missing':'error');return;}
  const r=data as Report;if(!r||!Array.isArray(r.prospects)){setStatus('error');return;}setReport(r);setStatus('ready');}catch{if(live)setStatus('error');}})();return()=>{live=false;};},[open,reload]);
 useEffect(()=>{setSelected(null);setSlot(0);},[revision]);
 async function sign(){
  if(lock.current||(!pending.current&&(!selected||!slot)))return;
  const intent=pending.current??{p_prospect:selected!.id,p_slot:slot,p_revision:revision,p_request:crypto.randomUUID()};
  pending.current=intent;lock.current=true;setBusy(true);setMessage('');
  try{const{data,error}=await db.rpc('endzone_sign_prospect',intent);
   if(error){const known=reasons[error.message];pending.current=null;setMessage(known??(fr?'Signature non confirmée; réessayez.':'Signing not confirmed; try again.'));if(!known)pending.current=intent;return;}
   pending.current=null;const r=data as {name:string;replaced:string};setMessage((fr?'Signé : ':'Signed: ')+r.name+(fr?' remplace ':' replaces ')+r.replaced);setSelected(null);setSlot(0);setReload(n=>n+1);onChanged();
  }catch{setMessage(fr?'Signature non confirmée; réessayez.':'Signing not confirmed; try again.');}
  finally{lock.current=false;setBusy(false);}
 }
 const targets=selected?players.filter(p=>!p.human&&p.position===selected.position):[];
 return <section className="coach-allocation"><button type="button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}>{fr?'Rapport de dépistage':'Scouting report'}</button>{open&&<>
  <small>{fr?'Chaque semaine, vos dépisteurs vous présentent de nouveaux joueurs. Vous seul les voyez.':'Every week your scouts bring you new players. Only you see them.'}</small>
  {status==='loading'&&<p role="status">{fr?'Chargement…':'Loading…'}</p>}{status==='missing'&&<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>}{status==='error'&&<p role="alert">{fr?'Rapport indisponible.':'Report unavailable.'}</p>}
  {status==='ready'&&report&&<>
   <details><summary>{fr?'Ce qui détermine vos joueurs':'What decides your players'}</summary>{oddsLines(lang,report.profile).map(l=><p key={l}><small>{l}</small></p>)}<small>{fr?'Améliorez l’attribut Dépistage, la compétence Dénicheur de talents, le département de dépistage (plus de joueurs tous les 5 niveaux), l’académie (plus jeunes) et votre niveau d’entraîneur (légendaires dès 20).':'Raise the Scouting attribute, the Talent Spotter skill, the Scouting Department (more players every 5 levels), the Youth Academy (younger players) and your coach level (legendary from 20).'}</small></details>
   <small>{fr?'Nouvelle liste le ':'New list on '}{report.nextWeek}</small>
   {report.prospects.map(p=><div className="coach-item" key={p.id}><div><strong>{p.name} · {p.position} · <span style={{color:rarityColor[p.rarity]}}>{rarityCopy[lang][p.rarity]}</span></strong>
    <p>{p.age} {fr?'ans':'years old'} · {fr?'Note':'Rating'} {p.rating} · {money(p.askingCents)}</p><small style={{display:'block'}}>{statsLine(lang,p.stats)}</small><small style={{display:'block'}}>{growthLine(lang,p.growth)}</small></div>
    {p.signed?<small>{fr?'Signé':'Signed'}</small>:<button disabled={busy||!!pending.current} aria-pressed={selected?.id===p.id} onClick={()=>{setSelected(p);setSlot(0);setMessage('');}}>{fr?'Choisir':'Select'}</button>}</div>)}
   {selected&&<div style={{display:'grid',gap:6,padding:'7px 0',minWidth:0}}><label style={{display:'grid',gap:4}}>{fr?'Remplace':'Replaces'} <select style={{maxWidth:'100%'}} value={slot} disabled={busy||!!pending.current} onChange={e=>setSlot(Number(e.target.value))}><option value={0}>{fr?'Choisir un joueur IA':'Pick a computer player'}</option>{targets.map(t=><option key={t.slot} value={t.slot}>{t.name}{t.rating!=null?' · '+t.rating:''} · {money(t.salaryCents)}</option>)}</select></label>
    {!targets.length&&<small>{fr?'Aucun joueur IA à ce poste.':'No computer player at that position.'}</small>}
    {slot>0&&<small>{fr?'Variation de salaire : ':'Salary change: '}{money(selected.askingCents-(targets.find(t=>t.slot===slot)?.salaryCents??0))}</small>}
    <small>{fr?'Le joueur remplacé devient agent libre.':'The replaced player becomes a free agent.'}</small>
    <button disabled={busy||!slot&&!pending.current} onClick={()=>void sign()}>{pending.current?(fr?'Réessayer la signature':'Retry signing'):(fr?'Signer ':'Sign ')+selected.name}</button></div>}
   {message&&<p role="status">{message}</p>}
  </>}
 </>}</section>;
}
