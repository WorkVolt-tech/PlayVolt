import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import type {CareerMatchSelection} from './careerMatchApi';

// Step 108: computer-run teams a coach can play at any time (tiers 1–8, mixed rosters).
export type CpuTeam={teamId:string;name:string;coach:string;color:string;tier:number;strength:number;record:{wins:number;losses:number};vsYou:{wins:number;losses:number}};
export type CpuList={teams:CpuTeam[];open:{matchId:string;teamId:string;team:string;status:string}|null;franchise:string|null;you?:{strength:number|null;tier:number}|null};

const errors:Record<string,[string,string]>={
 ROSTER_LOCKED:['Your roster is in another match right now.','Votre effectif joue déjà un autre match.'],
 CPU_MATCH_OPEN:['Finish your open computer match first.','Terminez d’abord votre match contre l’ordinateur en cours.'],
 FRANCHISE_REQUIRED:['Create a franchise first.','Créez d’abord une franchise.'],
};
export function cpuError(message:string,fr:boolean){const e=errors[message];return e?e[fr?1:0]:(fr?'Impossible de lancer le match.':'Could not start the match.');}
export function strengthLabel(s:number,fr:boolean){return s>=74?(fr?'Élite':'Elite'):s>=68?(fr?'Fort':'Strong'):s>=62?(fr?'Solide':'Solid'):(fr?'Débutant':'Beginner');}

// Step 114: the coach's last 10 settled computer games (endzone_cpu_match_history, coach is always home).
export type CpuGame={matchId:string;team:string;score:{home:number;away:number}|null;closedAt:string;coachXp:number|null};
export function gameLine(g:CpuGame,fr:boolean){
 const h=g.score?.home,a=g.score?.away,res=typeof h!=='number'||typeof a!=='number'?'—':h>a?(fr?'V':'W'):h<a?(fr?'D':'L'):(fr?'N':'T');
 return res+' '+(typeof h==='number'&&typeof a==='number'?h+'–'+a:'')+(fr?' contre ':' vs ')+g.team+(typeof g.coachXp==='number'?' · '+(fr?'entraîneur':'coach')+' +'+g.coachXp+' XP':'');
}
function RecentGames({lang,reload}:{lang:'en'|'fr';reload:number}){
 const fr=lang==='fr',[games,setGames]=useState<CpuGame[]|null>(null);
 useEffect(()=>{let active=true;void db.rpc('endzone_cpu_match_history').then(({data,error})=>{if(active)setGames(!error&&Array.isArray(data)?data as CpuGame[]:[]);},()=>{if(active)setGames([]);});return()=>{active=false;};},[reload]);
 if(!games?.length)return null;
 return <details className="cpu-recent"><summary>{fr?`Derniers matchs (${games.length})`:`Recent games (${games.length})`}</summary><ul className="zb-games">{games.map(g=><li key={g.matchId}>{gameLine(g,fr)} · {new Date(g.closedAt).toLocaleDateString(fr?'fr-CA':'en-CA',{month:'short',day:'numeric'})}</li>)}</ul></details>;
}

export function ComputerTeams({lang,onMatch}:{lang:'en'|'fr';onMatch:(selection:CareerMatchSelection)=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[list,setList]=useState<CpuList|null>(null),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0),lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;setStatus('loading');void(async()=>{const {data,error}=await db.rpc('endzone_cpu_teams');if(!active)return;if(error||!data){setStatus('error');return;}setList(data as CpuList);setStatus('ready');})();return()=>{active=false;};},[open,reload]);
 async function play(t:CpuTeam){
  if(lock.current)return;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc('endzone_challenge_cpu',{p_team:t.teamId,p_request:crypto.randomUUID()});
   if(error||!data){setNotice(cpuError(error?.message??'',fr));setReload(n=>n+1);return;}
   const r=data as {matchId:string;homeTeam:string;awayTeam:string};onMatch({invitationId:r.matchId,homeTeam:r.homeTeam,awayTeam:r.awayTeam});
  }finally{lock.current=false;setBusy(false);}
 }
 const o=list?.open;
 return <div className="career-panel"><button onClick={()=>setOpen(v=>!v)}>{fr?'Jouer contre l’ordinateur':'Play a computer team'}</button>
  {open&&(status==='ready'&&list?<>
   <small>{fr?'Des équipes dirigées par l’ordinateur, du niveau débutant à l’élite. Vos joueurs gagnent de l’XP et progressent; votre franchise reçoit 60 % de l’XP d’un match entre entraîneurs, sans effet sur le classement.':'Computer-run teams, beginner to elite. Your players earn XP and grow; your franchise gets 60% of a coach match’s XP, and the league standings are not affected.'}</small>
   {list.you&&<p className="cpu-you" data-your-tier={list.you.tier}><b>{fr?'Votre équipe':'Your team'}: {fr?'niveau':'tier'} {list.you.tier}/10</b> · {fr?'force':'strength'} {list.you.strength??'—'}<br/><small>{fr?'Les équipes de l’ordinateur vont du niveau 1 à 8; seules les équipes des vrais entraîneurs atteignent les niveaux 9 et 10.':'Computer teams range from tier 1 to 8; only real coaches’ teams reach tiers 9 and 10.'}</small></p>}
   {o&&<div className="coach-item"><span>{fr?'Match en cours':'Open match'} · {list.franchise} vs {o.team}</span><button className="primary" disabled={busy} onClick={()=>onMatch({invitationId:o.matchId,homeTeam:list.franchise??'',awayTeam:o.team})}>{fr?'Ouvrir le match':'Open match'}</button></div>}
   <RecentGames lang={lang} reload={reload}/>
   <div className="cpu-teams">{list.teams.map(t=><div key={t.teamId} className="coach-item cpu-team" data-cpu-team={t.tier}>
    <span><b style={{color:t.color}}>■</b> {t.name}</span>
    <small>{fr?'Niveau':'Tier'} {t.tier} · {t.coach} · {strengthLabel(t.strength,fr)} ({fr?'force':'strength'} {t.strength}) · {fr?'Bilan':'Record'} {t.record.wins}-{t.record.losses} · {fr?'Contre vous':'Vs you'} {t.vsYou.wins}-{t.vsYou.losses}</small>
    <button disabled={busy||!!o} onClick={()=>void play(t)}>{fr?'Jouer':'Play'}</button>
   </div>)}</div>
  </>:<small>{status==='error'?(fr?'Équipes de l’ordinateur indisponibles.':'Computer teams unavailable.'):(fr?'Chargement…':'Loading…')}</small>)}
  {open&&<button disabled={busy} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>}
  {open&&notice&&<p role="status">{notice}</p>}
 </div>;
}
