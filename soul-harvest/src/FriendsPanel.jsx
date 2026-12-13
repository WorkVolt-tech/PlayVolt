import React,{useState,useEffect,useCallback,useRef} from 'react';
import {db} from './cloudCharacter.js';
const online=f=>!!f.last_seen&&Date.now()-new Date(f.last_seen).getTime()<180000;
async function rpc(name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message);return data;}
export default function FriendsPanel({onClose,onCount,onPartyJoined}){
 const [rows,setRows]=useState(null),[tab,setTab]=useState('friend'),[name,setName]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(null);
 const version=useRef(0);
 const [invites,setInvites]=useState([]),[party,setParty]=useState(null);
 const refresh=useCallback(async()=>{const v=++version.current;try{const [r,i,p]=await Promise.all([rpc('my_friends'),rpc('soul_harvest_party_invite',{action:'list'}),rpc('soul_harvest_party',{action:'status'})]);if(v!==version.current)return;setRows(r||[]);setInvites(i||[]);setParty(p);onCount?.((r||[]).filter(f=>f.kind==='incoming').length);}catch(e){if(v===version.current)setMessage(e.message);}},[onCount]);
 useEffect(()=>{refresh();const t=setInterval(refresh,10000);return()=>{clearInterval(t);version.current++;};},[refresh]);
 async function run(fn){if(busy)return;setBusy(true);setMessage('');try{await fn();await refresh();}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 const add=e=>{e.preventDefault();if(!name.trim())return;run(async()=>{const r=await rpc('friend_request_by_nickname',{p_nickname:name.trim()});const messages={sent:'Friend request sent.','now friends':'You are now friends.','already friends':'Already friends.','already sent':'Request already pending.','no such player':'Username not found.',"that's you":"You cannot add yourself."};setMessage(messages[r]||String(r||'Request not sent.'));if(r==='sent'||r==='now friends')setName('');});};
 const change=(f,action)=>run(()=>rpc(action,{p_user:f.user_id}));
 const answer=(f,accept)=>run(()=>rpc('friend_respond',{p_id:f.id,p_accept:accept}));
 const list=(rows||[]).filter(f=>tab==='requests'?['incoming','outgoing'].includes(f.kind):f.kind===tab).sort((a,b)=>Number(online(b))-Number(online(a))||a.nickname.localeCompare(b.nickname));
 return <div role="dialog" aria-modal="true" aria-label="Friends and social" style={{position:'fixed',inset:0,zIndex:1100,background:'#100b17ed',display:'grid',placeItems:'center',padding:'max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))'}}>
 <section className="sh-party-panel" style={{width:'min(100%,440px)',maxHeight:'84dvh',overflow:'auto',padding:18,border:'1px solid #9b8055',borderRadius:12,background:'#201529'}}>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><h2>Friends &amp; Social</h2><button onClick={onClose}>Close</button></div>
 <p>Shared PlayVolt friends · Online status updates automatically.</p>
 {invites.map(i=><div key={i.id} style={{padding:10,border:'1px solid #9b8055',marginBottom:8}}><strong>{i.name} invited you to a co-op party.</strong><div><button disabled={busy} onClick={()=>run(async()=>{await rpc('soul_harvest_party_invite',{action:'accept',target:i.id});onPartyJoined?.();})}>Accept</button><button disabled={busy} onClick={()=>run(()=>rpc('soul_harvest_party_invite',{action:'decline',target:i.id}))}>Decline</button></div></div>)}
 <form onSubmit={add}><label htmlFor="sh-friend-name">Add by username</label><div style={{display:'flex',gap:6}}><input id="sh-friend-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Username" autoComplete="off" maxLength={80} style={{minWidth:0,flex:1}}/><button disabled={busy||!name.trim()}>Add</button></div></form>
 {!party&&<p>Create or join a party before inviting friends.</p>}
 <div className="tabs">{[['friend','Friends'],['requests','Requests'],['blocked','Blocked']].map(([id,label])=><button key={id} className={'tab '+(tab===id?'on':'')} onClick={()=>setTab(id)}>{label}{id==='requests'&&rows?.some(f=>f.kind==='incoming')?' ('+rows.filter(f=>f.kind==='incoming').length+')':''}</button>)}</div>
 {message&&<p role="status">{message}</p>}
 {!rows?<p>Loading friends…</p>:!list.length?<p>No {tab==='friend'?'friends':tab==='requests'?'pending requests':'blocked players'}.</p>:list.map(f=><div key={f.user_id} style={{borderBottom:'1px solid #65536a',padding:'10px 0'}}><strong>{f.nickname}</strong><p style={{color:online(f)?'#8ee0a8':'#b7a9be'}}>{f.kind==='friend'?(online(f)?'● Online'+(f.activity==='game'?' · In game':''):'○ Offline'):f.kind==='incoming'?'Incoming request':f.kind==='outgoing'?'Request sent':'Blocked'}</p>
 {f.kind==='incoming'&&<><button disabled={busy} onClick={()=>answer(f,true)}>Accept</button><button disabled={busy} onClick={()=>answer(f,false)}>Decline</button></>}
 {f.kind==='outgoing'&&<button disabled={busy} onClick={()=>change(f,'friend_remove')}>Cancel request</button>}
 {f.kind==='friend'&&<button disabled={busy||!party||party.members.length>=4||party.members.some(m=>m.id===f.user_id)} onClick={()=>run(async()=>{await rpc('soul_harvest_party_invite',{action:'send',target:f.user_id});setMessage('Party invitation sent to '+f.nickname);})}>Invite to party</button>}
 {f.kind==='friend'&&<button disabled={busy} onClick={()=>setConfirm({f,action:'friend_remove',label:'Remove'})}>Remove</button>}
 {f.kind==='blocked'?<button disabled={busy} onClick={()=>change(f,'friend_unblock')}>Unblock</button>:<button disabled={busy} onClick={()=>setConfirm({f,action:'friend_block',label:'Block'})}>Block</button>}
 </div>)}
 {confirm&&<div role="alertdialog" style={{padding:12,border:'1px solid #b58b50',marginTop:12}}><p>{confirm.label} {confirm.f.nickname}?</p><button disabled={busy} onClick={()=>{change(confirm.f,confirm.action);setConfirm(null);}}>Confirm</button><button onClick={()=>setConfirm(null)}>Cancel</button></div>}
 </section></div>;
}
