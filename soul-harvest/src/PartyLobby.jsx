import React,{useEffect,useRef,useState} from 'react';
import {db} from './cloudCharacter.js';
export default function PartyLobby({user,onClose}){
 const [party,setParty]=useState(null),[code,setCode]=useState(''),[tab,setTab]=useState('create'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const pending=useRef(false),alive=useRef(true);
 async function action(action,room_code=null){
  if(pending.current)return;pending.current=true;if(action!=='status'){setBusy(true);setError('');}
  try{const {data,error}=await db.rpc('soul_harvest_party',{action,room_code});if(error)throw error;if(alive.current){setParty(data);setReady(true);setError('');}}
  catch(e){if(alive.current)setError(e.message||'Party connection unavailable');}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{alive.current=true;void action('status');const t=setInterval(()=>action('status'),5000);return()=>{alive.current=false;clearInterval(t);};},[]);
 return <div role="dialog" aria-label="Multiplayer party" style={{position:'fixed',inset:0,zIndex:1000,background:'#100b17ee',display:'grid',placeItems:'center',padding:16}}><section style={{width:'min(100%,420px)',maxHeight:'85dvh',overflow:'auto',padding:20,border:'1px solid #9b8055',borderRadius:12,background:'#201529'}}>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><h2>Co-op Party</h2><button onClick={onClose}>Close</button></div>
 <p>Lobby preview · Shared combat is not enabled yet.</p>
 {!ready?<p>Connecting to party service…</p>:party?<><h3>Party {party.code} · {party.members.length}/4</h3><button onClick={async()=>{try{await navigator.clipboard.writeText(party.code);}catch{setError('Copy the code manually.');}}}>Copy invite code</button><ul>{party.members.map(m=><li key={m.id}>{m.name}{m.id===user?.id?' (you)':''}{m.id===party.host_id?' · Host':''} · {m.online?'Online':'Away'}</li>)}</ul><button disabled={busy} onClick={()=>action('leave')}>Leave party</button></>:<><div className="tabs"><button className={'tab '+(tab==='create'?'on':'')} onClick={()=>setTab('create')}>Create</button><button className={'tab '+(tab==='join'?'on':'')} onClick={()=>setTab('join')}>Join</button></div>{tab==='create'?<button disabled={busy} onClick={()=>action('create')}>Create private party</button>:<form onSubmit={e=>{e.preventDefault();action('join',code);}}><input aria-label="Party code" value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,8))} placeholder="8-character code" maxLength={8}/><button disabled={busy||code.length!==8}>Join party</button></form>}</>}
 {error&&<p role="alert">{error}</p>}</section></div>;
}
