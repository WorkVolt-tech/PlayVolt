import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import {TOPIC_LABELS,REACTION_LABELS,type TalkTopic} from '../shared/postMatchTalk';
import {validTalkOptions,talkOrder,type TalkOptions} from './postMatchTalkView';
// Post-match private talks (Step 51). One talk per player about the most recent settled match;
// topics come from what actually happened. A retry reuses the same request ID.
export function PostMatchTalks({lang,userId}:{lang:'en'|'fr';userId:string}){
 const fr=lang==='fr';
 const [o,setO]=useState<TalkOptions|null|'unavailable'>(null),[busy,setBusy]=useState(false),[failed,setFailed]=useState<{slot:number;topic:TalkTopic;id:string}|null>(null),[reload,setReload]=useState(0);
 const lock=useRef(false);
 useEffect(()=>{let on=true;void db.rpc('endzone_post_match_options').then(({data,error})=>{if(on)setO(error||!validTalkOptions(data)?'unavailable':data);});return()=>{on=false;};},[userId,reload]);
 if(o===null||o==='unavailable'||!o.matchId||o.players.length===0)return null;
 async function talk(slot:number,topic:TalkTopic){
  if(lock.current)return;lock.current=true;setBusy(true);
  const id=failed&&failed.slot===slot&&failed.topic===topic?failed.id:crypto.randomUUID();
  try{const {error}=await db.rpc('endzone_post_match_talk',{p_slot:slot,p_topic:topic,p_request:id});if(error)throw error;setFailed(null);setReload(n=>n+1);}
  catch{setFailed({slot,topic,id});}finally{lock.current=false;setBusy(false);}
 }
 const open=o.players.filter(r=>!r.talk).length;
 return <details className="career-panel post-match-talks"><summary><strong>{fr?'Après le match':'After the match'}</strong> · {open} {fr?'discussion(s) possible(s)':open===1?'talk available':'talks available'}</summary>
  <ul className="squad-morale-list">{talkOrder(o.players).slice(0,12).map(r=><li key={r.slot}><span>{r.name} · {r.position}{r.human?(fr?' · athlète':' · athlete'):''}</span>
   {r.talk?<small className={'talk-result '+r.talk.reaction}>{TOPIC_LABELS[r.talk.topic][fr?1:0]} · {REACTION_LABELS[r.talk.reaction][fr?1:0]}</small>
    :<span className="talk-topics">{r.topics.map(t=><button key={t} disabled={busy} onClick={()=>void talk(r.slot,t)}>{TOPIC_LABELS[t][fr?1:0]}</button>)}</span>}</li>)}</ul>
  {failed&&<p role="alert">{fr?'Discussion non confirmée. Touchez le même sujet pour réessayer.':'Talk not confirmed. Tap the same topic to retry.'}</p>}
  <small>{fr?'Une discussion par joueur. La réaction dépend de sa personnalité, de son moral et de vos compétences; elle compte pour votre réputation.':'One talk per player. How it lands depends on their personality, morale and your skills, and it counts toward your reputation.'}</small>
 </details>;
}
