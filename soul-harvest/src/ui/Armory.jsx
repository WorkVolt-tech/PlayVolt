import React, { useEffect, useRef, useState } from 'react';
import { ACTIONS, DEFAULT_BINDS, keyLabel, rebind } from '../game/controls.js';
import { ITEMS, SLOTS, SKIN_TONES, HAIR_COLORS, EYE_COLORS, HAIR_STYLES, BODIES, resolveLoadout, restAngle, statText } from '../game/gear.js';
import { drawHero } from '../game/hero.js';
import { ATTRS, ATTR_INFO, scalingText } from '../game/combat/attrs.js';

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
      swordAngle() { return restAngle(kitRef.current.gear.weapon.type, false, this.animT * .05); },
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

const SLOT_NAMES = { all: 'All', weapon: 'Weapon', head: 'Head', chest: 'Chest', hands: 'Hands', feet: 'Feet', cloak: 'Cloak' };
const ICON = { weapon: '🗡️', head: '⛑️', chest: '🛡️', hands: '🧤', feet: '👢', cloak: '🧣' };
// a soul marble drawn in CSS: glass sphere, colour core, glint; size grows with tier
const GEM_COL = { ruby: ['#ff3a4a', '#7a0a18'], sapphire: ['#3a7aff', '#0a1e6a'], emerald: ['#3ad86a', '#0a5a24'], topaz: ['#ffc83a', '#8a5a00'], amethyst: ['#b05aff', '#4a1078'], diamond: ['#e8f4ff', '#6a8aa8'] };
function Marble({ g, size = 14 }) {
  if (!g || g === 'empty') return <span className="marble empty" style={{ width: size, height: size }} />;
  const col = g.col || GEM_COL[g.t][0], dk = g.dk || GEM_COL[g.t][1];
  const bg = g.scol ? `radial-gradient(circle at 32% 30%, #fff 0 8%, ${col} 28%, ${g.scol} 62%, ${dk} 100%)` : `radial-gradient(circle at 32% 30%, #fff 0 8%, ${col} 30%, ${dk} 100%)`;
  return <span className={'marble t' + g.tier + (g.scol ? ' infused' : '')} style={{ width: size + g.tier * 2, height: size + g.tier * 2, background: bg, '--mc': col, '--sc': g.scol || col }} />;
}
// Your marbles; tap a plain one to infuse it with a soul you've collected (costs souls and soul dust).
function MarbleBag({ inv, w, onDone }) {
  const [open, setOpen] = useState(null), [msg, setMsg] = useState('');
  if (!inv.gems.length) return <p className="wp-help">No marbles yet — monsters drop them.</p>;
  const sel = open && inv.gems.find(g => g.t + g.tier === open && !g.soul);
  return (
    <div className="mbag">
      <div className="marble-bag">
        {inv.gems.map(g => (
          <button key={g.t + g.tier + g.soul} className={'mb-chip' + (sel && !g.soul && g.t + g.tier === open ? ' on' : '')} style={{ color: g.col }} title={g.what}
            onClick={() => { setMsg(''); setOpen(g.soul ? null : (open === g.t + g.tier ? null : g.t + g.tier)); }}>
            <Marble g={g} size={12} />{g.name} ×{g.n}{!g.soul && <i> · infuse</i>}
          </button>
        ))}
        {inv.gems.filter(g => !g.soul && g.n >= 3 && g.tier < 2).map(g => (
          <button key={'f' + g.t + g.tier} className="mb-chip fuse" onClick={() => { setMsg(w.fuseGems(g.t, g.tier)); onDone(); }} title={`Fuse 3 into 1 of the next grade — ${4 * (g.tier + 1)} soul dust`}>
            ⚒ Fuse 3 <Marble g={g} size={10} />→<Marble g={{ ...g, tier: g.tier + 1 }} size={10} /> ({4 * (g.tier + 1)} dust)
          </button>
        ))}
      </div>
      {sel && (
        <div className="infuse">
          <span>Infuse a {sel.name} with a soul — costs {sel.cost.souls} souls and {sel.cost.dust} soul dust (you have {inv.souls} and {inv.dust}). It keeps its {sel.what.split(' · ')[0]}.</span>
          {inv.infusable.length === 0 ? <span>Collect souls from monsters first.</span> : (
            <div className="chips">
              {inv.infusable.map(s => (
                <button key={s.id} className="chip" style={{ borderColor: s.col }} onClick={() => { const why = w.infuseGem(sel.t, sel.tier, s.id); setMsg(why); if (!why) { setOpen(null); onDone(); } }}>{s.icon} of {s.name}</button>
              ))}
            </div>
          )}
          {msg && <span className="ct-msg">{msg}</span>}
        </div>
      )}
    </div>
  );
}

