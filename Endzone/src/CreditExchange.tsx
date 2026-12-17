import React,{useRef,useState} from 'react';
import {db} from './db';
import {exchangeCost,validAthleteBalances,type AthleteBalances} from '../shared/athleteEconomy';
type Quote=AthleteBalances&{centsPerCredit:number};
type Intent={p_slot:number;p_request:string;p_credits:number;p_expected_rate:number};
export function validExchangeQuote(v:unknown):v is Quote{
 return validAthleteBalances(v)&&Number.isSafeInteger((v as Quote).centsPerCredit)&&(v as Quote).centsPerCredit>=1&&(v as Quote).centsPerCredit<=1000000;
}
export function CreditExchange({lang,slot,quote,onChanged}:{lang:'en'|'fr';slot:number;quote:Quote;onChanged:(q:Quote)=>void}){
 const fr=lang==='fr',[amount,setAmount]=useState('100'),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 const n=Number(amount),valid=Number.isSafeInteger(n)&&n>=1&&n<=1000000;
 const cost=valid?exchangeCost(n,quote.centsPerCredit):0;
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD'}).format(c/100);
 async function buy(){
  if(lock.current||(!pending.current&&(!review||!valid||cost>quote.moneyCents)))return;
  const intent=pending.current??{p_slot:slot,p_request:crypto.randomUUID(),p_credits:n,p_expected_rate:quote.centsPerCredit};
  pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{
   const {data,error}=await db.rpc('endzone_buy_credits',intent);
   if(error){
    if(['P0001','42501','42883','PGRST202'].includes(error.code)){pending.current=null;setReview(false);setNotice(fr?'Échange refusé. Actualisez le portefeuille.':'Exchange rejected. Refresh the wallet.');}
    else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');
    return;
   }
   if(!validExchangeQuote(data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setReview(false);onChanged(data);setNotice(fr?'Crédits achetés.':'Credits purchased.');
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="coach-allocation"><h4>{fr?'Acheter des crédits':'Buy credits'}</h4><small>{money(quote.centsPerCredit)} = 1 {fr?'crédit':'credit'}. {fr?'Argent virtuel uniquement.':'Virtual money only.'}</small>
 <label>{fr?'Quantité':'Quantity'}<input type="number" min={1} max={1000000} step={1} value={amount} disabled={busy||!!pending.current} onChange={e=>{setAmount(e.target.value);setReview(false);}}/></label>
 <p>{fr?'Coût':'Cost'}: {valid?money(cost):'—'}</p>
 {valid&&cost>quote.moneyCents&&<small>{fr?'Solde insuffisant.':'Insufficient money.'}</small>}
 {!review&&!pending.current&&<button disabled={!valid||cost>quote.moneyCents||busy} onClick={()=>setReview(true)}>{fr?'Examiner':'Review exchange'}</button>}
 {review&&!pending.current&&<><p>{fr?'Confirmer':'Confirm'} {n.toLocaleString(fr?'fr-CA':'en-CA')} {fr?'crédits pour':'credits for'} {money(cost)}?</p><button disabled={busy||cost>quote.moneyCents} onClick={()=>void buy()}>{fr?'Confirmer':'Confirm purchase'}</button><button disabled={busy} onClick={()=>setReview(false)}>{fr?'Annuler':'Cancel'}</button></>}
 {pending.current&&!busy&&<button onClick={()=>void buy()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}
 {notice&&<p role="status">{notice}</p>}</section>;
}
