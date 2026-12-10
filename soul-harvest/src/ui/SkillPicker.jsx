import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Skill strip: tap ⇄ on a slot and your skills slide in along the bottom of the game, side by side, so you can
// compare them (mana, cooldown, rank, what they do) and tap one to equip it. The game keeps running.
// Scroll it sideways with a swipe, the arrows, or the mouse wheel.
export default function SkillPicker({ host, slot, onClose }) {
  const [data, setData] = useState(() => host.getSkills());
  const row = useRef(null);
  const owned = data.list.filter(s => s.count > 0);
  useEffect(() => {                                   // keep cooldown / ownership fresh while it is open
    const t = setInterval(() => setData(host.getSkills()), 500);
    return () => clearInterval(t);
  }, [host]);
  useEffect(() => {                                   // start scrolled to the skill already in this slot
    const el = row.current && row.current.querySelector('.strip-card.on');
    if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, []);
  const pick = id => { host.setEquip(slot, id); onClose(); };
  const scroll = d => row.current && row.current.scrollBy({ left: d * 240, behavior: 'smooth' });
  const wheel = e => { if (row.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current.scrollLeft += e.deltaY; };
  const target = document.getElementById('gc') || document.body;
  return createPortal(
    <div className="skill-strip" role="dialog" aria-label={'Choose skill for slot ' + (slot + 1)}>
      <div className="strip-head">
        <span>Skill {slot + 1} — tap a skill to equip</span>
        <button className="strip-x" onClick={onClose} aria-label="Close">✕</button>
      </div>
      {owned.length === 0
        ? <p className="strip-empty">No souls yet — defeat enemies to collect skills.</p>
        : <div className="strip-body">
            <button className="strip-arrow" onClick={() => scroll(-1)} aria-label="Scroll left">◀</button>
            <div className="strip-row" ref={row} onWheel={wheel}>
              {owned.map(s => {
                const inThis = data.equip[slot] === s.id, inOther = data.equip[1 - slot] === s.id;
                return (
                  <button key={s.id} className={'strip-card' + (inThis ? ' on' : '')} style={{ borderColor: s.col }} onClick={() => pick(s.id)}>
                    <span className="sc-icon">{s.icon}</span>
                    <span className="sc-name">{s.name}</span>
                    <span className="sc-stats"><b>{s.mp}</b> MP · <b>{(s.cd / 1000).toFixed(1)}s</b></span>
                    <span className="sc-rank">{'◆'.repeat(s.rank)} R{s.rank}{s.rank > 1 ? ' · +' + (s.rank - 1) * 20 + '% dmg' : ''}</span>
                    <span className="sc-desc">{s.desc}</span>
                    {(inThis || inOther) && <span className="sc-tag">{inThis ? 'equipped' : 'in slot ' + (2 - slot)}</span>}
                  </button>
                );
              })}
            </div>
            <button className="strip-arrow" onClick={() => scroll(1)} aria-label="Scroll right">▶</button>
          </div>}
    </div>,
    target,
  );
}