// Forge actions on the selected item: reforge all bonuses, enchant one line, upgrade rarity, add a socket.
const cost = c => (c ? `${c.dust} dust${c.gold ? ' · ' + c.gold + ' g' : ''}` : '');
function ForgePanel({ w, it, onDone }) {
  const [msg, setMsg] = useState(''), [ench, setEnch] = useState(false);
  const c = w.craftInfo && w.craftInfo(it.uid); if (!c) return null;
  const go = (op, line) => { const why = w.craftItem(it.uid, op, line); setMsg(why || ''); if (!why) { setEnch(false); onDone(); } };
  return (
    <div className="forge">
      <span className="forge-t">⚒ Forge</span>
      <div className="inv-actions">
        {c.lines.length > 0 && <button onClick={() => go('reforge')} title="Reroll every bonus attribute">Reforge ({cost(c.reforge)})</button>}
        {c.lines.length > 0 && <button className={ench ? 'on' : ''} onClick={() => setEnch(e => !e)} title="Reroll one bonus line into a different one">Enchant… ({cost(c.enchant)})</button>}
        {c.upgrade && <button onClick={() => go('upgrade')} title="Raise rarity one step">Upgrade rarity ({cost(c.upgrade)})</button>}
        {c.socket && <button onClick={() => go('socket')}>Add socket ({cost(c.socket)})</button>}
      </div>
      {ench && <div className="inv-actions">{c.lines.map(l => <button key={l.line} onClick={() => go('enchant', l.line)}>↻ {l.t}</button>)}</div>}
      {it.slot === 'weapon' && <WeaponSoul w={w} it={it} onDone={onDone} setMsg={setMsg} />}
      {it.family === 'firearm' && <AmmoPick w={w} it={it} onDone={onDone} setMsg={setMsg} />}
      {msg && <span className="ct-msg">{msg}</span>}
    </div>
  );
}
// Infuse the weapon with a soul: its finisher (or some of its shots) becomes that soul's attack.
function WeaponSoul({ w, it, onDone, setMsg }) {
  const [open, setOpen] = useState(false);
  const souls = w.inventory().infusable;
  return (
    <>
      <div className="inv-actions">
        <button className={open ? 'on' : ''} onClick={() => setOpen(o => !o)}>{it.soul ? '✦ Change weapon soul…' : '✦ Infuse weapon with a soul…'} (40 souls · 20 dust)</button>
      </div>
      {open && (souls.length === 0 ? <span className="ct-msg">Collect souls from monsters first.</span> : (
        <div className="inv-actions">
          {souls.map(s => <button key={s.id} disabled={it.soul === s.id} style={{ borderColor: s.col }} onClick={() => { const why = w.infuseWeapon(it.uid, s.id); setMsg(why || ''); if (!why) { setOpen(false); onDone(); } }}>{s.icon} {s.name.replace(/^the /, '')}</button>)}
        </div>
      ))}
    </>
  );
}

// Firearms: choose what the (unlimited) ammunition is.
const AMMO_UI = { incendiary: ['🔥', 'Incendiary'], cryo: ['❄️', 'Cryogenic'], venom: ['🐍', 'Venom'], spectral: ['👻', 'Spectral'], vampiric: ['🩸', 'Vampiric'] };
function AmmoPick({ w, it, onDone, setMsg }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="inv-actions"><button className={open ? 'on' : ''} onClick={() => setOpen(o => !o)}>🎯 Ammunition: {it.ammo ? AMMO_UI[it.ammo][1] : 'Standard'}… (8 dust · 60 g)</button></div>
      {open && (
        <div className="inv-actions">
          <button disabled={!it.ammo} onClick={() => { setMsg(w.loadAmmo(it.uid, null) || ''); setOpen(false); onDone(); }}>Standard</button>
          {Object.entries(AMMO_UI).map(([k, [ic, nm]]) => <button key={k} disabled={it.ammo === k} onClick={() => { const why = w.loadAmmo(it.uid, k); setMsg(why || ''); if (!why) { setOpen(false); onDone(); } }}>{ic} {nm}</button>)}
        </div>
      )}
    </>
  );
}

