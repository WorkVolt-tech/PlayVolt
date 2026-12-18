import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {describeNotice,validInbox,type Lang,type Notice} from './careerInboxCopy';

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
 return <section className="career-panel career-inbox" aria-label={fr?'Boîte de réception de carrière':'Career inbox'}>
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
     {items.map(n=>{const d=describeNotice(n,lang);return <li key={n.id} style={{padding:'10px 4px',borderBottom:'1px solid rgba(160,180,205,.24)',overflowWrap:'anywhere'}}><strong>{n.readAt===null?'● ':''}{d.title}</strong>{d.detail&&<p style={{margin:'4px 0'}}>{d.detail}</p>}<small>{date(n.createdAt)}</small>{n.readAt===null&&<div><button type="button" aria-label={(fr?'Marquer comme lu : ':'Mark read: ')+d.title} disabled={busy} onClick={()=>void mark(n.id)}>{fr?'Marquer comme lu':'Mark read'}</button></div>}</li>;})}
    </ul>
    {more&&<button type="button" disabled={busy||items.length===0} onClick={()=>void loadMore()}>{fr?'Charger plus':'Load more'}</button>}
   </>}
   {actionError&&<p role="alert">{fr?'Action non confirmée. Réessayez.':'Action not confirmed. Retry.'}</p>}
   {(state==='missing'||state==='error')&&<button type="button" onClick={()=>setReload(x=>x+1)}>{fr?'Réessayer':'Retry'}</button>}
  </>}
 </section>;
}
