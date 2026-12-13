import React, { useEffect, useRef, useState } from 'react';

// Where each map sits on the world map (column, row). Roads run east; side regions branch up and down.
const LAYOUT = {
  trial: [0, 3], haven: [0, 2], road1: [1, 2], wood1: [1, 1], wood2: [2, 1], wood3: [1, 0], crypt3: [2, 4], swamp3: [4, 4], clock3: [7, 2], frost3: [8, 0], sanc3: [10, 2], road2: [2, 2], road3: [3, 2],
  crypt1: [2, 3], crypt2: [3, 3], swamp1: [4, 3], swamp2: [5, 3],
  keep1: [4, 2], keep2: [5, 2], keep3: [6, 2], clock1: [6, 1], clock2: [7, 1], frost1: [8, 1], frost2: [9, 1],
  sanc1: [9, 2], sanc2: [9, 3], abyss1: [9, 4], abyss2: [8, 4],
};
const CW = 132, CH = 78, NW = 116, NH = 54, PAD = 14;

// The world map: every map you've been to, the unexplored ones next to them, and what's left to find.
function WorldMap({ world }) {
  const info = world.mapInfo(), box = useRef(null);
  const byId = Object.fromEntries(info.maps.map(m => [m.id, m]));
  const show = m => m && LAYOUT[m.id] && (m.visited || m.near);
  const pos = id => ({ x: PAD + LAYOUT[id][0] * CW, y: PAD + LAYOUT[id][1] * CH });
  const cols = Math.max(...Object.values(LAYOUT).map(p => p[0])) + 1, rows = Math.max(...Object.values(LAYOUT).map(p => p[1])) + 1;
  const W = PAD * 2 + (cols - 1) * CW + NW, H = PAD * 2 + (rows - 1) * CH + NH;
  const here = info.maps.find(m => m.here);
  useEffect(() => {                                                   // scroll the current map into view
    const el = box.current; if (!el || !here || !LAYOUT[here.id]) return;
    const p = pos(here.id); el.scrollLeft = p.x + NW / 2 - el.clientWidth / 2; el.scrollTop = p.y + NH / 2 - el.clientHeight / 2;
  }, []);
  const lines = [], done = new Set();
  for (const m of info.maps) if (show(m)) for (const l of m.links) {
    const o = byId[l.to], key = [m.id, l.to].sort().join('|');
    if (!show(o) || done.has(key) || l.to === m.id) continue; done.add(key);   // (a shortcut within one map draws no line)
    const a = pos(m.id), b = pos(l.to);
    lines.push(<line key={key} x1={a.x + NW / 2} y1={a.y + NH / 2} x2={b.x + NW / 2} y2={b.y + NH / 2} className={'wm-link' + (l.sealed ? ' sealed' : '') + (o.visited && m.visited ? '' : ' faint')} />);
  }
  const { stats } = info;
  return (
    <>
      <div className="wm-stats">
        <span>🗺 {stats.visited}/{stats.total} places</span><span>☩ {stats.bosses}/{stats.bossTotal} bosses</span><span>▣ {stats.chests}/{stats.chestTotal} chests</span>
        <span className="wm-ab">{info.abilities.length ? '✦ ' + info.abilities.join(' · ') : '✦ No abilities yet'}</span>
      </div>
      <div className="wm-scroll" ref={box}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="wm-svg">
          {lines}
          {info.maps.filter(show).map(m => {
            const p = pos(m.id), unk = !m.visited;
            return (
              <g key={m.id} transform={`translate(${p.x},${p.y})`} className={'wm-node' + (unk ? ' unknown' : '') + (m.here ? ' here' : '')}>
                <rect width={NW} height={NH} rx="6" />
                <text x={NW / 2} y="17" className="wm-name">{unk ? '???' : m.name}</text>
                {!unk && <text x={NW / 2} y="30" className="wm-region">{m.region}</text>}
                {!unk && (
                  <text x={NW / 2} y="46" className="wm-icons">
                    {m.waystone && <tspan className={m.waystone === 'on' ? 'ws-on' : 'ws-off'}>⛩ </tspan>}
                    {m.boss && <tspan className={m.boss.done ? 'boss-done' : 'boss'}>{m.boss.done ? '✓' : '☠'} </tspan>}
                    {m.chests > 0 && <tspan className={m.opened === m.chests ? 'ch-done' : 'ch'}>▣{m.opened}/{m.chests}</tspan>}
                  </text>
                )}
                {m.here && <circle cx={NW - 9} cy="9" r="4" className="wm-you" />}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="wp-help wm-legend"><b className="ws-on">⛩</b> waystone (grey: not yet touched) · <b className="boss">☠</b> boss · <b className="boss-done">✓</b> slain · ▣ chests opened · <b className="wm-you-k">●</b> you · red link: sealed</p>
    </>
  );
}


// Adventures: each region's trial — hunt, find, grow — and what it unseals.
function Adventures({ world }) {
  const list = world.adventures(), quests = world.questList ? world.questList() : [];
  const [tracked, setTracked] = useState(() => (world.trackInfo ? world.trackInfo(true).tracked : null));
  if (!list.length) return <p className="wp-help">No adventures yet — set out on the Forgotten Road.</p>;
  const bar = (n, of) => <span className="adv-bar"><i style={{ width: Math.min(100, n / of * 100) + '%' }} /></span>;
  return (
    <div className="wp-list adv-list">
      {list.map(a => (
        <div key={a.region} className={'adv' + (a.done ? ' done' : '')}>
          <div className="adv-head"><b>{a.name}</b><span>{a.regionName}{a.done ? ' · ✓ complete' : ''}</span></div>
          {!a.done && (
            <ul>
              <li className={a.killed >= a.kills ? 'ok' : ''}>⚔ Slay foes of the {a.regionName} {bar(a.killed, a.kills)} {a.killed}/{a.kills}</li>
              <li className={a.found >= a.relics ? 'ok' : ''}>✦ Find {a.relic}s {bar(a.found, a.relics)} {a.found}/{a.relics}</li>
              <li className={a.playerLevel >= a.level ? 'ok' : ''}>▲ Reach level {a.level} {bar(a.playerLevel, a.level)} Lv {a.playerLevel}</li>
            </ul>
          )}
          <div className="adv-reward">{a.done ? `${a.unlocks} is open` : `Unseals ${a.unlocks} · reward ${a.gold} gold + XP`}</div>
        </div>
      ))}
      <p className="wp-help">Relics glow gold — look on high ledges and hidden corners. Monsters respawn, so you can always hunt for more.</p>
      {quests.length > 0 && <div className="adv-side"><b>Side quests</b>
        {quests.map(q => { const on = tracked === q.id; return (
          <div key={q.id} className={'adv-q' + (q.state === 'done' ? ' done' : q.state === 'ready' ? ' ready' : '') + (on ? ' tracked' : '')}>
            <span>{q.name}</span><span>{q.state === 'done' ? '✓ done' : q.state === 'ready' ? `Return to ${q.who}` : q.progress}</span>
            {q.state !== 'done' && world.setTrack && <button className="adv-track" disabled={on} onClick={() => { world.setTrack(q.id); setTracked(q.id); }}>{on ? '◆ Tracking' : 'Track'}</button>}
          </div>); })}
      </div>}
    </div>
  );
}

// Talking to someone out in the world: what they say, what they want, and what they'll give.
function NpcTalk({ world, qid, refresh, onClose }) {
  const q = world.questInfo(qid);
  return (
    <div className="npc-talk">
      <p className="npc-line">“{q.text}”</p>
      {q.state !== 'done' && <div className="npc-quest"><b>{q.name}</b><span>{q.state === 'offer' ? (q.kind === 'hunt' ? `Slay ${q.count} ${q.type.replace('_', ' ')}s` : q.kind === 'find' ? `Find the ${q.item} ${q.where}` : '') : q.progress}</span></div>}
      {q.state !== 'done' && <div className="npc-reward">Reward: {q.rewards}</div>}
      <div className="npc-btns">
        {q.state === 'offer' && <button className="wp-row on" onClick={() => { world.questAccept(qid); refresh(); }}>Accept</button>}
        {q.state === 'ready' && <button className="wp-row on" onClick={() => { world.questTurnIn(qid); refresh(); }}>Turn in</button>}
        <button className="wp-row" onClick={onClose}>{q.state === 'offer' ? 'Not now' : 'Farewell'}</button>
      </div>
    </div>
  );
}

// In-world panels opened with Up: Mira's potions, Gorran's forge, and waystone fast travel. The game pauses while open.
const SLOT_HEAD = { weapon: 'Weapons', head: 'Head', chest: 'Chest', cloak: 'Cloak', hands: 'Hands', feet: 'Feet' };
// Elder Maren / the story so far: what happened, which chapter you are on, and where to go.
function Story({ world, first, onBegin }) {
  const s = world.storyInfo(), t = world.trackInfo ? world.trackInfo(true) : null;
  return (
    <div className="story">
      {(first || !s.seen) && <div className="story-pro">{s.prologue.map((l, i) => <p key={i}>{l}</p>)}</div>}
      {!first && s.seen && <details className="story-pro-fold"><summary>The story so far</summary>{s.prologue.map((l, i) => <p key={i}>{l}</p>)}</details>}
      {t && t.main && !t.main.done && <div className="story-now"><b>Now — Chapter {t.main.n}: {t.main.title}</b><span>{t.main.goal}{t.main.where ? ` · ${t.main.where}` : ''}</span>{t.main.todo && <span>Left: {t.main.todo}</span>}{t.main.step && <i>{t.main.step}</i>}</div>}
      <p className="story-epi">{s.completed}/{s.total} chapters completed</p>
      <ol className="story-ch">
        {s.chapters.map(c => (
          <li key={c.n} className={c.done ? 'done' : c.n === s.current ? 'now' : 'later'}>
            <b>{c.done ? '✓' : c.n === s.current ? '▶' : '·'} Chapter {c.n} — {c.n <= s.current ? c.title : '???'}</b>
            {c.done ? <span>{c.lore}</span> : c.n === s.current ? <span>{c.goal}</span> : null}
          </li>
        ))}
      </ol>
      {s.complete && <p className="story-epi">{s.epilogue}</p>}
      {first && <button className="story-go" onClick={onBegin}>Begin the hunt</button>}
    </div>
  );
}

export default function WorldPanel({ world, panel, onClose, onClass }) {
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  if (!world) return null;
  let title, body;
  useEffect(() => {                                                   // M or Esc closes the map
    if (panel.kind !== 'map' && panel.kind !== 'adventures') return;
    const opened = performance.now();                                // ignore the very key press that opened it
    const k = e => { if (e.timeStamp - opened < 120 && e.code === 'KeyM') return; if (e.code === 'KeyM' || e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [panel.kind]);
  if (panel.kind === 'story' || panel.kind === 'elder') {
    title = panel.first ? 'Soul Harvest' : panel.name || 'The Story';
    const begin = () => { const cls = world.storySeen(); onClose(); if (cls && onClass) onClass(); };
    body = <Story world={world} first={!!panel.first} onBegin={begin} />;
    if (panel.first) panel.onClose = begin;
  }
  else if (panel.kind === 'npc') { title = panel.name; body = <NpcTalk world={world} qid={panel.quest} refresh={refresh} onClose={onClose} />; }
  else if (panel.kind === 'map' || panel.kind === 'adventures') {
    const tab = panel.tab || (panel.kind === 'adventures' ? 'adv' : 'map');
    title = panel.kind === 'adventures' ? panel.name || 'Adventures' : 'World Map';
    body = (
      <>
        <div className="wm-tabs">
          <button className={tab === 'map' ? 'on' : ''} onClick={() => { panel.tab = 'map'; refresh(); }}>🗺 Map</button>
          <button className={tab === 'adv' ? 'on' : ''} onClick={() => { panel.tab = 'adv'; refresh(); }}>✦ Adventures</button>
          {world.storyInfo && <button className={tab === 'story' ? 'on' : ''} onClick={() => { panel.tab = 'story'; refresh(); }}>📜 Story</button>}
        </div>
        {tab === 'map' ? <WorldMap world={world} /> : tab === 'story' ? <Story world={world} /> : <Adventures world={world} />}
      </>
    );
  }
  else if(panel.kind==='practice'){
    title='Soul Training Lab';const p=world.practiceInfo();body=<div className="wp-list"><p className="wp-help">Practice with your equipped weapon, armor, soul skills and defense. Nothing earned or consumed here carries into the adventure.</p><div className="wp-sec">Choose targets</div>{[['single','Single target — learn weapon reach and combos'],['cluster','Group — practice area attacks'],['air','Flying target — aim upwards'],['live','Live enemies — dodge and counterattack'],['boss','Boss — practice attack patterns']].map(([id,label])=><button key={id} className={'wp-row '+(p?.target===id?'on':'')} onClick={()=>{world.labTargets(id);onClose();}}>{label}</button>)}<button className="wp-row" onClick={()=>{world.labToggleProtection();refresh();}}>Automatic HP / MP refill: {p?.refill?'ON':'OFF'}</button><p className="wp-help">Move and jump to position yourself. Attack repeatedly for combos; hold Attack for unlocked weapon arts. Use Defense to avoid or block damage. Soul skills consume MP and have cooldowns; use potions when needed. Check the control labels for your bindings.</p><button className="story-go" onClick={()=>{if(world.exitPractice())onClose();}}>Return to original Waystone</button></div>;
  }
  else if (panel.kind === 'travel') {
    title = 'Waystones';
    const list = world.travelInfo();
    body = (
      <div className="wp-list">
        <div className="wp-sec">Soul Training Lab</div><p className="wp-help">A safe practice arena using your current equipment and skills. Test combos, ranged attacks, defense and boss patterns. No experience, loot or resource loss; return here when finished.</p><button className="wp-row on" onClick={()=>{if(world.enterPractice())onClose();}}>Enter Soul Training Lab</button>
        <div className="wp-sec">Fast travel</div>
        {list.map(w => (
          <button key={w.id} className={'wp-row' + (w.here ? ' here' : '')} disabled={!w.unlocked || w.here}
            onClick={() => { if (world.travelTo(w.id)) onClose(); }}>
            <span className="wp-name">{w.unlocked ? w.name : '???'}</span>
            <span className="wp-meta">{w.here ? 'You are here' : w.unlocked ? w.region : 'Not yet found'}</span>
          </button>
        ))}
        <p className="wp-help">Touch a waystone to make it your checkpoint. You return to it when you fall.</p>
      </div>
    );
  } else {
    const shop = world.shopInfo(panel.kind);
    title = panel.name || (panel.kind === 'potions' ? 'Potions' : panel.kind === 'merchant' ? 'Rare Goods' : 'Blacksmith');
    body = (
      <>
        <div className="wp-gold"><span className="coin" /> {shop.gold} gold</div>
        <div className="wp-list">
          {shop.items.map((it, i) => {
            const full = panel.kind === 'potions' && it.have >= it.max;
            const head = it.slot && (i === 0 || shop.items[i - 1].slot !== it.slot) ? <div key={'h' + it.slot} className="wp-sec">{SLOT_HEAD[it.slot] || it.slot}</div> : null;
            const can = !it.owned && !full && shop.gold >= it.price;
            return (<React.Fragment key={it.id}>{head}
              <button className="wp-row" disabled={!can} onClick={() => { if (world.buy(panel.kind, it.id)) refresh(); }}>
                <span className="wp-name">{it.name}</span>
                <span className="wp-meta">
                  {it.owned ? 'Owned — equip it in the Armory' : full ? `Bag full (${it.have}/${it.max})` : `${it.price} g` + (panel.kind === 'potions' ? ` · have ${it.have}/${it.max}` : '')}
                </span>
              </button></React.Fragment>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <div className="picker-back" onPointerDown={e => { if (e.target === e.currentTarget) (panel.onClose || onClose)(); }}>
      <div className={'picker world-panel' + (panel.kind === 'map' || panel.kind === 'adventures' ? ' wm-panel' : '')} role="dialog" aria-label={title}>
        <div className="picker-head"><span>{title}</span><button className="picker-x" onClick={panel.onClose || onClose} aria-label="Close">✕</button></div>
        {body}
      </div>
    </div>
  );
}
