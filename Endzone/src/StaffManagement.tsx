import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {STAFF_ROLES,staffOffer,type StaffRole} from '../shared/staff';
type Member={id:string;role:StaffRole;level:number;xp:number;potential:number;salaryCents:number;contractWeeks:number;expiresAt:string};
type Intent={id:string;role:StaffRole;weeks:number};
export function StaffManagement({lang,userId,balance,onBalanceChanged}:{lang:'en'|'fr';userId:string;balance:number;onBalanceChanged:()=>void}){
 const fr=lang==='fr',key='endzone.staff.intent.v1:'+userId;
 const [members,setMembers]=useState<Member[]>([]),[status,setStatus]=useState<'loading'|'ready'|'unavailable'|'error'>('loading'),[weeks,setWeeks]=useState(12),[pending,setPending]=useState<Intent|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reload,setReload]=useState(0);
 const locked=useRef(false),generation=useRef(0);
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 const label=(role:StaffRole)=>role==='medical'?(fr?'Personnel médical':'Medical staff'):(fr?'Préparateur physique':'Physical trainer');
 function remember(i:Intent|null){setPending(i);try{if(i)sessionStorage.setItem(key,JSON.stringify(i));else sessionStorage.removeItem(key);}catch{}}
 useEffect(()=>{let active=true;generation.current++;setStatus('loading');setMembers([]);setPending(null);
 try{const i=JSON.parse(sessionStorage.getItem(key)??'null');if(i&&typeof i.id==='string'&&STAFF_ROLES.includes(i.role)&&Number.isInteger(i.weeks)&&i.weeks>=1&&i.weeks<=52)setPending(i);}catch{}
 void(async()=>{try{const {data,error}=await db.rpc('endzone_staff_snapshot');if(!active)return;if(error){setStatus(error.code==='PGRST202'||error.code==='42883'?'unavailable':'error');return;}if(!Array.isArray(data))throw Error('INVALID_STAFF');setMembers(data);setStatus('ready');}catch{if(active)setStatus('error');}})();
 return()=>{active=false;generation.current++;};},[userId,reload,key]);
 async function hire(role:StaffRole){
 if(locked.current||status!=='ready')return;
 const intent=pending??{id:crypto.randomUUID(),role,weeks};if(!pending&&members.some(m=>m.role===role))return;
 locked.current=true;setBusy(true);setMessage('');remember(intent);const current=generation.current;
 try{const {data,error}=await db.rpc('endzone_hire_staff',{p_request:intent.id,p_role:intent.role,p_weeks:intent.weeks});
 if(current!==generation.current)return;
 if(error){if(['P0001','42501','PGRST202','23505'].includes(error.code))remember(null);setMessage(error.message==='INSUFFICIENT_OPERATING_BUDGET'?(fr?'Budget disponible insuffisant.':'Insufficient available operating budget.'):(fr?'Embauche non confirmée.':'Hiring not confirmed.'));return;}
 if(data!==intent.id)throw Error('INVALID_RECEIPT');
 remember(null);setMessage(fr?'Contrat confirmé.':'Contract confirmed.');setReload(n=>n+1);onBalanceChanged();
 }catch{if(current===generation.current)setMessage(fr?'Demande non confirmée. Réessayez la même demande.':'Request not confirmed. Retry the same request.');}
 finally{locked.current=false;if(current===generation.current)setBusy(false);}
 }
 return <details className="career-panel staff-management"><summary><strong>{fr?'Personnel et contrats':'Staff & contracts'}</strong></summary>
 {status==='loading'?<p role="status">{fr?'Chargement…':'Loading…'}</p>:status!=='ready'?<><p>{status==='unavailable'?(fr?'Disponible après activation de la base.':'Available after database activation.'):(fr?'Personnel indisponible.':'Staff unavailable.')}</p><button onClick={()=>setReload(n=>n+1)}>{fr?'Réessayer':'Retry'}</button></>:<>
 <p><small>{fr?'Contrats prépayés • hors plafond salarial des joueurs':'Prepaid contracts • outside player salary cap'}</small></p>
 <label>{fr?'Durée du contrat':'Contract duration'} <select disabled={busy||!!pending} value={weeks} onChange={e=>setWeeks(Number(e.target.value))}>{[4,12,26,52].map(n=><option key={n} value={n}>{n} {fr?'semaines':'weeks'}</option>)}</select></label>
 {STAFF_ROLES.map(role=>{const m=members.find(x=>x.role===role),offer=staffOffer(role,1,70,weeks);return <section className="staff-card" key={role}><h4>{label(role)}</h4><small>{role==='medical'?(fr?'Prévention des blessures et récupération':'Injury prevention and recovery'):(fr?'Endurance et gestion de la fatigue':'Stamina and fatigue management')}</small>
 {m?<><p>{fr?'Niveau':'Level'} {m.level}/20 · XP {m.xp} · {fr?'Potentiel':'Potential'} {m.potential}/100</p><progress max={18050} value={m.xp} aria-label="XP"/><p>{money(m.salaryCents)} / {fr?'semaine':'week'}</p><small>{fr?'Expiration':'Expires'}: {new Date(m.expiresAt).toLocaleDateString(fr?'fr-CA':'en-CA')}</small></>:<><p>{fr?'Salaire':'Salary'}: {money(offer.salaryCents)} / {fr?'semaine':'week'}</p><p>{fr?'Frais':'Hiring fee'}: {money(offer.hireCostCents)} · {fr?'Total':'Total'}: <strong>{money(offer.commitmentCents)}</strong></p><button disabled={busy||!!pending||balance<offer.commitmentCents} onClick={()=>{if(window.confirm((fr?'Confirmer le contrat prépayé : ':'Confirm prepaid contract: ')+money(offer.commitmentCents)))void hire(role);}}>{fr?'Embaucher':'Hire'}</button></>}
 </section>})}
 {pending&&<button disabled={busy} onClick={()=>void hire(pending.role)}>{fr?'Réessayer la même demande':'Retry same request'} · {label(pending.role)}</button>}
 <p role="status">{message}</p><small>{fr?'Les effets en match et les renouvellements seront activés séparément.':'Match effects and renewals will be enabled separately.'}</small>
 </>}</details>;
}
