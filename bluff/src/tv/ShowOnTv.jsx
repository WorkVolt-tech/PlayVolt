import {t} from '../i18n.js';
import React,{useState} from 'react';
import {tvAction} from '../onlineApi.js';
import TvSetupGuide from './TvSetupGuide.jsx';
import './tv.css';
const clean=v=>v.toUpperCase().replace(/[^ACDEFHJKMNPRTUVWXY34679]/g,'').slice(0,6);
export default function ShowOnTv({seat,close}){
 const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
 async function connect(e){e.preventDefault();if(code.length!==6||busy)return;setBusy(true);setStatus('');setError('');try{await tvAction('pair',{code,seat});setCode('');setStatus('✓ TV connected to this room.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function revoke(){if(busy)return;setBusy(true);setError('');setStatus('');try{await tvAction('revoke',{seat});setStatus('All TV displays disconnected.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <div className="overlay" role="dialog" aria-modal="true" aria-label={t("Connect a television")}><section className="panel tv-phone-panel"><div className="tv-phone-title"><h2>{t("📺 Show on TV")}</h2><button className="leave" onClick={close}>{t("Close")}</button></div>{seat&&<><p>{t("Open this address in your TV browser or a laptop connected to the television:")}</p><strong className="tv-phone-address">{location.host}/tv</strong><form className="bluff-tv-pair-form" onSubmit={connect}><label htmlFor="pair-tv-code">{t("Enter the six characters shown on the TV")}</label><input id="pair-tv-code" value={code} onChange={e=>{setCode(clean(e.target.value));setStatus('');setError('')}} placeholder="ABCDEF" maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false}/><button className="button" disabled={busy||code.length!==6}>{busy?t('Connecting…'):t('Connect TV')}</button></form>{status&&<p role="status" className="tv-success">{t(status)}</p>}{error&&<p role="alert" className="online-error">{t(error)}</p>}<p className="notice">{t("The TV displays public information only. Secret words, roles and clues remain on players' phones until the results.")}</p><button className="button secondary" disabled={busy} onClick={revoke}>{t("Disconnect all TVs")}</button></>}<TvSetupGuide/><a className="button secondary tv-entry-link" href="/tv" target="_blank" rel="noopener noreferrer">{t("Open TV screen")}</a></section></div>
}
