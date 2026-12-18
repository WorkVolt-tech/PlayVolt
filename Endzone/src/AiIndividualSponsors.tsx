import React,{useEffect,useRef,useState} from 'react';
import {FinanceHistory} from './FinanceHistory';
import {db} from './db';
import {CareerAgeSummary} from './CareerAgeSummary';
import {LifestyleSponsorships} from './LifestyleSponsorships';
import {MANUFACTURERS,gearById} from '../shared/equipment';
import {VEHICLES} from '../shared/vehicles';
import {PROPERTIES} from '../shared/properties';
import type {RosterPlayer} from '../shared/coachRoster';
type Offer={brand:string;days:number;cashCents:number;giftId:string|null;giftValueCents:number;renewal:boolean;eligible:boolean};
type Term={contractId:string;brand:string;cashCents:number;giftId:string|null;startsAt:string;endsAt:string;active:boolean};
type Snapshot={identityId?:string|null;slot:number;rating:number;matches:number;walletCents:number;salaryCents?:number;salaryHistory?:{paymentId:string;amountCents:number;paidAt:string;walletAfterCents:number}[];credits?:number;personality?:string|null;assets?:{kind:string;id:string;moneyCents:number;credits:number}[];lastDecision?:{kind:string;id?:string;credits?:number}|null;offers:Offer[];contracts:Term[]};
type Intent={p_identity?:string;p_slot:number;p_request:string;p_brand:string;p_cash:number;p_gift:string|null};
const valid=(v:unknown,slot:number):v is Snapshot=>!!v&&typeof v==='object'&&(v as Snapshot).slot===slot&&Array.isArray((v as Snapshot).offers)&&Array.isArray((v as Snapshot).contracts)&&Number.isSafeInteger((v as Snapshot).matches)&&Number.isSafeInteger((v as Snapshot).walletCents);
const brand=(id:string)=>MANUFACTURERS.find(m=>m.id===id)?.name??id;
export function AiIndividualSponsors({lang,players}:{lang:'en'|'fr';players:readonly RosterPlayer[]}){
 const fr=lang==='fr',ai=players.filter(p=>!p.human);
 const [open,setOpen]=useState(false),[slot,setSlot]=useState(0),[data,setData]=useState<Snapshot|null>(null),[status,setStatus]=useState('idle'),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState<Offer|null>(null),[notice,setNotice]=useState('');
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 const selected=ai.find(p=>p.slot===slot);
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{maximumFractionDigits:2}).format(n/100);
 useEffect(()=>{if(!open||!selected)return;let alive=true;setData(null);setStatus('loading');setConfirm(null);void(async()=>{
 try{const {data,error}=await db.rpc('endzone_ai_sponsor_snapshot',{p_slot:slot});if(!alive)return;if(error||!valid(data,slot)){setStatus(error&&['PGRST202','42883'].includes(error.code)?'missing':'error');return;}setData(data);setStatus('ready');}
 catch{if(alive)setStatus('error');}
 })();return()=>{alive=false;};},[open,slot,reload,selected?.name]);
 async function accept(o?:Offer){
  if(lock.current||(!pending.current&&(!o||!o.eligible||!selected||status!=='ready')))return;
  const intent=pending.current??{p_slot:slot,p_request:crypto.randomUUID(),p_brand:o!.brand,p_cash:o!.cashCents,p_gift:o!.giftId,...(data?.identityId?{p_identity:data.identityId}:{})};pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc(intent.p_identity?'endzone_accept_ai_sponsor_identity':'endzone_accept_ai_sponsor',intent);
   if(error){if(['P0001','42501','42883','PGRST202'].includes(error.code)){pending.current=null;setConfirm(null);setNotice(fr?'Offre refusée ou modifiée. Actualisation.':'Offer rejected or changed. Refreshing.');setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   if(!valid(data,intent.p_slot)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setConfirm(null);setData(data);setStatus('ready');setNotice(fr?'Contrat signé.':'Contract signed.');
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}
  finally{lock.current=false;setBusy(false);}
 }
 const disabled=busy||!!pending.current;
 return <section className="coach-allocation"><button type="button" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}>{fr?'Commandites individuelles IA':'Individual AI sponsorships'}</button>{open&&<>
 <small>{fr?'Contrats personnels indépendants de la commandite d’équipe. L’argent et les crédits appartiennent à l’athlète IA.':'Personal contracts independent of team sponsorships. Money and credits belong to the AI athlete.'}</small>
 <label>{fr?'Athlète IA':'AI athlete'}<select value={selected?slot:0} disabled={disabled} onChange={e=>{setSlot(Number(e.target.value));setData(null);setConfirm(null);setNotice('');}}><option value={0}>{fr?'Choisir un joueur':'Choose a player'}</option>{ai.map(p=><option key={p.slot} value={p.slot}>{p.name} · {p.position} · {p.rating}</option>)}</select></label>
 {selected&&<CareerAgeSummary key={'ai-age-'+slot+'-'+selected.name} lang={lang} slot={slot} position={selected.position} ai refreshKey={reload}/>}
 {selected&&status==='loading'&&<p role="status">{fr?'Chargement…':'Loading…'}</p>}
 {selected&&status==='missing'&&<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>}
 {selected&&status==='error'&&<p role="alert">{fr?'Commandites indisponibles.':'Sponsorships unavailable.'}</p>}
 {selected&&data?.slot===slot&&status==='ready'&&<>
 <p>{fr?'Note':'Rating'} {data.rating} · {fr?'Matchs joués':'Matches played'} {data.matches} · {fr?'Portefeuille IA':'AI wallet'} {money(data.walletCents)}</p>
 {data.salaryCents!==undefined&&<><p>{fr?'Salaire annuel contractuel':'Contractual annual salary'}: {money(data.salaryCents)}</p><details><summary>{fr?'Historique salarial':'Salary history'} ({data.salaryHistory?.length??0})</summary>{data.salaryHistory?.length?data.salaryHistory.map(p=><div className="coach-item" key={p.paymentId}><span>{new Date(p.paidAt).toLocaleDateString(fr?'fr-CA':'en-CA')}</span><strong>+{money(p.amountCents)}</strong></div>):<small>{fr?'Aucun salaire versé. Les paiements nécessitent une fin de saison vérifiée.':'No salary paid yet. Payments require verified season completion.'}</small>}</details></>}
 {data.credits!==undefined&&<><p>{fr?'Crédits':'Credits'}: {data.credits.toLocaleString()} · {fr?'Personnalité':'Personality'}: {data.personality??'—'}</p><small>{fr?'Décisions autonomes tous les trois matchs disputés.':'Autonomous spending reviews every three participated matches.'}</small>
 {data.lastDecision&&<p>{fr?'Dernière décision':'Last decision'}: {({save:fr?'Épargner':'Save',exchange:fr?'Acheter des crédits':'Buy credits',equipment:fr?'Équipement':'Equipment',vehicle:fr?'Véhicule':'Vehicle',property:fr?'Propriété':'Property'} as Record<string,string>)[data.lastDecision.kind]??data.lastDecision.kind}</p>}
 <details><summary>{fr?'Biens personnels':'Personal assets'} ({data.assets?.length??0})</summary>{data.assets?.map(a=><div key={a.kind+':'+a.id} className="coach-item"><span>{a.kind==='equipment'?gearById(a.id)?.name??a.id:a.kind==='vehicle'?VEHICLES.find(v=>v.id===a.id)?.brand+' '+(VEHICLES.find(v=>v.id===a.id)?.model??a.id):PROPERTIES.find(p=>p.id===a.id)?.name??a.id}</span><small>{a.credits?a.credits+' '+(fr?'crédits':'credits'):a.moneyCents===0?(fr?'Cadeau de commandite':'Sponsor gift'):money(a.moneyCents)}</small></div>)}</details></>}
 <FinanceHistory key={'ai-finance-'+slot+'-'+selected.name} lang={lang} slot={slot} ai refreshKey={reload}/>
 <h4>{fr?'Contrats':'Contracts'}</h4>{!data.contracts.length&&<small>{fr?'Aucun contrat.':'No contracts yet.'}</small>}
 {data.contracts.map(c=><div key={c.contractId} className="coach-item"><div><strong>{brand(c.brand)}</strong><p>{c.active?(fr?'Actif':'Active'):(fr?'Expiré':'Expired')} · {fr?'Fin':'Ends'} {new Date(c.endsAt).toLocaleDateString(fr?'fr-CA':'en-CA')}</p><small>+{money(c.cashCents)}{c.giftId?' · '+(gearById(c.giftId)?.name??c.giftId):''}</small></div></div>)}
 <h4>{fr?'Offres individuelles':'Individual offers'}</h4>
 <div style={{display:'grid',gap:8,maxHeight:360,overflowY:'auto'}}>{data.offers.map(o=><article key={o.brand} className="coach-item"><div style={{flexBasis:'100%'}}><strong>{brand(o.brand)}</strong>{o.renewal?' · '+(fr?'Renouvellement':'Renewal'):''}<p>+{money(o.cashCents)} · {o.days} {fr?'jours':'days'}</p>{o.giftId&&<small>{fr?'Équipement':'Equipment'}: {gearById(o.giftId)?.name??o.giftId} · {money(o.giftValueCents)}</small>}</div>
 <button disabled={disabled||!o.eligible} onClick={()=>setConfirm(o)}>{o.eligible?(fr?'Examiner':'Review'):(fr?'Indisponible':'Unavailable')}</button>
 {confirm?.brand===o.brand&&<div style={{flexBasis:'100%'}}><p>{fr?'Confirmer ce contrat exclusif ?':'Confirm this exclusive contract?'}</p><button disabled={disabled} onClick={()=>void accept(o)}>{fr?'Signer':'Sign contract'}</button><button disabled={disabled} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></div>}</article>)}</div>
 </>}
 {notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button onClick={()=>void accept()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}
 {selected&&<LifestyleSponsorships key={'ai-lifestyle-'+slot+'-'+selected.name+'-'+selected.position} lang={lang} slot={slot} ai onChanged={()=>setReload(n=>n+1)}/>}
 {selected&&<button disabled={disabled} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>}</>}</section>;
}