// Forge a brand-new item from any base you have found (at least Uncommon, rolled at your level).
function ForgeNew({ w, onDone }) {
  const [slot, setSlot] = useState(null), [msg, setMsg] = useState('');
  const c = w.craftInfo && w.craftInfo(w.inventory().items[0] && w.inventory().items[0].uid); if (!c) return null;
  return (
    <details className="forge-new">
      <summary>⚒ Forge a new item ({cost(c.forge)})</summary>
      <div className="chips">{Object.keys(c.bases).map(s => <button key={s} className={'chip' + (slot === s ? ' on' : '')} onClick={() => setSlot(s)}>{SLOT_NAMES[s]}</button>)}</div>
      {slot && <div className="chips">{c.bases[slot].map(b => <button key={b.id} className="chip" onClick={() => { const why = w.forgeItem(slot, b.id); setMsg(why || '✦ Forged — it is in your bag'); onDone(); }}>{b.name}</button>)}</div>}
      {msg && <span className="ct-msg">{msg}</span>}
    </details>
  );
}

function ItemCard({ it, compact }) {
  const c = it.card;
  return (
    <div className={'icard' + (compact ? ' compact' : '')} style={{ borderColor: c.col }}>
      <div className="icard-name" style={{ color: c.col }}>{c.name}</div>
      <div className="icard-sub">{c.sub}{it.scale ? ' · Scales: ' + it.scale : ''}</div>
      {c.lines.map((l, k) => <div key={k} className="icard-line" style={{ color: l.c }}>{l.marble && <Marble g={l.marble} size={11} />}{l.t}</div>)}
    </div>
  );
}
// Your bag: every item is its own roll. Pick one to see its card; equip, salvage, or set soul marbles in its sockets.
function Inventory({ w, loadout, onChange }) {
  const [, bump] = useState(0), [filter, setFilter] = useState('all'), [sel, setSel] = useState(null);
  const inv = w.inventory(), refresh = () => bump(x => x + 1);
  const items = inv.items.filter(i => filter === 'all' || i.slot === filter).sort((a, b) => (b.equipped - a.equipped) || ('weapon,head,chest,hands,feet,cloak'.indexOf(a.slot) - 'weapon,head,chest,hands,feet,cloak'.indexOf(b.slot)));
  const cur = inv.items.find(i => i.uid === sel) || inv.items.find(i => i.equipped && i.slot === 'weapon');
  const worn = cur && !cur.equipped ? inv.items.find(i => i.equipped && i.slot === cur.slot) : null;
  const look = r => r && onChange({ ...loadout, gear: { ...loadout.gear, [r.slot]: r.base } });
  const rarity = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
  return (
    <div className="inv">
      <div className="chips inv-filter">
        {Object.keys(SLOT_NAMES).map(k => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{SLOT_NAMES[k]}</button>)}
        <span className="inv-count">{inv.items.length}/{inv.cap}</span>
      </div>
      <div className="inv-grid">
        {items.map(i => (
          <button key={i.uid} className={'inv-item r-' + i.rarity + (cur && cur.uid === i.uid ? ' sel' : '')} onClick={() => setSel(i.uid)} title={i.card.name}>
            <span className="inv-icon">{ICON[i.slot]}</span>
            <span className="inv-name" style={{ color: i.card.col }}>{i.card.name}</span>
            <span className="inv-meta">Lv {i.lv}{i.sockets.length > 0 && <span className="inv-socks">{i.sockets.map((g, k) => <Marble key={k} g={g || 'empty'} size={8} />)}</span>}</span>
            {i.equipped && <span className="inv-eq">E</span>}
          </button>
        ))}
      </div>
      {cur && (
        <div className="inv-detail">
          <ItemCard it={cur} />
          <div className="inv-actions">
            {!cur.equipped && <button className="on" onClick={() => { look(w.equipItem(cur.uid)); refresh(); }}>Equip</button>}
            {cur.equipped && (cur.slot === 'head' || cur.slot === 'cloak') && <button onClick={() => { look(w.unequipSlot(cur.slot)); refresh(); }}>Unequip</button>}
            {!cur.equipped && <button onClick={() => { if (w.salvageItem(cur.uid)) { setSel(null); refresh(); } }}>Salvage (+{[1, 2, 4, 8, 16, 32][rarity[cur.rarity]]} dust)</button>}
            {cur.sockets.includes(null) && inv.gems.map(g => (
              <button key={g.t + g.tier + g.soul} style={{ borderColor: g.col }} onClick={() => { if (w.socketGem(cur.uid, g.t, g.tier, g.soul)) { look({ slot: cur.slot, base: loadout.gear[cur.slot] }); refresh(); } }}><Marble g={g} size={12} />Set {g.name} ×{g.n}</button>
            ))}
            {cur.sockets.map((g, k) => g && <button key={'u' + k} onClick={() => { if (w.unsocketGem(cur.uid, k)) { look({ slot: cur.slot, base: loadout.gear[cur.slot] }); refresh(); } }}><Marble g={g} size={10} />Remove marble ({40 * (g.tier + 1)} g)</button>)}
          </div>
          <ForgePanel w={w} it={cur} onDone={() => { look({ slot: cur.slot, base: loadout.gear[cur.slot] }); refresh(); }} />
          {worn && <><div className="inv-vs">Currently equipped</div><ItemCard it={worn} compact /></>}
        </div>
      )}
      <div className="inv-foot">
        <span>✦ {inv.dust} soul dust · {inv.gold} g</span>
        <span>🔮 {inv.souls} souls</span>
      </div>
      <MarbleBag inv={inv} w={w} onDone={refresh} />
      <ForgeNew w={w} onDone={refresh} />
    </div>
  );
}

