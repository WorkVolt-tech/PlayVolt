import React, { useEffect, useRef, useState, memo } from 'react';
import { createRoot } from 'react-dom/client';
import { startPhaser } from './game/phaserHost.js';
import { LAB } from './game/world/lab.js';
import { loadLoadout, saveLoadout } from './game/gear.js';
import { loadBinds, saveBinds, primaryLabel } from './game/controls.js';
import Armory from './ui/Armory.jsx';
import Controller from './ui/Controller.jsx';
import SkillPicker from './ui/SkillPicker.jsx';
import QuestTracker from './ui/QuestTracker.jsx';
import WorldPanel from './ui/WorldPanel.jsx';
import VersionAlert from './ui/VersionAlert.jsx';
import './style.css';

// Souls panel: collapsed by default (it covers the game); the choice is remembered.
const SOULS_KEY = 'soulHarvest.soulsOpen';
const soulsOpen = () => { try { return localStorage.getItem(SOULS_KEY) === '1'; } catch (e) { return false; } };
const saveSoulsOpen = v => { try { localStorage.setItem(SOULS_KEY, v ? '1' : '0'); } catch (e) { /* storage unavailable */ } };

// Static DOM the game writes into directly (HUD, skill bar, popups). Never re-rendered by React.
const GameDom = memo(function GameDom({ onArmory, onMap, onPress, onRelease, onSwap, onCycle }) {
  const tap = a => ({ onPointerDown: e => { e.preventDefault(); onPress(a); }, onPointerUp: () => onRelease(a), onPointerLeave: () => onRelease(a), onPointerCancel: () => onRelease(a) });
  return (
    <>
      <div id="gc">
        <div id="stage" />
        <div id="magic-controls" hidden />
        <div id="soul-panel" className={soulsOpen() ? 'open' : ''}>
          <button className="soul-toggle" aria-label="Show or hide souls" onClick={e => { const p = e.currentTarget.parentElement; p.classList.toggle('open'); saveSoulsOpen(p.classList.contains('open')); e.currentTarget.blur(); }}>
            ⚗ SOULS <span className="soul-caret">▾</span>
          </button>
          <div id="soul-entries" />
        </div>
        <div id="boss-bar"><div id="boss-name" /><div id="boss-hp-bg"><div id="boss-hp-fill" /></div></div>
        <div id="msg" />
        <div id="notif" />
        <div id="lvlup">✦ LEVEL UP ✦</div>
      </div>
      <div id="hud">
        <div className="hud-section"><span className="hud-label">HP</span><div className="bar-bg" id="hp-bar-bg"><div id="hp-fill" style={{ width: '100%' }} /></div><span id="hp-txt">120/120</span></div>
        <div className="hud-section"><span className="hud-label">MP</span><div className="bar-bg" id="mp-bar-bg"><div id="mp-fill" style={{ width: '100%' }} /></div><span id="mp-txt">60/60</span></div>
        <div className="hud-section"><span className="hud-label">LVL</span><span id="level-display">1</span></div>
        <div className="hud-section"><span className="hud-label">XP</span><div className="bar-bg" id="xp-bar-bg"><div id="xp-fill" style={{ width: '0%' }} /></div></div>
        <div className="hud-section"><span>🔮</span><span id="souls-display">0</span><span className="souls-word">SOULS</span></div>
        <div className="hud-section"><span className="coin" /><span id="gold-display">0</span></div>
        <div className="hud-section"><span id="wave-display">WAVE 0</span></div>
        <button className="armory-btn map-btn" onMouseUp={e => e.currentTarget.blur()} onClick={onMap}>🗺 Map</button>
        <button className="armory-btn" onMouseUp={e => e.currentTarget.blur()} onClick={onArmory}>⚔ Armory</button>
      </div>
      <div id="skillbar">
        <div className="potion hp" data-pot="hp" {...tap('hpPotion')}><span className="pot-flask" /><span className="pot-n">2</span><span className="pot-key">H</span></div>
        {[0, 1].map(i => (
          <div className="sk" data-sl={i} key={i} {...tap('skill' + (i + 1))} title="Mouse wheel: change skill · ⇄: compare all"
            onWheel={e => onCycle(i, e.deltaY > 0 ? 1 : -1)}>
            <div className="sk-body"><span className="sk-name">empty</span><span className="sk-icon">—</span></div><div className="cd-ov" />
            <button className="sk-swap" title="Swap skill" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); e.currentTarget.blur(); onSwap(i); }}>⇄</button>
          </div>
        ))}
        <div className="potion mp" data-pot="mp" {...tap('mpPotion')}><span className="pot-flask" /><span className="pot-n">1</span><span className="pot-key">G</span></div>
      </div>
    </>
  );
});

