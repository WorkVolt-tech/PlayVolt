import React,{useEffect,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {createRoot} from 'react-dom/client';
import './style.css';
import './theme.css';
import {UpdatePrompt} from './UpdatePrompt';
import {copy} from './copy';
import {Career} from './Career';
import {CareerMatch} from './CareerMatch';
import type {CareerMatchSelection} from './careerMatchApi';
import {Practice} from './Practice';
import {Online} from './Online';
import {onlineCopy} from './onlineCopy';
import {practiceCopy} from './practiceCopy';
import {authCopy} from './authCopy';
import {db} from './db';
import logo from '../assets/branding/logo.webp?url';
function App(){
 const [lang,setLang]=useState<'en'|'fr'>(()=>navigator.language.startsWith('fr')?'fr':'en');
 const [session,setSession]=useState<Session|null|undefined>(undefined);
 const [match,setMatch]=useState<{owner:string;selection:CareerMatchSelection}|null>(null);
 const [practice,setPractice]=useState(false);
 const [online,setOnline]=useState(false);
 const [career,setCareer]=useState<'coach'|'athlete'|null>(null);
 const [mode,setMode]=useState<'login'|'signup'>('login');
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [nickname,setNickname]=useState('');
 const [busy,setBusy]=useState(false);const [error,setError]=useState(false);const [confirm,setConfirm]=useState(false);
 const t=copy[lang],a=authCopy[lang];
 useEffect(()=>{document.documentElement.lang=lang;},[lang]);
 useEffect(()=>{const {data:{subscription}}=db.auth.onAuthStateChange((_event,next)=>{setSession(next);});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{setCareer(null);setMatch(null);setPassword('');setError(false);setConfirm(false);},[session?.user.id]);
 async function submit(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError(false);setConfirm(false);
 try{if(mode==='signup'){const {data,error}=await db.auth.signUp({email:email.trim(),password,options:{data:{nickname:nickname.trim()}}});if(error)throw error;if(!data.session)setConfirm(true);}
 else{const {error}=await db.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;}setPassword('');}catch{setError(true);}finally{setBusy(false);}}
 async function logout(){setBusy(true);setError(false);try{const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;}catch{setError(true);}finally{setBusy(false);}}
 const update=<UpdatePrompt lang={lang} blocked={busy||!!match||online||practice}/>;
 if(match&&session&&match.owner===session.user.id)return <>{update}<main className="practice-shell"><CareerMatch key={match.selection.invitationId} lang={lang} selection={match.selection} accessToken={session.access_token} onBack={()=>setMatch(null)}/></main></>;
 if(online)return <>{update}<main className="practice-shell"><Online lang={lang} onBack={()=>setOnline(false)} account={session?{id:session.user.id,accessToken:session.access_token}:undefined}/></main></>;
 if(practice)return <>{update}<main className="practice-shell"><Practice lang={lang} onBack={()=>setPractice(false)}/></main></>;
 return <>{update}<main><header><span>PLAYVOLT / ENDZONE</span><button onClick={()=>setLang(lang==='en'?'fr':'en')}>{lang==='en'?'FR':'EN'}</button></header><img className="logo" src={logo} alt="PlayVolt Endzone"/>
 <div className="practice-entry"><button onClick={()=>setPractice(true)}>{practiceCopy[lang].enter}</button><button onClick={()=>setOnline(true)}>{onlineCopy[lang].enter}</button></div>
 {session===undefined?<p role="status">{a.loading}</p>:!session?<><h1>{t.title}</h1><p>{a.intro}</p><div className="auth-tabs">{(['login','signup'] as const).map(m=><button key={m} disabled={busy} aria-pressed={mode===m} onClick={()=>{setMode(m);setError(false);setConfirm(false);setPassword('');}}>{a[m]}</button>)}</div><form className="auth-form" onSubmit={submit}>{mode==='signup'&&<label>{a.nickname}<input autoComplete="nickname" required minLength={2} maxLength={16} value={nickname} onChange={e=>setNickname(e.target.value)}/></label>}<label>{a.email}<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>{a.password}<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?6:undefined} value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy||confirm} type="submit">{busy?a.busy:a[mode]}</button>{confirm&&<p role="status">{a.confirm}</p>}</form></>:<><div className="account"><span>{a.signed}: {session.user.email}</span><button disabled={busy} onClick={logout}>{a.logout}</button></div><Career key={session.user.id} lang={lang} userId={session.user.id} onMatch={selection=>setMatch({owner:session.user.id,selection})}/></>}{error&&<p role="alert">{a.failed}</p>}</main></>;
}
createRoot(document.getElementById('root')!).render(<App/>);