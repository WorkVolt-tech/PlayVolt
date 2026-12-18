import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import type {RosterPlayer} from '../shared/coachRoster';
type Result={requestId:string;name:string;offeredCents:number;askingCents:number;previousSalaryCents:number;effectiveWorldYear:number;outcome:'accepted'|'countered';counterCents:number|null;createdAt:string};
type Quote={identityId:string;slot:number;name:string;position:string;age:number;effectiveWorldYear:number;salaryCents:number;marketCents:number;askingCents:number;maximumCents:number;priorSeasonId:string|null;revision:number;attempts:number;eligible:boolean;reason:string|null;history:Result[]};
type Intent={p_slot:number;p_identity:string;p_revision:number;p_prior:string;p_offer:number;p_request:string};
export function AiSalaryRenewal({lang,players,revision,onChanged}:{lang:'en'|'fr';players:readonly RosterPlayer[];revision:number;onChanged:()=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[slot,setSlot]=useState(0),[quote,setQuote]=useState<Quote|null>(null),[status,setStatus]=useState('idle'),[offer,setOffer]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 const ai=players.filter(p=>!p.human),selected=ai.find(p=>p.slot===slot);
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 const reasons:Record<string,string>={
 RENEWAL_ACTIVE:fr?'Entente signée : salaire à verser à la fin de la prochaine saison.':'Agreement signed: salary due at the next verified season end.',
 PAYROLL_REQUIRED:fr?'Une saison payée et vérifiée est requise pour cette identité.':'This player needs a verified paid season first.',
 ROSTER_LOCKED:fr?'Match en cours.':'Match roster locked.',
 SEASON_IN_PROGRESS:fr?'Attendez la fin de la saison et le traitement des salaires.':'Wait until the season and payroll are complete.',
 WANTS_RETIREMENT:fr?'Le vétéran souhaite prendre sa retraite.':'The veteran wishes to retire.',
 OFFER_LIMIT:fr?'Limite de propositions atteinte pour cette saison.':'Offer limit reached for this season.',
 SALARY_CAP:fr?'Le plafond salarial serait dépassé.':'The salary cap would be exceeded.',
 INSUFFICIENT_RESERVED_CASH:fr?'Réserves de salaires insuffisantes.':'Insufficient payroll reserves.',
 STALE_ROSTER:fr?'Effectif modifié; actualisez.':'Roster changed; refresh.',
 STALE_AI_IDENTITY:fr?'Le joueur a changé.':'Player identity changed.',
 STALE_SEASON:fr?'La saison a changé.':'Season changed.'
 };
 useEffect(()=>{if(!open||!selected)return;let live=true;setQuote(null);setConfirm(false);setStatus('loading');void(async()=>{try{
 const {data,error}=await db.rpc('endzone_ai_renewal_snapshot',{p_slot:slot});if(!live)return;
 if(error){setStatus(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
 if(!data||data.slot!==slot||typeof data.identityId!=='string'||!Number.isSafeInteger(data.revision)||!Number.isSafeInteger(data.askingCents)||!Array.isArray(data.history)){setStatus('error');return;}
 setQuote(data);setOffer(String(data.askingCents/100));setStatus('ready');
 }catch{if(live)setStatus('error');}})();return()=>{live=false;};},[open,slot,selected?.name,revision,reload]);
 const cents=Number(offer)*100,valid=quote?.eligible&&Number.isSafeInteger(cents)&&Number.isInteger(Number(offer))&&cents>=1000000&&cents<=quote.maximumCents;
 async function send(){
  if(lock.current||(!pending.current&&(!quote?.priorSeasonId||!valid||!confirm||status!=='ready')))return;
  const intent=pending.current??{p_slot:slot,p_identity:quote!.identityId,p_revision:quote!.revision,p_prior:quote!.priorSeasonId!,p_offer:cents,p_request:crypto.randomUUID()};
  pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc('endzone_offer_ai_renewal',intent);
   if(error){if(['P0001','42501','23514','PGRST202','42883'].includes(error.code)){pending.current=null;setConfirm(false);setNotice(reasons[error.message]??(fr?'Offre refusée. Actualisation.':'Offer rejected. Refreshing.'));setReload(n=>n+1);}else setNotice(fr?'Résultat non confirmé. Réessayez.':'Result unconfirmed. Retry.');return;}
   if(!data||!['accepted','countered'].includes(data.outcome)){setNotice(fr?'Résultat non confirmé. Réessayez.':'Result unconfirmed. Retry.');return;}
   const result=data as Result;pending.current=null;setConfirm(false);
   setNotice(result.outcome==='accepted'?(fr?'Renouvellement signé : ':'Renewal signed: ')+money(result.offeredCents):(fr?'Contre-offre du joueur : ':'Player counteroffer: ')+money(result.counterCents??result.askingCents));
   setReload(n=>n+1);if(result.outcome==='accepted')onChanged();
  }catch{setNotice(fr?'Connexion interrompue. Réessayez la même demande.':'Connection interrupted. Retry the same request.');}
  finally{lock.current=false;setBusy(false);}
 }
 const disabled=busy||!!pending.current;
 return <section className="coach-allocation"><button type="button" disabled={disabled} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{fr?'Renouvellements salariaux IA':'AI salary renewals'}</button>{open&&<>
 <small>{fr?'Négociez le prochain salaire annuel après une saison payée. Le joueur peut accepter ou faire une contre-offre.':'Negotiate next season’s annual salary after verified payroll. The player may accept or counter.'}</small>
 <label>{fr?'Athlète IA':'AI athlete'}<select value={selected?slot:0} disabled={disabled} onChange={e=>{setSlot(Number(e.target.value));setQuote(null);setNotice('');setConfirm(false);}}><option value={0}>{fr?'Choisir un joueur':'Choose a player'}</option>{ai.map(p=><option key={p.slot} value={p.slot}>{p.name} · {p.position}</option>)}</select></label>
 {selected&&status==='loading'&&<p role="status">{fr?'Chargement…':'Loading…'}</p>}
 {selected&&status==='missing'&&<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>}
 {selected&&status==='error'&&<p role="alert">{fr?'Négociation indisponible.':'Negotiation unavailable.'}</p>}
 {selected&&quote&&status==='ready'&&<><p><strong>{quote.name}</strong> · {quote.age} {fr?'ans':'years old'}</p><p>{fr?'Salaire actuel':'Current salary'}: {money(quote.salaryCents)} · {fr?'Estimation du marché':'Market estimate'}: {money(quote.marketCents)}</p><p>{fr?'Salaire demandé':'Asking salary'}: <strong>{money(quote.askingCents)}</strong> · {fr?'Année prévue':'Expected year'} {quote.effectiveWorldYear}</p>
 {!quote.eligible&&<p>{reasons[quote.reason??'']??(fr?'Indisponible.':'Unavailable.')}</p>}
 {quote.eligible&&<><label>{fr?'Votre proposition annuelle ($)':'Your annual offer ($)'}<input type="number" min={10000} max={quote.maximumCents/100} step={1} value={offer} disabled={disabled} onChange={e=>{setOffer(e.target.value);setConfirm(false);}}/></label><small>{fr?'Une saison; aucun paiement immédiat. Les salaires signés sont protégés.':'One season; no immediate payment. Signed salaries are protected.'}</small>
 <button type="button" disabled={disabled||!valid} onClick={()=>setConfirm(true)}>{fr?'Examiner':'Review offer'}</button>{confirm&&<div><p>{fr?'Confirmer la proposition de':'Confirm the proposed salary of'} {money(cents)} ?</p><button disabled={disabled||!valid} onClick={()=>void send()}>{fr?'Soumettre':'Submit offer'}</button><button disabled={disabled} onClick={()=>setConfirm(false)}>{fr?'Annuler':'Cancel'}</button></div>}</>}
 <details><summary>{fr?'Historique des négociations':'Negotiation history'} ({quote.history.length})</summary>{quote.history.map(h=><p key={h.requestId}>{new Date(h.createdAt).toLocaleDateString(fr?'fr-CA':'en-CA')} · {money(h.offeredCents)} · {h.outcome==='accepted'?(fr?'Acceptée':'Accepted'):(fr?'Contre-offre':'Countered')}{h.outcome==='countered'?' '+money(h.counterCents??h.askingCents):''}</p>)}</details></>}
 {notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button type="button" onClick={()=>void send()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}
 {selected&&<button type="button" disabled={disabled} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>}
 </>}</section>;
}
