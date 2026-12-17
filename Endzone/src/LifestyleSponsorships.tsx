import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {VEHICLES} from '../shared/vehicles';
import {PROPERTIES} from '../shared/properties';
type Offer={brand:string;name:string;kind:'vehicle'|'property';days:number;cashCents:number;minLevel:number;minMatches:number;giftId:string|null;giftValueCents:number;eligible:boolean};
type Term=Pick<Offer,'brand'|'name'|'kind'|'cashCents'|'giftId'>&{contractId:string;startsAt:string;endsAt:string;active:boolean};
type Snapshot={identityId?:string|null;level:number;matches:number;offers:Offer[];contracts:Term[]};
type Intent={p_identity?:string;p_slot:number;p_request:string;p_brand:string;p_cash:number;p_gift:string|null;p_gift_value:number};
const valid=(x:unknown):x is Snapshot=>!!x&&typeof x==='object'&&Number.isInteger((x as Snapshot).level)&&Number.isInteger((x as Snapshot).matches)&&Array.isArray((x as Snapshot).offers)&&Array.isArray((x as Snapshot).contracts);
export function LifestyleSponsorships({lang,slot,ai=false,onChanged}:{lang:'en'|'fr';slot:number;ai?:boolean;onChanged?:()=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[data,setData]=useState<Snapshot|null>(null),[status,setStatus]=useState('loading'),[reload,setReload]=useState(0),[confirm,setConfirm]=useState<Offer|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
 const giftName=(id:string|null)=>{const car=VEHICLES.find(v=>v.id===id),home=PROPERTIES.find(p=>p.id===id);return car?car.brand+' '+car.model:home?(fr?home.nameFr:home.name):id;};
 useEffect(()=>{if(!open)return;let alive=true;setStatus('loading');void(async()=>{try{const r=await db.rpc(ai?'endzone_ai_lifestyle_sponsor_snapshot':'endzone_lifestyle_sponsor_snapshot',{p_slot:slot});if(!alive)return;if(r.error||!valid(r.data)){setData(null);setStatus('unavailable');return;}setData(r.data);setStatus('ready');}catch{if(alive){setData(null);setStatus('unavailable');}}})();return()=>{alive=false;};},[open,slot,reload,ai]);
 async function sign(o?:Offer){
  if(lock.current||(!pending.current&&(!o||!o.eligible||status!=='ready'||(ai&&!data?.identityId))))return;
  const intent=pending.current??{p_slot:slot,p_request:crypto.randomUUID(),p_brand:o!.brand,p_cash:o!.cashCents,p_gift:o!.giftId,p_gift_value:o!.giftValueCents,...(ai?{p_identity:data!.identityId!}:{})};pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{const r=await db.rpc(ai?'endzone_accept_ai_lifestyle_sponsor':'endzone_accept_lifestyle_sponsor',intent);
   if(r.error){if(['P0001','42501','42883','PGRST202'].includes(r.error.code)){pending.current=null;setConfirm(null);setNotice(fr?'Offre refusée ou modifiée. Actualisation.':'Offer rejected or changed. Refreshing.');setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   if(!valid(r.data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setConfirm(null);setData(r.data);setNotice(fr?'Contrat signé.':'Contract signed.');if(ai)onChanged?.();else window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:slot}));
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}finally{lock.current=false;setBusy(false);}
 }
 const disabled=busy||!!pending.current;
 return <section className="coach-allocation"><button aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}>{ai?(fr?'Commandites de style de vie IA':'AI lifestyle sponsorships'):(fr?'Commandites de style de vie':'Lifestyle sponsorships')}</button>{open&&<>
 <small>{fr?'Un contrat de style de vie actif, indépendant de votre commandite sportive. Les cadeaux restent la propriété de l’athlète.':'One active lifestyle contract, separate from your football sponsor. Gifts remain the athlete’s property.'}</small>
 {status!=='ready'||!data?<p>{status==='loading'?(fr?'Chargement…':'Loading…'):(fr?'Activation de la base requise.':'Database activation required.')}</p>:<>
 <p>{fr?'Niveau':'Level'} {data.level} · {fr?'Matchs admissibles':'Qualifying matches'} {data.matches}</p>
 <h4>{fr?'Contrats':'Contracts'}</h4>{data.contracts.length===0&&<small>{fr?'Aucun contrat.':'No contracts.'}</small>}
 {data.contracts.map(t=><article className="coach-item" key={t.contractId}><div><strong>{t.name}</strong><p>{t.active?(fr?'Actif':'Active'):(fr?'Expiré':'Expired')} · {new Date(t.endsAt).toLocaleDateString(fr?'fr-CA':'en-CA')}</p><small>+{money(t.cashCents)}{t.giftId?' · '+giftName(t.giftId):''}</small></div></article>)}
 <h4>{fr?'Offres':'Offers'}</h4><div style={{display:'grid',gap:8,maxHeight:420,overflowY:'auto'}}>{data.offers.map(o=><article key={o.brand} className="coach-item"><div style={{flexBasis:'100%'}}><strong>{o.name}</strong><p>+{money(o.cashCents)} · {o.days} {fr?'jours':'days'}</p>{o.giftId&&<p>{fr?'Cadeau permanent':'Permanent gift'}: {giftName(o.giftId)} ({money(o.giftValueCents)})</p>}<small>{fr?'Niveau / matchs requis':'Required level / matches'}: {o.minLevel} / {o.minMatches}</small></div>
 <button disabled={disabled||!o.eligible||(ai&&!data.identityId)} onClick={()=>setConfirm(o)}>{o.eligible?(fr?'Examiner':'Review offer'):(fr?'Indisponible':'Unavailable')}</button>
 {confirm?.brand===o.brand&&<div style={{flexBasis:'100%'}}><p>{fr?'Confirmer le contrat et les récompenses ?':'Confirm contract and rewards?'}</p><button disabled={disabled} onClick={()=>void sign(o)}>{fr?'Signer':'Sign contract'}</button><button disabled={disabled} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></div>}</article>)}</div>
 </>}{notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button onClick={()=>void sign()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}<button disabled={disabled} onClick={()=>{setConfirm(null);setReload(n=>n+1);}}>{fr?'Actualiser':'Refresh'}</button></>}</section>;
}
