import React, { useState } from 'react';

// In-world panels opened with Up: Mira's potions, Gorran's forge, and waystone fast travel. The game pauses while open.
export default function WorldPanel({ world, panel, onClose }) {
  const [, redraw] = useState(0);
  const refresh = () => redraw(n => n + 1);
  if (!world) return null;
  let title, body;
  if (panel.kind === 'travel') {
    title = 'Waystones';
    const list = world.travelInfo();
    body = (
      <div className="wp-list">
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
    title = panel.name || (panel.kind === 'potions' ? 'Potions' : 'Blacksmith');
    body = (
      <>
        <div className="wp-gold"><span className="coin" /> {shop.gold} gold</div>
        <div className="wp-list">
          {shop.items.map(it => {
            const full = panel.kind === 'potions' && it.have >= it.max;
            const can = !it.owned && !full && shop.gold >= it.price;
            return (
              <button key={it.id} className="wp-row" disabled={!can} onClick={() => { if (world.buy(panel.kind, it.id)) refresh(); }}>
                <span className="wp-name">{it.name}</span>
                <span className="wp-meta">
                  {it.owned ? 'Owned — equip it in the Armory' : full ? `Bag full (${it.have}/${it.max})` : `${it.price} g` + (panel.kind === 'potions' ? ` · have ${it.have}/${it.max}` : '')}
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <div className="picker-back" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="picker world-panel" role="dialog" aria-label={title}>
        <div className="picker-head"><span>{title}</span><button className="picker-x" onClick={onClose} aria-label="Close">✕</button></div>
        {body}
      </div>
    </div>
  );
}
