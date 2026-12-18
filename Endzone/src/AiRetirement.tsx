import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
type Candidate={slot:number;identityId:string;name:string;position:string;age:number;rating:number;eligible:boolean;reason:string|null};
type Rookie={identityId:string;name:string;position:string;age:number;rating:number;salaryCents:number;revision:number};
type Legacy={identityId:string;name:string;position:string;retirementAge:number;retirementYear:number;rating:number;gamesPlayed:number;walletCents:number;credits:number;careerSalaryCents:number;assetsCount:number;replacement?:Rookie};
type Overview={revision:number;worldYear:number;candidates:Candidate[];retired:Legacy[]};
type Intent={p_slot:number;p_identity:string;p_revision:number;p_request:string};
type History={assets:{asset_kind:string;asset_id:string}[];salary:{amount_cents:number;paid_at:string}[];sportSponsors:{brand:string;cash_cents:number}[];lifestyleSponsors:{brand:string;cash_cents:number}[];matches:unknown[]};
export function AiRetirement({lang,revision,onChanged}:{lang:'en'|'fr';revision:number;onChanged:()=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[data,setData]=useState<Overview|null>(null),[status,setStatus]=useState('idle'),[reload,setReload]=useState(0),[selected,setSelected]=useState<Candidate|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[detail,setDetail]=useState<{id:string;history:History}|null>(null);
 const pending=useRef<Intent|null>(null),lock=useRef(false);
 const money=(c:number)=>new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(c/100);
 const reasons:Record<string,string>={RENEWAL_ACTIVE:fr?'Renouvellement signé; salaire à verser.':'Signed renewal; salary still due.',CONTINUES_PLAYING:fr?'Souhaite continuer cette année.':'Wants to keep playing this year.',ACTIVE_SPONSOR:fr?'Commandite active.':'Active sponsorship.',SEASON_IN_PROGRESS:fr?'Fin de saison requise.':'Season rollover required.',ROSTER_LOCKED:fr?'Effectif verrouillé.':'Roster locked.',SALARY_CAP:fr?'Plafond salarial insuffisant.':'Salary cap exceeded.',INSUFFICIENT_RESERVED_CASH:fr?'Réserves financières insuffisantes.':'Insufficient reserved cash.',STALE_ROSTER:fr?'Effectif modifié. Actualisez.':'Roster changed. Refresh.',STALE_AI_IDENTITY:fr?'Identité modifiée. Actualisez.':'Player identity changed. Refresh.'};
 useEffect(()=>{if(!open)return;let live=true;setStatus('loading');setSelected(null);void(async()=>{try{
 const {data,error}=await db.rpc('endzone_ai_retirement_overview');if(!live)return;
 if(error){setStatus(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
 if(!data||!Array.isArray(data.candidates)||!Array.isArray(data.retired)||!Number.isSafeInteger(data.revision)){setStatus('error');return;}
 setData(data);setStatus('ready');
 }catch{if(live)setStatus('error');}})();return()=>{live=false;};},[open,revision,reload]);
 async function replace(c?:Candidate){
  if(lock.current||(!pending.current&&(!c?.eligible||!data||status!=='ready')))return;
  const intent=pending.current??{p_slot:c!.slot,p_identity:c!.identityId,p_revision:data!.revision,p_request:crypto.randomUUID()};
  pending.current=intent;lock.current=true;setBusy(true);setNotice('');
  try{
   const {data,error}=await db.rpc('endzone_replace_retired_ai',intent);
   if(error){if(['P0001','42501','PGRST202','42883','23514'].includes(error.code)){pending.current=null;setSelected(null);setNotice(reasons[error.message]??(fr?'Remplacement refusé. Actualisation.':'Replacement rejected. Refreshing.'));setReload(n=>n+1);}else setNotice(fr?'Résultat non confirmé. Réessayez.':'Result unconfirmed. Retry.');return;}
   if(!data?.replacement?.name){setNotice(fr?'Résultat non confirmé. Réessayez.':'Result unconfirmed. Retry.');return;}
   const rookie=data.replacement as Rookie;pending.current=null;setSelected(null);setNotice((fr?'Nouvelle recrue : ':'New rookie: ')+rookie.name+' · '+rookie.age+' · '+rookie.rating+' · '+money(rookie.salaryCents));setReload(n=>n+1);onChanged();
  }catch{setNotice(fr?'Connexion interrompue. Réessayez.':'Connection interrupted. Retry.');}
  finally{setBusy(false);lock.current=false;}
 }
 async function showHistory(id:string){
  if(detail?.id===id){setDetail(null);return;}
  try{const {data,error}=await db.rpc('endzone_ai_retired_legacy',{p_identity:id});if(error||!data?.history)throw Error('history');setDetail({id,history:data.history});}
  catch{setNotice(fr?'Historique indisponible.':'Legacy history unavailable.');}
 }
 const disabled=busy||!!pending.current;
 return <section className="coach-allocation"><button type="button" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}>{fr?'Retraites et relève IA':'AI retirement & rookies'}</button>{open&&<>
 <small>{fr?'Les vétérans décident chaque année dès 38 ans. Aucun départ forcé à 40 ans. Confirmez la relève hors saison.':'Veterans decide each year from age 38. No forced retirement at 40. Confirm replacements in the off-season.'}</small>
 {status==='loading'&&<p role="status">{fr?'Chargement…':'Loading…'}</p>}
 {status==='missing'&&<p>{fr?'Activation de la base requise.':'Database activation required.'}</p>}
 {status==='error'&&<p role="alert">{fr?'Retraites indisponibles.':'Retirement status unavailable.'}</p>}
 {status==='ready'&&data&&<><p>{fr?'Année mondiale':'World year'} {data.worldYear}</p>{!data.candidates.length&&<p>{fr?'Aucun vétéran admissible actuellement.':'No age-eligible veterans currently.'}</p>}
 {data.candidates.map(c=><div className="coach-item" key={c.identityId}><div><strong>{c.name} · {c.position}</strong><p>{c.age} {fr?'ans':'years old'} · {fr?'Note':'Rating'} {c.rating}</p><small>{c.eligible?(fr?'Prêt à prendre sa retraite.':'Ready to retire.'):(reasons[c.reason??'']??(fr?'Indisponible.':'Unavailable.'))}</small></div>
 {c.eligible&&<button disabled={disabled} onClick={()=>setSelected(c)}>{fr?'Examiner':'Review'}</button>}
 {selected?.identityId===c.identityId&&<div style={{flexBasis:'100%'}}><p>{fr?'Confirmer la retraite définitive et une nouvelle recrue au même poste ? Les biens et les statistiques restent dans les archives.':'Confirm permanent retirement and a fresh rookie at the same position? Assets and statistics stay in the archive.'}</p><button type="button" disabled={disabled} onClick={()=>void replace(c)}>{fr?'Confirmer la relève':'Confirm replacement'}</button><button type="button" disabled={disabled} onClick={()=>setSelected(null)}>{fr?'Annuler':'Cancel'}</button></div>}</div>)}
 <h4>{fr?'Vétérans retraités':'Retired veterans'}</h4>
 {data.retired.map(r=><div className="coach-item" key={r.identityId}><div><strong>{r.name} · {r.position}</strong><p>{fr?'Retraite à':'Retired at'} {r.retirementAge} · {r.gamesPlayed} {fr?'matchs':'games'} · {fr?'Note finale':'Final rating'} {r.rating}</p><small>{fr?'Salaire de carrière':'Career salary'}: {money(r.careerSalaryCents)} · {fr?'Biens':'Assets'}: {r.assetsCount} · {fr?'Portefeuille':'Wallet'}: {money(r.walletCents)} · {r.credits} {fr?'crédits':'credits'}</small>{r.replacement&&<p>{fr?'Relève':'Replacement'}: {r.replacement.name} · {r.replacement.age} {fr?'ans':'years old'}</p>}</div>
 <button type="button" onClick={()=>void showHistory(r.identityId)}>{detail?.id===r.identityId?(fr?'Masquer':'Hide'):(fr?'Historique':'History')}</button>
 {detail?.id===r.identityId&&<div style={{flexBasis:'100%'}}><p>{fr?'Relevés de salaire':'Salary receipts'}: {detail.history.salary.length} · {fr?'Contrats de commandite':'Sponsor contracts'}: {detail.history.sportSponsors.length+detail.history.lifestyleSponsors.length} · {fr?'Matchs avec identité vérifiée':'Identity-linked games'}: {detail.history.matches.length}</p>{detail.history.assets.map(a=><small style={{display:'block'}} key={a.asset_kind+':'+a.asset_id}>{a.asset_id}</small>)}</div>}</div>)}</>}
 {notice&&<p role="status">{notice}</p>}{pending.current&&!busy&&<button type="button" onClick={()=>void replace()}>{fr?'Réessayer la même demande':'Retry same request'}</button>}
 <button type="button" disabled={disabled} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>
 </>}</section>;
}
