import React,{useEffect,useRef,useState} from 'react';
import {API,roomRequest,RoomError} from './roomApi';
import type {DiscussionCommand,RegisteredMatchController} from '../server/registeredMatchController';
type Thread=Awaited<ReturnType<RegisteredMatchController['discuss']>>;
const labels={en:{'explain-decision':'Explain the disciplinary decision','offer-support':'Offer support and coaching','agree-improvement':'Suggest a plan to improve discipline','explain-perspective':'Share my perspective','ask-clarification':'Ask for clarification','accept-plan':'Agree to work on discipline',resolve:'Confirm resolution'},fr:{'explain-decision':'Expliquer la décision disciplinaire','offer-support':'Offrir du soutien','agree-improvement':'Proposer un plan d’amélioration','explain-perspective':'Partager mon point de vue','ask-clarification':'Demander des précisions','accept-plan':'Accepter de travailler sur la discipline',resolve:'Confirmer la résolution'}} as const;
export function DisciplineDiscussion({lang,role,matchId,noticeId,thread,accessToken,onUpdate}:{lang:'en'|'fr';role:'coach'|'athlete';matchId:string;noticeId:string;thread:Thread;accessToken:()=>Promise<string>;onUpdate:(thread:Thread)=>void}){
 const fr=lang==='fr',t=labels[lang], [busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef<DiscussionCommand|null>(null),active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 useEffect(()=>{if(thread.entries.some(e=>e.author===role&&e.requestId===pending.current?.requestId))pending.current=null;},[thread,role]);
 const last=thread.entries.at(-1),waiting=last?.author===role;
 async function send(message:DiscussionCommand['message']){
  if(!API||busy||!thread.available||thread.resolved||waiting||pending.current&&pending.current.message!==message)return;
  const cmd=pending.current??{noticeId,requestId:crypto.randomUUID(),message};
  pending.current=cmd;const abort=new AbortController();active.current=abort;setBusy(true);setError('');
  try{
   const result=await roomRequest<{discussion:Thread}>(API,'/career/matches/'+matchId+'/discussion',{accountToken:await accessToken(),body:cmd,signal:abort.signal});
   if(!abort.signal.aborted){pending.current=null;onUpdate(result.discussion);}
  }catch(e){if(!abort.signal.aborted){setError(fr?'Message non confirmé. Actualisez ou réessayez.':'Message unconfirmed. Refresh or retry.');if(e instanceof RoomError&&e.status<500)pending.current=null;}}
  finally{if(!abort.signal.aborted)setBusy(false);}
 }
 const choices:DiscussionCommand['message'][]=role==='coach'?['explain-decision','offer-support','agree-improvement']:['explain-perspective','ask-clarification','accept-plan'];
 if(thread.entries.some(e=>e.author==='coach')&&thread.entries.some(e=>e.author==='athlete'))choices.push('resolve');
 return <section className="career-panel"><strong>{fr?'Discussion privée':'Private discussion'}</strong>
  {!thread.available?<small>{fr?'Disponible après le match.':'Available after the match.'}</small>:<>
   {thread.entries.map(e=><p key={e.author+':'+e.requestId}><strong>{e.author==='coach'?(fr?'Entraîneur':'Coach'):(fr?'Athlète':'Athlete')}</strong> · {t[e.message]}</p>)}
   {thread.resolved?<small role="status">{fr?'Résolue d’un commun accord.':'Mutually resolved.'}</small>:thread.entries.length>=24?<small>{fr?'Limite de discussion atteinte.':'Discussion limit reached.'}</small>:waiting?<small>{fr?'En attente de réponse.':'Waiting for a response.'}</small>:<div className="online-choices">{choices.map(message=><button key={message} disabled={busy||!!pending.current&&pending.current.message!==message} onClick={()=>void send(message)}>{t[message]}</button>)}</div>}
   {error&&<small role="alert">{error}</small>}
  </>}
 </section>;
}
