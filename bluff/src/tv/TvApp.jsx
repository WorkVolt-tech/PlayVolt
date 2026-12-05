import {minimumPlayers} from '../accomplice.js';
import LanguagePicker from '../LanguagePicker.jsx';
import {localizedWord} from '../frenchWords.js';
import {t,getLanguage} from '../i18n.js';
import React,{useState,useEffect,useRef} from 'react';
import {newSeatToken,tvAction} from '../onlineApi.js';
import {QrCode} from './QrCode.jsx';
import {BluffLogo} from '../Brand.jsx';
import {SoundToggle,usePhaseCues} from '../Effects.jsx';
import {setSoundEnabled,soundEnabled} from '../sound.js';
import {PlayerAvatar} from '../Rewards.jsx';
import {isTvPage,tvSeconds,rankedRows,publicTvState,inTvApp} from './tvLogic.js';
import {useRoomSignals,useRefresh} from '../roomSync.js';
import './tv.css';
export {isTvPage};
const STORE='playvolt_bluff_tv_v1';
function getToken(){try{const token=localStorage.getItem(STORE);if(/^[a-f0-9]{64}$/.test(token||''))return token;const t=newSeatToken();localStorage.setItem(STORE,t);return t}catch{return newSeatToken()}}
const COPY={role:['SECRET BRIEFING','Check your phone. Keep your role secret.'],clue1:['ROUND 1 · SUBMIT CLUES','Everyone enters a clue privately.'],review:['ROUND 1 · REVIEW','Review permitted clues on your own phone.'],clue2:['ROUND 2 · SUBMIT CLUES','Give another clue without revealing the word.'],review2:['ROUND 2 · REVIEW','Review permitted clues on your own phone.'],discussion:['WHO IS BLUFFING?','Discuss your suspicions out loud.'],vote:['CAST YOUR VOTES','Vote privately on your phone.'],guess:['FINAL WORD BONUS','Waiting for the secret-word bonus to finish.'],reveal:['ROUND COMPLETE','The truth is out.']};
const LABELS={crewmate:'Crewmate',imposter:'Imposter',confused:'Confused',detective:'Detective',accomplice:'Accomplice'};
const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
// Public display: no private role, clue or action data during play.
function Roster({players,lobby=false}){return <div className="tv-roster">{players.filter(p=>!p.spectator&&!p.departed).map(p=><div key={p.id} className="tv-player"><PlayerAvatar player={p} className="tv-avatar"/><div><strong>{p.name}</strong>{lobby&&p.host&&<small>{t('Host')}</small>}</div><b>{p.total||0}</b></div>)}</div>}
function ResultBoard({data}){
 const rows=rankedRows(data.players,data.results),leaders=rows.filter(r=>r.rank===1&&r.points>0);
 return <section className="tv-results tv-clean-results" key={data.gameId}>
  <div className="tv-reveal-banner"><div><small>{t("THE SECRET WORD")}</small><h1>{localizedWord(data.word,getLanguage())}</h1></div><div className="tv-round-winner"><small>{leaders.length>1?t('ROUND LEADERS'):t('ROUND LEADER')}</small><strong>{leaders.length?leaders.map(r=>r.player.name).join(' · '):t('No points awarded')}</strong></div></div>
  <div className="tv-card tv-clean-scoreboard"><h3>{t("ROUND SCOREBOARD")}</h3><div className="tv-score-list" style={{"--score-rows":Math.max(1,Math.ceil(rows.length/2))}}>{rows.map((r,i)=><div className={'tv-score-row '+(r.rank===1&&r.points>0?'winner':'')} key={r.id} style={{animationDelay:Math.min(i,9)*70+'ms'}}><span className="tv-rank">#{r.rank}</span><PlayerAvatar player={r.player} className="tv-result-avatar"/><div><strong>{r.player.name}</strong><small className={r.role==='imposter'?'tv-imposter':''}>{t(LABELS[r.role]||r.role)}</small></div><b>+{r.points}</b><span className="tv-total">{r.player.total||0} {t('total')}</span></div>)}</div></div>
 </section>
}
export default function TvApp(){
 const [native]=useState(inTvApp),[started,setStarted]=useState(inTvApp);
 const [token]=useState(getToken),[data,setData]=useState(null),[error,setError]=useState(''),[now,setNow]=useState(Date.now()),[offset,setOffset]=useState(0),[cycle,setCycle]=useState(0),[resetting,setResetting]=useState(false);const alive=useRef(true),wake=useRef(null),refreshHint=useRef(null),tvEpoch=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;wake.current?.release?.().catch(()=>{})}},[]);
 useEffect(()=>{if(native){try{if(localStorage.getItem('bluff_sound_v1')===null||soundEnabled())setSoundEnabled(true)}catch{}}},[native]);
 const realtime=useRoomSignals(!resetting?data?.syncTopic:null,()=>refreshHint.current?.());
 const hint=useRefresh({enabled:!resetting,identity:token+':'+cycle,connected:realtime,deadline:data?.deadline?new Date(data.deadline).getTime()-offset:null,deadlineKey:data?.deadline,visibleOnly:false,read:async()=>{
  const generation=tvEpoch.current;const s=await tvAction(data?.paired?'state':'start',{token});
  if(!alive.current||generation!==tvEpoch.current)return;
  if(s.expired){setData(null);return;}
  const next=s.paired&&!s.phase?await tvAction('state',{token}):s;
  if(!alive.current||generation!==tvEpoch.current)return;
  if(next.expired){setData(null);return;}
  setData(publicTvState(next));if(next.serverNow)setOffset(new Date(next.serverNow).getTime()-Date.now());setError('');
 },onFailure:e=>setError(e.message||t('Reconnecting…'))});
 refreshHint.current=hint;
 useEffect(()=>{const i=setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(i)},[]);
 async function fullscreen(){setStarted(true);setSoundEnabled(true);try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();if(navigator.wakeLock&&!wake.current)wake.current=await navigator.wakeLock.request('screen')}catch{setError(t('Full-screen or screen wake lock is unavailable on this device. The display still works.'))}}
 async function disconnect(){tvEpoch.current++;setResetting(true);try{await tvAction('disconnect',{token});if(alive.current){setData(null);setError('');setCycle(x=>x+1)}}catch(e){setError(e.message)}finally{if(alive.current)setResetting(false)}}
 const paired=data?.paired&&data?.phase,phase=data?.phase,left=tvSeconds(data?.deadline,now,offset),expiry=tvSeconds(data?.expiresAt,now,offset),players=data?.players||[],active=players.filter(p=>!p.spectator&&!p.departed).length;
 usePhaseCues({round:data?.gameId,phase:paired?phase:null,seconds:left});
 const joinUrl=location.origin+'/?room='+encodeURIComponent(data?.code||'');
 return <div className={'tv-shell '+(paired?'tv-paired':'tv-unpaired')+(native?' tv-native':'')}><header className="tv-header"><div className="tv-brand"><BluffLogo/></div><span className="tv-live"><i/> {error?t('CONNECTION ISSUE'):paired?t('LIVE ROOM'):t('TV PAIRING')}</span><div className="tv-controls"><LanguagePicker/><SoundToggle/>{!native&&!started&&<button onClick={fullscreen}>{t("🔊 Start sound & full screen")}</button>}{paired&&<button onClick={disconnect} disabled={resetting}>{t("Connect another room")}</button>}{!native&&<a href="/">{t("Exit TV")}</a>}</div></header>{error&&<div className="tv-error" role="alert">{t(error)}</div>}
 {!paired?<main className="tv-pair-main"><section className="tv-card tv-pair-card"><small>{t("CONNECT THIS TV")}</small><h1>{t("Enter this code on your phone")}</h1><div className="tv-code" aria-label={data?.pairCode?'TV code '+data.pairCode:t('Getting code')}>{(data?.pairCode||'······').split('').map((c,i)=><span key={i}>{c}</span>)}</div><p className="tv-muted">{data?.pairCode?t('Code expires in ')+fmt(expiry||0):t('Connecting…')}</p></section><section className="tv-card tv-pair-instructions"><QrCode url={location.origin+'/'} label="Scan to open Bluff"/><div><h2>{t("1. Open Bluff on your phone")}</h2><p>{t("Scan this QR code or visit")} {location.host}.</p><h2>{t("2. Create or host a room")}</h2><p>{t("Tap Show on TV, enter the six-character code, then connect.")}</p><h2>{t("3. Play on your phones")}</h2><p>{t("The television is a read-only scoreboard.")}</p></div></section></main>:<main className="tv-main"><aside className="tv-room-strip"><div><small>{t(phase==='lobby'?"Join on your phone":"ROOM CODE")}</small><strong>{data.code}</strong></div>{phase==='lobby'&&<div><small>{t("ACTIVE PLAYERS")}</small><strong>{active}</strong></div>}{phase==='lobby'&&<div className="tv-room-join"><QrCode url={joinUrl} label="Scan to join this Bluff room"/><span>{t("SCAN TO JOIN")}</span></div>}</aside>
 {phase==='lobby'?<section className="tv-card tv-lobby"><h1>{t("TRUST NO ONE.")}</h1><p className="tv-muted">{active<minimumPlayers(data.settings)?t('Waiting for ')+(minimumPlayers(data.settings)-active)+t(' more players'):t('Ready. Waiting for the host.')}</p><Roster players={players} lobby/></section>:<>{phase==='reveal'?<ResultBoard data={data}/>:<section className="tv-card tv-phase" key={phase}><h1>{t(COPY[phase]?.[0])}</h1>{left!==null&&<div className={'tv-countdown '+(left<=10?'urgent bluff-clock-urgent':'')}>{fmt(left)}</div>}<p>{t("Continue on your phone")}</p>{['clue1','clue2','vote'].includes(phase)&&<div className="tv-completion"><strong>{data.count}/{data.required} {phase==='vote'?t('votes'):t('clues')}</strong><div><i style={{width:(data.required?Math.min(100,data.count/data.required*100):0)+'%'}}/></div></div>}<Roster players={players}/></section>}</>}
 </main>}<footer className="tv-footer">PLAYVOLT · BLUFF TV</footer></div>
}
