import React,{useState,useEffect,useRef} from 'react';
import {adminTap} from './adminTap.js';
import {checkAdmin,adminRoles} from './onlineApi.js';
import {t} from './i18n.js';
const KEY='bluff_admin_view_v1';
function read(){try{return sessionStorage.getItem(KEY)}catch{return null}}
function write(id){try{id?sessionStorage.setItem(KEY,id):sessionStorage.removeItem(KEY)}catch{}}
const LABELS={crewmate:'Crewmate',imposter:'Imposter',confused:'Confused player',detective:'Detective',accomplice:'Accomplice'};
const ICONS={crewmate:'🛡️',imposter:'😈',confused:'🌀',detective:'🕵️',accomplice:'🐍'};
// Server checks the shared admin list on every privileged read. Never store
// roles in session storage or add them to the normal game snapshot.
export function useAdminView(account,seat,state){
 const uid=account.user?.id||null,eligible=!!(uid&&seat?.registered&&!account.loading);
 const [owner,setOwner]=useState(null),[snapshot,setSnapshot]=useState(null),[notice,setNotice]=useState('');
 const epoch=useRef(0),taps=useRef([]),quiet=useRef(0),checking=useRef(false);
 const context=useRef({uid,eligible});context.current={uid,eligible};
 const enabled=eligible&&owner===uid;
 function disable(){epoch.current++;write(null);setOwner(null);setSnapshot(null);}
 useEffect(()=>{let active=true;epoch.current++;setOwner(null);setSnapshot(null);setNotice('');taps.current=[];quiet.current=0;
  if(!eligible){if(!account.loading)write(null);return;}
  if(read()===uid)checkAdmin().then(ok=>{if(active&&ok)setOwner(uid);else if(active)write(null)}).catch(()=>{if(active)write(null)});
  else write(null);
  return()=>{active=false;epoch.current++};
 },[uid,eligible,account.loading]);
 async function tap(){
  if(!eligible||checking.current)return;
  const now=Date.now();if(now<quiet.current)return;
  const next=adminTap(taps.current,now,enabled);taps.current=next.taps;if(!next.toggle)return;
  quiet.current=now+1000;
  if(enabled){disable();setNotice('Admin view off');return;}
  checking.current=true;const request=epoch.current;
  try{if(await checkAdmin()&&request===epoch.current&&context.current.uid===uid&&context.current.eligible){write(uid);setOwner(uid);setNotice('Admin view on')}}
  catch{}finally{checking.current=false}
 }
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),1600);return()=>clearTimeout(timer)},[notice]);
 const gameId=state?.gameId,code=seat?.code,token=seat?.token,live=!!(gameId&&state.phase!=='lobby'&&state.phase!=='reveal');
 useEffect(()=>{setSnapshot(null);if(!enabled||!live)return;let active=true,busy=false;
  const fetchRoles=async()=>{if(busy||!active)return;busy=true;try{const r=await adminRoles(seat,gameId);if(active)setSnapshot(r?.gameId===gameId&&Array.isArray(r.roles)?{uid,token,gameId,roles:r.roles}:null)}
  catch(e){if(active){setSnapshot(null);if(/not available|not authorized|permission denied|sign in/i.test(e.message||''))disable();}}finally{busy=false}};
  fetchRoles();const timer=setInterval(fetchRoles,5000);return()=>{active=false;clearInterval(timer)};
 },[enabled,live,gameId,code,token,uid]);
 return {tap,notice:eligible?notice:'',roles:enabled&&live&&snapshot?.uid===uid&&snapshot?.token===token&&snapshot?.gameId===gameId?snapshot.roles:null};
}
export function AdminRoles({roles,players,notice}){
 return <>{notice&&<div className="bluff-admin-note" role="status">{t(notice)}</div>}{roles?.length>0&&<section className="panel bluff-admin-roles"><small>{t('Admin view · private')}</small>{roles.map(r=>{const p=players.find(p=>p.id===r.id);return p?<div key={r.id}><span>{ICONS[r.role]||'🎭'} {p.name}</span><strong>{t(LABELS[r.role]||r.role)}</strong></div>:null})}</section>}</>;
}
