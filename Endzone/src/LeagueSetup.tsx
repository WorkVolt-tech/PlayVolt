import React,{useRef,useState} from 'react';
import {db} from './db';
import {formatCode,leagueError,schedulePreview,startBlocker,validSnapshot,type Lang,type LeagueSnapshot} from './leagueView';

/** Coach-only: create or join a league, then the pre-season lobby. */
export function LeagueSetup({lang,snapshot,onChange}:{lang:Lang;snapshot:LeagueSnapshot;onChange:(s:LeagueSnapshot)=>void}){
 const fr=lang==='fr';
 const [mode,setMode]=useState<'create'|'join'>('create'),[name,setName]=useState(''),[teams,setTeams]=useState(8),[format,setFormat]=useState<'single'|'double'>('single'),[code,setCode]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[copied,setCopied]=useState(false),[confirmLeave,setConfirmLeave]=useState(false);
 // Same request ID until the server confirms, so a lost reply can be retried safely.
 const pending=useRef<{id:string;name:string;teams:number;format:string}|null>(null);
 async function run(rpc:string,args:Record<string,unknown>){
  if(busy)return;setBusy(true);setError(null);
  try{
   const {data,error:e}=await db.rpc(rpc,args);
   if(e){setError(leagueError(e.message??e.code,lang));return;}
   const snap=data&&typeof data==='object'&&'snapshot' in data?(data as {snapshot:unknown}).snapshot:data;
   if(data&&typeof data==='object'&&'error' in data)setError(leagueError(String((data as {error:unknown}).error),lang));
   if(!validSnapshot(snap)){setError(leagueError(undefined,lang));return;}
   if(rpc==='endzone_create_league')pending.current=null;
   setConfirmLeave(false);onChange(snap);
  }catch{setError(leagueError(undefined,lang));}
  finally{setBusy(false);}
 }
 function create(e:React.FormEvent){
  e.preventDefault();
  const n=name.trim(),p=pending.current;
  if(!p||p.name!==n||p.teams!==teams||p.format!==format)pending.current={id:crypto.randomUUID(),name:n,teams,format};
  void run('endzone_create_league',{p_request:pending.current!.id,p_name:n,p_max_teams:teams,p_format:format});
 }
 const l=snapshot.active;
 if(l&&l.status==='open'){
  const blocker=startBlocker(l,lang),preview=schedulePreview(l.members.length,l.format);
  return <div className="league-lobby">
   <h3>{l.name}</h3>
   <div className="league-code"><span>{fr?'Code d’invitation':'Invite code'}</span><strong aria-label={fr?'Code d’invitation':'Invite code'}>{formatCode(l.inviteCode!)}</strong>
    <button type="button" onClick={()=>{void navigator.clipboard?.writeText(l.inviteCode!).then(()=>setCopied(true),()=>setCopied(false));}}>{copied?(fr?'Copié':'Copied'):(fr?'Copier':'Copy')}</button></div>
   <ul className="league-members" aria-label={fr?'Équipes':'Teams'}>{l.members.map(m=><li key={m.teamId} className={m.me?'league-mine':undefined}>
    <span className="league-swatch" style={{background:m.color}} aria-hidden="true"/>{m.name}{m.owner?<small> · {fr?'organisateur':'organiser'}</small>:null}</li>)}</ul>
   <p className="league-note">{l.members.length}/{l.maxTeams} {fr?'équipes':'teams'} · {l.format==='double'?(fr?'aller-retour':'home and away'):(fr?'un seul affrontement':'play each team once')}{preview.rounds>0?' · '+preview.rounds+' '+(fr?'rondes':'rounds'):''}</p>
   {l.isOwner&&<button type="button" className="primary" disabled={busy||blocker!==null} onClick={()=>void run('endzone_start_league',{p_league:l.leagueId})}>{fr?'Lancer la saison':'Start season'}</button>}
   {blocker&&<p className="league-note">{blocker}</p>}
   {!confirmLeave
    ?<button type="button" disabled={busy} onClick={()=>setConfirmLeave(true)}>{l.isOwner?(fr?'Annuler la ligue':'Cancel league'):(fr?'Quitter la ligue':'Leave league')}</button>
    :<div className="league-confirm"><span>{l.isOwner?(fr?'Annuler pour toutes les équipes?':'Cancel for every team?'):(fr?'Quitter cette ligue?':'Leave this league?')}</span>
      <button type="button" disabled={busy} onClick={()=>void run('endzone_leave_league',{p_league:l.leagueId})}>{fr?'Oui':'Yes'}</button>
      <button type="button" disabled={busy} onClick={()=>setConfirmLeave(false)}>{fr?'Non':'No'}</button></div>}
   {error&&<p role="alert">{error}</p>}
  </div>;
 }
 const preview=schedulePreview(teams,format);
 return <div className="league-setup">
  <div className="league-tabs" role="tablist">
   <button type="button" role="tab" aria-selected={mode==='create'} onClick={()=>{setMode('create');setError(null);}}>{fr?'Créer une ligue':'Create league'}</button>
   <button type="button" role="tab" aria-selected={mode==='join'} onClick={()=>{setMode('join');setError(null);}}>{fr?'Rejoindre':'Join league'}</button>
  </div>
  {mode==='create'?<form className="league-form" onSubmit={create}>
   <label>{fr?'Nom de la ligue':'League name'}<input value={name} onChange={e=>setName(e.target.value)} minLength={3} maxLength={40} required/></label>
   <label>{fr?'Équipes max.':'Max teams'}<select value={teams} onChange={e=>setTeams(Number(e.target.value))}>{Array.from({length:15},(_,i)=>i+2).map(n=><option key={n} value={n}>{n}</option>)}</select></label>
   <label>{fr?'Format':'Format'}<select value={format} onChange={e=>setFormat(e.target.value as 'single'|'double')}>
    <option value="single">{fr?'Un seul affrontement':'Play each team once'}</option><option value="double">{fr?'Aller-retour':'Home and away'}</option></select></label>
   <p className="league-note">{fr?'Jusqu’à ':'Up to '}{preview.rounds} {fr?'rondes, une par jour au maximum. Le calendrier est créé au lancement.':'rounds, at most one per day. The schedule is made when you start.'}</p>
   <button type="submit" className="primary" disabled={busy||name.trim().length<3}>{fr?'Créer':'Create'}</button>
  </form>:<form className="league-form" onSubmit={e=>{e.preventDefault();void run('endzone_join_league',{p_code:code});}}>
   <label>{fr?'Code d’invitation':'Invite code'}<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={11} placeholder="ABCDE-23456" required/></label>
   <button type="submit" className="primary" disabled={busy||code.replace(/[^A-Za-z0-9]/g,'').length!==10}>{fr?'Rejoindre':'Join'}</button>
  </form>}
  {error&&<p role="alert">{error}</p>}
 </div>;
}
