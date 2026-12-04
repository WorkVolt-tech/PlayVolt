import React,{useState,useEffect,useRef} from 'react';
import {newSeatToken,tvAction} from '../onlineApi.js';
import {QrCode} from './QrCode.jsx';
import {BluffLogo} from '../Brand.jsx';
import {SoundToggle,usePhaseCues} from '../Effects.jsx';
import {PlayerAvatar,PlayerName} from '../Rewards.jsx';
import {CHAOS_EVENTS} from '../data.js';
import {TV_PHASES,isTvPage,tvSeconds,rankedRows,voteSummary} from './tvLogic.js';
import {useRoomSignals,useRefresh} from '../roomSync.js';
import './tv.css';
export {isTvPage};
const STORE='playvolt_bluff_tv_v1';
function getToken(){try{const token=localStorage.getItem(STORE);if(/^[a-f0-9]{64}$/.test(token||''))return token;const t=newSeatToken();localStorage.setItem(STORE,t);return t}catch{return newSeatToken()}}
const COPY={role:['SECRET BRIEFING','Check your phone. Keep your role secret.'],clue1:['ROUND 1 · SUBMIT CLUES','Everyone enters a clue privately.'],review:['ROUND 1 · REVIEW','Review permitted clues on your own phone.'],clue2:['ROUND 2 · SUBMIT CLUES','Give another clue without revealing the word.'],review2:['ROUND 2 · REVIEW','Review permitted clues on your own phone.'],discussion:['WHO IS BLUFFING?','Discuss your suspicions out loud.'],vote:['CAST YOUR VOTES','Vote privately on your phone.'],guess:['FINAL WORD BONUS','Waiting for the secret-word bonus to finish.'],reveal:['ROUND COMPLETE','The truth is out.']};
const LABELS={crewmate:'Crewmate',imposter:'Imposter',confused:'Confused',detective:'Detective'};
const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
function Roster({players}){return <div className="tv-roster">{players.map(p=><div key={p.id} className="tv-player"><PlayerAvatar player={p} className="tv-avatar"/><div><PlayerName player={p}/><small>{p.spectator?'Spectator':p.host?'Host':'Player'}</small></div><b>{p.total||0}</b></div>)}</div>}
function ResultBoard({data}){
 const rows=rankedRows(data.players,data.results),v=voteSummary(rows),max=Math.max(1,...rows.map(r=>r.votes||0));
 const leaders=rows.filter(r=>r.rank===1&&r.points>0);
 return <section className="tv-results" key={data.gameId}><div className="tv-reveal-banner"><div><small>THE SECRET WORD</small><h1>{data.word}</h1></div><div className="tv-round-winner"><small>{leaders.length>1?'ROUND LEADERS':'ROUND LEADER'}</small><strong>{leaders.length?leaders.map(r=>r.player.name).join(' · '):'No points awarded'}</strong><span>{leaders.length?'+'+leaders[0].points+' points':''}</span></div></div><div className="tv-result-grid"><div className="tv-card"><h3>ROUND SCOREBOARD</h3><div className="tv-score-list">{rows.map((r,i)=><div className={'tv-score-row '+(r.rank===1&&r.points>0?'winner':'')} key={r.id} style={{animationDelay:Math.min(i,9)*70+'ms'}}><span className="tv-rank">#{r.rank}</span><PlayerAvatar player={r.player} className="tv-result-avatar"/><div><PlayerName player={r.player}/><small className={r.role==='imposter'?'tv-imposter':''}>{LABELS[r.role]||r.role}{r.mission?' · +1 mission':''}</small></div><b>+{r.points}</b><span className="tv-total">{r.player.total} total</span></div>)}</div></div><div className="tv-card"><h3>VOTING RESULTS</h3><p className="tv-muted">{v.tied?'Tie for most votes ('+v.max+' each)':v.name?v.name+' received the most votes':'No votes cast'}</p>{[...rows].sort((a,b)=>b.votes-a.votes).map(r=><div className="tv-vote-row" key={r.id}><span>{r.player.name}</span><div className="tv-vote-track"><i style={{width:(r.votes||0)/max*100+'%'}}/></div><b>{r.votes||0}</b></div>)}</div></div><details className="tv-card tv-final-clues"><summary>Revealed clues</summary><div className="tv-clue-grid">{(data.clues||[]).map((c,i)=><div key={i}><small>R{c.round} · {data.players.find(p=>p.id===c.author)?.name||'Anonymous'}</small><strong>{c.text}</strong></div>)}</div></details></section>
}
export default function TvApp(){
 const [token]=useState(getToken),[data,setData]=useState(null),[error,setError]=useState(''),[now,setNow]=useState(Date.now()),[offset,setOffset]=useState(0),[cycle,setCycle]=useState(0),[resetting,setResetting]=useState(false);const alive=useRef(true),wake=useRef(null),refreshHint=useRef(null),tvEpoch=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;wake.current?.release?.().catch(()=>{})}},[]);
 const realtime=useRoomSignals(!resetting?data?.syncTopic:null,()=>refreshHint.current?.());
 const hint=useRefresh({enabled:!resetting,identity:token+':'+cycle,connected:realtime,deadline:data?.deadline?new Date(data.deadline).getTime()-offset:null,deadlineKey:data?.deadline,visibleOnly:false,read:async()=>{
  const generation=tvEpoch.current;const s=await tvAction(data?.paired?'state':'start',{token});
  if(!alive.current||generation!==tvEpoch.current)return;
  if(s.expired){setData(null);return;}
  const next=s.paired&&!s.phase?await tvAction('state',{token}):s;
  if(!alive.current||generation!==tvEpoch.current)return;
  if(next.expired){setData(null);return;}
  setData(next);if(next.serverNow)setOffset(new Date(next.serverNow).getTime()-Date.now());setError('');
 },onFailure:e=>setError(e.message||'Reconnecting…')});
 refreshHint.current=hint;
 useEffect(()=>{const i=setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(i)},[]);
 async function fullscreen(){try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();if(navigator.wakeLock&&!wake.current)wake.current=await navigator.wakeLock.request('screen')}catch{setError('Full-screen or screen wake lock is unavailable on this device. The display still works.')}}
 async function disconnect(){tvEpoch.current++;setResetting(true);try{await tvAction('disconnect',{token});if(alive.current){setData(null);setError('');setCycle(x=>x+1)}}catch(e){setError(e.message)}finally{if(alive.current)setResetting(false)}}
 const paired=data?.paired&&data?.phase,phase=data?.phase,left=tvSeconds(data?.deadline,now,offset),expiry=tvSeconds(data?.expiresAt,now,offset),players=data?.players||[],active=players.filter(p=>!p.spectator).length;
 usePhaseCues({round:data?.gameId,phase:paired?phase:null,seconds:left});
 const joinUrl=location.origin+'/?room='+encodeURIComponent(data?.code||'');
 return <div className="tv-shell"><header className="tv-header"><a href="/" className="tv-brand" aria-label="Bluff home"><BluffLogo/></a><span className="tv-live"><i/> {error?'CONNECTION ISSUE':paired?'LIVE ROOM':'TV PAIRING'}</span><div className="tv-controls"><SoundToggle/><button onClick={fullscreen}>⛶ Full screen</button>{paired&&<button onClick={disconnect} disabled={resetting}>Disconnect</button>}<a href="/">Exit TV</a></div></header>{error&&<div className="tv-error" role="alert">{error}</div>}
 {!paired?<main className="tv-pair-main"><section className="tv-card tv-pair-card"><small>CONNECT THIS TV</small><h1>Enter this code on your phone</h1><div className="tv-code" aria-label={data?.pairCode?'TV code '+data.pairCode:'Getting code'}>{(data?.pairCode||'······').split('').map((c,i)=><span key={i}>{c}</span>)}</div><p className="tv-muted">{data?.pairCode?'Code expires in '+fmt(expiry||0):'Connecting…'}</p></section><section className="tv-card tv-pair-instructions"><QrCode url={location.origin+'/'} label="Scan to open Bluff"/><div><h2>1. Open Bluff on your phone</h2><p>Scan this QR code or visit {location.host}.</p><h2>2. Create or host a room</h2><p>Tap Show on TV, enter the six-character code, then connect.</p><h2>3. Play on your phones</h2><p>The television is a read-only scoreboard.</p></div></section></main>:<main className="tv-main"><aside className="tv-room-strip"><div><small>ROOM CODE</small><strong>{data.code}</strong></div><div><small>ACTIVE PLAYERS</small><strong>{active}/10</strong></div>{phase==='lobby'&&<div className="tv-room-join"><QrCode url={joinUrl} label="Scan to join this Bluff room"/><span>SCAN TO JOIN</span></div>}</aside>
 {phase==='lobby'?<section className="tv-card tv-lobby"><h1>TRUST NO ONE.</h1><p className="tv-muted">{active<4?'Waiting for '+(4-active)+' more players':'Ready. Waiting for the host.'}</p><Roster players={players}/></section>:<><div className="tv-progress">{TV_PHASES.map((p,i)=><i key={p} className={i<=TV_PHASES.indexOf(phase)?'done':''}/>)}</div>{phase==='reveal'?<ResultBoard data={data}/>:<section className="tv-card tv-phase" key={phase}><small>PHASE {TV_PHASES.indexOf(phase)+1} / {TV_PHASES.length}</small><h1>{COPY[phase]?.[0]}</h1>{left!==null&&<div className={'tv-countdown '+(left<=10?'urgent bluff-clock-urgent':'')}>{fmt(left)}</div>}<p>{COPY[phase]?.[1]}</p>{data.chaos&&<p className="tv-chaos">⚡ {CHAOS_EVENTS.find(e=>e.type===data.chaos)?.title||'Chaos event'}</p>}{['clue1','clue2','review','review2','vote'].includes(phase)&&<div className="tv-completion"><strong>{data.count}/{data.required} {phase==='vote'?'votes':'clues'}</strong><div><i style={{width:(data.required?Math.min(100,data.count/data.required*100):0)+'%'}}/></div></div>}<Roster players={players}/><p className="tv-muted">🔒 Private information stays on your phones until the round ends.</p></section>}</>}
 </main>}<footer className="tv-footer">PLAYVOLT · BLUFF TV <span>Display only · no player controls</span></footer></div>
}
