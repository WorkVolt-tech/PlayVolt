import React, { useState } from 'react';

// Quick skill swap: tap ⇄ on a skill slot, then tap the soul you want in that slot.
// Opened from the skill bar (desktop) or the skill buttons on the touch controller. The game pauses while it is open.
export default function SkillPicker({ host, slot, onClose }) {
  const [data, setData] = useState(() => host.getSkills());
  const owned = data.list.filter(s => s.count > 0);
  const pick = id => { host.setEquip(slot, id); setData(host.getSkills()); onClose(); };
  return (
    <div className="picker-back" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="picker" role="dialog" aria-label={'Choose skill for slot ' + (slot + 1)}>
        <div className="picker-head">
          <span>Skill {slot + 1}</span>
          <button className="picker-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {owned.length === 0
          ? <p className="picker-empty">No souls yet — defeat enemies to collect skills.</p>
          : <div className="picker-grid">
              {owned.map(s => {
                const inThis = data.equip[slot] === s.id, inOther = data.equip[1 - slot] === s.id;
                return (
                  <button key={s.id} className={'pick' + (inThis ? ' on' : '')} style={{ borderColor: s.col }} onClick={() => pick(s.id)}>
                    <span className="pick-icon">{s.icon}</span>
                    <span className="pick-name">{s.name}</span>
                    <span className="pick-meta">{s.mp} MP · R{s.rank}{inOther ? ' · in slot ' + (2 - slot) : ''}</span>
                  </button>
                );
              })}
            </div>}
      </div>
    </div>
  );
}
