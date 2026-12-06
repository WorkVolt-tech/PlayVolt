import React,{useEffect,useRef,useState} from 'react';
import {db,readGuestSession} from './supabase.js';

export function TvPairHost({room}){
 const [code,setCode]=useState('');
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 const [paired,setPaired]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{setCode('');setPaired(false);setError('');},[room?.code]);
 const connect=async e=>{
  e.preventDefault();
  if(pending.current||code.length!==4||!room)return;
  pending.current=true;
  setBusy(true);setError('');setPaired(false);
  try{
   const {data:{session},error:authError}=await db.auth.getSession();
   if(authError)throw authError;
   const {data,error:rpcError}=await db.rpc('drop_block_tv_connect',{
    p_action:'tv_pair',p_pair:code,p_room:room.code,p_guest:session?.user?'':readGuestSession()?.token||''
   });
   if(rpcError)throw rpcError;
   if(data?.error||!data?.paired)throw Error(data?.error||'Could not connect TV');
   setPaired(true);
  }catch(err){setError(err?.message||'Could not connect TV.');}
  finally{pending.current=false;setBusy(false);}
 };
 const apkUrl='https://playvolt-drop-and-block.pages.dev/tv.apk';
 return <div className="tv-pair-host">
  {room&&<section className="tv-connect-guide" aria-label="Show on TV">
   <form className="tv-phone-pair" onSubmit={connect}>
    <label htmlFor="drop-block-tv-code">Enter the 4-letter code shown on your TV.</label>
    <input id="drop-block-tv-code" value={code} disabled={busy} maxLength={4} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" spellCheck={false} required
     onChange={e=>{setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,4));setPaired(false);setError('');}}/>
    <button className="btn primary" type="submit" disabled={busy||code.length!==4}>{busy?'Connecting…':'Connect TV'}</button>
   </form>
   {paired&&<p role="status">TV connected!</p>}
   {error&&<div className="notification" role="alert">{error}</div>}
  </section>}
  <section className="tv-install-guide" aria-label="Install Drop and Block TV">
   <h3>📺 Install Drop &amp; Block TV</h3>
   <div className="tv-install-download-address">
    <span>Downloader code</span>
    <strong>1593544</strong>
    <a href={apkUrl}>Download APK directly</a>
   </div>
   <p>Open Downloader on your Fire Stick, enter the code and install the app.</p>
  </section>
 </div>;
}
