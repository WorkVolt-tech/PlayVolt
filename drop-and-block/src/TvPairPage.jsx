import React,{useEffect,useState} from 'react';
import {db} from './supabase.js';

function tvToken(){
 const key='drop_block_tv_device_v2';
 try{
  const saved=localStorage.getItem(key);
  if(/^[a-f0-9]{64}$/.test(saved||''))return saved;
 }catch{}
 const fresh=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 try{localStorage.setItem(key,fresh);}catch{}
 return fresh;
}

export function TvPairPage({onPaired}){
 const [token]=useState(tvToken);
 const [pair,setPair]=useState(null);
 const [problem,setProblem]=useState('');
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{
  let stopped=false,timer=null,current=null,controller=null;
  const later=(fn,ms)=>{if(!stopped)timer=setTimeout(fn,ms);};
  async function rpc(action,pairCode=''){
   const request=new AbortController();
   controller=request;
   const timeout=setTimeout(()=>request.abort(),6000);
   try{
    const {data,error}=await db.rpc('drop_block_tv_connect',{p_action:action,p_pair:pairCode,p_token:token}).abortSignal(request.signal);
    if(error||data?.error)throw Error(error?.message||data.error);
    return data;
   }finally{clearTimeout(timeout);if(controller===request)controller=null;}
  }
  async function start(){
   try{
    const data=await rpc('tv_start');
    if(stopped)return;
    current={...data,offset:new Date(data.serverTime).getTime()-Date.now()};
    setPair(current);setProblem('');later(check,1000);
   }catch(e){
    if(stopped)return;
    setProblem('Could not get TV code. '+e.message);later(start,5000);
   }
  }
  async function check(){
   if(!current||new Date(current.expiresAt).getTime()<=Date.now()+current.offset)return start();
   try{
    const result=await rpc('tv_check',current.pairCode);
    if(stopped)return;
    if(result.paired){
     onPaired({code:result.code,token:result.displayToken});
     return;
    }
    setProblem('');later(check,1000);
   }catch(e){
    if(stopped)return;
    if(/expired|not found/i.test(e.message))return start();
    setProblem('Reconnecting…');later(check,2000);
   }
  }
  void start();
  const tick=setInterval(()=>setNow(Date.now()),1000);
  return()=>{stopped=true;clearTimeout(timer);clearInterval(tick);controller?.abort();};
 },[token,onPaired]);
 const left=pair?Math.max(0,new Date(pair.expiresAt).getTime()-now-pair.offset):0;
 return <main className="tv-pair-page tv-pair-auto">
  <div className="tv-pair-panel">
   <div className="tv-logo">DROP <em>&amp;</em> BLOCK <small>BY PLAYVOLT</small></div>
   <h1>Connect this TV</h1>
   <div className="tv-generated-code" role="status" aria-label={pair?'TV code '+pair.pairCode:'Getting a code'}>
    {(pair?.pairCode||'····').split('').map((letter,i)=><span key={i}>{letter}</span>)}
   </div>
   {pair&&<p>New code in {Math.floor(left/60000)}:{String(Math.floor(left/1000)%60).padStart(2,'0')}</p>}
   <p>On your phone, open a room, tap <b>Show on TV</b> and enter this code.</p>
   {problem&&<p role="alert">{problem}</p>}
  </div>
 </main>;
}
