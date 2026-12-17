import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {VEHICLES,type Vehicle} from '../shared/vehicles';
type Snapshot={moneyCents:number;catalog:Vehicle[];owned:{id:string;paidCents:number;purchasedAt:string}[]};
type Intent={p_slot:number;p_request:string;p_vehicle:string;p_expected_price:number};
const valid=(v:unknown):v is Snapshot=>!!v&&typeof v==='object'&&Number.isSafeInteger((v as Snapshot).moneyCents)&&(v as Snapshot).moneyCents>=0&&Array.isArray((v as Snapshot).catalog)&&Array.isArray((v as Snapshot).owned);
const tiers={en:{budget:'Budget',standard:'Standard',premium:'Premium',luxury:'Luxury'},fr:{budget:'Économique',standard:'Standard',premium:'Haut de gamme',luxury:'Luxe'}};
const bodies={en:{compact:'Compact',sedan:'Sedan',suv:'SUV',sports:'Sports car',supercar:'Supercar',luxury:'Ultra-luxury'},fr:{compact:'Compacte',sedan:'Berline',suv:'VUS',sports:'Sportive',supercar:'Supercar',luxury:'Grand luxe'}};
export function VehicleDealership({lang,slot}:{lang:'en'|'fr';slot:number}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[tab,setTab]=useState<'store'|'garage'>('store'),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[loading,setLoading]=useState(false),[tier,setTier]=useState('all'),[confirm,setConfirm]=useState<string|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 useEffect(()=>{const refresh=(e:Event)=>{if((e as CustomEvent<number>).detail===slot)setReload(n=>n+1);};window.addEventListener('endzone-wallet-updated',refresh);return()=>window.removeEventListener('endzone-wallet-updated',refresh);},[slot]);
 useEffect(()=>{if(!open)return;let alive=true;setLoading(true);void(async()=>{try{const {data,error}=await db.rpc('endzone_vehicle_snapshot',{p_slot:slot});if(alive)setSnapshot(!error&&valid(data)?data:null);}catch{if(alive)setSnapshot(null);}finally{if(alive)setLoading(false);}})();return()=>{alive=false;};},[slot,open,reload]);
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 const owned=new Set(snapshot?.owned.map(x=>x.id)??[]);
 const cars=(snapshot?.catalog??VEHICLES).filter(v=>(tier==='all'||tier===v.tier)&&(tab==='store'||owned.has(v.id)));
 async function buy(v?:Vehicle){
  if(lock.current||(!pending.current&&(!v||!snapshot||loading||owned.has(v.id)||snapshot.moneyCents<v.priceCents||confirm!==v.id)))return;
  const intent=pending.current??{p_slot:slot,p_request:crypto.randomUUID(),p_vehicle:v!.id,p_expected_price:v!.priceCents};pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc('endzone_buy_vehicle',intent);
   if(error){if(['P0001','42501','42883','PGRST202'].includes(error.code)){pending.current=null;setConfirm(null);setNotice(fr?'Achat refusé. Actualisation.':'Purchase rejected. Refreshing.');setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   if(!valid(data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setConfirm(null);setSnapshot(data);setNotice(fr?'Véhicule acheté.':'Vehicle purchased.');window.dispatchEvent(new CustomEvent('endzone-wallet-updated',{detail:slot}));
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}finally{lock.current=false;setBusy(false);}
 }
 const disabled=busy||!!pending.current||loading;
 return <section className="coach-allocation"><button aria-expanded={open} disabled={busy||!!pending.current} onClick={()=>setOpen(x=>!x)}>{fr?'Concessionnaire automobile':'Vehicle dealership'}</button>{open&&<>
 <p>{fr?'Achats personnels en argent virtuel uniquement, sans crédits.':'Personal purchases using virtual money only, not credits.'}</p>
 {loading?<p role="status">{fr?'Chargement…':'Loading…'}</p>:snapshot?<p>{fr?'Solde':'Balance'}: <strong>{money(snapshot.moneyCents)}</strong></p>:<p>{fr?'Catalogue en lecture seule. Activation de la base requise.':'Read-only catalog. Database activation required.'}</p>}
 <div className="coach-tabs"><button disabled={disabled} aria-pressed={tab==='store'} onClick={()=>{setTab('store');setConfirm(null);setTier('all');}}>{fr?'Concessionnaire':'Dealership'}</button><button disabled={disabled} aria-pressed={tab==='garage'} onClick={()=>{setTab('garage');setConfirm(null);setTier('all');}}>{fr?'Mon garage':'My garage'} ({owned.size})</button></div>
 <label>{fr?'Gamme':'Tier'}<select value={tier} disabled={disabled} onChange={e=>{setTier(e.target.value);setConfirm(null);}}><option value="all">{fr?'Toutes':'All'}</option>{Object.entries(tiers[lang]).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <div style={{display:'grid',gap:8,maxHeight:440,overflowY:'auto'}}>{cars.map(v=><article key={v.id} style={{border:'1px solid #475569',borderRadius:8,padding:10,display:'grid',gap:5}}>
 <strong>{v.brand} {v.model}</strong><small>{tiers[lang][v.tier]} · {bodies[lang][v.body]}</small><strong>{money(v.priceCents)}</strong>
 <span>{fr?'Confort':'Comfort'} {v.comfort}/10 · {fr?'Prestige':'Prestige'} {v.prestige}/10</span>
 {owned.has(v.id)?<small>{fr?'Dans votre garage':'In your garage'}</small>:<button disabled={disabled||!snapshot||snapshot.moneyCents<v.priceCents} onClick={()=>setConfirm(v.id)}>{fr?'Examiner l’achat':'Review purchase'}</button>}
 {confirm===v.id&&!owned.has(v.id)&&<><p>{fr?'Confirmer l’achat avec votre argent virtuel ?':'Confirm purchase with your virtual money?'}</p><button disabled={disabled||!snapshot||snapshot.moneyCents<v.priceCents} onClick={()=>void buy(v)}>{fr?'Acheter':'Buy vehicle'}</button><button disabled={disabled} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></>}
 </article>)}</div>{cars.length===0&&<p>{fr?'Aucun véhicule.':'No vehicles.'}</p>}
 <small>{fr?'Les effets sur l’humeur et la personnalité seront intégrés ultérieurement.':'Mood and personality effects will be integrated later.'}</small>
 {notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button onClick={()=>void buy()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}
 <button disabled={disabled} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button></>}</section>;
}
