import React,{useEffect,useState} from 'react';
import {formation,TICK_SECONDS,type Frame,type Defense,type Replay} from '../shared/simulation';
import {simulatePlay,availableAttacks,canPlay,type Attack} from '../shared/specialTeams';
import {settle,yardsToGo,type Settlement,type Match} from '../shared/football';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {sampleFrame} from './playback';
import {Field} from './Field';
import {practiceCopy,outcomeCopy,eventCopy,attackCopy,penaltyAnnouncement} from './practiceCopy';
const initial=exhibitionStart();
function preSnap(match:Match):Frame{const players=formation(match).map(({rating:_,...p})=>p);return {tick:0,players,ball:{x:players[0].x,y:players[0].y,holder:players[0].id,flight:false}};}
export function Practice({lang,onBack}:{lang:'en'|'fr';onBack:()=>void}){
 const t=practiceCopy[lang];
 const [offense,setOffense]=useState<Attack>('inside-run'),[defense,setDefense]=useState<Defense>('zone');
 const [current,setCurrent]=useState<Match>(initial);
 const [run,setRun]=useState<{replay:Replay;settlement:Settlement;before:Match}|null>(null);
 const [tick,setTick]=useState(0),[playing,setPlaying]=useState(false),[full,setFull]=useState(false),[error,setError]=useState(false);
 const last=run?.replay.frames.at(-1)?.tick??0;
 useEffect(()=>{
  if(!playing||!run)return;
  let previous:number|undefined,request=0;
  const animate=(now:number)=>{
   const delta=previous===undefined?0:Math.min(100,now-previous);previous=now;
   setTick(v=>Math.min(last,v+delta/(TICK_SECONDS*1000)));
   request=requestAnimationFrame(animate);
  };
  request=requestAnimationFrame(animate);return()=>cancelAnimationFrame(request);
 },[playing,run,last]);
 useEffect(()=>{if(playing&&tick>=last)setPlaying(false);},[playing,tick,last]);
 function snap(){
  try{const previous=run?.settlement.match;const before=previous&&canPlay(previous)?previous:previous?exhibitionStart():current;
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];const choices=availableAttacks(before);const replay=simulatePlay(before,choices.includes(offense)?offense:choices[0],defense,seed);
   setCurrent(before);setRun({replay,settlement:settle(before,replay.result),before});setTick(0);setPlaying(true);setError(false);
  }catch{setError(true);setPlaying(false);}
 }
 const frame=run?sampleFrame(run.replay.frames,tick):preSnap(current);
 const done=Boolean(run&&tick>=last);
 const display=done&&run?run.settlement.match:current;
 const seriesEnded=Boolean(done&&run&&!canPlay(run.settlement.match));
 const lastEvent=run?.replay.events.filter(e=>e.tick<=tick).at(-1);
 const shownFoul=run?.replay.events.filter(e=>e.tick<=tick&&e.foul).at(-1)?.foul;
 const locked=Boolean(run&&!done);
 const choices=availableAttacks(seriesEnded?initial:display);
 const selected=choices.includes(offense)?offense:choices[0];
 return <div className="practice">
  <div className="practice-heading"><button onClick={onBack}>{t.back}</button><strong>{t.title}</strong><button onClick={()=>setFull(v=>!v)} aria-pressed={full}>{full?t.follow:t.full}</button></div>
  <div className="practice-score"><span>{t.home} <b>{display.score.home}</b></span><span>Q{display.quarter} {Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,'0')}</span><span><b>{display.score.away}</b> {t.away}</span></div>
  <div className="practice-status"><span>{t.down} {display.down} · {t.toGo} {Math.ceil(yardsToGo(display))}</span><span>{t.ball} {Math.round(display.ball)} {t.yard}</span></div>
  <Field frame={frame} match={run?.before??current} full={full} label={t.field}/>
  {shownFoul&&<div role="status" style={{background:'#f5d34d',color:'#191919',borderRadius:6,padding:'6px 10px',fontWeight:700,fontSize:13,lineHeight:1.3}}>{penaltyAnnouncement(lang,shownFoul)}</div>}
  <div className="practice-event" role="status">{done&&run?outcomeCopy[lang][run.settlement.outcome]+' · '+eventCopy[lang][run.replay.endReason]:lastEvent?eventCopy[lang][lastEvent.kind]:t.ready}</div>
  <div className="practice-picks">
   <fieldset disabled={locked}><legend>{t.offense}</legend>{choices.map(choice=><button key={choice} aria-pressed={selected===choice} onClick={()=>setOffense(choice)}>{attackCopy[lang][choice]}</button>)}</fieldset>
   <fieldset disabled={locked}><legend>{t.defense}</legend><button aria-pressed={defense==='zone'} onClick={()=>setDefense('zone')}>{t.zone}</button><button aria-pressed={defense==='man'} onClick={()=>setDefense('man')}>{t.man}</button></fieldset>
  </div>
  <div className="practice-controls"><button className="primary" onClick={snap} disabled={locked}>{seriesEnded?t.reset:done?t.next:t.snap}</button>{run&&<button onClick={()=>{if(done){setTick(0);setPlaying(true);}else setPlaying(v=>!v);}}>{done?t.replay:playing?t.pause:t.resume}</button>}</div>
  {error&&<p role="alert">{t.error}</p>}<small>{seriesEnded?t.seriesEnded:t.note}</small>
 </div>;
}
