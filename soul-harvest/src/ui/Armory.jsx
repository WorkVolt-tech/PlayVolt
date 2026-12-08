import React, { useEffect, useRef } from 'react';
import { ITEMS, SLOTS, SKIN_TONES, HAIR_COLORS, EYE_COLORS, HAIR_STYLES, resolveLoadout, statText } from '../game/gear.js';
import { drawHero } from '../game/hero.js';

// Large animated preview of the knight wearing the current loadout.
function HeroPreview({ loadout }) {
  const ref = useRef(null);
  const kitRef = useRef(resolveLoadout(loadout));
  kitRef.current = resolveLoadout(loadout);
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext('2d');
    let raf, t = 0;
    const pose = {
      dir: 1, squash: 0, flip: 0, lean: 0, vx: 0, vy: 0, onGround: true, dashing: false, plunging: false,
      atk: null, runPhase: 0, animT: 0, wraith: false,
      swordAngle() { return (kitRef.current.gear.weapon.type === 'scythe' ? -1.25 : 1.25) + Math.sin(this.animT * .05) * .05; },
    };
    const frame = () => {
      t++; pose.animT = t;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const g = ctx.createRadialGradient(100, 140, 10, 100, 130, 120);
      g.addColorStop(0, '#2a0a24'); g.addColorStop(1, '#0a0008');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.save(); ctx.scale(2.3, 2.3);
      drawHero(ctx, 42, 74 + Math.sin(t * .05) * .4, pose, kitRef.current);
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={200} height={240} className="armory-preview" />;
}

function Swatches({ colors, value, onPick, label }) {
  return (
    <div className="arm-row">
      <span className="arm-label">{label}</span>
      <div className="swatches">
        {colors.map(c => (
          <button key={c} className={'swatch' + (c === value ? ' on' : '')} style={{ background: c }} aria-label={label + ' ' + c} onClick={() => onPick(c)} />
        ))}
        <input type="color" value={value} onChange={e => onPick(e.target.value)} aria-label={'Custom ' + label} />
      </div>
    </div>
  );
}

export default function Armory({ loadout, onChange, onClose }) {
  const setLook = (k, v) => onChange({ ...loadout, look: { ...loadout.look, [k]: v } });
  const setGear = (slot, id) => onChange({ ...loadout, gear: { ...loadout.gear, [slot]: id } });
  const kit = resolveLoadout(loadout);
  return (
    <div className="armory" role="dialog" aria-label="Armory">
      <div className="armory-card">
        <div className="armory-head">
          <h2>☩ ARMORY ☩</h2>
          <button className="arm-close" onClick={onClose}>Close (I)</button>
        </div>
        <div className="armory-body">
          <div className="armory-left">
            <HeroPreview loadout={loadout} />
            <div className="arm-stats">
              <div>Max HP {kit.stats.hp >= 0 ? '+' : ''}{kit.stats.hp}</div>
              <div>Damage ×{kit.stats.dmgMult.toFixed(2)}{kit.stats.dmg ? ' +' + kit.stats.dmg : ''}</div>
              <div>Speed {kit.stats.speed >= 0 ? '+' : ''}{Math.round(kit.stats.speed * 100)}%</div>
              <div>Spell +{kit.stats.spell}</div>
            </div>
          </div>
          <div className="armory-right">
            <h3>Appearance</h3>
            <Swatches label="Skin" colors={SKIN_TONES} value={loadout.look.skin} onPick={v => setLook('skin', v)} />
            <div className="arm-row">
              <span className="arm-label">Hair</span>
              <div className="chips">
                {HAIR_STYLES.map(h => (
                  <button key={h.id} className={'chip' + (loadout.look.hairStyle === h.id ? ' on' : '')} onClick={() => setLook('hairStyle', h.id)}>{h.name}</button>
                ))}
              </div>
            </div>
            <Swatches label="Hair colour" colors={HAIR_COLORS} value={loadout.look.hairColor} onPick={v => setLook('hairColor', v)} />
            <Swatches label="Eyes" colors={EYE_COLORS} value={loadout.look.eyes} onPick={v => setLook('eyes', v)} />
            <h3>Equipment</h3>
            {SLOTS.map(s => (
              <div className="arm-row slot" key={s.id}>
                <span className="arm-label">{s.name}</span>
                <div className="items">
                  {ITEMS[s.id].map(it => (
                    <button key={it.id} className={'item' + (kit.ids[s.id] === it.id ? ' on' : '')} onClick={() => setGear(s.id, it.id)}>
                      <span className="item-name">{it.name}</span>
                      <span className="item-stat">{statText(it)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
