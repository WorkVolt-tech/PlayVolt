import React,{useRef,useState} from 'react';
import {db} from './db';
type Quote={contractId:string;athlete:string;position:string;salaryCents:number;seasonsLeft:number;severanceCents:number;returningSalaryCents:number;allowed:boolean;reason:string|null};
/** Step 107: the coach releases a real athlete between matches; the rest of his guaranteed salary is paid as severance. */
export function ReleaseAthlete({lang,contractId,onChanged}:{lang:'en'|'fr';contractId:string;onChanged:()=>void}){
 const fr=lang==='fr',[quote,setQuote]=useState<Quote|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),lock=useRef(false);
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
 const reasons:Record<string,string>={ROSTER_LOCKED:fr?'Impossible pendant un match.':'Not possible during a match.',INSUFFICIENT_RESERVED_CASH:fr?'Liquidités insuffisantes pour l’indemnité.':'Not enough cash for the severance.',RESTORE_SALARY_CAP:fr?'Le joueur IA qui reprend la place dépasserait le plafond.':'The computer player taking the spot would exceed the cap.',RELEASE_NOT_AVAILABLE:fr?'Libération possible après le versement de la prime, avant la fin du contrat.':'Release is possible after the signing bonus is paid and before the contract ends.',CONTRACT_CLOSED:fr?'Contrat déjà terminé.':'Contract already closed.',STALE_QUOTE:fr?'Le montant a changé; vérifiez à nouveau.':'The amount changed; check again.'};
 async function load(){if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{const{data,error}=await db.rpc('endzone_coach_release_quote',{p_contract:contractId});if(error)throw error;setQuote(data as Quote);}catch{setMessage(fr?'Libération indisponible.':'Release unavailable.');}finally{lock.current=false;setBusy(false);}}
 async function release(){if(lock.current||!quote?.allowed)return;lock.current=true;setBusy(true);setMessage('');
  try{const{error}=await db.rpc('endzone_coach_release',{p_contract:contractId,p_severance:quote.severanceCents});
   if(error){setMessage(reasons[error.message]??(fr?'Libération non confirmée; réessayez.':'Release not confirmed; try again.'));if(error.message==='STALE_QUOTE')setQuote(null);return;}
   setMessage((fr?'Libéré : ':'Released: ')+quote.athlete+' · '+(fr?'indemnité ':'severance ')+money(quote.severanceCents));setQuote(null);onChanged();
  }catch{setMessage(fr?'Libération non confirmée; réessayez.':'Release not confirmed; try again.');}finally{lock.current=false;setBusy(false);}}
 return <div style={{display:'grid',gap:4,minWidth:0}}>
  {!quote&&<button type="button" disabled={busy} onClick={()=>void load()}>{fr?'Libérer le joueur':'Release player'}</button>}
  {quote&&<>
   <small>{quote.allowed?((fr?'Indemnité à verser : ':'Severance to pay: ')+money(quote.severanceCents)+' ('+quote.seasonsLeft+' '+(fr?'saison(s) garantie(s)':'guaranteed season(s)')+'). '+(fr?'Sa place revient à un joueur IA (salaire ':'His spot goes back to a computer player (salary ')+money(quote.returningSalaryCents)+').'):(reasons[quote.reason??'']??quote.reason)}</small>
   <small>{fr?'Il recevra un avis et sera libre de signer ailleurs.':'He gets a notice and is free to sign elsewhere.'}</small>
   <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{quote.allowed&&<button type="button" className="primary" disabled={busy} onClick={()=>void release()}>{(fr?'Confirmer · ':'Confirm · ')+money(quote.severanceCents)}</button>}<button type="button" disabled={busy} onClick={()=>{setQuote(null);setMessage('');}}>{fr?'Annuler':'Cancel'}</button></div>
  </>}
  {message&&<small role="status">{message}</small>}
 </div>;
}
