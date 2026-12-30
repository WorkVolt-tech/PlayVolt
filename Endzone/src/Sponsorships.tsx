import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {missing,sponsorFocus,winsLine} from './sponsorView';
import {MANUFACTURERS,gearById} from '../shared/equipment';
type Offer={renewal?:boolean;objectiveTarget?:number;objectiveBonusCents?:number;brand:string;days:number;cashCents:number;minLevel:number;minMatches:number;minReputation:number;minWins:number;giftId:string|null;giftValueCents:number;eligible:boolean};
type Contract={reserveReleased?:boolean;objectiveTarget?:number;objectiveProgress?:number;objectiveBonusCents?:number;objectivePaid?:boolean;contractId:string;brand:string;cashCents:number;giftId:string|null;startsAt:string;endsAt:string;active:boolean};
type Snapshot={offers:Offer[];contracts:Contract[];level:number|null;matches:number;reputation:number|null;wins:number|null;coachWins?:number|null;cpuWins?:number|null};
type Intent={p_slot:number;p_request:string;p_brand:string;p_cash:number;p_gift:string|null};
const name=(brand:string)=>MANUFACTURERS.find(m=>m.id===brand)?.name??brand;
const valid=(d:unknown):d is Snapshot=>!!d&&typeof d==='object'&&Array.isArray((d as Snapshot).offers)&&Array.isArray((d as Snapshot).contracts);
export function Sponsorships({lang,slot=0,onChanged}:{lang:'en'|'fr';slot?:number;onChanged?:()=>void}){
 const fr=lang==='fr',team=slot===0;
 const [open,setOpen]=useState(false),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[status,setStatus]=useState('loading'),[reload,setReload]=useState(0),[confirm,setConfirm]=useState<Offer|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const pending=useRef<Intent|null>(null),locked=useRef(false);
 const objectiveLabel=team?(fr?'Victoires pendant le contrat':'Wins during the contract'):(fr?'Matchs de carrière sans faute personnelle':'Clean career matches');
 const money=(n:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{maximumFractionDigits:2}).format(n/100);
 useEffect(()=>{if(!open)return;let alive=true;setStatus('loading');void(async()=>{try{const {data,error}=await db.rpc('endzone_refresh_sponsors',{p_slot:slot});if(!alive)return;if(error||!valid(data)){setSnapshot(null);setStatus('unavailable');return;}setSnapshot(data);setStatus('ready');if(data.contracts.some((c:Contract)=>c.objectivePaid))onChanged?.();}catch{if(alive){setSnapshot(null);setStatus('unavailable');}}})();return()=>{alive=false;};},[open,slot,reload]);
 async function accept(o?:Offer){
  if(locked.current||status!=='ready'||(!pending.current&&!o))return;
  const intent=pending.current??{p_slot:slot,p_request:crypto.randomUUID(),p_brand:o!.brand,p_cash:o!.cashCents,p_gift:o!.giftId};
  pending.current=intent;locked.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc('endzone_accept_sponsor',intent);
   if(error){if(['P0001','42501','42883','PGRST202'].includes(error.code)){pending.current=null;setConfirm(null);setNotice(error.message);setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   if(!valid(data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setConfirm(null);setSnapshot(data);setNotice(fr?'Contrat signé.':'Contract signed.');onChanged?.();
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}
  finally{locked.current=false;setBusy(false);}
 }
 return <section className="coach-allocation"><button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{fr?'Commandites':'Sponsorships'}</button>{open&&<>
 <p>{fr?'Contrats virtuels de fabricants · un contrat actif par '+(team?'équipe':'athlète')+'.':'Virtual manufacturer contracts · one active contract per '+(team?'team':'athlete')+'.'}</p>
 {status!=='ready'||!snapshot?<small>{status==='loading'?(fr?'Chargement…':'Loading…'):(fr?'Activation de la base requise.':'Database activation required.')}</small>:<>
 {team?<p>{fr?'Réputation':'Reputation'}: {snapshot.reputation} · {fr?'Victoires':'Wins'}: {winsLine(snapshot,lang)}</p>:<p>{fr?'Niveau':'Level'}: {snapshot.level} · {fr?'Matchs admissibles':'Qualifying matches'}: {snapshot.matches}</p>}
 <small>{fr?'Après expiration, vous pouvez signer un nouveau contrat. Les cadeaux et primes déjà acquis restent à vous.':'After expiration, you may sign a new term. Earned rewards and equipment remain yours.'}</small>
 <h4>{fr?'Contrats':'Contracts'}</h4>
 {snapshot.contracts.length===0&&<p>{fr?'Aucun contrat signé.':'No signed contracts.'}</p>}
 {snapshot.contracts.map(c=><div key={c.contractId} className="coach-item"><span><strong>{name(c.brand)}</strong> · {c.active?(fr?'Actif':'Active'):(fr?'Expiré':'Expired')}<small> · {new Date(c.endsAt).toLocaleDateString(fr?'fr-CA':'en-CA')}</small>{c.giftId&&<small> · {gearById(c.giftId)?.name??c.giftId}</small>}{sponsorFocus(c.brand,lang)&&<small className="sponsor-focus">{sponsorFocus(c.brand,lang)}</small>}</span><strong>+{money(c.cashCents)}</strong>{!!c.objectiveTarget&&<div style={{flexBasis:'100%'}}><small>{objectiveLabel}: {c.objectiveProgress??0}/{c.objectiveTarget} · {fr?'Prime':'Bonus'} +{money(c.objectiveBonusCents??0)} · {c.objectivePaid?(fr?'Versée':'Paid'):(c.objectiveProgress??0)>=c.objectiveTarget?(fr?'Acquise, paiement en attente':'Earned, payment pending'):c.active?(fr?'En cours':'In progress'):(fr?'Expirée':'Expired')}</small><progress style={{width:'100%'}} value={c.objectiveProgress??0} max={c.objectiveTarget}/></div>}</div>)}
 <small>{team?(fr?'Les victoires contre l’ordinateur et contre d’autres entraîneurs comptent. Pour l’objectif, le match doit commencer et finir pendant le contrat. Chaque victoire augmente aussi votre réputation.':'Wins against computer teams and other coaches both count. For the goal, the match must start and finish during the contract. Every win also raises your reputation.'):fr?'Les objectifs individuels exigent au moins un jeu, aucune faute personnelle ou délibérée et aucune expulsion. Seuls les matchs entre entraîneurs terminés pendant le contrat comptent.':'Athlete objectives require at least one play, no personal or deliberate fouls, and no ejection. Only matches between two coaches, started and completed during the term, count.'}</small>
 <h4>{fr?'Offres des fabricants':'Manufacturer offers'}</h4>
 {team&&<small>{fr?'Pendant le contrat, vous pouvez prêter l’équipement du commanditaire à vos joueurs IA. Ils en ont le bonus en match.':'During the contract you can lend the sponsor’s gear to your computer players. They get its bonus in matches.'}</small>}
 <div style={{display:'grid',gap:8,maxHeight:420,overflowY:'auto'}}>{snapshot.offers.map(o=><article key={o.brand} style={{border:'1px solid #475569',borderRadius:8,padding:10,display:'grid',gap:4}}>
 <strong>{name(o.brand)}{o.renewal?' · '+(fr?'Renouvellement':'Renewal'):''}</strong>{sponsorFocus(o.brand,lang)&&<small className="sponsor-focus">{sponsorFocus(o.brand,lang)}</small>}<span>+{money(o.cashCents)} {fr?'argent virtuel':'virtual money'} · {o.days} {fr?'jours':'days'}</span>
 {!!o.objectiveTarget&&<small>{objectiveLabel}: {o.objectiveTarget} · {fr?'Prime':'Bonus'} +{money(o.objectiveBonusCents??0)} {fr?'à l’objectif atteint':'on completion'}</small>}
 {o.giftId&&<span>{fr?'Cadeau permanent':'Permanent gift'}: {gearById(o.giftId)?.name??o.giftId}</span>}
 <small>{team?(fr?'Réputation / victoires requises':'Required reputation / wins')+': '+o.minReputation+' / '+o.minWins:(fr?'Niveau / matchs admissibles requis':'Required level / qualifying matches')+': '+o.minLevel+' / '+o.minMatches}</small>
 {team&&!o.eligible&&missing(o,snapshot,snapshot.contracts.some(c=>c.active),lang)&&<small className="sponsor-missing">{missing(o,snapshot,snapshot.contracts.some(c=>c.active),lang)}</small>}
 <button disabled={!o.eligible||busy||!!pending.current} onClick={()=>setConfirm(o)}>{o.eligible?(o.renewal?(fr?'Renouveler':'Renew'):(fr?'Examiner l’offre':'Review offer')):(fr?'Indisponible':'Unavailable')}</button>
 {confirm?.brand===o.brand&&<><p>{fr?'Accepter ce contrat exclusif ? Les cadeaux restent votre propriété après expiration.':'Accept this exclusive contract? Gifts remain yours after expiration.'}</p><button disabled={busy||!!pending.current} onClick={()=>void accept(o)}>{o.renewal?(fr?'Confirmer le renouvellement':'Confirm renewal'):(fr?'Signer':'Sign contract')}</button><button disabled={busy||!!pending.current} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></>}
 </article>)}</div></>}
 {notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button onClick={()=>void accept()}>{fr?'Réessayer':'Retry same request'}</button>}
 <button disabled={busy||!!pending.current} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>
 </>}</section>;
}
