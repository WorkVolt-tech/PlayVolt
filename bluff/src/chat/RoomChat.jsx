import {t,getLanguage} from '../i18n.js';
import React,{useEffect,useRef,useState} from 'react';
import {lastMessageId,newMessages,chatAvailability} from './chatLogic.js';
import {useRefresh} from '../roomSync.js';
import './roomChat.css';
// Transport and phase policy are supplied by the game, so the UI can be reused.
export default function RoomChat({transport,phase,matchId,enabled,canSend=true,realtime=false,signal=0,muted=false,docked=false}){
 const [open,setOpen]=useState(!docked&&phase==='discussion'),[messages,setMessages]=useState([]),[draft,setDraft]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[serverOpen,setServerOpen]=useState(false),[serverSend,setServerSend]=useState(false),[seen,setSeen]=useState(null);
 const scroll=useRef(null),nearBottom=useRef(true),epoch=useRef(0),pending=useRef(null),sending=useRef(false),api=useRef(transport),request=useRef(0),accepted=useRef(0);
 api.current=transport;
 function accept(result,seq){if(seq<accepted.current)return;accepted.current=seq;setServerOpen(result.enabled);setServerSend(result.canSend);setMessages(result.messages||[]);setError('')}
 useEffect(()=>{
  ++epoch.current;setServerOpen(false);setServerSend(false);setDraft('');setError('');setBusy(false);sending.current=false;pending.current=null;if(!docked)setOpen(phase==='discussion');
  if(!enabled){setMessages([]);return()=>{epoch.current++}}
  return()=>{epoch.current++};
 },[enabled,phase,matchId]);
 const refresh=useRefresh({enabled,identity:phase+':'+(matchId||''),connected:realtime,read:async()=>{const id=epoch.current,seq=++request.current;try{const result=await api.current('list',{});if(epoch.current===id)accept(result,seq)}catch(e){if(epoch.current===id&&seq>=accepted.current)setError(e.message||'Chat connection lost');throw e;}}});
 useEffect(()=>{refresh()},[signal,muted]);
 useEffect(()=>{if(!enabled)return;if(seen===null||open)setSeen(lastMessageId(messages));},[messages,open,enabled,seen]);
 useEffect(()=>{if(open&&nearBottom.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight},[messages,open]);
 async function send(e){e.preventDefault();const body=draft.trim();if(!enabled||!serverOpen||!serverSend||!canSend||!body||sending.current)return;const id=epoch.current;const nonce=pending.current?.body===body?pending.current.nonce:crypto.randomUUID();pending.current={body,nonce};sending.current=true;setBusy(true);setError('');
  const seq=++request.current;try{const result=await api.current('send',{body,nonce,phase,matchId:matchId||null});if(epoch.current===id){accept(result,seq);setDraft('');pending.current=null;nearBottom.current=true;}}
  catch(e){if(epoch.current===id)setError(e.message||'Message not sent. Try again.')}
  finally{if(epoch.current===id){sending.current=false;setBusy(false)}}
 }
 const availability=chatAvailability(phase,enabled,muted,canSend);
 const unread=open||!enabled?0:newMessages(messages,seen);
 const body=<section className={'panel room-chat '+(docked?'room-chat-dialog':'')}><button type="button" className="room-chat-header" aria-label={docked?t("Close room chat"):t("Toggle room chat")} aria-expanded={open} onClick={()=>{nearBottom.current=true;setOpen(v=>!v)}}><span>{t("💬 Room chat")} {unread>0&&<b className="chat-unread">{unread}</b>}</span><span>{docked?"×":open?'−':'+'}</span></button>{open&&(!enabled?<p className="room-chat-locked" role="status">{t(availability.message)}</p>:<><div className="chat-log" ref={scroll} onScroll={e=>{const el=e.currentTarget;nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<60}} role="log" aria-label={t("Room messages")} tabIndex={0}>{messages.length===0?<p className="notice">{serverOpen?t('No messages yet. Say hello!'):t('Connecting to chat…')}</p>:messages.map(m=><div key={m.id} className={'chat-message '+(m.own?'own':'')}><div className="chat-meta"><span>{m.avatar} {m.own?t('You'):m.sender}</span><time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time></div><p>{m.body}</p></div>)}</div>{error&&<p className="chat-error" role="alert">{t(error)}</p>}{canSend&&serverSend?<form onSubmit={send} className="chat-compose"><label className="chat-sr" htmlFor="room-message">{t("Message")}</label><textarea id="room-message" rows={2} maxLength={400} value={draft} placeholder={t("Write a message…")} disabled={busy||!serverOpen} onChange={e=>setDraft(e.target.value)}/><div className="chat-compose-footer"><small>{draft.length}/400</small><button className="button" disabled={busy||!draft.trim()||!serverOpen}>{busy?t('Sending…'):t('Send')}</button></div></form>:<p className="notice">{muted?t('The host has muted your chat. You can still play and read messages.'):!canSend?t('Spectator chat is read-only during discussion.'):t('Chat is connecting or currently unavailable.')}</p>}<small className="notice">{t("Room members only. Protected game words are automatically censored (████). Messages are deleted when the match ends.")}</small></>)}</section>;
 if(!docked)return body;
 return <><button type="button" className={'room-tool chat-tool '+(!enabled?'chat-tool-locked':'')} aria-label={t('Room chat · ')+t(availability.label)} aria-expanded={open} onClick={()=>{nearBottom.current=true;setOpen(true)}}><span>{t("💬 Chat")} {unread>0&&<b className="chat-unread">{unread}</b>}</span><small>{t(availability.label)}</small></button>{open&&<div className="overlay room-chat-overlay" role="dialog" aria-modal="true" aria-label={t("Room chat")}>{body}</div>}</>;
}
