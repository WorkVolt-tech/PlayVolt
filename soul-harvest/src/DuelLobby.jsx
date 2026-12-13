import React,{useState,useEffect,useRef} from 'react';
import DuelArena from './DuelArena.jsx';
import {db} from './cloudCharacter.js';
export default function DuelLobby({onClose}){
 const [room,setRoom]=useState(null),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [playing,setPlaying]=useState(false);
 const active=useRef(true),pending=useRef(false);
 async function call(action,room_code=null){const {data,error}=await db.rpc('soul_harvest_duel_lobby',{action,room_code});if(error)throw error;return data;}
 useEffect(()=>{active.current=true;async function poll(){if(pending.current||playing)return;pending.current=true;try{const data=await call('status');if(active.current)setRoom(data);}catch(e){if(active.current)setError(e.message);}finally{pending.current=false;}}poll();const t=setInterval(poll,2000);return()=>{active.current=false;clearInterval(t);};},[playing]);
 async function run(action){if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const data=await call(action,action==='join'?code.trim().toUpperCase():null);if(active.current){setRoom(data);if(action==='close')onClose();}}catch(e){if(active.current)setError(e.message);}finally{pending.current=false;if(active.current)setBusy(false);}}
 async function close(){if(pending.current)return;pending.current=true;setBusy(true);try{await call('leave');onClose();}catch(e){setError(e.message);setBusy(false);}finally{pending.current=false;}}
 if(playing)return <DuelArena onExit={async()=>{await call('leave');setPlaying(false);setRoom(null);}}/>;
 return <div className="picker-back"><section className="sh-auth-card" role="dialog" aria-label="Friendly duel lobby"><h2>Friendly Duel</h2><p className="sh-auth-note">Friendly arena prototype · Equal stats. No story rewards or rating changes.</p>
 {room?<><p>Room code: <strong>{room.code}</strong></p><button className="sh-auth-guest" onClick={()=>navigator.clipboard?.writeText(room.code).catch(()=>setError('Copy the code manually.'))}>Copy code</button><p>{room.opponent?'Opponent connected':'Waiting for opponent'}</p><p>You: {room.you_ready?'Ready':'Not ready'} · Opponent: {room.opponent_ready?'Ready':'Not ready'}</p><button className="sh-auth-primary" disabled={busy||!room.opponent} onClick={()=>run(room.you_ready?'unready':'ready')}>{room.you_ready?'Cancel ready':'Ready'}</button>{room.you_ready&&room.opponent_ready&&<button className="sh-auth-primary" onClick={()=>setPlaying(true)}>Enter arena</button>}<button className="sh-auth-guest" disabled={busy} onClick={()=>run('leave')}>Leave room</button></>:<><button className="sh-auth-primary" disabled={busy} onClick={()=>run('create')}>Create duel room</button><input aria-label="Duel room code" placeholder="6-character room code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/><button className="sh-auth-guest" disabled={busy||!/^\w{6}$/.test(code)} onClick={()=>run('join')}>Join duel</button></>}
 {error&&<p className="sh-auth-error" role="alert">{error}</p>}<button className="sh-auth-switch" disabled={busy} onClick={close}>Back to main menu</button></section></div>;
}
