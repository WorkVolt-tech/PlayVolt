import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {gearById,MANUFACTURERS} from '../shared/equipment';
type Item={gearId:string;valueCents:number};
type Snapshot={brand:string|null;remainingIssues:number;locked:boolean;candidates:{slot:number;name:string;position:string;rating:number;items:Item[]}[];issues:{requestId:string;slot:number;gearId:string;valueCents:number;active:boolean}[]};
type Request={p_request:string;p_slot:number;p_gear:string};
const valid=(v:unknown):v is Snapshot=>!!v&&typeof v==='object'&&Array.isArray((v as Snapshot).candidates)&&Array.isArray((v as Snapshot).issues);
export function AiTeamGear({lang}:{lang:'en'|'fr'}){
 const fr=lang==='fr';
 const [data,setData]=useState<Snapshot|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[reload,setReload]=useState(0),[notice,setNotice]=useState(''),[selected,setSelected]=useState<Record<number,string>>({});
 const pending=useRef<Request|null>(null),lock=useRef(false);
 useEffect(()=>{let alive=true;setLoading(true);void(async()=>{try{const r=await db.rpc('endzone_ai_gear_snapshot');if(alive)setData(!r.error&&valid(r.data)?r.data:null);}catch{if(alive)setData(null);}finally{if(alive)setLoading(false);}})();return()=>{alive=false;};},[reload]);
 async function issue(request?:Request){
  if(lock.current||(!pending.current&&!request))return;
  const args=pending.current??request!;pending.current=args;lock.current=true;setBusy(true);setNotice('');
  try{const r=await db.rpc('endzone_issue_ai_gear',args);
   if(r.error){if(['P0001','42501','42883','PGRST202'].includes(r.error.code)){pending.current=null;setNotice(r.error.message);setReload(n=>n+1);}else setNotice(fr?'Demande non confirmée. Réessayez.':'Request unconfirmed. Retry.');return;}
   pending.current=null;setNotice(fr?'Équipement attribué.':'Equipment issued.');setReload(n=>n+1);
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}finally{lock.current=false;setBusy(false);}
 }
 const disabled=loading||busy||!!pending.current||!!data?.locked;
 return <section className="coach-allocation"><h4>{fr?'Équipement des joueurs IA':'AI player equipment'}</h4><p>{fr?'Prêt de l’équipe pour la durée de la commandite. Ne modifie pas les équipements des joueurs humains.':'Team-owned loans for the sponsor term. Human player equipment is unchanged.'}</p>
 {loading?<p>{fr?'Chargement…':'Loading…'}</p>:!data?<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>:<>
 <p>{data.brand?(MANUFACTURERS.find(m=>m.id===data.brand)?.name??data.brand)+' · '+data.remainingIssues+' '+(fr?'attributions restantes':'issues remaining'):(fr?'Aucune commandite active.':'No active team sponsor.')}</p>
 {data.locked&&<p>{fr?'Effectif verrouillé pour un match.':'Roster locked for a match.'}</p>}
 {data.candidates.map(p=><article key={p.slot} className="coach-item"><div><strong>{p.name}</strong> · {p.position} · {p.rating}<select disabled={disabled} value={p.items.some(i=>i.gearId===selected[p.slot])?selected[p.slot]:p.items[0]?.gearId??''} onChange={e=>setSelected(old=>({...old,[p.slot]:e.target.value}))}>{p.items.map(i=><option key={i.gearId} value={i.gearId}>{gearById(i.gearId)?.name??i.gearId} · ${(i.valueCents/100).toFixed(2)}</option>)}</select></div><button disabled={disabled||!p.items.length} onClick={()=>void issue({p_request:crypto.randomUUID(),p_slot:p.slot,p_gear:p.items.some(i=>i.gearId===selected[p.slot])?selected[p.slot]:p.items[0].gearId})}>{fr?'Attribuer':'Issue gear'}</button></article>)}
 <h4>{fr?'Historique IA':'AI issue history'}</h4>{!data.issues.length&&<p>{fr?'Aucune attribution.':'No issues yet.'}</p>}{data.issues.map(i=><article className="coach-item" key={i.requestId}><strong>{gearById(i.gearId)?.name??i.gearId}</strong><small> · #{i.slot} · {i.active?(fr?'Commandite active':'Active sponsor'):(fr?'Terminée':'Ended')}</small></article>)}
 </>}{notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button onClick={()=>void issue()}>{fr?'Réessayer':'Retry same request'}</button>}<button disabled={loading||busy||!!pending.current} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button></section>;
}
