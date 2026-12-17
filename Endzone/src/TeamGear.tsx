import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {AiTeamGear} from './AiTeamGear';
import {gearById,MANUFACTURERS} from '../shared/equipment';
type Item={gearId:string;valueCents:number};
type Candidate={contractId:string;name:string;position:string;level:number;items:Item[]};
type Offer={offerId:string;brand:string;athlete:string;team:string;gearId:string;valueCents:number;status:'pending'|'accepted'|'declined'|'expired'};
type Snapshot={brand:string|null;remainingOffers:number;candidates:Candidate[];offers:Offer[]};
type Intent={kind:'offer';args:{p_request:string;p_roster_contract:string;p_gear:string}}|{kind:'respond';args:{p_slot:number;p_offer:string;p_accept:boolean}};
const valid=(v:unknown):v is Snapshot=>!!v&&typeof v==='object'&&Array.isArray((v as Snapshot).candidates)&&Array.isArray((v as Snapshot).offers);
const gear=(id:string)=>gearById(id)?.name??id;
export function TeamGear({lang,slot=0}:{lang:'en'|'fr';slot?:number}){
 const fr=lang==='fr',team=slot===0;
 const [open,setOpen]=useState(false),[data,setData]=useState<Snapshot|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[reload,setReload]=useState(0),[notice,setNotice]=useState(''),[chosen,setChosen]=useState<Record<string,string>>({});
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 useEffect(()=>{if(!open)return;let alive=true;setLoading(true);void(async()=>{try{const r=await db.rpc('endzone_team_gear_snapshot',{p_slot:slot});if(alive)setData(!r.error&&valid(r.data)?r.data:null);}catch{if(alive)setData(null);}finally{if(alive)setLoading(false);}})();return()=>{alive=false;};},[open,slot,reload]);
 async function send(intent?:Intent){
  if(lock.current||(!pending.current&&!intent))return;
  const request=pending.current??intent!;pending.current=request;lock.current=true;setBusy(true);setNotice('');
  try{const r=request.kind==='offer'?await db.rpc('endzone_offer_team_gear',request.args):await db.rpc('endzone_respond_team_gear',request.args);
   if(r.error){if(['P0001','42501','42883','PGRST202'].includes(r.error.code)){pending.current=null;setNotice(r.error.message);setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   if(!valid(r.data)){setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setData(r.data);setNotice(fr?'Mise à jour confirmée.':'Update confirmed.');
   if(request.kind==='respond'&&request.args.p_accept)window.dispatchEvent(new CustomEvent('endzone-equipment-updated',{detail:slot}));
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}
  finally{lock.current=false;setBusy(false);}
 }
 const disabled=loading||busy||!!pending.current;
 return <section className="coach-allocation"><button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{fr?'Équipement de commandite':'Team sponsor equipment'}</button>{open&&<>
 <p>{fr?'Les cadeaux sont financés par le fabricant à l’acceptation, sous réserve du budget disponible. L’athlète choisit ensuite son équipement.':'Gifts are funded by the manufacturer at acceptance, subject to available sponsor budget. Athletes choose what to equip.'}</p>
 {loading?<p>{fr?'Chargement…':'Loading…'}</p>:!data?<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>:<>
 {team&&<><p>{data.brand?(MANUFACTURERS.find(m=>m.id===data.brand)?.name??data.brand)+' · '+data.remainingOffers+' '+(fr?'offres restantes':'offers remaining'):(fr?'Aucune commandite active.':'No active team sponsor.')}</p>
 {data.candidates.map(c=><article key={c.contractId} className="coach-item"><div><strong>{c.name}</strong> · {c.position} · Lv {c.level}<select disabled={disabled} value={chosen[c.contractId]??c.items[0]?.gearId??''} onChange={e=>setChosen(old=>({...old,[c.contractId]:e.target.value}))}>{c.items.map(i=><option key={i.gearId} value={i.gearId}>{gear(i.gearId)}</option>)}</select></div><button disabled={disabled||!c.items.length} onClick={()=>void send({kind:'offer',args:{p_request:crypto.randomUUID(),p_roster_contract:c.contractId,p_gear:chosen[c.contractId]??c.items[0].gearId}})}>{fr?'Offrir':'Offer gift'}</button></article>)}</>}
 <h4>{fr?'Offres':'Offers'}</h4>{!data.offers.length&&<p>{fr?'Aucune offre.':'No offers yet.'}</p>}
 {data.offers.map(o=><article key={o.offerId} className="coach-item"><div><strong>{gear(o.gearId)}</strong><small> · {team?o.athlete:o.team} · {MANUFACTURERS.find(m=>m.id===o.brand)?.name??o.brand}</small><p>{({pending:fr?'En attente':'Pending',accepted:fr?'Acceptée':'Accepted',declined:fr?'Refusée':'Declined',expired:fr?'Expirée':'Expired'})[o.status]}</p></div>{!team&&o.status==='pending'&&<div><button disabled={disabled} onClick={()=>void send({kind:'respond',args:{p_slot:slot,p_offer:o.offerId,p_accept:true}})}>{fr?'Accepter gratuitement':'Accept free gift'}</button><button disabled={disabled} onClick={()=>void send({kind:'respond',args:{p_slot:slot,p_offer:o.offerId,p_accept:false}})}>{fr?'Refuser':'Decline'}</button></div>}</article>)}
 </>}{notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button onClick={()=>void send()}>{fr?'Réessayer':'Retry same request'}</button>}
 {team&&<AiTeamGear lang={lang}/>}
 <button disabled={disabled} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button></>}</section>;
}
