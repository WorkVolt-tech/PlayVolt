import {DisciplineDiscussion} from './DisciplineDiscussion';
import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {API,roomRequest,RoomError} from './roomApi';
import type {RegisteredMatchController,AthleteResponse} from '../server/registeredMatchController';

type MatchEntry={matchId:string;status:'locked'|'settled';capturedAt:string};
type Notice=Awaited<ReturnType<RegisteredMatchController['athleteInbox']>>['notices'][number];
type Item=Notice&{matchId:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const labels={en:{'calm-down':'Calm down',encourage:'Encouragement',warn:'Warning',reprimand:'Reprimand',bench:'Benched',reinstate:'Reinstated','next-play':'Next play','three-plays':'Three plays',quarter:'Rest of quarter',manual:'Until reinstated',acknowledge:'Acknowledge','accept-feedback':'Accept feedback','request-discussion':'Request private discussion'},fr:{'calm-down':'Retour au calme',encourage:'Encouragement',warn:'Avertissement',reprimand:'Réprimande',bench:'Mise au banc',reinstate:'Réintégration','next-play':'Prochain jeu','three-plays':'Trois jeux',quarter:'Fin du quart',manual:'Jusqu’à réintégration',acknowledge:'Prendre connaissance','accept-feedback':'Accepter les commentaires','request-discussion':'Demander une discussion privée'}} as const;
export function AthleteDiscipline({lang,slot,userId}:{lang:'en'|'fr';slot:number;userId:string}){
 const fr=lang==='fr',t=labels[lang];
 const [items,setItems]=useState<Item[]>([]),[open,setOpen]=useState(false),[status,setStatus]=useState<'loading'|'ready'|'partial'|'unavailable'>('loading'),[busy,setBusy]=useState(false),[error,setError]=useState(false),[reload,setReload]=useState(0);
 const abortRef=useRef<AbortController|null>(null),inFlight=useRef(false);
 const pending=useRef<{matchId:string;noticeId:string;response:AthleteResponse}|null>(null);
 async function token(){const {data,error}=await db.auth.getSession();if(error||data.session?.user.id!==userId)throw Error('ACCOUNT_REQUIRED');return data.session.access_token;}
 useEffect(()=>{
  const abort=new AbortController();abortRef.current=abort;
  let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   if(abort.signal.aborted)return;
   if(inFlight.current){timer=setTimeout(poll,2000);return;}
   inFlight.current=true;
   try{
    if(!API)throw Error('CAREER_DISABLED');
    const access=await token();
    const {data,error}=await db.rpc('endzone_athlete_discipline_matches',{p_slot:slot});
    if(error||!Array.isArray(data))throw Error('DISCOVERY_UNAVAILABLE');
    const matches=(data as MatchEntry[]).filter(m=>uuid.test(m.matchId)).slice(0,20);
    const next:Item[]=[];let incomplete=false;
    // Limit concurrency and avoid a polling burst against the shared gateway limiter.
    for(const m of matches){
     if(abort.signal.aborted)return;
     try{
      const result=await roomRequest<{notices:Notice[]}>(API,'/career/matches/'+m.matchId+'/athlete-inbox',{accountToken:access,signal:abort.signal});
      next.push(...result.notices.filter(n=>n.athleteSlot===slot).map(n=>({...n,matchId:m.matchId})));
     }catch(e){if(e instanceof RoomError&&e.code==='CAREER_DISABLED')throw e;incomplete=true;}
    }
    if(!abort.signal.aborted){setItems(old=>incomplete?[...next,...old.filter(n=>!next.some(x=>x.matchId===n.matchId&&x.id===n.id))]:next);setStatus(incomplete?'partial':'ready');}
   }catch{if(!abort.signal.aborted)setStatus('unavailable');}
   finally{inFlight.current=false;}
   if(!abort.signal.aborted)timer=setTimeout(poll,60000);
  }
  void poll();
  return()=>{abort.abort();clearTimeout(timer);if(abortRef.current===abort)abortRef.current=null;};
 },[slot,userId,reload]);
 async function respond(item:Item,response:AthleteResponse){
  const abort=abortRef.current;if(!abort||abort.signal.aborted||!API||inFlight.current||item.response)return;
  const previous=pending.current;
  if(previous&&(previous.matchId!==item.matchId||previous.noticeId!==item.id||previous.response!==response)){setError(true);return;}
  pending.current={matchId:item.matchId,noticeId:item.id,response};inFlight.current=true;setBusy(true);setError(false);
  try{
   const result=await roomRequest<{notices:Notice[]}>(API,'/career/matches/'+item.matchId+'/athlete-response',{accountToken:await token(),signal:abort.signal,body:{noticeId:item.id,response}});
   if(!abort.signal.aborted){setItems(old=>old.map(n=>n.matchId===item.matchId?(result.notices.find(x=>x.id===n.id&&x.athleteSlot===slot)?{...n,...result.notices.find(x=>x.id===n.id&&x.athleteSlot===slot)!}:n):n));pending.current=null;}
  }catch(e){if(!abort.signal.aborted){setError(true);if(e instanceof RoomError&&e.status>=400&&e.status<500)pending.current=null;}}
  finally{inFlight.current=false;if(!abort.signal.aborted)setBusy(false);}
 }
 const unread=items.filter(n=>!n.response).length;
 return <section className="career-panel">
  <button aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{fr?'Discipline · messages du coach':'Discipline · coach messages'}{unread>0?' ('+unread+')':''}</button>
  {open&&<>
   <div className="practice-status"><small>{fr?'Non traités':'Awaiting response'}: {unread}</small><button disabled={busy} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button></div>
   {status==='loading'&&<small>{fr?'Chargement…':'Loading…'}</small>}
   {status==='unavailable'&&<small role="status">{fr?'Messagerie indisponible ou non activée.':'Inbox unavailable or not activated.'}</small>}
   {status==='partial'&&<small role="status">{fr?'Certains matchs sont indisponibles.':'Some matches are unavailable.'}</small>}
   {status==='ready'&&!items.length&&<p>{fr?'Aucun message disciplinaire.':'No disciplinary messages.'}</p>}
   {items.map(n=><div key={n.matchId+':'+n.id} className="career-panel">
    <strong>{t[n.action]}{!n.response?' · '+(fr?'Nouveau':'New'):''}</strong>
    <small>{fr?'Après le jeu':'After play'} {n.play}{n.duration?' · '+t[n.duration]:''}</small>
    {n.response?<p>{t[n.response]}</p>:<div className="online-choices">{(['acknowledge','accept-feedback','request-discussion'] as const).map(response=><button key={response} disabled={busy||!!pending.current&&(pending.current.matchId!==n.matchId||pending.current.noticeId!==n.id||pending.current.response!==response)} onClick={()=>void respond(n,response)}>{t[response]}</button>)}</div>}
    {n.response==='request-discussion'&&n.discussion&&<DisciplineDiscussion lang={lang} role="athlete" matchId={n.matchId} noticeId={n.id} thread={n.discussion} accessToken={token} onUpdate={discussion=>setItems(old=>old.map(x=>x.matchId===n.matchId&&x.id===n.id?{...x,discussion}:x))}/>}
   </div>)}
   {error&&<small role="alert">{fr?'Réponse non confirmée. Réessayez ou actualisez.':'Response unconfirmed. Retry or refresh.'}</small>}
  </>}
 </section>;
}