function GearTab({ loadout, onChange, host }) {
  // Gear must be owned: bought from Gorran in Haven or found in the world. Locked items say where they come from.
  const w = host && host.world ? host.world() : null;
  const owned = new Set(w ? w.ownedGear() : []);
  const has = id => !w || owned.has(id);
  const setLook = (k, v) => onChange({ ...loadout, look: { ...loadout.look, [k]: v } });
  const setGear = (slot, id) => onChange({ ...loadout, gear: { ...loadout.gear, [slot]: id } });
  const kit = resolveLoadout(loadout);
  return (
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
            <div className="body-pick" role="radiogroup" aria-label="Body">
              {BODIES.map(b => (
                <button key={b.id} role="radio" aria-checked={(loadout.look.body || 'male') === b.id}
                  className={'body-btn' + ((loadout.look.body || 'male') === b.id ? ' on' : '')} onClick={() => setLook('body', b.id)}>
                  <span className="body-sym">{b.id === 'female' ? '♀' : '♂'}</span>{b.name}
                </button>
              ))}
            </div>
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
            {w ? <Inventory w={w} loadout={loadout} onChange={onChange} /> : <p className="wp-help">Start the game to manage your gear.</p>}
          </div>
        </div>
  );
}

// Weapon mastery: 17 weapon categories, each levelled by fighting with it.
function MasteryTab({ w }) {
  const info = w.masteryInfo(), [sel, setSel] = useState(info.equipped || 'sword');
  const m = info.list.find(x => x.type === sel) || info.list[0];
  const sorted = [...info.list].sort((a, b) => (b.type === info.equipped) - (a.type === info.equipped) || b.L - a.L || (b.into - a.into));
  return (
    <div className="mastery-tab">
      <p className="arm-help">Every weapon type has its own mastery (1–30), earned by defeating enemies with it. Each level adds +1% damage with that weapon. At 15 you learn a technique and at 30 an ultimate: hold Attack, then release (the machine gun charges them by firing).</p>
      <div className="ms-grid">
        {sorted.map(x => (
          <button key={x.type} className={'ms-w' + (x.type === sel ? ' sel' : '') + (x.type === info.equipped ? ' eq' : '')} onClick={() => setSel(x.type)}>
            <span className="ms-name">{x.name}{x.type === info.equipped ? ' ✦' : ''}</span>
            <span className="ms-lv">Lv {x.L}</span>
            <span className="ms-bar"><i style={{ width: (x.need ? x.into / x.need * 100 : 100) + '%' }} /></span>
          </button>
        ))}
      </div>
      <div className="ms-detail">
        <div className="ms-head"><b>{m.name} mastery {m.L}/30</b><span>{m.need ? `${m.into}/${m.need} XP to level ${m.L + 1}` : 'Mastered'} · +{m.L - 1}% damage</span></div>
        {m.unlocks.map(([lv, name, desc]) => (
          <div key={lv} className={'ms-u' + (m.L >= lv ? ' got' : '')}>
            <span className="ms-ulv">{m.L >= lv ? '✓' : lv}</span>
            <span className="ms-utext"><b>{name}</b>{desc ? ' — ' + desc : ''}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Class: pick one of three classes, then spend skill points (1 per level) in its three branches.
const KIND = { active: 'Active skill', passive: 'Passive', enhance: 'Enhancement', spec: 'Specialization' };
function ClassTab({ w, onSkills }) {
  const [, bump] = useState(0), [branch, setBranch] = useState(0), [msg, setMsg] = useState(''), [respec, setRespec] = useState(false);
  const t = w.treeInfo(), refresh = () => bump(x => x + 1);
  if (!t.cls) {
    return (
      <div className="class-tab">
        <p className="arm-help">Choose your class. Each has three branches — put your points where you like, so two of the same class can play very differently. You get 1 skill point per level; attributes stay separate. You can change class later when you respec (costs gold).</p>
        <div className="class-pick">
          {t.classes.map(c => (
            <div key={c.id} className="class-card" style={{ borderColor: c.col }}>
              <div className="cc-head"><span className="cc-icon">{c.icon}</span><span className="cc-name" style={{ color: c.col }}>{c.name}</span><span className="cc-attrs">{c.attrs}</span></div>
              <p className="cc-blurb">{c.blurb}</p>
              <ul className="cc-branches">{c.branches.map(b => <li key={b.id}><b>{b.name}</b> — {b.role}<span className="cc-act">{b.nodes[0].icon} {b.nodes[0].name}</span></li>)}</ul>
              <p className="cc-fit">Strong with: <b>{c.aff}</b></p>
              <p className="cc-fit" style={{ color: c.formCol }}>{c.form}</p>
              <p className="cc-fit">Shares attributes with: <b>{c.fit.best.join(', ')}</b> — any weapon works.</p>
              <button className="cc-go" style={{ borderColor: c.col }} onClick={() => { w.pickClass(c.id); setBranch(0); refresh(); }}>Become a {c.name}</button>
            </div>
          ))}
        </div>
      </div>
    );
  }
  const c = t.classes.find(x => x.id === t.cls), b = c.branches[Math.min(branch, 2)];
  const learn = id => { const why = w.learnNode(id); setMsg(why); refresh(); };
  return (
    <div className="class-tab">
      <div className="ct-head">
        <span className="ct-name" style={{ color: c.col }}>{c.icon} {c.name}</span>
        <span className="ct-sp">{t.sp} skill point{t.sp === 1 ? '' : 's'} to spend</span>
        <button className="ct-respec" onClick={() => setRespec(r => !r)}>Respec…</button>
      </div>
      {respec && (
        <div className="ct-respec-box">
          <span>Refund all {t.spent} points for {t.respec} g (you have {t.gold} g). You may switch class too:</span>
          <div className="chips">
            {t.classes.map(x => <button key={x.id} className="chip" disabled={t.gold < t.respec} onClick={() => { if (w.resetTree(x.id)) { setRespec(false); setBranch(0); setMsg(''); refresh(); } }}>{x.icon} {x.name}{x.id === t.cls ? ' (keep)' : ''}</button>)}
          </div>
        </div>
      )}
      <div className="ct-branches" role="tablist">
        {c.branches.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={branch === i} className={'ct-btab' + (branch === i ? ' on' : '')} onClick={() => setBranch(i)}>
            <b>{x.name}</b><span>{x.role} · {x.pts} pts</span>
          </button>
        ))}
      </div>
      {msg && <p className="ct-msg">{msg}</p>}
      <div className="ct-nodes">
        {b.nodes.map(n => {
          const locked = n.why && n.why !== 'Max rank' && n.why !== 'No skill points';
          return (
            <div key={n.id} className={'ct-node k-' + n.kind + (n.rank ? ' has' : '') + (locked && !n.rank ? ' locked' : '')} style={n.rank ? { borderColor: c.col } : undefined}>
              <div className="ctn-top">
                <span className="ctn-kind">{KIND[n.kind]}{n.need ? ` · needs ${n.need} pts` : ''}</span>
                <span className="ctn-rank">{n.rank}/{n.max}</span>
              </div>
              <div className="ctn-name">{n.icon} {n.name}</div>
              {n.rank > 0 && <div className="ctn-now">{n.now}</div>}
              {n.next && <div className="ctn-next">{n.rank ? 'Next: ' : ''}{n.next}</div>}
              {Boolean(n.art) && <div className="ctn-art">⚔ {n.art}</div>}
              {n.kind === 'active' && <div className="ctn-meta">{n.mp} MP · {(n.cd / 1000).toFixed(1)} s{n.scale ? ' · Scales: ' + n.scale : ''}</div>}
              {n.rank < n.max && (
                <button className="ctn-learn" disabled={!!n.why} title={n.why} onClick={() => learn(n.id)}>{n.why ? (n.why === 'No skill points' ? 'No points' : '🔒 ' + n.why) : n.rank ? 'Rank up' : 'Learn'}</button>
              )}
              {n.kind === 'active' && n.rank > 0 && <button className="ctn-equip" onClick={onSkills}>Equip in Skills →</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Passive souls: up to 3 collected souls give constant bonuses (stronger with the soul's rank).
function PassiveSouls({ host }) {
  const w = host.world && host.world();
  const [, bump] = useState(0), [slot, setSlot] = useState(0);
  if (!w || !w.passiveInfo) return null;
  const info = w.passiveInfo(), byId = Object.fromEntries(info.souls.map(s => [s.id, s]));
  const put = id => { if (w.setPassive(slot, id)) { bump(x => x + 1); const next = info.slots.findIndex((s, i) => i > slot && s.open); if (next > 0) setSlot(next); } };
  return (
    <div className="psouls">
      <h3 className="ps-title">Passive souls</h3>
      <p className="arm-help">A soul set here gives its bonus all the time — the higher its rank, the stronger. Attribute bonuses add to your totals. More slots open at levels 8 and 16.</p>
      <div className="slot-row">
        {info.slots.map((s, i) => {
          const sv = s.id && byId[s.id];
          return (
            <button key={i} className={'eslot' + (slot === i ? ' sel' : '') + (s.open ? '' : ' locked')} disabled={!s.open} onClick={() => setSlot(i)}>
              <span className="eslot-n">{i + 1}</span>
              <span className="eslot-icon">{s.open ? (sv ? sv.icon : '—') : '🔒'}</span>
              <span className="eslot-name">{s.open ? (sv ? `${sv.name} · ${sv.now}` : 'empty') : 'Level ' + s.at}</span>
              {sv && <span className="eslot-clear" role="button" aria-label="Clear slot" onClick={e => { e.stopPropagation(); w.setPassive(i, null); bump(x => x + 1); }}>✕</span>}
            </button>
          );
        })}
      </div>
      {info.souls.length === 0 ? <p className="arm-help">No souls yet — defeat enemies to collect them.</p> : (
        <div className="ps-list">
          {info.souls.map(s => (
            <button key={s.id} className={'ps-soul' + (s.slot >= 0 ? ' on' : '')} style={{ borderColor: s.slot >= 0 ? s.col : undefined }} onClick={() => put(s.id)} disabled={!info.slots[slot].open}>
              <span className="ps-icon">{s.icon}</span>
              <span className="ps-text"><b>{s.name}</b> <i>{s.soul} · R{s.rank}{s.slot >= 0 ? ' · slot ' + (s.slot + 1) : ''}</i><span>{s.now}{s.next ? ` (rank ${s.rank + 1}: ${s.next})` : ''}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Skills: equip any learned skill into any slot; see ranks and where to find the rest.
function SkillsTab({ host }) {
  const [state, setState] = useState(() => host.getSkills());
  const [slot, setSlot] = useState(0);
  const refresh = () => setState(host.getSkills());
  const byId = Object.fromEntries(state.list.map(x => [x.id, x]));
  const put = id => { host.setEquip(slot, id); refresh(); setSlot(s => Math.min(1, s + 1)); };
  return (
    <div className="skills-tab">
      <p className="arm-help">You can equip 2 skills: your class skills (learned in the Class tab) and soul skills. Pick a slot, then a skill (or tap ⇄ on a skill slot during play). Soul skills rank up as you collect more of their souls (+20% damage per rank).</p>
      <div className="slot-row">
        {state.equip.map((id, i) => (
          <button key={i} className={'eslot' + (slot === i ? ' sel' : '')} onClick={() => setSlot(i)}>
            <span className="eslot-n">{i + 1}</span>
            <span className="eslot-icon">{id ? byId[id].icon : '—'}</span>
            <span className="eslot-name">{id ? byId[id].name : 'empty'}</span>
            {id && <span className="eslot-clear" role="button" aria-label="Clear slot" onClick={e => { e.stopPropagation(); host.setEquip(i, null); refresh(); }}>✕</span>}
          </button>
        ))}
      </div>
      <PassiveSouls host={host} />
      <h3 className="ps-title">Active skills</h3>
      <div className="skill-list">
        {state.list.map(x => {
          const known = x.rank > 0, inSlot = state.equip.indexOf(x.id);
          return (
            <button key={x.id} className={'skill' + (known ? '' : ' locked') + (inSlot >= 0 ? ' on' : '')} disabled={!known} onClick={() => put(x.id)}>
              <span className="skill-icon">{known ? x.icon : '🔒'}</span>
              <span className="skill-text">
                <span className="skill-name">{x.name}{known && <span className="skill-rank"> · Rank {x.rank}{inSlot >= 0 ? ' · slot ' + (inSlot + 1) : ''}</span>}</span>
                <span className="skill-desc">{x.desc} · {x.mp} MP</span>
                <span className="skill-from">{x.cls ? `Class skill · rank ${x.rank}/5` : known ? (x.next ? `Souls ${x.count}/${x.next} to rank ${x.rank + 1}` : 'Max rank') : 'Drops from: ' + x.from}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Controls: click a key box, then press the key you want. Esc cancels, Backspace clears.
function ControlsTab({ binds, onBinds }) {
  const [wait, setWait] = useState(null);
  useEffect(() => {
    if (!wait) return;
    const h = e => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'Escape') { setWait(null); return; }
      onBinds(rebind(binds, wait.action, wait.slot, e.code === 'Backspace' || e.code === 'Delete' ? '' : e.code));
      setWait(null);
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [wait, binds, onBinds]);
  return (
    <div className="controls-tab">
      <p className="arm-help">Click a box, then press a key. Each action can have two keys. Esc cancels, Backspace clears. A key can only do one thing — assigning it elsewhere moves it.</p>
      <div className="bind-grid">
        {ACTIONS.map(a => (
          <div className="bind-row" key={a.id}>
            <span className="bind-name">{a.name}</span>
            {[0, 1].map(slot => (
              <button key={slot} className={'bind-key' + (wait && wait.action === a.id && wait.slot === slot ? ' wait' : '')} onClick={() => setWait({ action: a.id, slot })}>
                {wait && wait.action === a.id && wait.slot === slot ? 'press a key…' : keyLabel(binds[a.id][slot])}
              </button>
            ))}
          </div>
        ))}
      </div>
      <button className="chip" onClick={() => onBinds(structuredClone(DEFAULT_BINDS))}>Reset to defaults</button>
    </div>
  );
}

// Attributes: 5 AP every level, spent here. Shift-click (or the ×5 button) spends five at once.
function StatsTab({ host }) {
  const w = host.world(), [, bump] = useState(0), info = w.attrInfo();
  const spend = (k, n) => { if (w.spendAP(k, n)) bump(x => x + 1); };
  const wpn = k => (info.byAttr[k] ? `+${info.byAttr[k]}% damage with this weapon · ` : '');
  const sk = k => (info.cls && info.cls.skill[k] ? ` · +${info.cls.skill[k]}% class skill damage` : '');
  const line = {
    str: `${wpn('str')}${info.pen}% armor penetration${sk('str')}`,
    dex: `${wpn('dex')}${info.crit}% critical chance${sk('dex')}`,
    int: `${wpn('int')}+${info.spell} soul power · +${info.mp} max mana${sk('int')}`,
    luk: `${wpn('luk')}crits deal ${info.critX}× · +${info.loot}% souls, potions & gold · ${info.treasure}% treasure pouches${sk('luk')}`,
    vit: `${wpn('vit')}+${info.hp} max health · ${info.def}% less damage taken · ${info.poise}% poise · +${info.blood}% blood damage${sk('vit')}`,
  };
  return (
    <div className="stats-tab">
      {info.cls && <p className="ap-cls">Your {info.cls.name} skills grow with <b>{info.cls.attrs}</b>. Weapons that share them: <b>{info.cls.fit.best.join(', ')}</b>{info.cls.fit.good.length ? <> · also good: {info.cls.fit.good.join(', ')}</> : null}. Class strength: {info.cls.aff}.</p>}
      <div className="ap-head"><b>Level {info.level}</b><span className="ap-def">🛡 {info.armor} DEF from armor · {info.poise}% poise</span><span className={info.ap ? 'ap-has' : ''}>{info.ap} AP to spend</span><span className="ap-scale">Your weapon scales: {info.scaling}</span></div>
      {ATTRS.map(k => (
        <div key={k} className="attr-row">
          <div className="attr-name"><b>{ATTR_INFO[k].name}</b><span>{ATTR_INFO[k].full}</span></div>
          <div className="attr-val">{info.attrs[k]}</div>
          <div className="attr-desc"><span>{ATTR_INFO[k].what}</span><span className="attr-now">{line[k]}</span></div>
          <div className="attr-btns">
            <button disabled={!info.ap} onClick={e => spend(k, e.shiftKey ? 5 : 1)} aria-label={'Add a point to ' + ATTR_INFO[k].full}>+</button>
            <button disabled={info.ap < 2} onClick={() => spend(k, 5)} className="x5">×5</button>
          </div>
        </div>
      ))}
      <div className="ap-foot">
        <span>You gain 5 AP every level. No weapon is off-limits — each just scales better with some attributes.</span>
        <button disabled={info.gold < info.resetCost || Object.values(info.attrs).every(v => v === 5)} onClick={() => { if (w.resetAP()) bump(x => x + 1); }}>Reset points ({info.resetCost} g)</button>
      </div>
    </div>
  );
}

// Weapon Soul: pick which soul lives in your equipped weapon — it gives the weapon its personality.
function WeaponSoulTab({ w, onGear }) {
  const [, setN] = useState(0), [msg, setMsg] = useState(''), [pick, setPick] = useState(null);
  const i = w.weaponSoulInfo(), cur = i.options.find(o => o.id === i.cur), sel = i.options.find(o => o.id === (pick || i.cur));
  if (!i.uid) return (<div className="ws-tab"><p className="wp-help">Equip a weapon from your inventory first — souls live in weapons you own.</p><button className="ws-go" onClick={onGear}>Open Equipment</button></div>);
  const short = i.souls < i.cost.souls ? `Needs ${i.cost.souls} souls (you have ${i.souls})` : i.dust < i.cost.dust ? `Needs ${i.cost.dust} soul dust (you have ${i.dust}) — salvage spare gear for dust` : '';
  const owned = i.options.filter(o => o.n > 0), locked = i.options.filter(o => !o.n);
  const infuse = id => { const why = w.infuseWeapon(i.uid, id); setMsg(why || 'The soul settles into your weapon.'); if (!why) setPick(null); setN(n => n + 1); };
  return (
    <div className="ws-tab">
      <div className="ws-weapon" style={cur ? { borderColor: cur.col } : undefined}>
        <div className="ws-wname">{i.name}</div>
        <div className="ws-wsoul">{cur ? <><b style={{ color: cur.col }}>{cur.icon} {cur.name} soul</b> — {i.shape}, which {cur.does}.</> : <>No soul yet. {i.shape} once it holds one.</>}</div>
        {Boolean(i.form) && <div className="ws-form">{i.form}</div>}
      </div>
      <h3>Your souls <span className="ws-cost">Infusing costs {i.cost.souls} souls · {i.cost.dust} soul dust (you have {i.souls} · {i.dust})</span></h3>
      {owned.length === 0 && <p className="wp-help">Defeat monsters to collect their souls — each kind drops its own.</p>}
      <div className="ws-grid">
        {owned.map(o => (
          <button key={o.id} className={'ws-soul' + (o.id === i.cur ? ' cur' : '') + (sel && sel.id === o.id ? ' sel' : '')} style={{ borderColor: o.col }} onClick={() => setPick(o.id)}>
            <span className="ws-ic">{o.icon}</span><span className="ws-nm" style={{ color: o.col }}>{o.name}</span><span className="ws-n">×{o.n} · R{o.rank}</span>
          </button>
        ))}
      </div>
      {sel && (
        <div className="ws-detail" style={{ borderColor: sel.col }}>
          <b style={{ color: sel.col }}>{sel.icon} {sel.name} soul in your {i.name}:</b> {i.shape}, which {sel.does}. Grows stronger with the soul's rank (R{sel.rank}).
          {sel.id === i.cur ? <div className="ws-note">This soul is already in your weapon.</div>
            : <button className="ws-go" disabled={Boolean(short)} title={short} onClick={() => infuse(sel.id)}>✦ Infuse {sel.name}{short ? ` — ${short}` : ''}</button>}
        </div>
      )}
      {msg && <p className="ct-msg">{msg}</p>}
      {locked.length > 0 && (
        <details className="ws-locked"><summary>Souls you haven't found ({locked.length})</summary>
          {locked.map(o => <div key={o.id} className="ws-lk"><span>{o.icon} <b>{o.name}</b> — {o.does}.</span><i>Dropped by: {o.from}</i></div>)}
        </details>
      )}
    </div>
  );
}
export default function Armory({ loadout, onChange, binds, onBinds, host, onClose, startTab }) {
  const [tab, setTab] = useState(startTab || 'gear');
  const w = host && host.world && host.world();
  const tree = w && w.treeInfo ? w.treeInfo() : null;
  return (
    <div className="armory" role="dialog" aria-label="Armory">
      <div className="armory-card">
        <div className="armory-head">
          <h2>☩ ARMORY ☩</h2>
          <div className="tabs">
            {[['gear', 'Look & Gear'], ['stats', 'Attributes' + (w && w.attrInfo().ap ? ' ●' : '')], ['class', 'Class' + (tree && (!tree.cls || tree.sp) ? ' ●' : '')], ['wsoul', 'Weapon Soul'], ['skills', 'Skills'], ['mastery', 'Mastery'], ['controls', 'Controls']].map(([id, name]) => (
              <button key={id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{name}</button>
            ))}
          </div>
          <button className="arm-close" onClick={onClose}>Close</button>
        </div>
        {tab === 'gear' && <GearTab host={host} loadout={loadout} onChange={onChange} />}
        {tab === 'stats' && host && <StatsTab host={host} />}
        {tab === 'class' && w && <ClassTab w={w} onSkills={() => setTab('skills')} />}
        {tab === 'wsoul' && w && w.weaponSoulInfo && <WeaponSoulTab w={w} onGear={() => setTab('gear')} />}
        {tab === 'skills' && host && <SkillsTab host={host} />}
        {tab === 'mastery' && w && w.masteryInfo && <MasteryTab w={w} />}
        {tab === 'controls' && <ControlsTab binds={binds} onBinds={onBinds} />}
      </div>
    </div>
  );
}
