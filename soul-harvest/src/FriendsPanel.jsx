import React,{useState,useEffect,useCallback,useRef} from 'react';
import {db} from './cloudCharacter.js';
import './multiplayerLobby.css';
const online=f=>!!f.last_seen&&Date.now()-new Date(f.last_seen).getTime()<180000;
async function rpc(name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message);return data;}
export default function FriendsPanel({onClose,onCount,onPartyJoined,onInviteCount,fromParty=false,initialTab='friend'}){
 const [rows,setRows]=useState(null),[tab,setTab]=useState(initialTab),[name,setName]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(null);
 const [invites,setInvites]=useState([]),[party,setParty]=useState(null),[sent,setSent]=useState({});
 const version=useRef(0),alive=useRef(true),pending=useRef(false);
 const refresh=useCallback(async()=>{
  const v=++version.current;
  try{const [r,i,p]=await Promise.all([rpc('my_friends'),rpc('soul_harvest_party_invite',{action:'list'}),rpc('soul_harvest_party',{action:'status'})]);
   if(!alive.current||v!==version.current)return;
   setRows(r||[]);setInvites(i||[]);setParty(p);onCount?.((r||[]).filter(f=>f.kind==='incoming').length);onInviteCount?.((i||[]).length);
  }catch(e){if(alive.current&&v===version.current)setMessage(e.message);}
 },[onCount,onInviteCount]);
 useEffect(()=>{alive.current=true;const poll=()=>{if(!pending.current)void refresh();};poll();const t=setInterval(poll,10000);const resume=()=>{if(document.visibilityState==='visible')poll();};window.addEventListener('focus',resume);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);return()=>{alive.current=false;version.current++;clearInterval(t);window.removeEventListener('focus',resume);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};},[refresh]);
 async function run(fn){if(pending.current||!alive.current)return;pending.current=true;version.current++;setBusy(true);setMessage('');try{await fn();if(alive.current)await refresh();}catch(e){if(alive.current)setMessage(e.message);}finally{pending.current=false;if(alive.current)setBusy(false);}}
 const add=e=>{e.preventDefault();if(!name.trim())return;run(async()=>{const r=await rpc('friend_request_by_nickname',{p_nickname:name.trim()});const messages={sent:'Friend request sent.','now friends':'You are now friends.','already friends':'Already friends.','already sent':'Request already pending.','no such player':'Username not found.',"that's you":"You cannot add yourself."};if(!alive.current)return;setMessage(messages[r]||String(r||'Request not sent.'));if(r==='sent'||r==='now friends'){setName('');setTab(r==='sent'?'requests':'friend');}});};
 const change=(f,action)=>run(()=>rpc(action,{p_user:f.user_id}));
 const answer=(f,accept)=>run(()=>rpc('friend_respond',{p_id:f.id,p_accept:accept}));
 const list=(rows||[]).filter(f=>tab==='requests'?['incoming','outgoing'].includes(f.kind):f.kind===tab).sort((a,b)=>Number(online(b))-Number(online(a))||String(a.nickname||'').localeCompare(String(b.nickname||'')));
 const requests=(rows||[]).filter(f=>f.kind==='incoming').length;
 const members=party?.members||[],full=members.length>=4;
 const invitationKey=f=>party?.id+':'+f.user_id;
 function invite(f){run(async()=>{const key=invitationKey(f);const result=await rpc('soul_harvest_party_invite',{action:'send',target:f.user_id});if(!result?.sent)throw Error('Invitation was not sent.');if(alive.current){setSent(s=>({...s,[key]:true}));setMessage('Invitation sent to '+f.nickname+'.');}});}
 function acceptInvite(i){run(async()=>{const result=await rpc('soul_harvest_party_invite',{action:'accept',target:i.id});if(!result?.joined)throw Error('Could not join the party.');if(alive.current){onInviteCount?.(0);onPartyJoined?.();}});}
 const tabs=[['friend','Friends'],['invites','Invites'+(invites.length?' ('+invites.length+')':'')],['requests','Requests'+(requests?' ('+requests+')':'')],['manage','Manage']];
 return <div className="sh-mp-overlay"><section className="sh-auth-card sh-mp-panel" role="dialog" aria-modal="true" aria-label="Friends and party invitations">
  <header className="sh-mp-header"><div><p className="sh-mp-kicker">PLAYVOLT · SOCIAL</p><h2>{fromParty?'Invite friends':'Friends & Social'}</h2></div><button className="sh-mp-small" disabled={busy} onClick={onClose}>{fromParty?'Back to party':'Back'}</button></header>
  <nav className="sh-mp-tabs sh-mp-social-tabs" aria-label="Social navigation">{tabs.map(([id,label])=><button key={id} aria-pressed={tab===id} disabled={busy} onClick={()=>{setTab(id);setConfirm(null);setMessage('');}}>{label}</button>)}</nav>
  <div className="sh-mp-content">
  {tab==='friend'?<>
   {party?<div className="sh-mp-player"><div><strong>Your party</strong><small>{members.length}/4 players · {full?'Party full':'Invite available friends'}</small></div></div>:<p>Create or join a party before sending invitations.</p>}
   {!rows?<p role="status">Loading friends…</p>:!list.length?<><p>No friends yet.</p><button className="sh-mp-small" onClick={()=>setTab('manage')}>Add by username</button></>:list.map(f=>{const inParty=members.some(m=>m.id===f.user_id),alreadySent=Boolean(sent[invitationKey(f)]);return <div key={f.user_id} className="sh-mp-player"><div><strong>{f.nickname}</strong><small className={online(f)?'sh-mp-ready':''}>{online(f)?'Online'+(f.activity==='game'?' · In game':''):'Offline'}</small></div><button className="sh-mp-small" disabled={busy||!party||full||inParty||alreadySent} onClick={()=>invite(f)}>{inParty?'In party':alreadySent?'Sent':full?'Full':'Invite'}</button></div>;})}
  </>:tab==='invites'?<>
   <h3>Party invitations</h3>
   {party&&invites.length>0&&<p>Leave your current party before accepting another invitation.</p>}
   {!rows?<p role="status">Loading invitations…</p>:invites.length===0?<p>No pending party invitations.</p>:invites.map(i=><div className="sh-mp-social-card" key={i.id}><strong>{i.name} invited you to a co-op party.</strong><div className="sh-mp-button-row"><button className="sh-mp-small" disabled={busy||Boolean(party)} onClick={()=>acceptInvite(i)}>Accept</button><button className="sh-mp-small" disabled={busy} onClick={()=>run(()=>rpc('soul_harvest_party_invite',{action:'decline',target:i.id}))}>Decline</button></div></div>)}
  </>:tab==='requests'?<>
   <h3>Friend requests</h3>
   {!rows?<p role="status">Loading requests…</p>:!list.length?<p>No pending friend requests.</p>:list.map(f=><div key={f.user_id} className="sh-mp-social-card"><strong>{f.nickname}</strong><small>{f.kind==='incoming'?'Incoming request':'Request sent'}</small><div className="sh-mp-button-row">{f.kind==='incoming'?<><button className="sh-mp-small" disabled={busy} onClick={()=>answer(f,true)}>Accept</button><button className="sh-mp-small" disabled={busy} onClick={()=>answer(f,false)}>Decline</button></>:<button className="sh-mp-small" disabled={busy} onClick={()=>change(f,'friend_remove')}>Cancel request</button>}</div></div>)}
  </>:<>
   <form className="sh-mp-join" onSubmit={add}><label htmlFor="sh-friend-name">Add by username</label><input id="sh-friend-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Username" autoComplete="off" maxLength={80}/><button className="sh-auth-primary" disabled={busy||!name.trim()}>Add friend</button></form>
   <h3>Manage friends</h3>
   {(rows||[]).filter(f=>f.kind==='friend').map(f=><div className="sh-mp-social-card" key={f.user_id}><strong>{f.nickname}</strong><div className="sh-mp-button-row"><button className="sh-mp-small" disabled={busy} onClick={()=>setConfirm({f,action:'friend_remove',label:'Remove'})}>Remove</button><button className="sh-mp-small" disabled={busy} onClick={()=>setConfirm({f,action:'friend_block',label:'Block'})}>Block</button></div></div>)}
   <h3>Blocked players</h3>
   {(rows||[]).filter(f=>f.kind==='blocked').length===0?<p>No blocked players.</p>:(rows||[]).filter(f=>f.kind==='blocked').map(f=><div className="sh-mp-player" key={f.user_id}><strong>{f.nickname}</strong><button className="sh-mp-small" disabled={busy} onClick={()=>change(f,'friend_unblock')}>Unblock</button></div>)}
  </>}
  </div>
  {confirm&&<div className="sh-mp-social-card" role="alertdialog" aria-label={confirm.label+' '+confirm.f.nickname}><strong>{confirm.label} {confirm.f.nickname}?</strong><div className="sh-mp-button-row"><button className="sh-mp-small sh-mp-danger" disabled={busy} onClick={()=>{change(confirm.f,confirm.action);setConfirm(null);}}>Confirm</button><button className="sh-mp-small" onClick={()=>setConfirm(null)}>Cancel</button></div></div>}
  {message&&<p className="sh-mp-message" role="status">{message}</p>}
  {fromParty&&<footer className="sh-mp-actions"><button className="sh-auth-primary" disabled={busy} onClick={onClose}>Return to party</button></footer>}
 </section></div>;
}
