import React,{useEffect,useState} from 'react';
import {db} from './supabase.js';
export function TvPairHost({room}){
 const [info,setInfo]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{setInfo(null);setError('');},[room?.code]);
 const generate=async()=>{
  if(busy||!room?.host)return;
  setBusy(true);setError('');
  try{
   const {data,error:rpcError}=await db.rpc('drop_block_create_tv_pair',{p_code:room.code});
   if(rpcError)throw rpcError;
   setInfo(data);
  }catch(err){setError(err?.message||'Could not generate TV pairing code.');}
  finally{setBusy(false);}
 };
 const apkUrl='https://playvolt-drop-and-block.pages.dev/firetv.apk';
 const downloaderCode=null;
 return <div className="tv-pair-host">
  {!room&&<section className="tv-install-guide" aria-label="Install Drop and Block TV">
   <h3>📺 Install Drop &amp; Block TV</h3>
   <div className="tv-install-download-address">
    <span>Downloader code</span>
    <strong>{downloaderCode||'Pending registration'}</strong>
    <a href={apkUrl}>Download APK directly</a>
    <small>{apkUrl}</small>
   </div>
   <p>Open Downloader on your Fire Stick, enter {downloaderCode?'the code':'the APK address above'} and install the app.</p>
  </section>}
  {room&&<section className="tv-connect-guide" aria-label="Connect TV">
   <p>Open the TV app and enter the room and pairing codes.</p>
   {room.host&&<button className="btn primary" type="button" onClick={generate}
     disabled={busy}>{busy?'Generating…':info?'Generate new code':'Generate pairing code'}</button>}
   <div className="tv-pair-info" role="status">
    <div><small>ROOM CODE</small><strong>{room.code}</strong></div>
    {info?.pairCode&&<><div><small>TV PAIRING CODE</small><strong className="pair-code">{info.pairCode}</strong></div>
    <small>One use · Expires in 10 minutes</small></>}
   </div>
   {!room.host&&<p className="tv-pair-muted">Ask the host for the pairing code.</p>}
   {error&&<div className="notification" role="alert">{error}</div>}
  </section>}
 </div>;
}