function ControlsLine({ binds }) {
  const k = a => primaryLabel(binds, a);
  return (
    <div id="controls">
      {k('left')}/{k('right')} Move · {k('jump')} Jump (x2) · {k('attack')} Attack · {k('up')} Enter portal / talk / open · {k('up')}+{k('attack')} Up attack · {k('up')}+skill: aim up · {k('down')} Crouch, {k('down')}{k('down')} Drop · {k('down')}+{k('attack')} in air: Plunge · {k('dash')} Defense (<span id="def-key-label">Dash</span>) · {k('skill1')}/{k('skill2')} Skills (⇄ to swap) · {k('hpPotion')}/{k('mpPotion')} Potions · {k('armory')} Armory · {k('map')} Map
    </div>
  );
}

function App() {
  const [loadout, setLoadout] = useState(loadLoadout);
  const [binds, setBindsState] = useState(loadBinds);
  const [armory, setArmory] = useState(false);
  const [picker, setPicker] = useState(null);       // skill slot being swapped
  const [panel, setPanel] = useState(null);         // world panel: shop / fast travel
  const host = useRef(null);
  const open = useRef({ armory: false, picker: null }); open.current = { armory, picker };
  useEffect(() => {
    host.current = startPhaser({ parent: 'stage', loadout, onArmoryKey: () => setArmory(a => a?false:LAB?'lab':true), onWorldUI: p => (p && (p.kind === 'class' || p.kind === 'wsoul') ? setArmory(p.kind) : setPanel(p)),
      onEscape: () => { const o = open.current; if (o.armory) { setArmory(false); return true; } if (o.picker !== null) { setPicker(null); return true; } return false; } });
    return () => host.current.destroy();
  }, []);
  useEffect(() => { if (host.current) host.current.setArmoryOpen(armory || panel !== null); }, [armory, panel]);   // the skill strip does not pause
  const change = l => { setLoadout(l); saveLoadout(l); if (host.current) host.current.applyLoadout(l); };
  const changeBinds = b => { setBindsState(b); saveBinds(b); if (host.current) host.current.setBinds(b); };
  const openArmory=React.useCallback(()=>setArmory(a=>a?false:LAB?'lab':true),[]);
  const openMap = React.useCallback(() => setPanel(p => (p && p.kind === 'map' ? null : { kind: 'map' })), []);
  const press = React.useCallback(a => host.current && host.current.press(a), []);
  const release = React.useCallback(a => host.current && host.current.release(a), []);
  const swap = React.useCallback(i => setPicker(p => (p === i ? null : i)), []);
  const cycle = React.useCallback((i, d) => host.current && host.current.cycleEquip(i, d), []);
  return (
    <div id="wrap">
      <div id="titlebar">☩ Soul Harvest — The Crimson Keep ☩</div>
      <GameDom onArmory={openArmory} onMap={openMap} onPress={press} onRelease={release} onSwap={swap} onCycle={cycle} />
      <ControlsLine binds={binds} />
      <Controller onPress={press} onRelease={release} onSwap={swap} onArmory={openArmory} />
      {picker !== null && host.current && <SkillPicker host={host.current} slot={picker} onClose={() => setPicker(null)} />}
      <QuestTracker hostRef={host} onOpen={p => setPanel(p)} />
      {panel && host.current && <WorldPanel world={host.current.world()} panel={panel} onClose={() => setPanel(null)} onClass={() => setArmory('class')} />}
      {armory && <Armory startTab={typeof armory === 'string' ? armory : undefined} loadout={loadout} onChange={change} binds={binds} onBinds={changeBinds} host={host.current} onClose={() => setArmory(false)} />}
      <VersionAlert onBeforeReload={() => { const w = host.current && host.current.world && host.current.world(); if (w && w.save) w.save(); }} />
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
