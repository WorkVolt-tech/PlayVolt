import React,{useEffect,useRef,useState} from 'react';
import {db} from './cloudCharacter.js';
import './multiplayerLobby.css';

export default function PartyLobby({user,onClose,initialTab='browse',onPlay,onInvite}){
 const [party,setParty]=useState(null),[code,setCode]=useState(''),[tab,setTab]=useState(initialTab),[rooms,setRooms]=useState([]),[visibility,setVisibility]=useState('open'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const [roomTab,setRoomTab]=useState('game'),[browseLoaded,setBrowseLoaded]=useState(false),[browsing,setBrowsing]=useState(false),[copied,setCopied]=useState(false);
 const pending=useRef(false),alive=useRef(true),statusPending=useRef(false),browsePending=useRef(false),version=useRef(0);
 async function request(action,room_code=null){const {data,error}=await db.rpc('soul_harvest_party',{action,room_code});if(error)throw error;return data;}
 async function status(){
  if(pending.current||statusPending.current||!alive.current)return;
  statusPending.current=true;const v=version.current;
  try{const data=await request('status');if(alive.current&&v===version.current){setParty(data);setReady(true);}}
  catch(e){if(alive.current&&v===version.current)setError(e.message||'Party connection unavailable');}
  finally{statusPending.current=false;}
 }
 async function browse(){
  if(pending.current||browsePending.current||!alive.current)return;
  browsePending.current=true;setBrowsing(true);const v=version.current;
  try{const data=await request('browse');if(alive.current&&v===version.current){setRooms(Array.isArray(data)?data:[]);setBrowseLoaded(true);}}
  catch(e){if(alive.current&&v===version.current)setError(e.message||'Could not load open rooms');}
  finally{browsePending.current=false;if(alive.current)setBrowsing(false);}
 }
 async function action(action,room_code=null){
  if(pending.current||!alive.current)return;
  pending.current=true;version.current++;setBusy(true);setError('');setCopied(false);
  try{const data=await request(action,room_code);if(alive.current){setParty(data);setReady(true);if(['create','create_open','join','join_open','leave'].includes(action)){setRoomTab('game');setBrowseLoaded(false);setCode('');}if(action==='leave')setRooms([]);}}
  catch(e){if(alive.current)setError(e.message||'Party action failed');}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{
  alive.current=true;void status();const timer=setInterval(status,5000);
  const resume=()=>{if(document.visibilityState==='visible')void status();};
  window.addEventListener('focus',resume);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);
  return()=>{alive.current=false;version.current++;clearInterval(timer);window.removeEventListener('focus',resume);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};
 },[]);
 useEffect(()=>{if(party||tab!=='browse'||!ready)return;void browse();const timer=setInterval(browse,3500);return()=>clearInterval(timer);},[party?.id,tab,ready]);
 async function copyCode(){try{await navigator.clipboard.writeText(party.code);if(alive.current)setCopied(true);}catch{if(alive.current)setError('Copy unavailable. Select the code to copy manually.');}}
 const members=party?.members||[],isHost=Boolean(party&&party.host_id===user?.id),canInvite=Boolean(onInvite&&members.length<4);
 const canJoin=/^[A-F0-9]{8}$/.test(code);
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel" role="dialog" aria-modal="true" aria-label="Co-op party lobby">
  <header className="sh-mp-header"><div><p className="sh-mp-kicker">SOUL HARVEST · CO-OP</p><h2>Co-op Party</h2></div><button className="sh-mp-small" disabled={busy} onClick={onClose} aria-label="Back to main menu">Back</button></header>
  {!ready?<div className="sh-mp-content" role="status">Connecting to party service…{error&&<button className="sh-mp-small" onClick={()=>{setError('');void status();}}>Retry</button>}</div>:party?<><nav className="sh-mp-tabs" aria-label="Party navigation">{[['game','Game'],['info','Info'],['room','Room']].map(([id,label])=><button key={id} aria-pressed={roomTab===id} onClick={()=>setRoomTab(id)}>{label}</button>)}</nav>
   <div className="sh-mp-content">
    {roomTab==='game'?<>
     <div className="sh-mp-code"><div><small>Party code · {party.is_open?'Public':'Private'}</small><strong>{party.code}</strong></div><button className="sh-mp-small" onClick={copyCode}>{copied?'Copied':'Copy'}</button></div>
     <div className="sh-mp-line"><h3>Party members</h3><small>{members.length}/4</small></div>
     {members.map(m=><div className="sh-mp-player" key={m.id}><div><strong>{m.name}{m.id===user?.id?' (you)':''}</strong><small>{m.id===party.host_id?'Host':'Member'}</small></div><span className={m.online?'sh-mp-ready':'sh-mp-wait'}>{m.online?'Online':'Away'}</span></div>)}
     {canInvite&&<button className="sh-mp-small" disabled={busy} onClick={onInvite}>Invite friends</button>}
    </>:roomTab==='info'?<><h3>Party adventure</h3><p>Explore together in a party of up to four players. Shared combat remains experimental.</p><p>Online and Away reflect the server's recent presence updates, not readiness.</p><p>Back returns to the main menu without leaving your party. Reopen this lobby to resume. Guest access is not yet available in the current online service.</p></>:<>
     <div className="sh-mp-code"><div><small>Invite code</small><strong>{party.code}</strong></div><button className="sh-mp-small" onClick={copyCode}>{copied?'Copied':'Copy'}</button></div>
     {canInvite&&<button className="sh-mp-small" disabled={busy} onClick={onInvite}>Invite friends</button>}
     <div className="sh-mp-player"><div><strong>{party.is_open?'Public party':'Private party'}</strong><small>{party.is_open?'Visible in open rooms':'Join by code or invitation'}</small></div>{isHost&&<button className="sh-mp-small" disabled={busy} onClick={()=>action(party.is_open?'private':'open')}>{party.is_open?'Make private':'Make public'}</button>}</div>
     <button className="sh-mp-small sh-mp-danger" disabled={busy} onClick={()=>action('leave')}>{busy?'Updating…':'Leave party'}</button>
    </>}
   </div>
   {roomTab==='game'&&onPlay&&<footer className="sh-mp-actions"><button className="sh-auth-primary" disabled={busy} onClick={onPlay}>Enter / resume party world</button></footer>}
  </>:<><nav className="sh-mp-tabs" aria-label="Party lobby navigation">{[['browse','Open rooms'],['create','Create'],['join','Join']].map(([id,label])=><button key={id} aria-pressed={tab===id} disabled={busy} onClick={()=>{setTab(id);setError('');}}>{label}</button>)}</nav>
   <div className="sh-mp-content">
    {tab==='browse'?<><div className="sh-mp-line"><h3>Available parties</h3><button className="sh-mp-small" disabled={busy||browsing} onClick={()=>{setError('');void browse();}}>{browsing?'Refreshing…':'Refresh'}</button></div>
     {!browseLoaded?<p role="status">Loading open rooms…</p>:rooms.length===0?<><p>No open rooms available.</p><button className="sh-mp-small" onClick={()=>setTab('create')}>Create a party</button></>:rooms.map(r=><div className="sh-mp-player" key={r.id}><div><strong>{r.host}'s party</strong><small>{r.players}/4 players</small></div><button className="sh-mp-small" disabled={busy||Number(r.players)>=4} onClick={()=>action('join_open',r.id)}>Join</button></div>)}
    </>:tab==='create'?<><h3>Room visibility</h3><label className="sh-mp-choice"><input type="radio" name="visibility" checked={visibility==='open'} onChange={()=>setVisibility('open')}/><div><strong>Public</strong><small>Appear in the open-room list.</small></div></label><label className="sh-mp-choice"><input type="radio" name="visibility" checked={visibility==='private'} onChange={()=>setVisibility('private')}/><div><strong>Private</strong><small>Join with a code or invitation.</small></div></label>
    </>:<form id="sh-party-join" className="sh-mp-join" onSubmit={e=>{e.preventDefault();if(canJoin&&!busy)void action('join',code);}}><label htmlFor="sh-party-code">Party code</label><input id="sh-party-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,8))} placeholder="ABCD1234" maxLength={8}/></form>}
   </div>
   {tab==='create'&&<footer className="sh-mp-actions"><button className="sh-auth-primary" disabled={busy} onClick={()=>action(visibility==='open'?'create_open':'create')}>{busy?'Creating…':'Create '+visibility+' party'}</button></footer>}
   {tab==='join'&&<footer className="sh-mp-actions"><button form="sh-party-join" type="submit" className="sh-auth-primary" disabled={busy||!canJoin}>{busy?'Joining…':'Join party'}</button></footer>}
  </>}
  {error&&<p className="sh-auth-error sh-mp-error" role="alert">{error}</p>}
 </section></div>;
}
