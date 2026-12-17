import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
const KEY='soulHarvest.trackerOpen';
const isOpen=()=>{try{return localStorage.getItem(KEY)!=='0';}catch{return true;}};
export default function QuestTracker({hostRef,onOpen,room}){
 const [gc,setGc]=useState(null),[info,setInfo]=useState(null),[open,setOpen]=useState(isOpen),[guide,setGuide]=useState(true);
 const getWorld=()=>hostRef.current?.world?.();
 const tick=()=>{const w=getWorld();if(w?.trackInfo){try{setInfo(w.trackInfo());setGuide(w.guideOn?.()!==false);}catch{/* loading */}}};
 useEffect(()=>{setGc(document.getElementById('gc'));},[]);
 useEffect(()=>{tick();const id=setInterval(tick,400);return()=>clearInterval(id);},[hostRef]);
 if(!gc||!info?.main)return null;
 const fold=()=>{const v=!open;setOpen(v);try{localStorage.setItem(KEY,v?'1':'0');}catch{}};
 const {selected,objective,main}=info,story=selected==='story';
 const leader=room?.host,sharedMain=leader?.objective?.main;
 return createPortal(<div id="quest-tracker" className={open?'open':''}>
  <button className="qt-head" onClick={fold} aria-expanded={open}>✦ QUESTS <span className="soul-caret">{open?'▾':'▸'}</span></button>
  {open&&<>
    <button className="qt-row" onClick={()=>onOpen({kind:'map',tab:'adv'})}><b>Quest journal · Choose objective</b></button>
    <button className="qt-row" aria-pressed={guide} onClick={()=>{const w=getWorld();w?.guideOn?.(!guide);tick();}}><b>Quest arrows: {guide?'ON':'OFF'}</b></button>
    {objective?<button className={'qt-row '+(story?'main':'side')} onClick={()=>onOpen({kind:'map',tab:story?'story':'adv'})}>
      <b>{story?(main.done?'Epilogue':`Ch.${main.n} · ${main.title}`):objective.name}</b>
      <span className="qt-goal">{objective.ready?'Return to '+objective.who:objective.goal||objective.progress}</span>
      {objective.todo&&<span className="qt-todo">{objective.todo}</span>}
      {objective.where&&<span className="qt-where">📍 {objective.where}</span>}
      {objective.step&&<span className="qt-step">{objective.step}</span>}
    </button>:<span className="qt-none">No quest tracked</span>}
    {leader&&<button className="qt-row side" onClick={()=>onOpen({kind:'map',tab:'party'})}><b>Party · {leader.name} (host)</b><span className="qt-goal">{sharedMain?.title||'Waiting for host objective'}</span></button>}
  </>}
 </div>,gc);
}
