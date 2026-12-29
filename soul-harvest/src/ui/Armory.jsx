import {twinAt} from '../game/combat/twinPistols.js';
import {levelOf} from '../game/combat/mastery.js';
import {luckyRollChance} from '../game/loot/items.js';
import SkillIcon from './SkillIcon.jsx';
import EquipmentPicker,{EquipmentSetCards} from './EquipmentPicker.jsx';
import { filterSkills } from './skillFilters.js';
import { primaryLabel } from '../game/controls.js';
import React, { useEffect, useRef, useState } from 'react';
import { heldLook, itemArt } from './itemArt.js';
import { ACTIONS, DEFAULT_BINDS, keyLabel, rebind } from '../game/controls.js';
import { ITEMS, SLOTS, SKIN_TONES, HAIR_COLORS, EYE_COLORS, HAIR_STYLES, BODIES, REST, resolveLoadout, restAngle, statText } from '../game/gear.js';
import { drawHero } from '../game/hero.js';
import {pixelSprite,HERO_BOX} from '../game/core/pixelSprite.js';
import {S} from '../game/core/state.js';
import { ATTRS, ATTR_INFO, scalingText } from '../game/combat/attrs.js';

// Large animated preview of the knight wearing the current loadout.
// live: the character being played, so class and evolution show as in the game
export function HeroPreview({ loadout, look, live = false }) {
  const ref = useRef(null);
  const withLook = () => { const k = resolveLoadout(loadout); if (look) k.gear = { ...k.gear, weapon: { ...k.gear.weapon, ...look } }; if (live) { k.cls = S.kit?.cls; k.evolution = S.kit?.evolution; const t = k.gear.weapon.type; if (twinAt(t, levelOf(t).L)) k.gear = { ...k.gear, weapon: { ...k.gear.weapon, twin: true } }; } return k; };
  const kitRef = useRef(withLook());
  kitRef.current = withLook();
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
      ctx.setTransform(2, 0, 0, 2, 0, 0);                      // laid out at 200 x 240, painted twice as fine
      ctx.clearRect(0, 0, 200, 240);
      const g = ctx.createRadialGradient(100, 140, 10, 100, 130, 120);
      g.addColorStop(0, '#2a0a24'); g.addColorStop(1, '#0a0008');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 200, 240);
      // weapons carried over the shoulder (greatsword, axes, staffs…) reach up past the head: zoom out a little and
      // stand the knight further right so the whole weapon stays in frame
      const r = REST[kitRef.current.gear.weapon.type], over = r && r.idle < -1.5 && r.len > 30, sc = !over ? 2.3 : r.len >= 45 ? 1.8 : 1.95;
      ctx.save(); ctx.scale(sc, sc);
      pixelSprite(ctx, 100 / sc + (over ? 9 : -1.5), 240 / sc - 30, HERO_BOX, (c, trail) => drawHero(c, 0, 0, pose, kitRef.current, { trail }));
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={400} height={480} className="armory-preview" />;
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
  const [open,setOpen]=useState(null),[msg,setMsg]=useState(''),[pick,setPick]=useState(null);
  const chosen=inv.infusable.find(s=>s.id===pick);
  if (!inv.gems.length) return <p className="wp-help">No marbles yet — monsters drop them.</p>;
  const sel = open && inv.gems.find(g => g.t + g.tier === open && !g.soul);
  return (
    <div className="mbag">
      <div className="marble-bag">
        {inv.gems.map(g => (
          <button key={g.t + g.tier + g.soul + (g.procChance||'')} className={'mb-chip' + (sel && !g.soul && g.t + g.tier === open ? ' on' : '')} style={{ color: g.col }} title={g.what}
            onClick={() => { setMsg('');setPick(null); setOpen(g.soul ? null : (open === g.t + g.tier ? null : g.t + g.tier)); }}>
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
          <span>Infuse a {sel.name} with a soul — costs {sel.cost.souls} general souls and {sel.cost.dust} soul dust (you have {inv.souls} and {inv.dust}). It keeps its {sel.what.split(' · ')[0]}.</span>
          {inv.infusable.length === 0 ? <span>Collect souls from monsters first.</span> : (
            <div className="chips">
              {inv.infusable.map(s => (
                <button key={s.id} className={'chip'+(pick===s.id?' on':'')} style={{borderColor:s.col}} onClick={()=>{setPick(s.id);setMsg('');}}><SkillIcon id={s.id} fallback={s.icon}/> {s.skill} · {s.name}</button>
              ))}
            </div>
          )}
          {chosen&&<div className="ws-detail" style={{borderColor:chosen.col}}><b style={{color:chosen.col}}><SkillIcon id={chosen.id} fallback={chosen.icon}/> {chosen.skill} · {chosen.name}</b><span>{chosen.creature} · Rank {chosen.rank}</span><span>{chosen.effects[sel.tier]}</span><span className="ws-note">Keeps the marble's existing stat. {chosen.parents&&chosen.parents[0]!==chosen.parents[1]?'Combines both parent effects at 65% power (displayed chances are approximate).':''}</span><div className="forge-confirm"><button className="ws-go" disabled={inv.souls<sel.cost.souls||inv.dust<sel.cost.dust} onClick={()=>{const why=w.infuseGem(sel.t,sel.tier,chosen.id);setMsg(why||'Marble infused.');if(!why){setPick(null);setOpen(null);onDone();}}}>Confirm marble infusion</button><button className="chip" onClick={()=>setPick(null)}>Cancel</button></div></div>}
        </div>
      )}
      {msg&&<span className="ct-msg" role="status">{msg}</span>}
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
        {c.upgrade && <button onClick={() => go('upgrade')} title="Raise rarity one step (set pieces cap at Epic)">Upgrade rarity ({cost(c.upgrade)})</button>}
        {c.socket && <button onClick={() => go('socket')}>Add socket ({cost(c.socket)})</button>}
      </div>
      {c.endgame?.length>0&&<div className="forge-soul"><b>Endgame Forge · {c.essence} Eternal Essence</b><p className="arm-help">Preserves the item, sockets and soul. Available from level 20 for Legendary and Mythic equipment.</p><div className="inv-actions">{c.endgame.map(o=><button key={o.op+':'+o.line} disabled={c.essence<o.cost.essence||c.dust<o.cost.dust||c.gold<o.cost.gold} onClick={()=>{if(window.confirm(o.label+'?'))go(o.op,o.line);}}>{o.label} ({o.cost.essence} essence · {cost(o.cost)})</button>)}</div></div>}
      {ench && <div className="inv-actions">{c.lines.map(l => <button key={l.line} onClick={() => go('enchant', l.line)}>↻ {l.t}</button>)}</div>}
      {it.slot === 'weapon' && <WeaponSoul key={it.uid} w={w} it={it} onDone={onDone} setMsg={setMsg} />}
      {it.family === 'firearm' && <AmmoPick w={w} it={it} onDone={onDone} setMsg={setMsg} />}
      {msg && <span className="ct-msg">{msg}</span>}
    </div>
  );
}
// Infuse the weapon with a soul: its finisher (or some of its shots) becomes that soul's attack.
function WeaponSoul({w,it,onDone,setMsg}){
  const [open,setOpen]=useState(false);
  const i=w.weaponSoulInfo(it.uid),cur=i.options.find(o=>o.id===i.cur);
  return <div className="forge-soul">
    <div className="ws-wsoul">{cur?<><b style={{color:cur.col}}><SkillIcon id={cur.id} fallback={cur.icon}/> {cur.name}</b> — {cur.does}.</>:<>No soul infused.</>}</div>
    <button className="ws-go" onClick={()=>setOpen(o=>!o)}>{open?'Hide weapon souls':cur?'Change weapon soul…':'Choose weapon soul…'}</button>
    {open&&<WeaponSoulChooser key={it.uid} w={w} i={i} onDone={()=>{onDone();setMsg('Weapon soul infused.');}}/>}
  </div>;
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
      {it.uid && <img className="icard-art" src={itemArt(it, 128)} alt="" />}
      <div className="icard-name" style={{ color: c.col }}>{c.name}</div>
      <div className="icard-sub">{c.sub}{it.scale ? ' · Scales: ' + it.scale : ''}</div>
      {c.lines.map((l, k) => <div key={k} className="icard-line" style={{ color: l.c }}>{l.marble && <Marble g={l.marble} size={11} />}{l.t}</div>)}
    </div>
  );
}
// Equipment (Diablo style): your character in the middle with a slot for each piece around them, your bag beside it.
// Tap a slot or an item: its card, how it compares with what you wear (▲ better / ▼ worse), and — if it isn't
// equipped — your character shown wearing it, before you commit.
const DOLL = [['head', 'Head'], ['cloak', 'Cloak'], ['weapon', 'Weapon'], ['chest', 'Chest'], ['hands', 'Hands'], ['feet', 'Feet']];
const SLOT_ORDER = 'weapon,head,chest,hands,feet,cloak';
export function statDiff(a = {}, b = {}) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => ({ k, d: Math.round(((a[k] || 0) - (b[k] || 0)) * 100) / 100 })).filter(x => x.d);
}
function EquipTab({ w, loadout, onChange, initialItem, onMarbles, onForge }) {
  const [, bump] = useState(0), [slot, setSlot] = useState('all'), [sel, setSel] = useState(initialItem||null), [msg, setMsg] = useState('');
  const [query,setQuery]=useState(''),[rarity,setRarity]=useState('all'),[sort,setSort]=useState('type'),[bulk,setBulk]=useState(false),[marked,setMarked]=useState([]),[review,setReview]=useState(false);
  const inv = w.inventory(), refresh = () => bump(x => x + 1);
  useEffect(()=>{const timer=setInterval(refresh,1000);return()=>clearInterval(timer);},[w]);
  const eqOf = s => inv.items.find(i => i.equipped && i.slot === s);
  const cur = inv.items.find(i => i.uid === sel) || null;
  const worn = cur ? eqOf(cur.slot) : null, trying = Boolean(cur && !cur.equipped);
  const preview = trying ? { ...loadout, gear: { ...loadout.gear, [cur.slot]: cur.base } } : loadout;
  const look = r => r && onChange({ ...loadout, gear: { ...loadout.gear, [r.slot]: r.base } });
  const backpack=inv.items.filter(i=>!i.equipped), used=inv.used??backpack.length;
  const items = backpack.filter(i => (slot === 'all' || i.slot === slot) && (rarity==='all'||i.rarity===rarity) && (!query.trim()||[i.card.name,i.slot,i.base,i.rarity].some(v=>String(v||'').toLowerCase().includes(query.trim().toLowerCase())))).sort((a,b)=> sort==='level'?b.lv-a.lv:sort==='rarity'?RAR[b.rarity]-RAR[a.rarity]:sort==='name'?a.card.name.localeCompare(b.card.name):(SLOT_ORDER.indexOf(a.slot)-SLOT_ORDER.indexOf(b.slot))||(RAR[b.rarity]-RAR[a.rarity]));
  const chosen=backpack.filter(i=>marked.includes(i.uid)&&!i.reserved),total=chosen.reduce((n,i)=>n+(i.salvage?.dust||0),0),gold=chosen.reduce((n,i)=>n+(i.salvage?.gold||0),0);
  const toggleBulk=()=>{setBulk(v=>!v);setMarked([]);setReview(false);setSel(null);};
  const dismissItem = () => setSel(null);
  const pickSlot = s => { setSlot(s); const e = eqOf(s); setSel(previous => e && previous !== e.uid ? e.uid : null); setMsg(''); };
  const diff = trying ? statDiff(cur.stats, worn && worn.stats) : [];
  return (
    <div className="eq-tab">
      <div className="equipment-loadouts" aria-label="Equipment sets">
        <EquipmentSetCards items={inv.items} loadouts={inv.loadouts} selected={sel} onPick={uid=>{setBulk(false);setSel(old=>old===uid?null:uid);setMsg('');}}/>
        <button type="button" className="chip on" disabled={!inv.loadouts.unlocked} onClick={()=>{const result=w.switchEquipmentSet(1-inv.loadouts.active);if(result.error){setMsg(result.error);return;}if(result.gear){onChange({...loadout,gear:result.gear});setSel(null);setMarked([]);setReview(false);setBulk(false);setMsg(result.missing?.length?'Set switched. Unavailable items replaced by current gear where possible.':'Equipment set '+(2-inv.loadouts.active)+' active.');refresh();}}}>{inv.loadouts.unlocked?'⇄ Switch to Set '+(2-inv.loadouts.active):'🔒 Set 2 · Lv 50'}</button>
        <span>{inv.loadouts.unlocked?'Tap gear to inspect, then use Assign to Set '+(2-inv.loadouts.active)+'. The same item may belong to both sets. Inactive-only gear still uses backpack space.':'Second equipment set unlocks at level 50.'}</span>
      </div>
      <div className="eq-doll">
        {DOLL.map(([s, nm]) => {
          const e = eqOf(s), pv = trying && cur.slot === s;
          return (
            <button key={s} className={'eq-slot s-' + s + (slot === s ? ' on' : '') + (e ? ' r-' + (e.set?'set':e.rarity) : ' empty') + (pv ? ' pv' : '')} onClick={() => pickSlot(s)}>
              {e ? <img className="eq-art" src={itemArt(e, 64)} alt="" /> : <span className="eq-ic">{ICON[s]}</span>}
              <span className="eq-sn">{nm}</span>
              <span className="eq-nm" style={e ? { color: e.card.col } : undefined}>{e ? e.card.name : 'Empty'}</span>
            </button>
          );
        })}
        <div className="eq-hero">
          <HeroPreview live loadout={preview} look={heldLook(trying && cur.slot === 'weapon' ? cur : eqOf('weapon'))} />
          {trying && <span className="eq-pv">Preview — not equipped</span>}
        </div>
      </div>
      <div className="eq-bag">
        <div className="chips inv-filter">
          {Object.keys(SLOT_NAMES).map(k => <button key={k} className={'chip' + (slot === k ? ' on' : '')} onClick={() => setSlot(k)}>{SLOT_NAMES[k]}</button>)}
          <span className="inv-count" title="Backpack only — equipped gear and marbles are separate">{used}/{inv.cap} backpack</span>
        </div>
        {msg&&<p role="status" className="ct-msg">{msg}</p>}
        {inv.pending?.length>0&&<details className="forge-new"><summary>Pending rewards ({inv.pending.length})</summary><p className="wp-help">Saved outside your bag. Claim only the equipment you want when a slot is free.</p>{inv.pending.map(r=><div key={r.key} className="adv-q"><span>{r.name}</span><button className="adv-track" disabled={used>=inv.cap} onClick={()=>{setMsg(w.claimPendingReward(r.key)?'Reward claimed.':'Cannot claim — check bag space.');refresh();}}>Claim</button></div>)}</details>}
        {used>backpack.length&&<p className="wp-help">{used-backpack.length} older backpack record(s) cannot be displayed; retained to protect your save.</p>}
        {inv.sets?.length>0&&<div className="eq-sets">{inv.sets.map(s=><div key={s.id}><b>{s.name} · {s.count}/{s.total}</b>{s.bonuses.map(b=><div key={b.n} className={b.active?'set-on':'set-off'}>{b.active?'✓':'○'} {b.n} pieces: {b.text}</div>)}</div>)}</div>}
        <div className="inv-tools">
          <input type="search" aria-label="Search inventory" placeholder="Search equipment…" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label="Filter rarity" value={rarity} onChange={e=>setRarity(e.target.value)}><option value="all">All rarities</option>{Object.keys(RAR).map(r=><option key={r} value={r}>{r[0].toUpperCase()+r.slice(1)}</option>)}</select>
          <select aria-label="Sort equipment" value={sort} onChange={e=>setSort(e.target.value)}><option value="type">Type / rarity</option><option value="level">Highest level</option><option value="rarity">Highest rarity</option><option value="name">Name A–Z</option></select>
          <span>{items.length} of {used} backpack items</span>
          {(query||rarity!=='all')&&<button onClick={()=>{setQuery('');setRarity('all');}}>Clear filters</button>}
        </div>
        <div className="bulk-tools"><button className="chip" aria-pressed={bulk} onClick={toggleBulk}>{bulk?'Cancel selection':'Multi-select salvage'}</button>{bulk&&<><button className="chip" onClick={()=>{setMarked([...new Set([...marked,...items.filter(i=>!i.reserved&&['common','uncommon','rare'].includes(i.rarity)).map(i=>i.uid)])]);setReview(false);}}>Select visible common–rare</button><button className="chip" onClick={()=>{setMarked([]);setReview(false);}}>Clear</button><b>{chosen.length} selected · +{total} dust · +{gold} g</b><button className="chip" disabled={!chosen.length} onClick={()=>setReview(true)}>Review salvage</button></>}</div>
        {bulk&&review&&<section className="bulk-review"><b>Salvage {chosen.length} items permanently?</b><p className="wp-help">+{total} soul dust · +{gold} gold. Socketed marbles are returned. Gear in either loadout is protected.</p><div className="bulk-review-list">{chosen.map(i=><span key={i.uid} style={{color:i.card.col}}>{i.card.name}</span>)}</div><button className="chip" onClick={()=>{const result=w.salvageItems(chosen.map(i=>i.uid));setMsg(result.error||('Salvaged '+result.count+' items · +'+result.dust+' dust · +'+result.gold+' g'));if(!result.error){setMarked([]);setReview(false);setBulk(false);}refresh();}}>Confirm salvage</button><button className="chip" onClick={()=>setReview(false)}>Back</button></section>}
        {!bulk&&cur&&<section className="gear-quick" aria-label="Selected equipment actions">
          <div className="gear-detail-head"><span>Equipment details</span><button type="button" className="gear-detail-close" aria-label="Close item details" onClick={dismissItem}>✕ Close</button></div>
          <section className="eq-detail" aria-label="Equipment stats and comparison">
            <ItemCard it={cur} />
            {trying && (
              <div className="eq-cmp">
                <div className="eq-cmp-h">{worn ? <>Compared with your <b style={{ color: worn.card.col }}>{worn.card.name}</b></> : 'Nothing equipped in this slot'}</div>
                {diff.length ? diff.map(x => <div key={x.k} className={'eq-d ' + (x.d > 0 ? 'up' : 'down')}>{x.d > 0 ? '▲' : '▼'} {x.k} {x.d > 0 ? '+' : ''}{x.d}</div>) : <div className="eq-d">Same numbers — see the bonuses above</div>}
              </div>
            )}
          </section>
          <div className="gear-primary">
            {trying&&<button className="on eq-go" disabled={!cur.canEquip} onClick={()=>{const r=w.equipItem(cur.uid);if(r){look(r);setMsg('Equipped.');refresh();}else setMsg('Requires level '+cur.lv);}}>{cur.canEquip?'Equip':'Requires level '+cur.lv}</button>}
            {cur.equipped&&(cur.slot==='head'||cur.slot==='cloak')&&<button disabled={used>=inv.cap} title={used>=inv.cap?'Free a backpack slot first':'Return item to backpack'} onClick={()=>{const r=w.unequipSlot(cur.slot);if(r){look(r);setMsg('Returned to backpack.');}else setMsg('Backpack full — free a slot first.');refresh();}}>Unequip</button>}
            {trying&&<button disabled={cur.reserved} title={cur.reserved?'Saved in another equipment set':''} className="gear-salvage" onClick={()=>{if(w.salvageItem(cur.uid)){setSel(null);const after=w.inventory();setMsg('Salvaged · '+Math.max(0,after.cap-(after.used??after.items.length))+' free slots');}else setMsg('Could not salvage this item.');refresh();}}>Salvage</button>}
            {cur.equipped&&cur.slot!=='head'&&cur.slot!=='cloak'&&<span className="gear-worn">Currently equipped</span>}
          </div>
          <div className="gear-secondary">{inv.loadouts.unlocked&&<button disabled={!cur.canEquip||cur.loadoutSets?.includes(2-inv.loadouts.active)} onClick={()=>{const r=w.assignOtherEquipmentSet(cur.uid);setMsg(r.error||('Assigned to Set '+r.target+' · active set unchanged.'));refresh();}}>{cur.loadoutSets?.includes(2-inv.loadouts.active)?'✓ In Set '+(2-inv.loadouts.active):'Assign to Set '+(2-inv.loadouts.active)}</button>}<button onClick={()=>onMarbles(cur.uid)}>Sockets &amp; marbles ({cur.sockets.filter(Boolean).length}/{cur.sockets.length})</button><button onClick={()=>onForge(cur.uid)}>Forge / upgrade</button></div>
        </section>}
        <div className="inv-grid">
          {items.map(i => (
            <button key={i.uid} className={'inv-item r-' + (i.set?'set':i.rarity) + ((bulk?marked.includes(i.uid):cur?.uid===i.uid) ? ' sel' : '')} disabled={bulk&&i.reserved} aria-pressed={bulk?marked.includes(i.uid):cur?.uid===i.uid} onClick={() => { if(bulk){setMarked(previous=>previous.includes(i.uid)?previous.filter(id=>id!==i.uid):[...previous,i.uid]);setReview(false);}else setSel(previous=>previous===i.uid?null:i.uid); setMsg(''); }} title={i.card.name}>
              <img className="inv-art" src={itemArt(i, 64)} alt="" />
              <span className="inv-name" style={{ color: i.card.col }}>{i.card.name}</span>
              <span className="inv-meta">{bulk?(i.reserved?"Protected · ":marked.includes(i.uid)?"✓ Selected · ":"○ "):i.reserved?"Saved set · ":""}Lv {i.lv}{!i.canEquip?' · 🔒':''}{i.set?' · Set':''}{i.sockets.length>0&&' · '+i.sockets.filter(Boolean).length+'/'+i.sockets.length+' sockets'}</span>
              
            </button>
          ))}
          {items.length === 0 && <p className="wp-help">{backpack.length?'No matching equipment. Try clearing the filters.':'Your backpack is empty. Equipped gear is on your character.'}</p>}
        </div>
        {!cur&&<p className="wp-help eq-hint">Tap a slot or an item. Items you haven't equipped are shown on your character as a preview, with ▲▼ against what you wear.</p>}
        <div className="inv-foot"><span>✦ {inv.dust} soul dust · {inv.gold} g</span><span>🔮 {inv.souls} souls</span></div>
      </div>
    </div>
  );
}
const RAR = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
// Marble storage and socket management are separate from equipment actions.
const marbleKey=g=>JSON.stringify([g.t,g.tier,g.soul||null,g.procChance||null]);
const ItemPicker=EquipmentPicker;
function MarblesTab({w,initialItem,onGear,onForge}){
 const [,bump]=useState(0),[mode,setMode]=useState(initialItem?'sockets':'collection'),[uid,setUid]=useState(initialItem||''),[selected,setSelected]=useState(''),[query,setQuery]=useState(''),[msg,setMsg]=useState('');
 const refresh=()=>bump(v=>v+1),inv=w.inventory();
 useEffect(()=>{const timer=setInterval(refresh,1000);return()=>clearInterval(timer);},[w]);
 const items=[...inv.items].sort((a,b)=>Number(b.equipped)-Number(a.equipped)||a.card.name.localeCompare(b.card.name));
 const it=items.find(x=>x.uid===uid),gem=inv.gems.find(g=>marbleKey(g)===selected),empty=it?.sockets.includes(null);
 const filtered=inv.gems.filter(g=>!query.trim()||[g.name,g.what].some(v=>String(v||'').toLowerCase().includes(query.trim().toLowerCase())));
 const pv=it&&gem&&empty?w.previewSocket(it.uid,gem.t,gem.tier,gem.soul,gem.procChance):null;
 const loose=inv.gems.reduce((n,g)=>n+g.n,0);
 const changeMode=v=>{setMode(v);setMsg('');setSelected('');setQuery('');};
 return <section className="forge-tab marble-manager">
  <div className="manage-heading"><div><h3>Marbles · {loose} loose</h3><p className="wp-help">Separate storage — no equipment slots used.</p></div><button className="chip" onClick={()=>onGear(uid)}>Equipment</button></div>
  <div className="tabs manage-tabs"><button className={'tab'+(mode==='collection'?' on':'')} aria-pressed={mode==='collection'} onClick={()=>changeMode('collection')}>Collection &amp; infusion</button><button className={'tab'+(mode==='sockets'?' on':'')} aria-pressed={mode==='sockets'} onClick={()=>changeMode('sockets')}>Socket equipment</button></div>
  <div className="inv-foot"><span>✦ {inv.dust} soul dust · {inv.gold} g</span><span>🔮 {inv.souls} souls</span></div>
  {mode==='collection'?<MarbleBag inv={inv} w={w} onDone={refresh}/>:<>
    <ItemPicker items={items} loadouts={inv.loadouts} uid={uid} onPick={v=>{setUid(v);setSelected('');setMsg('');}}/>
    {!it?<p className="wp-help">Choose an item to manage its sockets.</p>:<>
      <div className="socket-item"><img src={itemArt(it,64)} alt=""/><div><b style={{color:it.card.col}}>{it.card.name}</b><span>{it.sockets.filter(Boolean).length}/{it.sockets.length} sockets occupied</span></div></div>
      {!it.sockets.length?<div className="socket-empty"><p className="wp-help">This item has no sockets.</p><button className="chip" onClick={()=>onForge(it.uid)}>Add a socket at the forge</button></div>:<div className="socket-list">{it.sockets.map((g,index)=><div key={index} className="socket-row"><Marble g={g||'empty'} size={20}/><span>Socket {index+1} · {g?((inv.gems.find(x=>marbleKey(x)===marbleKey(g))?.name)||g.t+' · grade '+(g.tier+1)):'Empty'}</span>{g&&<button className="chip" disabled={inv.gold<40*(g.tier+1)} onClick={()=>{setMsg(w.unsocketGem(it.uid,index)?'Marble returned to collection.':'Cannot remove this marble.');setSelected('');refresh();}}>Remove ({40*(g.tier+1)} g)</button>}</div>)}</div>}
      {empty&&<div className="socket-select"><h3>Choose a marble</h3><input type="search" aria-label="Search marbles" placeholder="Search by marble or effect…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Choose marble" value={selected} onChange={e=>{setSelected(e.target.value);setMsg('');}}><option value="">Select marble</option>{filtered.map(g=><option key={marbleKey(g)} value={marbleKey(g)}>{g.name} ×{g.n}{g.procChance?' · '+g.procChance+'%':''}</option>)}</select>{!filtered.length&&<p className="wp-help">No matching loose marbles.</p>}</div>}
      {pv&&<div className="mp-box" style={{borderColor:gem.col}}><div className="mp-head"><Marble g={gem} size={18}/><b>{gem.name}</b></div><span>{gem.what}</span>{statDiff(pv.stats,pv.now).map(x=><div key={x.k} className={'eq-d '+(x.d>0?'up':'down')}>{x.d>0?'▲':'▼'} {x.k} {x.d>0?'+':''}{x.d}</div>)}{pv.soul&&<div className="mp-soul">Soul of {pv.soul.name}: {pv.soul.desc}</div>}<div className="inv-actions"><button className="on eq-go" onClick={()=>{const ok=w.socketGem(it.uid,gem.t,gem.tier,gem.soul,gem.procChance);setMsg(ok?'Marble set.':'Cannot set this marble.');if(ok)setSelected('');refresh();}}>Set marble in next empty socket</button><button onClick={()=>setSelected('')}>Cancel</button></div></div>}
    </>}
  </>}
  {msg&&<p role="status" className="ct-msg">{msg}</p>}
 </section>;
}
function ForgeTab({w,initialItem,onGear,onMarbles}){
 const [,bump]=useState(0),[uid,setUid]=useState(initialItem||'');
 const refresh=()=>bump(v=>v+1),inv=w.inventory(),it=inv.items.find(x=>x.uid===uid);
 const items=[...inv.items].sort((a,b)=>Number(b.equipped)-Number(a.equipped)||a.card.name.localeCompare(b.card.name));
 return <section className="forge-tab">
  <div className="manage-heading"><h3>Forge &amp; upgrades</h3><button className="chip" onClick={()=>onGear(uid)}>Equipment</button></div>
  <div className="inv-foot"><span>✦ {inv.dust} soul dust · {inv.gold} g</span><span>🔮 {inv.souls} souls</span></div>
  <ItemPicker items={items} loadouts={inv.loadouts} uid={uid} onPick={setUid}/>
  {it&&<><ItemCard it={it}/><ForgePanel key={it.uid} w={w} it={it} onDone={refresh}/><button className="chip" onClick={()=>onMarbles(it.uid)}>Manage sockets &amp; marbles</button></>}
  <ForgeNew w={w} onDone={refresh}/>
 </section>;
}

export function LookTab({ loadout, onChange, creating=false, live=false }) {
  const setLook = (k, v) => onChange({ ...loadout, look: { ...loadout.look, [k]: v } });
  return (
        <div className="armory-body">
          <div className="armory-left">
            <HeroPreview live={live} loadout={loadout} />
          </div>
          <div className="armory-right">
            <h3>Appearance</h3>
            {creating ? <div className="body-pick" role="radiogroup" aria-label="Body">
              {BODIES.map(b => (
                <button key={b.id} role="radio" aria-checked={(loadout.look.body || 'male') === b.id}
                  className={'body-btn' + ((loadout.look.body || 'male') === b.id ? ' on' : '')} onClick={() => setLook('body', b.id)}>
                  <span className="body-sym">{b.id === 'female' ? '♀' : '♂'}</span>{b.name}
                </button>
              ))}
            </div> : <p className="arm-help">{loadout.look.body==='female'?'Female':'Male'} · Permanent character choice</p>}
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
      <p className="arm-help">Every weapon type has its own mastery (1–30), earned by defeating enemies with it. Each level adds +1% damage with that weapon. At 15 you learn a technique and at 30 an ultimate: hold Attack, then release (the machine gun charges them by firing). Guns: tap Up twice to reload.</p>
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
// ── Admin tools (only when the server confirmed this account is an admin; see game/world/admin.js) ──
function AdminClassBar({ w, onChange }) {
  const a = w.adminInfo && w.adminInfo(); if (!a) return null;
  const act = f => { if (f()) onChange(); };
  return (
    <div className="admin-bar" aria-label="Admin class tools">
      <div className="admin-head"><b>ADMIN</b> Switch to any class, any level — free. Skill points: <b>{a.sp}</b></div>
      <div className="admin-row">
        {a.classes.map(c => <button key={c.id} className={c.id === a.cls ? 'on' : ''} style={{ borderColor: c.col }} onClick={() => act(() => w.adminSetClass(c.id))}>{c.icon} {c.name}{c.ascended ? ' ✦' : ''}</button>)}
      </div>
      <div className="admin-row">
        <button onClick={() => act(() => w.adminGiveSP(10))}>+10 SP</button>
        <button onClick={() => act(() => w.adminGiveSP(100))}>+100 SP</button>
        <button onClick={() => act(() => w.adminGiveSP(-10))}>−10 SP</button>
        <button disabled={!a.cls} onClick={() => act(() => w.adminResetTree())}>Free respec</button>
      </div>
    </div>
  );
}
function AdminStatsBar({ w, onChange }) {
  const a = w.adminInfo && w.adminInfo(); if (!a) return null;
  const act = f => { if (f()) onChange(); };
  return (
    <div className="admin-bar" aria-label="Admin attribute tools">
      <div className="admin-head"><b>ADMIN</b> Add or remove points freely (no AP needed). Unspent AP: <b>{a.ap}</b></div>
      {Object.entries(a.attrs).map(([k, v]) => (
        <div key={k} className="admin-attr">
          <span className="admin-k">{k.toUpperCase()}</span>
          <button aria-label={`Remove 10 ${k}`} onClick={() => act(() => w.adminSetAttr(k, -10))}>−10</button>
          <button aria-label={`Remove 1 ${k}`} onClick={() => act(() => w.adminSetAttr(k, -1))}>−1</button>
          <b className="admin-v">{v}</b>
          <button aria-label={`Add 1 ${k}`} onClick={() => act(() => w.adminSetAttr(k, 1))}>+1</button>
          <button aria-label={`Add 10 ${k}`} onClick={() => act(() => w.adminSetAttr(k, 10))}>+10</button>
        </div>
      ))}
      <div className="admin-row">
        <button onClick={() => act(() => w.adminGiveAP(50))}>+50 AP</button>
        <button onClick={() => act(() => w.adminGiveAP(-50))}>−50 AP</button>
        <button onClick={() => act(() => w.adminResetAttrs())}>Free reset (refund all to AP)</button>
      </div>
    </div>
  );
}
function ClassTab(props) {
  const [k, setK] = useState(0);
  return <><AdminClassBar w={props.w} onChange={() => setK(x => x + 1)} /><ClassTabMain key={k} {...props} /></>;
}
function ClassTabMain({ w, onSkills }) {
  const [, bump] = useState(0), [branch, setBranch] = useState(0), [msg, setMsg] = useState(''), [respec, setRespec] = useState(false);
  const t = w.treeInfo(), refresh = () => bump(x => x + 1);
  if (!t.canChooseClass) return null;
  if (!t.cls) {
    return (
      <div className="class-tab">
        <p className="arm-help">Choose your class. Each has three branches — put your points where you like, so two of the same class can play very differently. You get 1 skill point per level; attributes stay separate. You can change class later when you respec (costs gold).</p>
        <div className="class-pick">
          {t.classes.filter(c => !c.ascended).map(c => (
            <div key={c.id} className="class-card" style={{ borderColor: c.col }}>
              <div className="cc-head"><span className="cc-icon">{c.icon}</span><span className="cc-name" style={{ color: c.col }}>{c.name}</span><span className="cc-attrs">{c.attrs}</span></div>
              <p className="cc-blurb">{c.blurb}</p>
              <ul className="cc-branches">{c.branches.map(b => <li key={b.id}><b>{b.name}</b> — {b.role}<span className="cc-act">{<SkillIcon id={'c_'+b.nodes[0].id} fallback={b.nodes[0].icon}/>} {b.nodes[0].name}</span></li>)}</ul>
              <p className="cc-fit">Strong with: <b>{c.aff}</b></p>
              <p className="cc-fit" style={{ color: c.formCol }}>{c.form}</p>
              <p className="cc-fit">Shares attributes with: <b>{c.fit.best.join(', ')}</b> — any weapon works.</p>
              <button className="cc-go" style={{ borderColor: c.col }} disabled={Boolean(c.locked)} onClick={() => { if (w.pickClass(c.id)) { setBranch(0); refresh(); } }}>Become a {c.name}</button>
            </div>
          ))}
        </div>
        {t.canAscend && (<>
        <h3 className="asc-title">✦ Ascended classes</h3>
        <p className="arm-help">{`You reached level ${t.ascendLevel} without a class — the ascended classes answer you. Far stronger than any other. Choosing a regular class above closes this path for good.`}</p>
        <div className="class-pick">
          {t.classes.filter(c => c.ascended).map(c => (
            <div key={c.id} className={'class-card asc' + (c.locked ? ' locked' : '')} style={{ borderColor: c.col }}>
              <div className="cc-head"><span className="cc-icon">{c.icon}</span><span className="cc-name" style={{ color: c.col }}>{c.name}</span><span className="cc-attrs">{c.attrs}</span></div>
              <p className="cc-blurb">{c.blurb}</p>
              <p className="cc-fit"><b>Always:</b> {c.innate}</p>
              <ul className="cc-branches">{c.branches.map(b => <li key={b.id}><b>{b.name}</b> — {b.role}<span className="cc-act">{<SkillIcon id={'c_'+b.nodes[0].id} fallback={b.nodes[0].icon}/>} {b.nodes[0].name}</span></li>)}</ul>
              <p className="cc-fit">Strong with: <b>{c.aff}</b></p>
              <p className="cc-fit" style={{ color: c.formCol }}>{c.form}</p>
              <button className="cc-go" style={{ borderColor: c.col }} disabled={Boolean(c.locked)} onClick={() => { if (w.pickClass(c.id)) { setBranch(0); refresh(); } }}>{c.locked ? '🔒 ' + c.locked : `Ascend as a ${c.name}`}</button>
            </div>
          ))}
        </div>
        </>)}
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
            {t.classes.filter(x => Boolean(x.ascended) === Boolean(c.ascended)).map(x => <button key={x.id} className="chip" disabled={t.gold < t.respec} onClick={() => { if (w.resetTree(x.id)) { setRespec(false); setBranch(0); setMsg(''); refresh(); } }}>{x.icon} {x.name}{x.id === t.cls ? ' (keep)' : ''}</button>)}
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
              <div className="ctn-top"><div className="ctn-name">{n.kind === 'active' ? <SkillIcon id={'c_'+n.id} fallback={n.icon}/> : n.icon} {n.name}</div><span className="ctn-rank">Rank {n.rank}/{n.max}</span></div>
              <div className="ctn-kind">{KIND[n.kind]}{n.need ? ` · needs ${n.need} pts` : ''}</div>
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
function SkillSearch({query,setQuery,children}){
 return <div className="skill-tools"><input className="skill-search" type="search" aria-label="Search skills" placeholder="Search skills…" value={query} onChange={e=>setQuery(e.target.value)}/>{children}</div>;
}
function PassiveSouls({host}){
 const w=host.world&&host.world();
 const [,bump]=useState(0),[slot,setSlot]=useState(0),[query,setQuery]=useState('');
 if(!w||!w.passiveInfo)return null;
 const info=w.passiveInfo(),byId=Object.fromEntries(info.souls.map(s=>[s.id,s]));
 const equipped=info.slots.map(s=>s.id);
 const list=filterSkills(info.souls,{query,equipped});
 const put=id=>{if(w.setPassive(slot,id)){bump(x=>x+1);const next=info.slots.findIndex((s,i)=>i>slot&&s.open);if(next>=0)setSlot(next);}};
 return <section className="skills-tab skill-page passive-page">
   <div className="skill-page-top">
    <h3 className="ps-title">Passive skills <span className="skill-tally">{equipped.filter(Boolean).length}/{info.slots.filter(s=>s.open).length} equipped</span></h3>
    <p className="arm-help">Always-on bonuses. Select a slot, then a soul. Extra slots unlock at levels 8 and 16.</p>
    <div className="slot-row passive-slot-row">
      {info.slots.map((s,i)=>{const sv=s.id&&byId[s.id];return <div key={i} className="skill-slot-wrap">
       <button className={'eslot'+(slot===i?' sel':'')+(s.open?'':' locked')} disabled={!s.open} aria-pressed={slot===i} onClick={()=>setSlot(i)}>
        <span className="eslot-n">{i+1}</span><span className="eslot-icon">{s.open?(sv?<SkillIcon id={sv.id} fallback={sv.icon}/>: '—'):'🔒'}</span>
        <span className="eslot-name">{s.open?(sv?.name||'Empty'):'Level '+s.at}</span>
        {sv&&<span className="eslot-effect">Rank {sv.rank}</span>}
       </button>{sv&&s.open&&<button className="eslot-clear" aria-label={'Clear passive slot '+(i+1)} onClick={()=>{w.setPassive(i,null);bump(x=>x+1);}}>✕</button>}
      </div>;})}
    </div>
    <SkillSearch query={query} setQuery={setQuery}><span className="skill-tally">{list.length} / {info.souls.length} collected</span></SkillSearch>
   </div>
   <div className="skill-catalog ps-list" aria-label="Collected passive skills">
    {list.map(s=><button key={s.id} className={'ps-soul'+(s.slot>=0?' on':'')} style={{borderColor:s.slot>=0?s.col:undefined}} onClick={()=>put(s.id)} disabled={!info.slots[slot]?.open}>
     <span className="ps-icon"><SkillIcon id={s.id} fallback={s.icon}/></span>
     <span className="ps-text"><span className="skill-heading"><b className="skill-name">{s.name}</b><b className="skill-rank">Rank {s.rank}</b></span><i>{s.soul}{s.slot>=0?' · Slot '+(s.slot+1):''}</i><span className="skill-desc">{s.now}</span>{s.next&&<span className="skill-next">Next rank: {s.next}</span>}</span>
    </button>)}
    {!list.length&&<p className="skill-empty">{info.souls.length?'No matching passive skills.':'No souls collected yet. Defeat enemies to unlock passive skills.'}</p>}
   </div>
 </section>;
}

function SkillsTab({host}){
 const [state,setState]=useState(()=>host.getSkills()),[slot,setSlot]=useState(0),[query,setQuery]=useState(''),[filter,setFilter]=useState('owned');
 const refresh=()=>setState(host.getSkills());
 const byId=Object.fromEntries(state.list.map(x=>[x.id,x]));
 const put=id=>{host.setEquip(slot,id);refresh();setSlot(s=>Math.min(1,s+1));};
 const owned=state.list.filter(s=>s.rank>0).length,locked=state.list.length-owned;
 const list=filterSkills(state.list,{query,filter,equipped:state.equip});
 return <section className="skills-tab skill-page active-page">
  <div className="skill-page-top">
   <h3 className="ps-title">Active skills <span className="skill-tally">{state.equip.filter(Boolean).length}/2 equipped</span></h3>
   <p className="arm-help">Cast equipped skills using mana. Select a slot, then a skill. Soul skills gain 10% damage per rank through rank 10, then 15% per evolution through rank 13.</p>
   <div className="slot-row active-slot-row">
    {state.equip.map((id,i)=><div className="skill-slot-wrap" key={i}>
     <button className={'eslot'+(slot===i?' sel':'')} aria-pressed={slot===i} onClick={()=>setSlot(i)}>
      <span className="eslot-n">{i+1}</span><span className="eslot-icon">{id?<SkillIcon id={id} fallback={byId[id]?.icon}/>: '—'}</span><span className="eslot-name">{id?(byId[id]?.name||'Unknown skill'):'Empty'}</span>
      {id&&byId[id]&&<span className="eslot-effect">Rank {byId[id].rank} · {byId[id].mp} MP</span>}
     </button>{id&&<button className="eslot-clear" aria-label={'Clear active slot '+(i+1)} onClick={()=>{host.setEquip(i,null);refresh();}}>✕</button>}
    </div>)}
   </div>
   <SkillSearch query={query} setQuery={setQuery}><div className="skill-filter" aria-label="Filter active skills">
    {[['owned','Unlocked',owned],['locked','Locked',locked],['all','All',state.list.length]].map(([id,label,n])=><button key={id} className={'tab'+(filter===id?' on':'')} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label} ({n})</button>)}
   </div></SkillSearch>
  </div>
  <div className="skill-catalog skill-list" aria-label="Active skill collection">
   {list.map(x=>{const known=x.rank>0,inSlot=state.equip.indexOf(x.id);return <button key={x.id} className={'skill'+(known?'':' locked')+(inSlot>=0?' on':'')} disabled={!known} onClick={()=>put(x.id)}>
    <span className="skill-icon">{known?<SkillIcon id={x.id} fallback={x.icon}/>: '🔒'}</span>
    <span className="skill-text"><span className="skill-heading"><span className="skill-name">{x.name}</span><span className="skill-rank">{known?`Rank ${x.rank}${x.cls?"/5":""}`:"Locked"}</span></span>
     <span className="skill-meta">{x.mp} MP · {(x.cd/1000).toFixed(1)}s{x.evolution?' · '+x.evolution:''}{inSlot>=0?' · Slot '+(inSlot+1):''}</span>
     <span className="skill-desc">{x.desc}</span>
     <span className="skill-from">{x.cls?'Class skill · rank '+x.rank+'/5':known?(x.next?'Souls '+x.count+'/'+x.next+' to rank '+(x.rank+1):'Max rank'):'Drops from: '+x.from}</span>
    </span>
   </button>;})}
   {!list.length&&<p className="skill-empty">{query?'No matching skills.':filter==='owned'?'No unlocked active skills yet. See Locked for drop sources.':'No skills in this category.'}</p>}
  </div>
 </section>;
}

// Controls: click a key box, then press the key you want. Esc cancels, Backspace clears.
// The save: it lives in this browser's storage, not a file. Download it to keep, back up or hand-edit,
// and load a file back (it is checked before it replaces your progress).
function SaveFile({ w }) {
  const [msg, setMsg] = useState(''), [guide, setGuide] = useState(() => (w.guideOn ? w.guideOn() : true)), file = useRef(null);
  const download = () => {
    const blob = new Blob([w.exportSave()], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `soul-harvest-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('Saved to your Downloads folder.');
  };
  const load = e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    f.text().then(t => { const err = w.importSave(t); if (err) setMsg(err); else { setMsg('Loaded — restarting…'); setTimeout(() => window.location.reload(), 300); } });
  };
  return (
    <div className="save-file">
      <h4>Save file</h4>
      <p>Your progress saves automatically inside this browser (its local storage), not as a file in a folder. Download a copy to back it up, move it to another device, or edit it in any text editor — then load it back here.</p>
      <div className="save-btns">
        <button onClick={download}>⬇ Download save</button>
        <button onClick={() => file.current && file.current.click()}>⬆ Load save…</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={load} />
      </div>
      {w.guideOn && <label className="save-guide"><input type="checkbox" checked={guide} onChange={e => { w.guideOn(e.target.checked); setGuide(e.target.checked); }} /> Show quest arrows in the world</label>}
      {msg && <p className="save-msg">{msg}</p>}
    </div>
  );
}

// Defense: which move sits on the defense button. Unfound moves show where to find them.
function DefenseTab({ w, binds }) {
  const [, bump] = useState(0), list = w.defenseInfo(), key = primaryLabel(binds, 'dash');
  return (
    <div className="def-tab">
      <p className="arm-help">One defensive move sits on the defense button (<b>{key}</b>). Swap any time. New moves drop from bosses or hide in hard-to-reach chests.</p>
      <div className="def-list">
        {list.map(d => (
          <div key={d.id} className={'def-card' + (d.equipped ? ' on' : '') + (d.owned ? '' : ' locked')}>
            <div className="def-head"><span className="def-icon">{d.owned ? d.icon : '🔒'}</span><b>{d.owned ? d.name : '???'}</b>{d.equipped && <span className="def-eq">Equipped</span>}</div>
            <p>{d.owned ? d.how : `Where: ${d.where}`}</p>
            {d.owned && !d.equipped && <button onClick={() => { w.setDefense(d.id); bump(x => x + 1); }}>Equip</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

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
function StatsTab(props) {
  const [k, setK] = useState(0), w = props.host.world();
  return <><AdminStatsBar w={w} onChange={() => setK(x => x + 1)} /><StatsTabMain key={k} {...props} /></>;
}
function StatsTabMain({ host }) {
  const w=host.world(),[,bump]=useState(0),[draft,setDraft]=useState({}),[msg,setMsg]=useState(''),info=w.attrInfo(draft);
  const spend=(k,n)=>{setMsg('');setDraft(prev=>{const current=w.attrInfo(prev),add=Math.max(0,Math.min(n,current.ap,current.attrCap-current.previewAttrs[k]));return add>0?{...prev,[k]:(prev[k]||0)+add}:prev;});};
  const undo=k=>{setMsg('');setDraft(prev=>({...prev,[k]:Math.max(0,(prev[k]||0)-1)}));};
  const commit=()=>{if(w.allocateAP(draft)){setDraft({});setMsg('Attributes saved.');bump(x=>x+1);}else setMsg('Could not save — check available AP and the attribute cap.');};
  const wpn = k => (info.byAttr[k] ? `+${info.byAttr[k]}% damage with this weapon · ` : '');
  const sk = k => (info.cls && info.cls.skill[k] ? ` · +${info.cls.skill[k]}% class skill damage` : '');
  const line = {
    str: `${wpn('str')}${info.pen}% armor penetration${sk('str')}`,
    dex: `${wpn('dex')}${info.crit}% critical chance${sk('dex')}`,
    int: `${wpn('int')}+${info.spell} soul power · +${info.mp} max mana${sk('int')}`,
    luk: `${wpn('luk')}crits deal ${info.critX}× · +${info.loot}% souls, potions & gold · ${info.treasure}% treasure pouches · ${info.total.luk>=200?Number((luckyRollChance(info.total.luk)*100).toFixed(2))+'% chance of a better-of-two attribute roll':'Better attribute rolls unlock at 200 total LUK'}${sk('luk')}`,
    vit: `${wpn('vit')}+${info.hp} max health · ${info.def}% less damage taken · ${info.poise}% poise · +${info.blood}% blood damage${sk('vit')}`,
  };
  return (
    <div className="stats-tab">
      {info.cls && <p className="ap-cls">Your {info.cls.name} skills grow with <b>{info.cls.attrs}</b>. Weapons that share them: <b>{info.cls.fit.best.join(', ')}</b>{info.cls.fit.good.length ? <> · also good: {info.cls.fit.good.join(', ')}</> : null}. Class strength: {info.cls.aff}.</p>}
      <div className="ap-head"><b>Level {info.level}</b><span className="ap-def">🛡 {info.armor} DEF from armor · {info.poise}% poise</span><span className={info.ap ? 'ap-has' : ''}>{info.ap} AP to spend</span><span className="ap-scale">Your weapon scales: {info.scaling}</span></div>
      {ATTRS.map(k => (
        <div key={k} className="attr-row">
          <div className="attr-name"><b>{ATTR_INFO[k].name}</b><span>{ATTR_INFO[k].full}</span></div>
          <div className="attr-val">{info.previewAttrs[k]} / {info.attrCap}{info.total[k]>info.previewAttrs[k]&&<small> · {info.total[k]} total</small>}{draft[k]>0&&<small className="ap-pending">+{draft[k]}</small>}</div>
          <div className="attr-desc"><span>{ATTR_INFO[k].what}</span><span className="attr-now">{line[k]}</span></div>
          <div className="attr-btns">
            <button disabled={!(draft[k]>0)} onClick={()=>undo(k)} aria-label={'Undo a pending point in '+ATTR_INFO[k].full}>−</button>
            <button disabled={!info.ap||info.previewAttrs[k]>=info.attrCap} onClick={e => spend(k, e.shiftKey ? 5 : 1)} aria-label={'Add a point to ' + ATTR_INFO[k].full}>+</button>
            <button disabled={!info.ap||info.previewAttrs[k]>=info.attrCap} onClick={() => spend(k, 5)} className="x5">×5</button>
          </div>
        </div>
      ))}
      <div className="ap-confirm">
        <span>{info.pending?info.pending+' pending AP · preview only':'No unsaved changes'}</span>
        <div className="ap-confirm-buttons"><button disabled={!info.pending} onClick={()=>{setDraft({});setMsg('Unsaved changes discarded.');}}>Clear pending</button><button className="ap-save" disabled={!info.pending} onClick={commit}>Save attributes</button></div>
        {msg&&<span role="status">{msg}</span>}
      </div>
      <div className="ap-foot">
        <span>+ and − adjust unsaved points for free. Save to apply. Leaving this tab discards unsaved changes. Previously saved points require a reset.</span>
        <button disabled={!!info.pending||info.gold < info.resetCost || Object.values(info.attrs).every(v => v === 5)} onClick={() => { if (w.resetAP()){setMsg('Saved points reset.');bump(x => x + 1);} }}>Reset points ({info.resetCost} g)</button>
      </div>
    </div>
  );
}

// Weapon Soul: pick which soul lives in your equipped weapon — it gives the weapon its personality.
// Shared picker for the selected inventory weapon and the equipped weapon.
function WeaponSoulChooser({w,i,onDone}){
  const [pick,setPick]=useState(null),[msg,setMsg]=useState(''),[query,setQuery]=useState('');
  const sel=i.options.find(o=>o.id===pick),owned=i.options.filter(o=>o.n>0&&o.ready),locked=i.options.filter(o=>!o.n&&o.ready);
  const matches=o=>[o.name,o.creature,o.from,o.does].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const short=sel&&sel.n<i.cost.souls?'Need '+(i.cost.souls-sel.n)+' more '+sel.name+' souls':i.dust<i.cost.dust?'Not enough soul dust':'';
  const confirm=()=>{if(!sel||!sel.ready||!sel.n||sel.id===i.cur||short)return;const why=w.infuseWeapon(i.uid,sel.id);setMsg(why||'Weapon soul infused.');if(!why){setPick(null);onDone();}};
  return <div className="ws-tab">
    <div className="ws-weapon"><div className="ws-wname">{i.name}</div><div className="ws-wsoul">{i.shape}.</div>{i.form&&<div className="ws-form">{i.form}</div>}</div>
    <div className="ws-cost">{i.lab?'TEST LAB: free infusions, no soul copies consumed.':<>Cost: {i.cost.souls} copies of the chosen creature soul · {i.cost.dust} Soul Dust. You have {i.dust} dust. General soul currency is not spent.</>}</div>
    <label className="forge-search">Find a soul <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Skill, creature or effect"/></label>
    <div className="forge-soul-count">Collected · {owned.length}/{i.options.filter(o=>o.ready).length} compatible souls</div>
    {owned.length===0&&<p className="wp-help">Defeat monsters to collect their souls.</p>}
    <div className="ws-grid forge-soul-grid">{owned.filter(matches).map(o=><button key={o.id} className={'ws-soul'+(o.id===i.cur?' cur':'')+(o.id===pick?' sel':'')} style={{borderColor:o.col}} onClick={()=>{setPick(o.id);setMsg('');}}>
      <span className="ws-ic"><SkillIcon id={o.id} fallback={o.icon}/></span><span className="ws-nm" style={{color:o.col}}>{o.name}</span><span className="ws-n">{o.creature||o.from}</span><span className="ws-n">×{o.n} · R{o.rank}{o.n<i.cost.souls?' · Need '+(i.cost.souls-o.n)+' more':''}</span>
    </button>)}</div>
    {sel&&<div className="ws-detail" style={{borderColor:sel.col}}>
      <b style={{color:sel.col}}><SkillIcon id={sel.id} fallback={sel.icon}/> {sel.name}</b>
      <span>{i.shape}, which {sel.does}.</span>
      {sel.parents&&<span className="ws-note">Unique creature weapon effect.{sel.parents.includes('ghost')?' Soul-carrying ranged shots also pass through walls.':''} Marble infusions still use parent effects.</span>}
      <span className="ws-note">Rank {sel.rank} · {sel.creature||sel.from}</span>
      {sel.id===i.cur?<span className="ws-note">Already infused in this weapon.</span>:<>
        <span className="ws-note">{sel.n} → {sel.afterCount} {sel.name} souls · Rank {sel.rank} → {sel.afterRank}</span>
        {sel.n>=i.cost.souls&&sel.afterRank<sel.rank&&<span className="ws-note">{sel.afterRank===0?'All copies will be consumed: the active/passive skill and summoning become unavailable until you collect another. The infused weapon retains its effect at Rank 1.':'Active, passive, summon and weapon soul rank bonuses will decrease.'}</span>}
        {i.cur&&<span className="ws-note">This replaces the current soul. The previous infusion cost is not refunded.</span>}
        <div className="forge-confirm"><button className="ws-go" disabled={!!short||!sel.n} onClick={confirm}>{i.lab?'Apply test infusion':<>Confirm infusion · {i.cost.souls} {sel.name} souls / {i.cost.dust} dust</>}</button><button className="chip" onClick={()=>setPick(null)}>Cancel</button></div>
        {short&&<span className="ws-note">{short}</span>}
      </>}
    </div>}
    {msg&&<p className="ct-msg" role="status">{msg}</p>}
    {locked.length>0&&<details className="ws-locked"><summary>Undiscovered compatible souls ({locked.length})</summary>{locked.filter(matches).map(o=><div key={o.id} className="ws-lk"><span><SkillIcon id={o.id} fallback={o.icon}/> <b style={{color:o.col}}>{o.name}</b> — {o.does}.</span><i>Dropped by: {o.from}</i></div>)}</details>}
  </div>;
}
function WeaponSoulTab({w,onGear}){
  const [,refresh]=useState(0),[uid,setUid]=useState(()=>w.weaponSoulInfo().uid||''),inv=w.inventory(),items=inv.items.filter(i=>i.slot==='weapon'),i=w.weaponSoulInfo(uid),cur=i.options.find(o=>o.id===i.cur);
  return <div className="ws-tab"><ItemPicker items={items} loadouts={inv.loadouts} uid={uid} onPick={setUid}/>{!i.uid?<p className="wp-help">Select a weapon to infuse.</p>:<><div className="ws-wsoul">{cur?<><b style={{color:cur.col}}><SkillIcon id={cur.id} fallback={cur.icon}/> {cur.name}</b> currently infused — {cur.does}.</>:<>No soul currently infused.</>}</div><WeaponSoulChooser key={i.uid} w={w} i={i} onDone={()=>refresh(x=>x+1)}/></>}</div>;
}
function LabTab({w,loadout,onChange,onClose}){
 const info=w.labInfo(),[uid,setUid]=useState(info.uid||info.weapons[0]?.uid||''),[soul,setSoul]=useState(info.soul||'fire'),[rank,setRank]=useState(info.rank||10),[target,setTarget]=useState(info.target),[safe,setSafe]=useState(info.refill),[msg,setMsg]=useState('');
 const apply=(close=false)=>{const next=w.labEquip(uid,soul,rank);if(!next){setMsg('Could not equip this combination.');return;}onChange({...loadout,gear:{...loadout.gear,[next.slot]:next.base}});setMsg('Test combination equipped.');if(close){w.labTargets(target);onClose();}};
 const navigate=()=>{const url=new URL(location.href);url.searchParams.delete('lab');url.searchParams.delete('fps');location.assign(url.href);};
 return <section className="lab-panel">
 <h3>SOUL TESTING LAB</h3><p className="wp-help">Isolated test character. Every weapon and all 41 souls. Free infusions, unlimited gold, general souls and dust. Your story save is separate.</p>
 <div className="lab-selects">
 <label>Weapon<select value={uid} onChange={e=>setUid(e.target.value)}>{info.weapons.map(x=><option key={x.uid} value={x.uid}>{x.name} · {x.type}</option>)}</select></label>
 <label>Soul<select value={soul} onChange={e=>setSoul(e.target.value)}><option value="">No infusion</option>{info.souls.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label>Rank<select value={rank} onChange={e=>setRank(+e.target.value)} disabled={!soul}>{Array.from({length:13},(_,i)=><option key={i+1} value={i+1}>Rank {i+1}</option>)}</select></label>
 <label>Targets<select value={target} onChange={e=>setTarget(e.target.value)}><option value="single">Single target</option><option value="cluster">Cluster of 5</option><option value="live">3 attacking skeletons</option><option value="air">Ground + air</option><option value="boss">Boss-type target</option></select></label>
 </div>
 <label className="lab-protection"><input type="checkbox" checked={safe} onChange={()=>setSafe(w.labToggleProtection())}/> Auto-refill HP and mana</label>
 <button className="ws-go" onClick={()=>apply(true)}>Equip &amp; test</button>
 <div className="lab-actions"><button className="chip" onClick={()=>{w.labTargets(target);onClose();}}>Reset targets &amp; resume</button><button className="chip" onClick={()=>apply(false)}>Equip only</button></div>
 {msg&&<p role="status">{msg}</p>}
 <p className="wp-help">Melee: complete the combo finisher. Ranged: keep attacking until the soul-carrying shot. FPS is displayed in the arena.</p>
 <button className="chip" onClick={navigate}>Exit lab → normal story</button>
 </section>;
}

export default function Armory({ loadout, onChange, binds, onBinds, host, onClose, startTab }) {
  const [selectedTab, setTab] = useState(startTab || 'gear'),[managedItem,setManagedItem]=useState(null);
  const openItem=(tab,uid)=>{setManagedItem(uid||null);setTab(tab);};
  const w = host && host.world && host.world();
  const tree = w && w.treeInfo ? w.treeInfo() : null;
  const tab = selectedTab==='class'&&!tree?.canChooseClass?'gear':selectedTab;
  // four groups so the tab rows fit a phone: Character · Powers · Souls · Controls
  const groups = [
    { id: 'char', name: 'Character', tabs: [['gear', 'Equipment'], ['look', 'Appearance'], ['stats', 'Attributes'], ['evolution','Evolution'], ['achievements','Achievements']] },
    { id: 'power', name: 'Combat', tabs: [['skills', 'Active Skills'], ['passives', 'Passive Skills'], ...(tree?.canChooseClass?[['class', 'Class']]:[]), ['mastery', 'Mastery'], ['defense', 'Defense']] },
    { id: 'souls', name: 'Souls', tabs: [['wsoul', 'Weapon Soul'], ['fusion','Soul Fusion'], ['marbles', 'Marbles'], ['forge', 'Forge']] },
    { id: 'ctl', name: 'Settings', tabs: [['controls', 'Controls']] },
  ];
  if(w?.labInfo?.())groups.unshift({id:'lab',name:'Test Lab',tabs:[['lab','Test Lab']]});
  const group = groups.find(gp => gp.tabs.some(t => t[0] === tab)) || groups[0];
  const dot = { stats: Boolean(w && w.attrInfo().ap), class: Boolean(tree?.canChooseClass && (!tree.cls || tree.sp)) };
  return (
    <div className="armory" role="dialog" aria-label="Armory">
      <div className={'armory-card'+(['skills','passives'].includes(tab)?' skill-armory':'')}>
        <div className="armory-head">
          <h2>☩ ARMORY ☩</h2>
          <div className="tabs tab-groups">
            {groups.map(gp => (
              <button key={gp.id} className={'tab' + (gp === group ? ' on' : '')} onClick={() => setTab(gp.tabs[0][0])}>{gp.name}{gp.tabs.some(t => dot[t[0]]) ? ' ●' : ''}</button>
            ))}
          </div>
          <button className="arm-close" onClick={onClose}>Close</button>
        </div>
        {group.tabs.length > 1 && (
          <div className={'tabs sub-tabs'+(group.id==='power'?' powers-tabs':'')}>
            {group.tabs.map(([id, name]) => <button key={id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{name}{dot[id] ? ' ●' : ''}</button>)}
          </div>
        )}
        {tab==='lab'&&w?.labInfo?.()&&<LabTab w={w} loadout={loadout} onChange={onChange} onClose={onClose}/>}
        {tab === 'gear' && (w ? <EquipTab w={w} loadout={loadout} onChange={onChange} initialItem={managedItem} onMarbles={uid=>openItem('marbles',uid)} onForge={uid=>openItem('forge',uid)} /> : <p className="wp-help">Start the game to manage your gear.</p>)}
        {tab === 'look' && <LookTab live loadout={loadout} onChange={onChange} />}
        {tab === 'marbles' && w && <MarblesTab w={w} initialItem={managedItem} onGear={uid=>openItem('gear',uid)} onForge={uid=>openItem('forge',uid)}/>}
        {tab === 'forge' && w && <ForgeTab w={w} initialItem={managedItem} onGear={uid=>openItem('gear',uid)} onMarbles={uid=>openItem('marbles',uid)}/>}
        {tab==='fusion'&&w?.fusionInfo&&<FusionTab w={w}/>}
        {tab === 'stats' && host && <StatsTab host={host} />}
        {tab==='evolution'&&w?.evolutionInfo&&<EvolutionTab w={w}/>}
        {tab==='achievements'&&w?.achievementInfo&&<AchievementTab w={w}/>}
        {tab === 'class' && w && <ClassTab w={w} onSkills={() => setTab('skills')} />}
        {tab === 'wsoul' && w && w.weaponSoulInfo && <WeaponSoulTab w={w} onGear={() => setTab('gear')} />}
        {tab === 'skills' && host && <SkillsTab host={host} />}
        {tab === 'passives' && host && <PassiveSouls host={host} />}
        {tab === 'mastery' && w && w.masteryInfo && <MasteryTab w={w} />}
        {tab === 'defense' && w && w.defenseInfo && <DefenseTab w={w} binds={binds} />}
        {tab === 'controls' && <ControlsTab binds={binds} onBinds={onBinds} />}
        {tab === 'controls' && w && w.exportSave && !w.labInfo?.() && <SaveFile w={w} />}
      </div>
    </div>
  );
}

function FusionTab({w}){const [,refresh]=useState(0),[msg,setMsg]=useState('');return <section className="skills-tab"><h3>Soul Fusion</h3><p className="arm-help">Level 15 · 10 copies of each parent + 20 soul dust · creates 3 fused souls. Keep at least one parent copy. Fused souls support active and passive slots.</p>{w.fusionInfo().map(r=><div className="ws-detail" key={r.id}><b style={{color:r.col}}>{r.name} · ×{r.count}</b><span>{r.desc}</span><span>{r.parents.map(p=>p.name+' '+p.count+'/11').join(' + ')}</span><button className="ws-go" disabled={!r.ready} onClick={()=>{setMsg(w.fuseSoul(r.id)||'Fusion complete');refresh(v=>v+1);}}>Fuse souls</button></div>)}{msg&&<p>{msg}</p>}</section>}

function EvolutionTab({w}){const [,refresh]=useState(0),info=w.evolutionInfo();return <section className="skills-tab"><h3>Character Evolution</h3><p className="arm-help">Unlock at level 15. Choose one permanent path. Your class and equipment remain unchanged.</p>{info.choices.map(c=><div className="ws-detail" key={c.id}><b style={{color:c.col}}>{c.name}</b><span>{c.desc}</span><button className="ws-go" disabled={info.level<15||!!info.current} onClick={()=>{if(window.confirm('Permanently evolve into '+c.name+'?')){w.chooseEvolution(c.id);refresh(v=>v+1);}}}>{info.current===c.id?'Chosen':info.level<15?'Requires level 15':info.current?'Locked':'Evolve'}</button></div>)}</section>}

function AchievementTab({w}){const [,refresh]=useState(0),[filter,setFilter]=useState('all'),info=w.achievementInfo();const earned=info.list.filter(a=>a.earned).length;return <section className="skills-tab"><h3>Achievements · {earned}/{info.list.length}</h3><p className="arm-help">Titles are cosmetic and stay unlocked through New Game+. {info.lab?'Achievements are disabled in the Test Lab.':''}</p><div className="inv-actions">{['all','earned','locked'].map(f=><button key={f} className={filter===f?'on':''} onClick={()=>setFilter(f)}>{f}</button>)}{info.title&&<button onClick={()=>{w.equipTitle(null);refresh(n=>n+1);}}>Remove title</button>}</div>{info.list.filter(a=>filter==='all'||(filter==='earned'?a.earned:!a.earned)).map(a=><div className="ws-detail" key={a.id}><b>{a.earned?'✦':'🔒'} {a.name}</b><span>{a.desc} · {a.earned?a.goal:a.current}/{a.goal}</span><progress value={a.earned?a.goal:a.current} max={a.goal}/><span>Title: {a.title}</span><button className="ws-go" disabled={info.lab||!a.earned||info.title===a.id} onClick={()=>{w.equipTitle(a.id);refresh(n=>n+1);}}>{info.title===a.id?'Equipped':'Equip title'}</button></div>)}</section>}
