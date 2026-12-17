import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
type Quote={credits:number;price:number;skillPoints:number;revision:number;capacity:number};
type Intent={p_slot:number;p_request:string;p_points:number;p_expected_price:number;p_revision:number};
const valid=(v:unknown):v is Quote=>!!v&&typeof v==='object'&&['credits','price','skillPoints','revision','capacity'].every(k=>Number.isSafeInteger((v as Record<string,unknown>)[k])&&Number((v as Record<string,unknown>)[k])>=0)&&(v as Quote).price>0&&(v as Quote).capacity<=5;
export function SkillPointStore({lang,slot,revision,disabled,onChanged}:{lang:'en'|'fr';slot:number;revision:number;disabled:boolean;onChanged:()=>void}){
 const fr=lang==='fr',[quote,setQuote]=useState<Quote|null>(null),[count,setCount]=useState(1),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 useEffect(()=>{let alive=true;setQuote(null);setReview(false);void(async()=>{try{const {data,error}=await db.rpc('endzone_skill_credit_quote',{p_slot:slot});if(alive&&!error&&valid(data))setQuote(data);}catch{}})();return()=>{alive=false;};},[slot,revision,reload]);
 useEffect(()=>{const refresh=(e:Event)=>{if((e as CustomEvent<number>).detail===slot)setReload(n=>n+1);};window.addEventListener('endzone-wallet-updated',refresh);return()=>window.removeEventListener('endzone-wallet-updated',refresh);},[slot]);
 const cost=(quote?.price??0)*count,allowed=!!quote&&quote.revision===revision&&count>=1&&count<=quote.capacity&&cost<=quote.credits;
 async function buy(){
  if(lock.current||(!pending.current&&(!quote||!allowed||!review||disabled)))return;
  const intent=pending.current??{p_slot:slot,p_request:crypto.randomUUID(),p_points:count,p_expected_price:quote!.price,p_revision:quote!.revision};
  pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc('endzone_buy_skill_points',intent);
   if(error){if(['P0001','42501','42883','PGRST202'].includes(error.code)){pending.current=null;setReview(false);setNotice(fr?'Achat refusé. Actualisation.':'Purchase rejected. Refreshing.');setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   if(!valid(data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setReview(false);setQuote(data);setNotice(fr?'Points achetés.':'Points purchased.');
   window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:slot}));onChanged();
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="coach-allocation"><h4>{fr?'Acheter des points de compétence':'Buy skill points'}</h4>
 {!quote?<small>{fr?'Boutique indisponible ou base non activée.':'Store unavailable or database not activated.'}</small>:<>
 <p>{quote.credits.toLocaleString()} {fr?'crédits disponibles':'credits available'} · {quote.price} {fr?'crédits par point':'credits per point'}</p>
 <small>{fr?'Les niveaux et rangs requis restent applicables.':'Existing level and rank requirements still apply.'}</small>
 {quote.capacity===0?<p>{fr?'Aucun point supplémentaire nécessaire pour les compétences débloquées.':'No extra points needed for unlocked skills.'}</p>:<>
 <label>{fr?'Quantité':'Quantity'}<select value={count} disabled={disabled||busy||!!pending.current} onChange={e=>{setCount(Number(e.target.value));setReview(false);}}>{Array.from({length:quote.capacity},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
 <p>{fr?'Coût':'Cost'}: {cost} {fr?'crédits':'credits'}</p>
 {!review&&!pending.current&&<button disabled={!allowed||disabled||busy} onClick={()=>setReview(true)}>{fr?'Examiner':'Review purchase'}</button>}
 {review&&!pending.current&&<><button disabled={!allowed||disabled||busy} onClick={()=>void buy()}>{fr?'Confirmer':'Confirm purchase'}</button><button disabled={busy} onClick={()=>setReview(false)}>{fr?'Annuler':'Cancel'}</button></>}
 </>}</>}
 {pending.current&&!busy&&<button onClick={()=>void buy()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}{notice&&<p role="status">{notice}</p>}
 <button disabled={busy||!!pending.current} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button></section>;
}
