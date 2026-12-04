import {t} from './i18n.js';
import React,{useState,useEffect} from 'react';
import {BluffIcon} from './Brand.jsx';
import {standalone,isIos,canInstall,onInstallChange,requestInstall} from './pwa.js';
export default function InstallApp(){
 const [,refresh]=useState(0),[help,setHelp]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{const off=onInstallChange(()=>refresh(x=>x+1));refresh(x=>x+1);return off},[]);
 if(standalone())return null;
 async function install(){if(busy)return;if(!canInstall()){setHelp(x=>!x);return}setBusy(true);setNotice('');try{const accepted=await requestInstall();if(accepted)setNotice('Installation accepted. Look for Bluff in your apps.');else setHelp(true)}finally{setBusy(false)}}
 return <section className="panel bluff-install"><div className="bluff-install-row"><BluffIcon/><div className="bluff-install-copy"><strong>{t("Install Bluff")}</strong><small>{t("Play from your home screen. No app store or account required.")}</small></div><button type="button" className="button secondary" onClick={install} disabled={busy}>{busy?t('Opening…'):canInstall()?t('Install'):t('How to')}</button></div>{help&&<div className="bluff-install-help">{isIos()?<p>{t("In Safari, tap")} <b>{t("Share")}</b>{t(", choose")} <b>{t("Add to Home Screen")}</b>{t(", then tap")} <b>{t("Add")}</b>{t(". If offered, keep Open as Web App enabled.")}</p>:<p>{t("Open your browser menu and look for")} <b>{t("Install app")}</b>, <b>{t("Install Bluff")}</b> {t("or")} <b>{t("Add to Home screen")}</b>{t(". If you don't see an install option, try Chrome or Edge.")}</p>}<p className="notice">{t("Internet is required for online play.")}</p></div>}{notice&&<small role="status">{t(notice)}</small>}</section>
}
