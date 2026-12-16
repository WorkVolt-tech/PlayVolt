import React,{useEffect,useState} from 'react';
import {formation,simulateScrimmage,TICK_SECONDS,type Frame,type Offense,type Defense,type Replay} from '../shared/simulation';
import {settle,yardsToGo,type Settlement,type Match} from '../shared/football';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {sampleFrame} from './playback';
import {Field} from './Field';
import {practiceCopy,outcomeCopy,eventCopy} from './practiceCopy';
const initial=exhibitionStart();
function preSnap(match:Match):Frame{const players=formation(match).map(({rating:_,...p})=>p);return {tick:0,players,ball:{x:players[0].x,y:players[0].y,holder:players[0].id,flight:false}};}
export function Practice({lang,onBack}:{lang:'en'|'fr';onBack:()=>void}){
 const t=practiceCopy[lang];
 const [offense,setOffense]=useState<Offense>('inside-run'),[defense,setDefense]=useState<Defense>('zone');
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
  try{const previous=run?.settlement.match;const before=previous?.phase==='scrimmage'?previous:previous?exhibitionStart():current;
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];const replay=simulateScrimmage(before,{offense,defense,seed});
   setCurrent(before);setRun({replay,settlement:settle(before,replay.result),before});setTick(0);setPlaying(true);setError(false);
  }catch{setError(true);setPlaying(false);}
 }
 const frame=run?sampleFrame(run.replay.frames,tick):preSnap(current);
 const done=Boolean(run&&tick>=last);
 const display=done&&run?run.settlement.match:current;
 const seriesEnded=Boolean(done&&run&&run.settlement.match.phase!=='scrimmage');
 const lastEvent=run?.replay.events.filter(e=>e.tick<=tick).at(-1);
 const locked=Boolean(run&&!done);
 return <div className="practice">
  <div className="practice-heading"><button onClick={onBack}>{t.back}</button><strong>{t.title}</strong><button onClick={()=>setFull(v=>!v)} aria-pressed={full}>{full?t.follow:t.full}</button></div>
  <div className="practice-score"><span>{t.home} <b>{display.score.home}</b></span><span>Q{display.quarter} {Math.floor(display.seconds/60)}:{String(display.seconds%60).padStart(2,'0')}</span><span><b>{display.score.away}</b> {t.away}</span></div>
  <div className="practice-status"><span>{t.down} {display.down} · {t.toGo} {Math.ceil(yardsToGo(display))}</span><span>{t.ball} {Math.round(display.ball)} {t.yard}</span></div>
  <Field frame={frame} match={run?.before??current} full={full} label={t.field}/>
  <div className="practice-event" role="status">{done&&run?outcomeCopy[lang][run.settlement.outcome]+' · '+eventCopy[lang][run.replay.endReason]:lastEvent?eventCopy[lang][lastEvent.kind]:t.ready}</div>
  <div className="practice-picks">
   <fieldset disabled={locked}><legend>{t.offense}</legend><button aria-pressed={offense==='inside-run'} onClick={()=>setOffense('inside-run')}>{t.run}</button><button aria-pressed={offense==='short-pass'} onClick={()=>setOffense('short-pass')}>{t.pass}</button></fieldset>
   <fieldset disabled={locked}><legend>{t.defense}</legend><button aria-pressed={defense==='zone'} onClick={()=>setDefense('zone')}>{t.zone}</button><button aria-pressed={defense==='man'} onClick={()=>setDefense('man')}>{t.man}</button></fieldset>
  </div>
  <div className="practice-controls"><button className="primary" onClick={snap} disabled={locked}>{seriesEnded?t.reset:done?t.next:t.snap}</button>{run&&<button onClick={()=>{if(done){setTick(0);setPlaying(true);}else setPlaying(v=>!v);}}>{done?t.replay:playing?t.pause:t.resume}</button>}</div>
  {error&&<p role="alert">{t.error}</p>}<small>{seriesEnded?t.seriesEnded:t.note}</small>
 </div>;
}
