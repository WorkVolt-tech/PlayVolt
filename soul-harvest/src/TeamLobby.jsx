import React,{useEffect,useRef,useState} from 'react';
import {db} from './cloudCharacter.js';
import {createTeamLobbyClient,teamSlots,cleanTeamCode} from './teamLobbyClient.js';
import './multiplayerLobby.css';

export default function TeamLobby({onClose,registered=false}){
 const client=useRef(null);
 if(!client.current){let storage;try{storage=window.localStorage;}catch{}client.current=createTeamLobbyClient(db,storage,registered);}
 const [room,setRoom]=useState(null),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[entry,setEntry]=useState('create'),[tab,setTab]=useState('game'),[nickname,setNickname]=useState(''),[code,setCode]=useState(''),[team,setTeam]=useState(null),[copied,setCopied]=useState(false);
 const pending=useRef(false),alive=useRef(false),polling=useRef(null),revision=useRef(0);
 useEffect(()=>{
  alive.current=true;let stopped=false;
  async function poll(){
   if(stopped||pending.current||polling.current)return;
   const v=revision.current;const request=client.current.call('status');polling.current=request;
   try{const next=await request;if(!stopped&&v===revision.current){setRoom(next);setLoaded(true);setError('');}}
   catch(e){if(!stopped&&v===revision.current){setError(e.message);setLoaded(true);}}
   finally{if(polling.current===request)polling.current=null;}
  }
  void poll();const timer=setInterval(poll,3000);
  const resume=()=>{if(document.visibilityState==='visible')void poll();};
  window.addEventListener('focus',resume);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);
  return()=>{stopped=true;alive.current=false;clearInterval(timer);window.removeEventListener('focus',resume);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};
 },[]);
 async function run(action,options={}){
  if(pending.current)return;
  pending.current=true;revision.current++;setBusy(true);setError('');setCopied(false);
  try{if(polling.current)try{await polling.current;}catch{}if(!alive.current)return;const next=await client.current.call(action,options);if(alive.current){setRoom(next);setLoaded(true);if(['create','join','leave'].includes(action))setTab('game');}}
  catch(e){if(alive.current)setError(e.message);}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 async function copy(){try{await navigator.clipboard.writeText(room.code);setCopied(true);}catch{setError('Select the room code to copy it manually.');}}
 const players=room?.players||[],me=players.find(p=>p.id===room?.you),locked=room?.phase!=='lobby';
 const validName=registered||nickname.trim().length>0;
 const canSubmit=validName&&(entry==='create'||/^[A-F0-9]{8}$/.test(code));
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel sh-team-panel" role="dialog" aria-modal="true" aria-label="2v2 team lobby">
  <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · PVP</p><h2>Team Battle · 2v2</h2></div><button className="sh-mp-small" disabled={busy} onClick={onClose}>Back</button></header>
  <p className="sh-team-notice">Lobby preview only · Combat is not available yet.</p>
  {!loaded?<div className="sh-mp-content" role="status">Connecting to team lobby…</div>:!room?<><nav className="sh-mp-tabs" aria-label="Team lobby navigation">{[['create','Create'],['join','Join']].map(([id,label])=><button key={id} disabled={busy} aria-pressed={entry===id} onClick={()=>{setEntry(id);setError('');}}>{label}</button>)}</nav>
   <div className="sh-mp-content"><form id="sh-team-entry" className="sh-mp-join" onSubmit={e=>{e.preventDefault();if(canSubmit)void run(entry,{nickname:registered?null:nickname.trim(),code:entry==='join'?code:null,team});}}>
    {!registered&&<><label htmlFor="sh-team-name">Guest nickname</label><input id="sh-team-name" value={nickname} maxLength={40} autoComplete="nickname" onChange={e=>setNickname(e.target.value)} required/></>}
    {entry==='join'&&<><label htmlFor="sh-team-code">Room code</label><input id="sh-team-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} maxLength={8} placeholder="ABCD1234" onChange={e=>setCode(cleanTeamCode(e.target.value))} required/></>}
    <label>Preferred team</label><div className="sh-mp-tabs" role="group" aria-label="Preferred team">{[[null,'Auto'],[1,'Team 1'],[2,'Team 2']].map(([id,label])=><button key={label} type="button" aria-pressed={team===id} onClick={()=>setTeam(id)}>{label}</button>)}</div>
   </form></div><footer className="sh-mp-actions"><button form="sh-team-entry" type="submit" className="sh-auth-primary" disabled={busy||!canSubmit}>{busy?'Connecting…':entry==='create'?'Create team room':'Join team room'}</button></footer>
  </>:<><nav className="sh-mp-tabs" aria-label="Team room navigation">{[['game','Game'],['info','Info'],['room','Room']].map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
   <div className="sh-mp-content">{tab==='game'?<>
    <div className="sh-mp-code"><div><small>Room code · {players.length}/4 players</small><strong>{room.code}</strong></div><button className="sh-mp-small" onClick={copy}>{copied?'Copied':'Copy'}</button></div>
    <div className="sh-team-grid">{[1,2].map(t=>{const slots=teamSlots(players,t),mine=me?.team===t;return <section className="sh-team-column" data-team={t} key={t}><div className="sh-mp-line"><h3>Team {t}</h3><small>{slots.filter(Boolean).length}/2</small></div>{slots.map((p,i)=><div key={i} className={'sh-team-seat'+(p?.id===room.you?' sh-team-you':'')}><strong>{p?.nickname||'Open seat'}</strong><small>{p?[(p.id===room.you?'You':null),p.host?'Host':null,!p.online?'Away':p.ready?'Ready':'Not ready'].filter(Boolean).join(' · '):'Waiting for player'}</small></div>)}<button className="sh-mp-small" disabled={busy||locked||!me||mine||slots.every(Boolean)} onClick={()=>run('team',{team:t})}>{mine?'Your team':slots.every(Boolean)?'Team full':'Join team '+t}</button></section>;})}</div>
   </>:tab==='info'?<><h3>Team room rules</h3><p>Two teams, two players each. Choose an available team and ready up. Changing membership or teams resets readiness for everyone.</p><p>Guests can resume their seat on this device within the server's five-minute lobby reconnect window. No rewards or combat start in this lobby preview.</p></>:<><div className="sh-mp-code"><div><small>Invite code</small><strong>{room.code}</strong></div><button className="sh-mp-small" onClick={copy}>{copied?'Copied':'Copy'}</button></div><p>Back closes this screen without leaving the room. Leave removes your seat.</p><button className="sh-mp-small sh-mp-danger" disabled={busy||locked} onClick={()=>run('leave')}>Leave room</button></>}</div>
   {tab==='game'&&<footer className="sh-mp-actions"><p role="status">{room.all_ready?'All four players ready · Combat not available yet.':players.length<4?'Waiting for more players.':'Ready up when your team is set.'}</p><button className="sh-auth-primary" disabled={busy||locked||!me} onClick={()=>run(me?.ready?'unready':'ready')}>{busy?'Updating…':me?.ready?'Cancel ready':'Ready'}</button></footer>}
  </>}
  {error&&<p className="sh-auth-error sh-mp-error" role="alert">{error}</p>}
 </section></div>;
}
