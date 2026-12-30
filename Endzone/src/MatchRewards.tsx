import React,{useEffect,useState} from 'react';
import {db} from './db';
import {cashLine,resultLine,rewardsLine,validRewards,type MatchRewards as Rewards} from './matchRewardsView';

/** Step 114: XP earned by the coach, the franchise and each player, shown once the match is settled. */
export function MatchRewards({lang,matchId,ready}:{lang:'en'|'fr';matchId:string;ready:boolean}){
 const fr=lang==='fr',[r,setR]=useState<Rewards|null>(null);
 useEffect(()=>{
  if(!ready)return;let live=true,tries=0,timer:ReturnType<typeof setTimeout>|undefined;
  // The match screen may report "settled" a moment before the database read can see it: retry briefly.
  const load=()=>{db.rpc('endzone_match_rewards',{p_match:matchId}).then(({data,error})=>{if(!live)return;const v=error?null:validRewards(data);
   if(v?.status==='settled'||v?.status==='aborted'){setR(v);return;}if(++tries<6)timer=setTimeout(load,2000);},()=>{if(live&&++tries<6)timer=setTimeout(load,2000);});};
  load();return()=>{live=false;if(timer)clearTimeout(timer);};
 },[matchId,ready]);
 if(r?.status!=='settled')return null;const cash=cashLine(r,lang);
 return <div className="match-rewards" role="status">
  <strong>{resultLine(r,lang)}</strong>
  {cash&&<span className="match-rewards-cash">{cash}</span>}
  <small>{rewardsLine(r,lang)}</small>
  {r.players.length>0&&<details><summary>{fr?'XP par joueur':'XP by player'}</summary>
   <ul className="match-rewards-list">{r.players.map((p,i)=><li key={i}><span>{p.position} · {p.name}</span><span>{p.plays} {fr?'jeux':'snaps'} · <strong>+{p.xp} XP</strong></span></li>)}</ul>
  </details>}
 </div>;
}
