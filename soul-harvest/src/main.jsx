import React, { useEffect, useRef, useState, memo } from 'react';
import { createRoot } from 'react-dom/client';
import { startPhaser } from './game/phaserHost.js';
import { loadLoadout, saveLoadout } from './game/gear.js';
import Armory from './ui/Armory.jsx';
import './style.css';

function send(type, key) { document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })); }

// Static DOM the game writes into directly (HUD, skill bar, popups). Never re-rendered by React.
const GameDom = memo(function GameDom({ onArmory }) {
  return (
    <>
      <div id="gc">
        <div id="stage" />
        <div id="soul-panel"><h3>⚗ SOULS</h3><div id="soul-entries" /></div>
        <div id="boss-bar"><div id="boss-name" /><div id="boss-hp-bg"><div id="boss-hp-fill" /></div></div>
        <div id="msg" />
        <div id="notif" />
        <div id="lvlup">✦ LEVEL UP ✦</div>
        <div id="soul-choose">
          <h2>☩ ABSORB SOUL ☩</h2>
          <div id="soul-choose-options" />
          <div className="sc-hint">ESC — take souls only</div>
        </div>
        <div id="heal-hint">H — Heal (costs 8🔮 souls)</div>
      </div>
      <div id="hud">
        <div className="hud-section"><span className="hud-label">HP</span><div className="bar-bg" id="hp-bar-bg"><div id="hp-fill" style={{ width: '100%' }} /></div><span id="hp-txt">120/120</span></div>
        <div className="hud-section"><span className="hud-label">LVL</span><span id="level-display">1</span></div>
        <div className="hud-section"><span className="hud-label">XP</span><div className="bar-bg" id="xp-bar-bg"><div id="xp-fill" style={{ width: '0%' }} /></div></div>
        <div className="hud-section"><span>🔮</span><span id="souls-display">0</span><span className="souls-word">SOULS</span></div>
        <div className="hud-section"><span id="wave-display">WAVE 0</span></div>
        <button className="armory-btn" onMouseUp={e => e.currentTarget.blur()} onClick={onArmory}>⚔ Armory (I)</button>
        <div id="controls">A/D: Move · W/Space: Jump (x2) · J: Attack (3-hit combo) · S: Crouch · S S: Drop down · S+J in air: Plunge · K: Dash · 1-5: Skills · H: Heal · I: Armory · R: Restart</div>
      </div>
      <div id="skillbar">
        {[0, 1, 2, 3, 4].map(i => (
          <div className="sk" id={'sl' + i} key={i} onClick={() => { send('keydown', String(i + 1)); send('keyup', String(i + 1)); }}><span className="sk-name">empty</span><span>—</span><span className="sk-key">{i + 1}</span><span className="sk-cost" /><div className="cd-ov" /></div>
        ))}
      </div>
    </>
  );
});

// On-screen buttons for phones/tablets; they send the same keys as the keyboard.
const PAD = [
  { label: '◀', key: 'a' }, { label: '▶', key: 'd' }, { label: '▼', key: 's' },
  { label: 'Jump', key: 'w' }, { label: 'Dash', key: 'k' }, { label: 'Attack', key: 'j', big: true }, { label: 'Heal', key: 'h' },
];
function TouchPad() {
  return (
    <div className="touchpad">
      {PAD.map(b => (
        <button key={b.key} className={'pad' + (b.big ? ' big' : '')}
          onPointerDown={e => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ } send('keydown', b.key); }}
          onPointerUp={() => send('keyup', b.key)} onPointerCancel={() => send('keyup', b.key)}
          onContextMenu={e => e.preventDefault()}>{b.label}</button>
      ))}
    </div>
  );
}

function App() {
  const [loadout, setLoadout] = useState(loadLoadout);
  const [armory, setArmory] = useState(false);
  const host = useRef(null);
  useEffect(() => {
    host.current = startPhaser({ parent: 'stage', loadout, onArmoryKey: () => setArmory(a => !a) });
    return () => host.current.destroy();
  }, []);
  useEffect(() => { if (host.current) host.current.setArmoryOpen(armory); }, [armory]);
  const change = l => { setLoadout(l); saveLoadout(l); if (host.current) host.current.applyLoadout(l); };
  const openArmory = React.useCallback(() => setArmory(a => !a), []);
  return (
    <div id="wrap">
      <div id="titlebar">☩ Soul Harvest — The Crimson Keep ☩</div>
      <GameDom onArmory={openArmory} />
      <TouchPad />
      {armory && <Armory loadout={loadout} onChange={change} onClose={() => setArmory(false)} />}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
