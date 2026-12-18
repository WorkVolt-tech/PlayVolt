import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';

type Notice={id:string;kind:string;payload:Record<string,unknown>;createdAt:string;readAt:string|null};
type Inbox={items:Notice[];unreadCount:number;hasMore:boolean};
type Lang='en'|'fr';

function describe(n:Notice,lang:Lang):{title:string;detail:string}{
 const fr=lang==='fr',p=n.payload;
 const name=String(p.name??(fr?'Joueur':'Player'));
 const money=(v:unknown)=>typeof v==='number'?new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v/100):'—';
 const statusLabels:Record<string,string>={pending:fr?'En attente':'Pending',agreed:fr?'Accord':'Agreed',accepted:fr?'Acceptée':'Accepted',rejected:fr?'Refusée':'Rejected',withdrawn:fr?'Retirée':'Withdrawn',expired:fr?'Expirée':'Expired',activated:fr?'Activée':'Activated',lapsed:fr?'Non activée':'Lapsed',closed:fr?'Terminée':'Closed',countered:fr?'Contre-offre':'Countered'};
 const status=statusLabels[String(p.status)]??(fr?'Mise à jour':'Updated');
 const salary=money(p.salaryCents),seasons=typeof p.seasons==='number'?' · '+p.seasons+' '+(fr?'saison(s)':'season(s)'):'';
 const terms=name+' · '+salary+seasons;
 const matchup=String(p.team??'')+' vs '+String(p.opponent??'');
 switch(n.kind){
  case 'application':return {title:fr?'Nouvelle candidature':'New team application',detail:terms};
  case 'application_status':return {title:fr?'Candidature mise à jour':'Application updated',detail:name+' · '+status};
  case 'contract_offer':return {title:fr?'Nouvelle offre de contrat':'New contract offer',detail:terms};
  case 'offer_status':return {title:fr?'Offre de contrat mise à jour':'Contract offer updated',detail:terms+' · '+status};
  case 'contract_signed':return {title:fr?'Contrat signé':'Contract signed',detail:terms};
  case 'contract_closed':return {title:fr?'Contrat terminé':'Contract closed',detail:name};
  case 'salary_paid':return {title:p.installment===0?(fr?'Prime de signature versée':'Signing bonus paid'):(fr?'Salaire versé':'Salary paid'),detail:name+' · '+money(p.amountCents)};
  case 'release_paid':return {title:fr?'Indemnité de libération versée':'Release payment settled',detail:name+' · '+money(p.amountCents)};
  case 'match_invitation':return {title:fr?'Invitation à un match':'Match invitation',detail:matchup};
  case 'invitation_status':return {title:fr?'Invitation mise à jour':'Match invitation updated',detail:matchup+' · '+status};
  case 'match_result':return {title:p.noContest?(fr?'Match sans résultat officiel':'Match — no contest'):(fr?'Résultat du match':'Match result'),detail:String(p.myScore??'—')+' – '+String(p.opponentScore??'—')+' · '+String(p.opponent??'')};
  case 'athlete_match':return {title:fr?'Rapport de participation':'Match participation',detail:name+' · '+String(p.plays??0)+' '+(fr?'jeux':'plays')+' · +'+String(p.xp??0)+' XP'+(p.injury?(fr?' · Blessure à vérifier':' · Check injury status'):'')};
  case 'renewal_offer':return {title:fr?'Offre de renouvellement':'Renewal offer',detail:terms};
  case 'renewal_status':return {title:fr?'Renouvellement mis à jour':'Renewal updated',detail:terms+' · '+status};
  case 'trade_completed':return {title:fr?'Transfert réalisé':'Trade completed',detail:name+' · '+String(p.team??'')+' → '+String(p.opponent??'')};
  case 'ai_payroll':return {title:fr?'Salaires IA versés':'AI payroll settled',detail:money(p.amountCents)};
  case 'ai_renewal':return {title:fr?'Renouvellement IA':'AI renewal',detail:terms+' · '+status};
  case 'ai_offer':return {title:fr?'Contre-offre d’un agent libre IA':'AI free-agent counteroffer',detail:name+' · '+money(p.askingCents)};
  case 'ai_signed':return {title:fr?'Agent libre IA signé':'AI free agent signed',detail:terms};
  case 'athlete_retired':return {title:fr?'Carrière terminée':'Athlete retired',detail:name};
  case 'ai_retired':return {title:fr?'Retraite d’un joueur IA':'AI player retired',detail:name};
  default:return {title:fr?'Événement de carrière':'Career event',detail:''};
 }
}
function validInbox(data:unknown):data is Inbox{
 if(!data||typeof data!=='object')return false;
 const d=data as Inbox;
 return Array.isArray(d.items)&&Number.isSafeInteger(d.unreadCount)&&d.unreadCount>=0&&typeof d.hasMore==='boolean'&&d.items.every(n=>n&&typeof n.id==='string'&&typeof n.kind==='string'&&n.payload&&typeof n.payload==='object'&&typeof n.createdAt==='string'&&(n.readAt===null||typeof n.readAt==='string'));
}
export function CareerInbox({lang}:{lang:Lang}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[unreadOnly,setUnreadOnly]=useState(false),[items,setItems]=useState<Notice[]>([]),[count,setCount]=useState<number|null>(null),[more,setMore]=useState(false),[state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[busy,setBusy]=useState(false),[actionError,setActionError]=useState(false),[reload,setReload]=useState(0);
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let live=true,fetching=false;
  async function refresh(){
   if(fetching||lock.current)return;fetching=true;
   try{
    const {data,error}=await db.rpc('endzone_career_inbox',{p_before:null,p_unread_only:open&&unreadOnly});
    if(!live)return;
    if(error){setState(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
    if(!validInbox(data)){setState('error');return;}
    setCount(data.unreadCount);setItems(data.items);setMore(data.hasMore);setState('ready');
   }catch{if(live)setState('error');}finally{fetching=false;}
  }
  setState('loading');setActionError(false);void refresh();
  const poll=()=>{if(!open&&document.visibilityState==='visible')void refresh();};
  const timer=window.setInterval(poll,45000);window.addEventListener('focus',poll);
  return()=>{live=false;window.clearInterval(timer);window.removeEventListener('focus',poll);};
 },[open,unreadOnly,reload]);
 async function loadMore(){
  if(lock.current||!more||!items.length)return;
  lock.current=true;setBusy(true);setActionError(false);
  try{
   const {data,error}=await db.rpc('endzone_career_inbox',{p_before:items[items.length-1].id,p_unread_only:unreadOnly});
   if(error||!validInbox(data))throw Error('inbox');
   if(!alive.current)return;setItems(prev=>[...prev,...data.items.filter(n=>!prev.some(x=>x.id===n.id))]);setCount(data.unreadCount);setMore(data.hasMore);
  }catch{if(alive.current)setActionError(true);}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function mark(id:string|null){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError(false);
  try{
   const {data,error}=await db.rpc('endzone_mark_career_notifications_read',{p_id:id,p_all:id===null});
   if(error||!Number.isSafeInteger(Number(data))||Number(data)<0||data===null)throw Error('read');
   if(!alive.current)return;
   setCount(Number(data));setItems(prev=>prev.flatMap(n=>id!==null&&n.id!==id?[n]:unreadOnly?[]:[{...n,readAt:n.readAt??new Date().toISOString()}]));
   if(id===null&&unreadOnly){setMore(false);}
   else if(unreadOnly&&items.length===1&&more)setReload(x=>x+1);
  }catch{if(alive.current)setActionError(true);}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const date=(s:string)=>new Date(s).toLocaleString(fr?'fr-CA':'en-CA',{dateStyle:'medium',timeStyle:'short'});
 return <section className="career-panel" aria-label={fr?'Boîte de réception de carrière':'Career inbox'}>
  <button type="button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(x=>!x)}>{fr?'Boîte de réception':'Career inbox'}{count!==null?' ('+count+' '+(fr?'non lus':'unread')+')':''}</button>
  {open&&<>
   {state==='loading'&&<p role="status">{fr?'Chargement…':'Loading inbox…'}</p>}
   {state==='missing'&&<p>{fr?'Activation de la base requise.':'Inbox requires database activation.'}</p>}
   {state==='error'&&<p role="alert">{fr?'Boîte indisponible.':'Inbox unavailable.'}</p>}
   {state==='ready'&&<>
    <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',marginTop:8}}>
     <button type="button" aria-pressed={!unreadOnly} disabled={busy} onClick={()=>setUnreadOnly(false)}>{fr?'Tous':'All'}</button>
     <button type="button" aria-pressed={unreadOnly} disabled={busy} onClick={()=>setUnreadOnly(true)}>{fr?'Non lus':'Unread'}</button>
     <button type="button" disabled={busy||!count} onClick={()=>void mark(null)}>{fr?'Tout marquer comme lu':'Mark all read'}</button>
     <button type="button" disabled={busy} onClick={()=>setReload(x=>x+1)}>{fr?'Actualiser':'Refresh'}</button>
    </div>
    {items.length===0&&<p>{unreadOnly?(fr?'Aucun message non lu.':'No unread notifications.'):(fr?'Aucune notification.':'No notifications yet.')}</p>}
    <ul style={{listStyle:'none',padding:0,margin:'8px 0',maxHeight:'min(52vh,440px)',overflowY:'auto',scrollbarGutter:'stable'}}>
     {items.map(n=>{const d=describe(n,lang);return <li key={n.id} style={{padding:'10px 4px',borderBottom:'1px solid rgba(160,180,205,.24)',overflowWrap:'anywhere'}}><strong>{n.readAt===null?'● ':''}{d.title}</strong>{d.detail&&<p style={{margin:'4px 0'}}>{d.detail}</p>}<small>{date(n.createdAt)}</small>{n.readAt===null&&<div><button type="button" aria-label={(fr?'Marquer comme lu : ':'Mark read: ')+d.title} disabled={busy} onClick={()=>void mark(n.id)}>{fr?'Marquer comme lu':'Mark read'}</button></div>}</li>;})}
    </ul>
    {more&&<button type="button" disabled={busy||items.length===0} onClick={()=>void loadMore()}>{fr?'Charger plus':'Load more'}</button>}
   </>}
   {actionError&&<p role="alert">{fr?'Action non confirmée. Réessayez.':'Action not confirmed. Retry.'}</p>}
   {(state==='missing'||state==='error')&&<button type="button" onClick={()=>setReload(x=>x+1)}>{fr?'Réessayer':'Retry'}</button>}
  </>}
 </section>;
}
