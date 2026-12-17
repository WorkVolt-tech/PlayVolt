import React,{useEffect,useState} from 'react';
import {isUpdate} from './updateVersion';
export function UpdatePrompt({lang,blocked}:{lang:'en'|'fr';blocked:boolean}){
 const [available,setAvailable]=useState(false);
 const [later,setLater]=useState(false);
 useEffect(()=>{
  const current=document.querySelector('meta[name="endzone-version"]')?.getAttribute('content')??'';
  if(!current)return;
  let disposed=false,busy=false;
  async function check(){
   if(disposed||busy||document.hidden)return;
   busy=true;
   try{
    const response=await fetch('/version.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)return;
    const data=await response.json();
    if(!disposed&&isUpdate(current,data.version))setAvailable(true);
   }catch{}finally{busy=false;}
  }
  void check();
  const timer=window.setInterval(check,60000);
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
  return()=>{disposed=true;window.clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};
 },[]);
 if(!available||later||blocked)return null;
 const fr=lang==='fr';
 return <aside role="alert" style={{position:'fixed',bottom:16,left:'50%',transform:'translateX(-50%)',width:'min(400px, 92vw)',zIndex:1000,padding:16,borderRadius:12,background:'#102338',color:'white',border:'1px solid #63c8ef',boxSizing:'border-box'}}>
  <strong>{fr?'Mise à jour disponible':'Update available'}</strong>
  <p>{fr?'Une nouvelle version est disponible. Actualiser maintenant ?':'A new version of Endzone is available. Refresh now?'}</p>
  <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}><button onClick={()=>setLater(true)}>{fr?'Plus tard':'Later'}</button><button className="primary" onClick={()=>window.location.reload()}>{fr?'Actualiser':'Refresh now'}</button></div>
 </aside>;
}
