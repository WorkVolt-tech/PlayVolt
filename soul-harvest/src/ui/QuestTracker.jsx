import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// The quest tracker: a small banner under the minimap with the current story chapter and the tracked side
// quest — what to do, how many are left, and which door to take to get there. Tap a line for the full story /
// quest list; ▾ folds it away (remembered).
const KEY = 'soulHarvest.trackerOpen';
const isOpen = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };

export default function QuestTracker({ hostRef, onOpen, room }) {
  const [gc, setGc] = useState(null), [info, setInfo] = useState(null), [open, setOpen] = useState(isOpen);
  useEffect(() => { setGc(document.getElementById('gc')); }, []);
  useEffect(() => {
    const tick = () => { const h = hostRef.current, w = h && h.world && h.world(); if (w && w.trackInfo) { try { setInfo(w.trackInfo()); } catch (e) { /* world not loaded yet */ } } };
    tick(); const id = setInterval(tick, 500); return () => clearInterval(id);
  }, [hostRef]);
  if (!gc || !info || !info.main) return null;
  const fold = () => { const v = !open; setOpen(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* storage unavailable */ } };
  const { main, side } = info;
  const leader=room?.host,sharedMain=leader?.objective?.main;
  return createPortal(
    <div id="quest-tracker" className={open ? 'open' : ''}>
      <button className="qt-head" onClick={fold} aria-label="Show or hide quests">✦ QUESTS <span className="soul-caret">▾</span></button>
      {open && (
        <>
          {leader&&<button className="qt-row side" onClick={()=>onOpen({kind:'map',tab:'party'})}><b>Party · {leader.name} (host)</b><span className="qt-goal">{sharedMain?(sharedMain.done?'Campaign complete':`Ch.${sharedMain.n} · ${sharedMain.title}`):'Waiting for host objective'}</span>{sharedMain?.todo&&<span className="qt-todo">{sharedMain.todo}</span>}</button>}
          <button className="qt-row main" onClick={() => onOpen({ kind: 'map', tab: 'story' })}>
            <b>{main.done ? 'Epilogue' : `${room?'Your ':''}Ch.${main.n} · ${main.title}`}</b>
            <span className="qt-goal">{main.trial ? `Unseal: ${main.trial}` : main.goal}</span>
            {main.todo && <span className="qt-todo">{main.todo}</span>}
            {main.where && <span className="qt-where">📍 {main.where}</span>}
            {main.step && <span className="qt-step">{main.step}</span>}
          </button>
          {side ? (
            <button className="qt-row side" onClick={() => onOpen({ kind: 'map', tab: 'adv' })}>
              <b>◆ {side.name}</b>
              <span className={'qt-goal' + (side.ready ? ' ready' : '')}>{side.ready ? `✓ Done — ${side.progress}` : side.progress}</span>
              {side.where && <span className="qt-where">📍 {side.where}</span>}
              {side.step && <span className="qt-step">{side.step}</span>}
            </button>
          ) : <span className="qt-none">No side quest — look for <b>!</b> over people</span>}
        </>
      )}
    </div>, gc);
}
