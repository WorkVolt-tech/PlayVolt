import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {FACILITY_MAX_LEVEL,type Facility} from '../shared/facilities';
import {validFacilities,facilityName,facilityEffectLine,type FacilityRow} from './facilitiesView';
type Intent={id:string;facility:Facility;from:number};
// Coach-only franchise facilities (P13). The server quotes every cost and checks the level
// the coach saw; a lost response is retried with the same request so it is never paid twice.
export function Facilities({lang,userId,onBalanceChanged}:{lang:'en'|'fr';userId:string;onBalanceChanged:()=>void}){
 const fr=lang==='fr',key='endzone.facility.intent.v1:'+userId;
 const [rows,setRows]=useState<FacilityRow[]>([]),[status,setStatus]=useState<'loading'|'ready'|'unavailable'|'error'>('loading');
 const [pending,setPending]=useState<Intent|null>(null),[confirm,setConfirm]=useState<Facility|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reload,setReload]=useState(0);
 const locked=useRef(false);
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 function remember(i:Intent|null){setPending(i);try{if(i)sessionStorage.setItem(key,JSON.stringify(i));else sessionStorage.removeItem(key);}catch{}}
 useEffect(()=>{let active=true;setStatus('loading');
  try{const i=JSON.parse(sessionStorage.getItem(key)??'null');if(i&&typeof i.id==='string'&&typeof i.facility==='string'&&Number.isInteger(i.from))setPending(i);}catch{}
  void(async()=>{const {data,error}=await db.rpc('endzone_facilities_snapshot');if(!active)return;
   if(error){setStatus(error.code==='PGRST202'||error.code==='42883'?'unavailable':'error');return;}
   if(!validFacilities(data)){setStatus('error');return;}setRows(data);setStatus('ready');})();
  return()=>{active=false;};},[userId,reload,key]);
 async function upgrade(intent:Intent){
  if(locked.current)return;locked.current=true;setBusy(true);setMessage('');setConfirm(null);remember(intent);
  try{
   const {data,error}=await db.rpc('endzone_upgrade_facility',{p_request:intent.id,p_facility:intent.facility,p_from:intent.from});
   if(error){
    if(error.code==='P0001'||error.code==='42501'){remember(null);setReload(n=>n+1);}
    setMessage(error.message==='INSUFFICIENT_OPERATING_BUDGET'?(fr?'Budget disponible insuffisant (réserves de contrats et salaires IA compris).':'Not enough available budget (contract reserves and AI payroll included).')
     :error.message==='STALE_FACILITY_LEVEL'?(fr?'Niveau déjà modifié ailleurs; données actualisées.':'Level changed elsewhere; refreshed.')
     :error.message==='ROSTER_LOCKED'?(fr?'Impossible pendant un match.':'Not available during a match.')
     :error.code==='P0001'||error.code==='42501'?(fr?'Amélioration refusée.':'Upgrade refused.'):(fr?'Non confirmé. Réessayez la même demande.':'Not confirmed. Retry the same request.'));
    return;
   }
   if(data!==intent.from+1)throw Error('INVALID_RECEIPT');
   remember(null);setMessage(fr?'Amélioration confirmée.':'Upgrade confirmed.');setReload(n=>n+1);onBalanceChanged();
  }catch{setMessage(fr?'Non confirmé. Réessayez la même demande.':'Not confirmed. Retry the same request.');}
  finally{locked.current=false;setBusy(false);}
 }
 return <details className="career-panel staff-management facilities"><summary><strong>{fr?'Installations':'Facilities'}</strong></summary>
  {status==='loading'?<p role="status">{fr?'Chargement…':'Loading…'}</p>:status!=='ready'?<p>{status==='unavailable'?(fr?'Disponible après activation de la base.':'Available after database activation.'):(fr?'Installations indisponibles.':'Facilities unavailable.')}</p>:<>
  <p><small>{fr?'Payées sur le budget d’exploitation • un niveau à la fois':'Paid from the operating budget • one level at a time'}</small></p>
  {rows.map(r=><section className="staff-card" key={r.facility}><h4>{facilityName(r.facility,lang)}</h4>
   <p>{fr?'Niveau':'Level'} {r.level}/{FACILITY_MAX_LEVEL}</p><progress max={FACILITY_MAX_LEVEL} value={r.level} aria-label={facilityName(r.facility,lang)}/>
   <small>{facilityEffectLine(rows,r.facility,lang)}</small>
   {r.nextCostCents===null?<p>{fr?'Niveau maximal':'Maximum level'}</p>:confirm===r.facility
    ?<p><button className="primary" disabled={busy} onClick={()=>void upgrade({id:crypto.randomUUID(),facility:r.facility,from:r.level})}>{fr?'Confirmer':'Confirm'} · {money(r.nextCostCents)}</button> <button disabled={busy} onClick={()=>setConfirm(null)}>{fr?'Annuler':'Cancel'}</button></p>
    :<button disabled={busy||!!pending} onClick={()=>setConfirm(r.facility)}>{fr?'Améliorer au niveau':'Upgrade to level'} {r.level+1} · {money(r.nextCostCents)}</button>}
  </section>)}
  {pending&&<button disabled={busy} onClick={()=>void upgrade(pending)}>{fr?'Réessayer la même demande':'Retry same request'} · {facilityName(pending.facility,lang)}</button>}
  <p role="status">{message}</p><small>{fr?'Centre médical, salle et vestiaire : appliqués aux matchs de carrière (niveaux figés au début du match). Stade : billetterie pour chaque match local de ligue. Terrains : XP d’entraînement des athlètes sous contrat. Académie : recrues IA plus fortes. Dépistage : agents libres IA moins chers.':'Medical centre, gym and locker room apply to career matches (levels are frozen when a match starts). Stadium: ticket income for each home league game. Training grounds: training XP for athletes under contract. Academy: stronger AI rookies. Scouting: cheaper AI free agents.'}</small>
  </>}</details>;
}
