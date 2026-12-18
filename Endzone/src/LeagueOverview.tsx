import React,{useEffect,useState} from 'react';
import {db} from './db';
import {diff,gameAction,nextGame,pct,playoffRounds,record,roundLabel,rounds,statusLabel,validOverview,validSnapshot,type Lang,type LeagueOverview as Overview,type LeagueSnapshot} from './leagueView';
import {LeagueSetup} from './LeagueSetup';
import type {CareerMatchSelection} from './careerMatchApi';

/** Read-only league schedule and standings for the caller's team(s). */
export function LeagueOverview({lang,onPlay}:{lang:Lang;onPlay?:(s:CareerMatchSelection)=>void}){
 const fr=lang==='fr';
 const [open,setOpen]=useState(false),[tab,setTab]=useState<'standings'|'schedule'>('standings'),[season,setSeason]=useState<string|null>(null);
 const [data,setData]=useState<Overview|null>(null),[state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[reload,setReload]=useState(0),[snap,setSnap]=useState<LeagueSnapshot|null>(null),[acting,setActing]=useState(false),[actionError,setActionError]=useState<string|null>(null);
 useEffect(()=>{
  if(!open)return;
  let live=true;setState('loading');
  void (async()=>{
   try{
    // League setup is optional: an older database without it still shows the schedule.
    let s=await db.rpc('endzone_league_snapshot',{});
    // Playoffs advance on demand: the server checks results and opens the next round.
    const running=!s.error&&validSnapshot(s.data)?s.data.active:null;
    if(running?.status==='started'&&running.playoffStatus!=='complete'&&running.playoffStatus!=='skipped'){
     const a=await db.rpc('endzone_advance_league',{p_league:running.leagueId});
     if(!a.error&&validSnapshot(a.data))s=a;
    }
    const {data:d,error}=await db.rpc('endzone_league_overview',{p_season:season});
    if(!live)return;
    if(error){setState(['PGRST202','42883'].includes(error.code)?'missing':'error');return;}
    if(!validOverview(d)){setState('error');return;}
    setSnap(!s.error&&validSnapshot(s.data)?s.data:null);setData(d);setState('ready');
   }catch{if(live)setState('error');}
  })();
  return()=>{live=false;};
 },[open,season,reload]);
 const name=(id:string)=>data?.teams.find(t=>t.id===id)?.name??'—';
 const mine=(id:string)=>Boolean(data?.teams.find(t=>t.id===id)?.mine);
 const date=(s:string)=>new Date(s).toLocaleString(fr?'fr-CA':'en-CA',{dateStyle:'medium',timeStyle:'short'});
 const total=data?playoffRounds(data.fixtures):0;
 const league=snap&&data?.season?[snap.active,...snap.recent].find(l=>l?.seasonId===data.season!.id)??null:null;
 const champion=league?.champion?name(league.champion):null;
 const next=data?nextGame(data.fixtures):null,action=onPlay?gameAction(next):null;
 // While waiting for the opponent, look again every 10 seconds.
 useEffect(()=>{if(!open||action!=='waiting')return;const t=window.setInterval(()=>setReload(n=>n+1),10000);return()=>window.clearInterval(t);},[open,action]);
 async function ready(){
  if(!next?.matchId||acting)return;setActing(true);setActionError(null);
  try{const {error}=await db.rpc('endzone_ready_league_fixture',{p_match:next.matchId});
   if(error)setActionError(readyError(error.message??'',fr));else setReload(n=>n+1);}
  catch{setActionError(readyError('',fr));}finally{setActing(false);}
 }
 return <section className="career-panel career-league" aria-label={fr?'Ligue':'League'}>
  <button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{fr?'Ligue : calendrier et classement':'League: schedule and standings'}</button>
  {open&&<>
   {state==='loading'&&<p role="status">{fr?'Chargement…':'Loading league…'}</p>}
   {state==='missing'&&<p>{fr?'Activation de la base requise.':'League requires database activation.'}</p>}
   {state==='error'&&<p role="alert">{fr?'Ligue indisponible.':'League unavailable.'}</p>}
   {(state==='missing'||state==='error')&&<button type="button" onClick={()=>setReload(x=>x+1)}>{fr?'Réessayer':'Retry'}</button>}
   {state==='ready'&&snap?.coach&&(!snap.active||snap.active.status==='open')&&<LeagueSetup lang={lang} snapshot={snap} onChange={x=>{setSnap(x);if(x.active?.status==='started'){setSeason(null);setReload(n=>n+1);}}}/>}
   {state==='ready'&&data&&!data.season&&!snap?.active&&<p>{fr?'Aucune saison de ligue pour l’instant. Votre calendrier apparaîtra ici.':'No league season yet. Your schedule will appear here.'}</p>}
   {state==='ready'&&data?.season&&snap?.active?.status!=='open'&&<>
    {champion&&<p className="league-champion" role="status">🏆 {fr?'Champions : ':'Champions: '}<strong>{champion}</strong></p>}
    {league?.playoffStatus==='active'&&!champion&&<p className="league-note">{fr?'Séries éliminatoires en cours.':'Playoffs under way.'}</p>}
    <div className="league-head">
     {data.seasons.length>1
      ?<label>{fr?'Saison':'Season'} <select value={data.season.id} onChange={e=>setSeason(e.target.value)}>{data.seasons.map(s=><option key={s.id} value={s.id}>{s.name}{s.completed?(fr?' (terminée)':' (completed)'):''}</option>)}</select></label>
      :<strong>{data.season.name}{data.season.completed?(fr?' · terminée':' · completed'):''}</strong>}
     <p className="league-next">{next
      ?(fr?'Prochain match : ':'Next game: ')+name(next.home)+' vs '+name(next.away)+' · '+roundLabel(next.round,next.playoffRound,total,lang)+' · '+(next.status==='scheduled'?date(next.notBefore):statusLabel(next,lang))
      :(fr?'Aucun match restant.':'No games left.')}</p>
     {action==='ready'&&<button type="button" className="primary" disabled={acting} onClick={()=>void ready()}>{fr?'Je suis prêt':'I’m ready'}</button>}
     {action==='solo'&&<button type="button" className="primary" disabled={acting} onClick={()=>void ready()}>{fr?'Jouer maintenant (adversaire dirigé par l’IA)':'Play now (opponent coached by AI)'}</button>}
     {action==='solo'&&<p className="league-note">{fr?'Votre adversaire ne s’est pas présenté à temps. Son équipe jouera quand même, dirigée par l’IA.':'Your opponent didn’t show up in time. Their team still plays, with the AI calling plays.'}</p>}
     {action==='waiting'&&<p className="league-note" role="status">{next?.readyOpponent?(fr?'Les deux équipes sont prêtes…':'Both teams ready…'):(fr?'En attente de l’adversaire (15 min).':'Waiting for your opponent (15 min).')}</p>}
     {action==='play'&&next&&<button type="button" className="primary" onClick={()=>onPlay!({invitationId:next.matchId!,homeTeam:name(next.home),awayTeam:name(next.away)})}>{next.status==='live'?(fr?'Reprendre le match':'Resume game'):(fr?'Jouer le match':'Play game')}</button>}
     {(action==='ready'||action==='waiting')&&next?.deadline&&<p className="league-note">{fr?'Date limite : ':'Deadline: '}{date(next.deadline)}{fr?' — ensuite, vous pourrez jouer contre l’IA.':' — after that you can play their AI-coached team.'}</p>}
     {action==='ready'&&<p className="league-note">{next?.readyOpponent?(fr?'Votre adversaire est prêt.':'Your opponent is ready.'):(fr?'Le match commence quand les deux entraîneurs sont prêts.':'The game starts when both coaches are ready.')}</p>}
     {actionError&&<p role="alert">{actionError}</p>}
    </div>
    <div className="league-tabs" role="tablist">
     <button type="button" role="tab" aria-selected={tab==='standings'} onClick={()=>setTab('standings')}>{fr?'Classement':'Standings'}</button>
     <button type="button" role="tab" aria-selected={tab==='schedule'} onClick={()=>setTab('schedule')}>{fr?'Calendrier':'Schedule'}</button>
    </div>
    {tab==='standings'&&<table className="league-table">
     <thead><tr><th scope="col">#</th><th scope="col">{fr?'Équipe':'Team'}</th><th scope="col">{fr?'V-D':'W-L'}</th><th scope="col">{fr?'Diff.':'Diff'}</th><th scope="col">{fr?'Pct':'Pct'}</th></tr></thead>
     <tbody>{data.standings.map(r=><tr key={r.id} className={mine(r.id)?'league-mine':undefined}>
      <td>{r.rank}</td>
      <td><span className="league-swatch" style={{background:data.teams.find(t=>t.id===r.id)?.color}} aria-hidden="true"/>{name(r.id)}</td>
      <td>{record(r)}</td><td>{diff(r)}</td><td>{pct(r.pctMilli)}</td>
     </tr>)}</tbody>
    </table>}
    {tab==='standings'&&<p className="league-note">{fr?'Saison régulière seulement. Seuls les résultats officiels comptent. Égalités : pourcentage, différentiel, points marqués.':'Regular season only. Only official results count. Ties: win %, point differential, points scored.'}</p>}
    {tab==='schedule'&&<ol className="league-rounds">{rounds(data.fixtures).map(r=><li key={r.round}>
     <h3>{roundLabel(r.round,r.playoffRound,total,lang)}</h3>
     <ul>{r.games.map((g,i)=><li key={i} className={g.mine?'league-mine':undefined}>
      <span className="league-matchup">{name(g.home)} {g.status==='final'?<strong>{g.homeScore} – {g.awayScore}</strong>:'vs'} {name(g.away)}</span>
      <small>{statusLabel(g,lang)}{g.status==='scheduled'?' · '+date(g.notBefore):''}</small>
     </li>)}</ul>
    </li>)}</ol>}
    <button type="button" onClick={()=>setReload(x=>x+1)}>{fr?'Actualiser':'Refresh'}</button>
   </>}
  </>}
 </section>;
}

function readyError(m:string,fr:boolean){
 if(m.includes('EARLIER_FIXTURE_REQUIRED'))return fr?'Terminez d’abord votre match précédent.':'Finish your previous game first.';
 if(m.includes('FIXTURE_NOT_OPEN'))return fr?'Cette ronde n’est pas encore ouverte.':'This round isn’t open yet.';
 if(m.includes('ROSTER_LOCKED'))return fr?'Votre équipe joue déjà un autre match.':'Your team is already in another game.';
 return fr?'Action non confirmée. Réessayez.':'Action not confirmed. Retry.';
}

