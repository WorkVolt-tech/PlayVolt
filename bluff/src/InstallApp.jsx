import React,{useState,useEffect} from 'react';
import {BluffIcon} from './Brand.jsx';
import {standalone,isIos,canInstall,onInstallChange,requestInstall} from './pwa.js';
export default function InstallApp(){
 const [,refresh]=useState(0),[help,setHelp]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{const off=onInstallChange(()=>refresh(x=>x+1));refresh(x=>x+1);return off},[]);
 if(standalone())return null;
 async function install(){if(busy)return;if(!canInstall()){setHelp(x=>!x);return}setBusy(true);setNotice('');try{const accepted=await requestInstall();if(accepted)setNotice('Installation accepted. Look for Bluff in your apps.');else setHelp(true)}finally{setBusy(false)}}
 return <section className="panel bluff-install"><div className="bluff-install-row"><BluffIcon/><div className="bluff-install-copy"><strong>Install Bluff</strong><small>Play from your home screen. No app store or account required.</small></div><button type="button" className="button secondary" onClick={install} disabled={busy}>{busy?'Opening…':canInstall()?'Install':'How to'}</button></div>{help&&<div className="bluff-install-help">{isIos()?<p>In Safari, tap <b>Share</b>, choose <b>Add to Home Screen</b>, then tap <b>Add</b>. If offered, keep Open as Web App enabled.</p>:<p>Open your browser menu and look for <b>Install app</b>, <b>Install Bluff</b> or <b>Add to Home screen</b>. If you don't see an install option, try Chrome or Edge.</p>}<p className="notice">Internet is required for online play.</p></div>}{notice&&<small role="status">{notice}</small>}</section>
}
