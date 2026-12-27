import React,{useEffect,useRef,useState} from 'react';
import {db} from './db';
import type {CareerMatchSelection} from './careerMatchApi';
import {awardsLine,eliminated,gameLine,leagueLine,leagueName,nextGame,roundGames,stageLabel,suggestedLeague,zbError,type ZbOverview} from './zoneBowlView';

// Step 109: a solo ZoneBowl season — the coach and 7 computer teams near his tier.
export function ZoneBowl({lang,onMatch}:{lang:'en'|'fr';onMatch:(selection:CareerMatchSelection)=>void}){
 const fr=lang==='fr',[open,setOpen]=useState(false),[data,setData]=useState<ZbOverview|null>(null),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0),[league,setLeague]=useState<number|null>(null),lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;setStatus('loading');void(async()=>{const {data,error}=await db.rpc('endzone_zb_overview');if(!active)return;if(error||!data){setStatus('error');return;}setData(data as ZbOverview);setStatus('ready');})();return()=>{active=false;};},[open,reload]);
 async function run(name:string,args:Record<string,unknown>,then?:(d:unknown)=>void){
  if(lock.current)return;lock.current=true;setBusy(true);setNotice('');
  try{const {data,error}=await db.rpc(name,args);if(error){setNotice(zbError(error.message,lang));setReload(n=>n+1);return;}then?.(data);setReload(n=>n+1);}
  finally{lock.current=false;setBusy(false);}
 }
 const s=data?.season,live=s&&(s.status==='regular'||s.status==='playoffs'),game=s?nextGame(s):null;
 const play=()=>game&&void run('endzone_zb_play',{p_fixture:game.matchId,p_request:crypto.randomUUID()},d=>{const r=d as {matchId:string;homeTeam:string;awayTeam:string};onMatch({invitationId:r.matchId,homeTeam:r.homeTeam,awayTeam:r.awayTeam});});
 const pick=league??(data?.leagues?suggestedLeague(data.leagues,data.tier):null);
 const start=()=>pick&&void run('endzone_zb_start',{p_request:crypto.randomUUID(),p_league:pick});
 return <div className="career-panel zonebowl"><button onClick={()=>setOpen(v=>!v)}>{fr?'Saison ZoneBowl':'ZoneBowl season'}</button>
  {open&&(status==='ready'&&data?<>
   <small>{fr?`Votre équipe : niveau ${data.tier}/10 · Titres ZoneBowl : ${data.titles}`:`Your team: tier ${data.tier}/10 · ZoneBowl titles: ${data.titles}`}</small>
   {!!data.trophyCase?.trophies.length&&<details className="zb-trophies"><summary>{fr?`Trophées : ${data.trophyCase.trophies.length} · Bagues : ${data.trophyCase.rings}`:`Trophies: ${data.trophyCase.trophies.length} · Rings: ${data.trophyCase.rings}`}</summary><ul className="zb-games">{data.trophyCase.trophies.map(t=><li key={t.seasonId}>🏆 ZoneBowl · {new Date(t.wonAt).toLocaleDateString(fr?'fr-CA':'en-CA')} · {t.score.you}–{t.score.them} {fr?'contre':'vs'} {t.opponent}</li>)}</ul></details>}
   {!live&&<>
    {s?.status==='complete'&&s.champion&&<p className="zb-champion" data-zb-champion={s.champion.you?'you':'cpu'}><b>{s.champion.you?(fr?'🏆 Vous avez gagné le ZoneBowl !':'🏆 You won the ZoneBowl!'):(fr?`Champion : ${s.champion.name}`:`Champion: ${s.champion.name}`)}</b></p>}
    {s?.status==='complete'&&awardsLine(s.awards,lang)&&<p className="zb-awards"><small>{awardsLine(s.awards,lang)}</small></p>}
    <p><small>{fr?'Vous et 7 équipes de l’ordinateur de la ligue choisie : 7 matchs, puis les 4 meilleures en demi-finales et la finale du ZoneBowl.':'You and 7 computer teams from the league you pick: 7 games, then the top 4 play the semi-finals and the ZoneBowl final.'}</small></p>
    {data.leagues&&<label className="zb-league">{fr?'Ligue':'League'}<select value={pick??''} onChange={e=>setLeague(Number(e.target.value))}>{data.leagues.map(l=><option key={l.league} value={l.league} disabled={!l.open}>{leagueLine(l,lang)}{l.open?'':fr?' · équipe trop forte':' · team too strong'}</option>)}</select></label>}
    <button className="primary" disabled={busy||!pick} onClick={start}>{s?(fr?'Nouvelle saison':'Start a new season'):(fr?'Commencer une saison':'Start a season')}</button>
   </>}
   {live&&s&&<>
    <p className="zb-stage"><b>{s.leagueName?leagueName(s.leagueName,lang)+' · ':''}{stageLabel(s,lang)}</b>{eliminated(s)&&<small> · {fr?'Éliminé':'Knocked out'}</small>}</p>
    {game?<div className="coach-item zb-next" data-zb-next={game.matchId}><span>{fr?'Votre match':'Your game'}: {fr?'contre':'vs'} <b style={{color:game.away.color}}>■</b> {game.away.name} · {fr?'niveau':'tier'} {game.away.tier}</span>
     <button className="primary" disabled={busy} onClick={play}>{game.cpuMatchId?(fr?'Ouvrir le match':'Open match'):(fr?'Jouer':'Play')}</button></div>
     :<small>{fr?'Les autres matchs de la semaine se jouent (environ 3 minutes chacun).':'The rest of this round is being played (about 3 minutes a game).'}</small>}
    <table className="zb-table"><thead><tr><th>#</th><th>{fr?'Équipe':'Team'}</th><th>{fr?'V-D':'W-L'}</th><th>{fr?'Pts':'Pts'}</th></tr></thead><tbody>
     {s.standings.map(t=><tr key={t.team.id} className={(t.team.you?'zb-you ':'')+(t.seed<=4?'zb-in':'')}><td>{t.seed}</td><td>{t.team.you?(fr?'Vous':'You'):t.team.name}</td><td>{t.wins}-{t.losses}</td><td>{t.pf}-{t.pa}</td></tr>)}
    </tbody></table>
    <details><summary>{fr?'Matchs de la semaine':'This round'}</summary><ul className="zb-games">{roundGames(s).map(f=><li key={f.matchId}>{gameLine(f,lang)}</li>)}</ul></details>
    <details><summary>{fr?'Abandonner la saison':'Abandon the season'}</summary><button disabled={busy} onClick={()=>void run('endzone_zb_abandon',{p_season:s.seasonId})}>{fr?'Abandonner':'Abandon'}</button></details>
   </>}
  </>:<small>{status==='error'?(fr?'Saison indisponible.':'Season unavailable.'):(fr?'Chargement…':'Loading…')}</small>)}
  {open&&<button disabled={busy} onClick={()=>setReload(n=>n+1)}>{fr?'Actualiser':'Refresh'}</button>}
  {open&&notice&&<p role="status">{notice}</p>}
 </div>;
}
