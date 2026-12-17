import React,{useState,useEffect,useRef} from 'react';
import DuelArena from './DuelArena.jsx';
import {db} from './cloudCharacter.js';
import './multiplayerLobby.css';

export default function DuelLobby({onClose}){
 const [room,setRoom]=useState(null),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [playing,setPlaying]=useState(false),[history,setHistory]=useState(null),[historyBusy,setHistoryBusy]=useState(false);
 const [loaded,setLoaded]=useState(false),[entryTab,setEntryTab]=useState('create'),[roomTab,setRoomTab]=useState('game'),[copied,setCopied]=useState(false);
 const active=useRef(true),pending=useRef(false),polling=useRef(false),version=useRef(0);
 async function call(action,room_code=null){const {data,error}=await db.rpc('soul_harvest_duel_lobby',{action,room_code});if(error)throw error;return data;}
 useEffect(()=>{
  active.current=true;let stopped=false;
  async function poll(){
   if(stopped||pending.current||polling.current||playing)return;
   polling.current=true;const requestVersion=version.current;
   try{const data=await call('status');if(!stopped&&active.current&&requestVersion===version.current){setRoom(data);setLoaded(true);}}
   catch(e){if(!stopped&&active.current&&requestVersion===version.current)setError(e.message||'Connection unavailable');}
   finally{polling.current=false;}
  }
  void poll();const timer=setInterval(poll,2000);
  const resume=()=>{if(document.visibilityState==='visible')void poll();};
  window.addEventListener('focus',resume);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);
  return()=>{stopped=true;active.current=false;clearInterval(timer);window.removeEventListener('focus',resume);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};
 },[playing]);
 async function run(action){
  if(pending.current)return;pending.current=true;version.current++;setBusy(true);setError('');setCopied(false);
  try{const data=await call(action,action==='join'?code.trim().toUpperCase():null);if(active.current){setRoom(data);setLoaded(true);if(['create','join','leave'].includes(action))setRoomTab('game');}}
  catch(e){if(active.current)setError(e.message||'Room action failed');}
  finally{pending.current=false;if(active.current)setBusy(false);}
 }
 async function showHistory(){
  if(historyBusy)return;setEntryTab('history');setHistoryBusy(true);setError('');
  try{const {data,error}=await db.rpc('soul_harvest_duel_history');if(error)throw error;if(active.current)setHistory(data||[]);}
  catch(e){if(active.current)setError(e.message||'History unavailable');}
  finally{if(active.current)setHistoryBusy(false);}
 }
 async function copyCode(){
  try{await navigator.clipboard.writeText(room.code);setCopied(true);}catch{setError('Copy unavailable. Select the room code to copy it manually.');}
 }
 const bothReady=Boolean(room?.opponent&&room.you_ready&&room.opponent_ready);
 // The server decides readiness; both clients enter from the same authoritative snapshot.
 useEffect(()=>{if(bothReady&&!busy&&!playing)setPlaying(true);},[bothReady,busy,playing]);
 if(playing)return <DuelArena onExit={async()=>{version.current++;await call('leave');setRoom(null);setRoomTab('game');setPlaying(false);}}/>;
 const canJoin=/^[A-F0-9]{6}$/.test(code);
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel" role="dialog" aria-modal="true" aria-label="Friendly duel lobby">
  <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · PVP</p><h2>Friendly Duel</h2></div><button className="sh-mp-small" disabled={busy} onClick={onClose} aria-label="Back to main menu">Back</button></header>
  {!loaded?<div className="sh-mp-content" role="status">Connecting to duel service…</div>:room?<><nav className="sh-mp-tabs" aria-label="Room navigation">{[['game','Game'],['info','Info'],['room','Room']].map(([id,label])=><button key={id} aria-pressed={roomTab===id} onClick={()=>setRoomTab(id)}>{label}</button>)}</nav>
   <div className="sh-mp-content">
    {roomTab==='game'?<><div className="sh-mp-code"><div><small>Room code</small><strong>{room.code}</strong></div><button className="sh-mp-small" onClick={copyCode}>{copied?'Copied':'Copy'}</button></div>
     <div className="sh-mp-player"><div><strong>You</strong><small>{room.is_host?'Host':'Challenger'}</small></div><span className={room.you_ready?'sh-mp-ready':'sh-mp-wait'}>{room.you_ready?'Ready':'Not ready'}</span></div>
     <div className="sh-mp-player"><div><strong>Opponent</strong><small>{room.opponent?'Connected':'Open seat'}</small></div><span className={room.opponent_ready?'sh-mp-ready':'sh-mp-wait'}>{room.opponent_ready?'Ready':room.opponent?'Not ready':'Waiting'}</span></div>
    </>:roomTab==='info'?<><h3>Duel rules</h3><p>Friendly arena prototype with normalized stats, weapon-specific combat and equipped souls. No story rewards or rating changes.</p><p>Both players must be ready. The arena opens automatically.</p><p>Guest play is not available in the current duel service. Inactive rooms can expire after 90 seconds.</p></>:<><div className="sh-mp-code"><div><small>Invite code</small><strong>{room.code}</strong></div><button className="sh-mp-small" onClick={copyCode}>{copied?'Copied':'Copy'}</button></div><p>Share this code with your opponent. Back returns to the main menu without explicitly leaving; inactive rooms may expire.</p><button className="sh-mp-small sh-mp-danger" disabled={busy} onClick={()=>run('leave')}>Leave room</button></>}
   </div>
   {roomTab==='game'&&<footer className="sh-mp-actions"><p role="status">{!room.opponent?'Waiting for an opponent to join.':bothReady?'Entering arena…':room.you_ready?'Waiting for opponent to be ready.':'Ready up when you want to fight.'}</p><button className="sh-auth-primary" disabled={busy||!room.opponent||bothReady} onClick={()=>run(room.you_ready?'unready':'ready')}>{busy?'Updating…':bothReady?'Entering arena…':room.you_ready?'Cancel ready':'Ready'}</button></footer>}
  </>:<><nav className="sh-mp-tabs" aria-label="Duel lobby navigation"><button aria-pressed={entryTab==='create'} onClick={()=>setEntryTab('create')}>Create</button><button aria-pressed={entryTab==='join'} onClick={()=>setEntryTab('join')}>Join</button><button aria-pressed={entryTab==='history'} onClick={showHistory}>History</button></nav>
   <div className="sh-mp-content">{entryTab==='create'?<><h3>Challenge a friend</h3><p>Create a private 1v1 room and share its code.</p><button className="sh-auth-primary" disabled={busy} onClick={()=>run('create')}>{busy?'Creating…':'Create duel room'}</button></>:entryTab==='join'?<form className="sh-mp-join" onSubmit={e=>{e.preventDefault();if(canJoin&&!busy)void run('join');}}><label htmlFor="sh-duel-code">Room code</label><input id="sh-duel-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABC123" maxLength={6} value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,6))}/><button className="sh-auth-primary" disabled={busy||!canJoin}>{busy?'Joining…':'Join duel'}</button></form>:<><h3>Match history</h3>{historyBusy?<p role="status">Loading matches…</p>:history===null?<p>History unavailable.</p>:history.length===0?<p>No completed duels yet.</p>:history.map(h=><div key={h.id} className="sh-mp-player"><div><strong>{h.result==='win'?'Victory':h.result==='loss'?'Defeat':'Draw'} · {h.opponent}</strong><small>{h.hp} – {h.opponent_hp} HP</small></div><small>{new Date(h.ended_at).toLocaleDateString()}</small></div>)}</>}</div>
  </>}
  {error&&<p className="sh-auth-error sh-mp-error" role="alert">{error}</p>}
 </section></div>;
}
