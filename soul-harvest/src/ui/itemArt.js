import {traceBlade,traceSpear,traceScythe,drawWhipGrip} from '../game/combat/weaponSilhouette.js';
// Item portraits: every item instance gets its own painted-style icon, drawn on a canvas and cached.
// The look comes from the item itself — weapon type or armor piece, its base colours, rarity (backdrop and aura),
// element (frost crystals, flames, arcs, drips, light rays, shadow smoke), special (blood aura, lightning…),
// infused soul (wisps in the soul's colour), and small details seeded from its unique id (crossguard, pommel
// gem, engravings, length) so no two pieces look exactly alike.

import { baseItem, setFor, SET_COLOR } from '../game/loot/items.js';
import { WSOUL_COL } from '../game/loot/soulweapon.js';
import { itemLook, elementBlade } from '../game/loot/itemLook.js';

const RAR = { common: ['#3a3a3e', '#c8c8c8', 0], uncommon: ['#1e3a22', '#5ad85a', 0], rare: ['#14284a', '#4a9aff', 1], epic: ['#2a1440', '#b05aff', 2], legendary: ['#3a2008', '#ff9a2a', 3], mythic: ['#3a0a14', '#ff3a5a', 4] };
const EL = { fire: ['#ff7a2a', '#ffd08a'], ice: ['#7fd4ff', '#e8f8ff'], lightning: ['#ffe04a', '#fffbd0'], poison: ['#7acc2a', '#d8ff9a'], holy: ['#ffe08a', '#fff8e0'], dark: ['#9a4aff', '#e0c0ff'] };
const SPECIAL_EL = { blood_harvest: 'blood', soul_feast: 'blood', thunderstrike: 'lightning', frost_step: 'ice', shadow_strike: 'dark' };
const cache = new Map();
// how a weapon looks in the hand (matches world.js applyInstances): element / special colour, or a rarity glow
const HELD = { fire: ['#ffb080', '#ff7a2a'], ice: ['#cfeeff', '#7fd4ff'], lightning: ['#fff4a0', '#ffe04a'], poison: ['#b8f080', '#7acc2a'], holy: ['#fff4d0', '#ffe08a'], dark: ['#c8a0ff', '#9a4aff'], blood: ['#ff5a6a', '#ff2a3a'] };
export function heldLook(inst) {
  if (!inst || inst.slot !== 'weapon') return null;
  const look = itemLook(inst);
  if (inst.soul && WSOUL_COL[inst.soul]) return { look, glow: WSOUL_COL[inst.soul], trail: [WSOUL_COL[inst.soul], '#ffffff'] };
  const el = HELD[(inst.elem && inst.elem.t) || SPECIAL_EL[inst.special]], r = RAR[inst.rarity] || RAR.common;
  if (el) { const b = baseItem(inst.slot, inst.base); return { look, blade: elementBlade(b?.blade, el[0], b?.type), glow: el[1], trail: [el[1], '#ffffff'] }; }
  return r[2] >= 3 ? { look, glow: r[1] } : { look };
}

// tiny deterministic random from the item's id
function rng(seed) { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = s => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k); return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1); };
const hex = c => (c && c[0] === '#' && c.length === 7 ? c : '#c8c8c8');

export function itemArt(inst, size = 96) {
  if (!inst) return '';
  const set=setFor(inst);
  const key = [inst.uid, inst.base, inst.rarity, set, inst.elem && inst.elem.t, inst.special, inst.soul, size].join('|');
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'), S = size / 100, R = rng(inst.uid || inst.base);
  g.scale(S, S);
  const b = baseItem(inst.slot, inst.base) || {}, rank = RAR[inst.rarity] || RAR.common, rar = set ? ['#373006',SET_COLOR,rank[2]] : rank;
  const elKey = (inst.elem && inst.elem.t) || SPECIAL_EL[inst.special] || null;
  const el = elKey === 'blood' ? ['#ff2a3a', '#ffb0b8'] : EL[elKey] || null;
  const soulCol = inst.soul ? WSOUL_COL[inst.soul] : null;
  backdrop(g, rar, el, R);
  if (rar[2] >= 3 || el || soulCol) aura(g, soulCol || (el && el[0]) || rar[1], rar[2], R);
  const look = { blade: hex(b.blade || b.color || '#c8c8c8'), guard: hex(b.guard || b.trim || '#7a5a22'), trim: hex(b.trim || '#c8a040'), el, elKey, rar, R, id: itemLook(inst) };
  if (el) look.blade = mix(look.blade, el[1], .45);
  g.save();
  if (inst.slot === 'weapon') (WEAPON[b.type] || WEAPON.sword)(g, look);
  else (ARMOR[inst.slot] || ARMOR.chest)(g, look, b);
  g.restore();
  if (el) elementFx(g, elKey, el, R, inst.slot === 'weapon' ? b.type : null);
  if (soulCol) wisps(g, soulCol, R);
  frame(g, rar);
  const url = cv.toDataURL(); cache.set(key, url); return url;
}

// ── backdrop, aura, frame ──
function backdrop(g, rar, el, R) {
  const bg = g.createRadialGradient(50, 45, 4, 50, 50, 75); bg.addColorStop(0, mix(rar[0], el ? el[0] : rar[1], .35)); bg.addColorStop(.6, rar[0]); bg.addColorStop(1, '#050306');
  g.fillStyle = bg; g.fillRect(0, 0, 100, 100);
  g.globalAlpha = .06; for (let i = 0; i < 10; i++) { g.fillStyle = i % 3 ? '#000' : '#fff'; g.beginPath(); g.arc(R() * 100, R() * 100, 10 + R() * 22, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1;   // faint mist
}
function aura(g, col, tier, R) {
  g.save(); g.globalCompositeOperation = 'lighter';
  const a = g.createRadialGradient(50, 50, 6, 50, 50, 48); a.addColorStop(0, col + 'aa'); a.addColorStop(1, col + '00'); g.globalAlpha = .35 + tier * .08; g.fillStyle = a; g.fillRect(0, 0, 100, 100);
  g.globalAlpha = .9; for (let i = 0; i < 10 + tier * 6; i++) { g.fillStyle = col; const r = .6 + R() * 1.6; g.beginPath(); g.arc(R() * 100, R() * 100, r, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function frame(g, rar) {
  g.strokeStyle = rar[1]; g.globalAlpha = .55 + rar[2] * .1; g.lineWidth = rar[2] >= 3 ? 3 : 2; g.strokeRect(1.5, 1.5, 97, 97); g.globalAlpha = 1;
  if (rar[2] >= 3) { g.fillStyle = rar[1]; for (const [x, y] of [[4, 4], [96, 4], [4, 96], [96, 96]]) { g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.fill(); } }
}

// ── helpers for metal ──
function metal(g, x0, y0, x1, y1, col) { const m = g.createLinearGradient(x0, y0, x1, y1); m.addColorStop(0, mix(col, '#ffffff', .55)); m.addColorStop(.45, col); m.addColorStop(.55, mix(col, '#000000', .35)); m.addColorStop(1, mix(col, '#000000', .1)); return m; }
function gem(g, x, y, r, col) { const q = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); q.addColorStop(0, '#ffffff'); q.addColorStop(.3, col); q.addColorStop(1, mix(col, '#000000', .5)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function diag(g) { g.translate(50, 50); g.rotate(-Math.PI / 4); }   // draw along +x from bottom-left to top-right
const GEMS = ['#ff3a5a', '#4a9aff', '#5ad85a', '#ffcc33', '#b05aff', '#e8f4ff'];

// a long blade along x (tip at +L), with fuller and optional runes
function blade(g, L, W, look, { curve = 0, fuller = true, tip = 10 } = {}) {
  g.fillStyle = metal(g, 0, -W, 0, W, look.blade);
  traceBlade(g,L,W,{curve,tip}); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = .8; g.stroke();
  if (fuller) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = W * .35; g.beginPath(); g.moveTo(4, 0); g.lineTo(L - tip - 6, 0); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = .9; g.beginPath(); g.moveTo(2, -W + 1); g.lineTo(L - tip, -W * .8 + .6); g.stroke();
  if (look.rar[2] >= 2) { g.fillStyle = look.el ? look.el[1] : look.rar[1]; g.globalAlpha = .75; for (let i = 0; i < 3 + look.rar[2]; i++) { const x = 8 + i * (L - tip - 14) / (3 + look.rar[2]); g.fillRect(x, -1.2, 2.2, 2.4); } g.globalAlpha = 1; }   // glowing runes
}
function hilt(g, look, { guardW = 12, grip = 16, style } = {}) {
  const st = style ?? look.id.style;
  g.fillStyle = metal(g, 0, -guardW, 0, guardW, look.guard);
  if (st === 0) g.fillRect(-3, -guardW, 6, guardW * 2);                                            // straight guard
  else if (st === 1) { g.beginPath(); g.moveTo(-3, -guardW); g.quadraticCurveTo(6, -guardW - 4, 4, -guardW - 7); g.lineTo(3, -2); g.lineTo(3, 2); g.lineTo(4, guardW + 7); g.quadraticCurveTo(6, guardW + 4, -3, guardW); g.closePath(); g.fill(); }   // swept
  else { g.beginPath(); g.moveTo(-4, -guardW - 4); g.lineTo(3, -4); g.lineTo(3, 4); g.lineTo(-4, guardW + 4); g.lineTo(-1, 0); g.closePath(); g.fill(); }   // winged
  g.fillStyle = '#3a2416'; g.fillRect(-grip - 3, -2.6, grip, 5.2);
  g.strokeStyle = '#1a0e08'; g.lineWidth = .8; for (let x = -grip - 2; x < -4; x += 3) { g.beginPath(); g.moveTo(x, -2.6); g.lineTo(x + 2, 2.6); g.stroke(); }   // wrap
  g.fillStyle = metal(g, 0, -4, 0, 4, look.guard); g.beginPath(); g.arc(-grip - 5, 0, 4, 0, Math.PI * 2); g.fill();
  gem(g, -grip - 5, 0, 2.2, look.id.gem);
  if (look.rar[2] >= 1) gem(g, 0, 0, 2.4, look.el ? look.el[0] : look.rar[1]);
}
function shaft(g, x0, x1, w, col = '#5a3a22') { const m = g.createLinearGradient(0, -w, 0, w); m.addColorStop(0, mix(col, '#ffffff', .25)); m.addColorStop(1, mix(col, '#000000', .35)); g.fillStyle = m; g.fillRect(x0, -w, x1 - x0, w * 2); }

const WEAPON = {
  sword(g, l) { diag(g); g.translate(-26, 0); const L = 62 + l.R() * 10; blade(g, L, 5.5, l); hilt(g, l); },
  greatsword(g, l) { diag(g); g.translate(-30, 0); blade(g, 70, 8, l, { tip: 14 }); hilt(g, l, { guardW: 16, grip: 18 }); },
  daggers(g, l) { for (const s of [-1, 1]) { g.save(); g.translate(50, 50); g.rotate(-Math.PI / 4 + s * .55); g.translate(-18, 0); blade(g, 36, 4, l, { tip: 8, fuller: false }); hilt(g, l, { guardW: 7, grip: 11 }); g.restore(); } },
  scythe(g, l) { diag(g); shaft(g, -42, 40, 2.4); g.save(); g.translate(40, 0); g.fillStyle = metal(g, 0, 0, 0, 26, l.blade); traceScythe(g,36,30); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-1, 0); g.quadraticCurveTo(-8, 21, -34, 29); g.stroke(); g.restore(); gem(g, 40, 0, 2.6, l.el ? l.el[0] : l.rar[1]); },
  spear(g, l) { diag(g); shaft(g, -46, 26, 2.2); g.save(); g.translate(24, 0); g.fillStyle = metal(g, 0, -7, 0, 7, l.blade); traceSpear(g,24,5); g.fill(); g.fillStyle = l.guard; g.fillRect(-3, -3, 4, 6); g.restore(); if (l.rar[2] >= 2) { g.strokeStyle = l.el ? l.el[0] : l.rar[1]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(18, -3); g.quadraticCurveTo(10, 8, 16, 14); g.stroke(); } },
  axe(g, l) { diag(g); shaft(g, -44, 34, 2.6); g.save(); g.translate(24, 0);
    g.fillStyle = metal(g, 0, -8, 0, 0, mix(l.blade, '#000000', .35)); g.beginPath(); g.moveTo(5, -2); g.lineTo(4, -8); g.lineTo(-4, -8); g.lineTo(-5, -2); g.closePath(); g.fill();   // eye + poll
    g.fillStyle = metal(g, 0, 0, 0, 26, l.blade); g.beginPath(); g.moveTo(4, 2.5); g.lineTo(11, 11); g.quadraticCurveTo(2, 25, -17, 14); g.quadraticCurveTo(-9, 6, -5, 2.5); g.closePath(); g.fill();   // bearded bit
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(11, 11); g.quadraticCurveTo(2, 25, -17, 14); g.stroke();   // cutting edge
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-5, 2.5); g.lineTo(4, 2.5); g.stroke();
    if (l.rar[2] >= 2) { g.fillStyle = l.el ? l.el[1] : l.rar[1]; g.globalAlpha = .8; for (let i = 0; i < 3; i++) g.fillRect(-6 + i * 5, 8 + i * .5, 2, 2); g.globalAlpha = 1; }   // runes on the cheek
    g.restore(); gem(g, -40, 0, 2.4, l.id.gem); },
  gauntlets(g, l) { HANDS.gauntlets(g, l, l.blade, l.guard);                                                     // fist weapon: plate gauntlet with knuckle spikes
    g.strokeStyle = '#1a1418'; g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { const x = -15 + i * 9.2; g.fillStyle = metal(g, x - 4, 0, x + 4, 0, '#e8e8f0'); g.beginPath(); g.moveTo(x - 4.5, -6); g.lineTo(x - 7, -20); g.lineTo(x + 3, -6); g.closePath(); g.fill(); g.stroke(); } },
  whip(g,l){diag(g);g.scale(5.4,5.4);drawWhipGrip(g,l.guard,l.blade);gem(g,-5,0,.65,l.el?l.el[0]:l.id.gem);},
  bow(g, l) { diag(g); g.strokeStyle = metal(g, -40, 0, 40, 0, l.guard === '#7a5a22' ? '#8a5a2a' : l.guard); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-36, -4); g.quadraticCurveTo(0, 34, 36, -4); g.stroke(); g.strokeStyle = '#e8e0d0'; g.lineWidth = .8; g.beginPath(); g.moveTo(-36, -4); g.lineTo(36, -4); g.stroke(); shaft(g, -30, 34, .9, '#c8a878'); g.fillStyle = l.blade; g.beginPath(); g.moveTo(40, 0); g.lineTo(34, -3); g.lineTo(34, 3); g.fill(); gem(g, 0, 15, 2.6, l.el ? l.el[0] : l.rar[1]); },
  crossbow(g, l) { diag(g); shaft(g, -34, 28, 3.4, '#6a4a2a'); g.strokeStyle = metal(g, 0, -26, 0, 26, l.blade); g.lineWidth = 3.4; g.beginPath(); g.moveTo(20, -26); g.quadraticCurveTo(30, 0, 20, 26); g.stroke(); g.strokeStyle = '#e8e0d0'; g.lineWidth = .8; g.beginPath(); g.moveTo(20, -26); g.lineTo(6, 0); g.lineTo(20, 26); g.stroke(); shaft(g, 6, 38, 1, '#c8a878'); gem(g, -10, 0, 2.6, l.el ? l.el[0] : l.rar[1]); },
  glock(g, l) { gun(g, l, 30, 7, 14, 0); }, revolver(g, l) { gun(g, l, 34, 6, 16, 1); }, machinegun(g, l) { gun(g, l, 64, 8, 14, 2); }, rifle(g, l) { gun(g, l, 66, 6, 14, 3); }, bazooka(g, l) { gun(g, l, 70, 11, 12, 4); },
  staff(g, l) { diag(g); shaft(g, -46, 30, 2.4, '#4a2e1a'); g.strokeStyle = l.guard; g.lineWidth = 2; g.beginPath(); g.arc(36, 0, 9, 0, Math.PI * 2); g.stroke(); gem(g, 36, 0, 6.5, l.el ? l.el[0] : l.rar[1] === '#c8c8c8' ? '#8ab8ff' : l.rar[1]); g.globalCompositeOperation = 'lighter'; gem(g, 36, 0, 3, '#ffffff'); },
  wand(g, l) { diag(g); g.translate(-10, 0); shaft(g, -24, 30, 1.2, '#3a2416'); g.fillStyle = l.guard; g.fillRect(-26, -2.08, 8, 4.16); gem(g, 34, 0, 3.7, l.el ? l.el[0] : l.rar[1] === '#c8c8c8' ? '#ffb070' : l.rar[1]); },
};
// The two pistols match the ones in the hand (combat/ranged.js drawPistol).
function pistolArt(g, l, revolver) {
  const R = (x, y, w, h) => g.fillRect(x, y, w, h), P = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.stroke(); };
  g.translate(34, 44); g.rotate(-.12); g.scale(3.1, 3.1); g.lineJoin = 'round'; g.strokeStyle = '#08090c'; g.lineWidth = .5;
  const tint = l.el ? l.el[0] : l.rar[1], ring = (pts, w, col) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.stroke(); g.restore(); };
  if (!revolver) {
    P([[-3.6, 1], [2.6, 1], [1.4, 6], [.2, 11], [-6, 10.2], [-4.2, 4.6]], metal(g, -6, 0, 2, 0, '#2c2f36'));
    g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 5; i++) R(-4.1 - i * .25, 4.6 + i * 1.1, 4.4, .45);
    P([[-6.4, 9.9], [.5, 10.7], [.2, 12], [-6.7, 11.2]], '#15161b');
    ring([[2, 1.6], [2.6, 5], [6.2, 5], [7.4, 1.6]], 1, '#2c2f36'); ring([[4.2, 1.8], [3.7, 3.7]], .8, '#7a808c');
    P([[-4.6, -.2], [12, -.2], [12, 1.8], [-3.8, 1.8]], '#2c2f36');
    P([[-5.4, -4], [13.4, -4], [13.4, .2], [-5.4, .2]], metal(g, 0, -4, 0, .2, mix('#5a606a', l.blade, .5)));
    g.fillStyle = '#15161b'; for (let i = 0; i < 4; i++) R(-4.4 + i * 1.2, -3, .5, 2.8);
    R(4, -3.4, 3.4, 1.5); R(-5, -5.1, 1.4, 1.1); R(11.6, -5, 1.1, 1); R(12.6, -2.7, .9, 1.5);
    g.fillStyle = tint; R(8.6, -2.2, 2.6, .6); gem(g, 9.6, .9, .8, tint);
  } else {
    P([[-3.4, .6], [1.4, .6], [.6, 4.6], [-1.4, 8], [-2.4, 11.2], [-7.2, 9.8], [-5.8, 5]], metal(g, -7, 0, 2, 0, l.guard));
    ring([[1.2, 1.8], [2, 5], [5.4, 4.8], [6.2, 1.6]], .9, '#6a6e78'); ring([[3.6, 1.8], [3.1, 3.7]], .8, '#c8ccd4');
    P([[-3.4, -3], [-5.6, -5.4], [-4.4, -6], [-1.8, -3.2]], '#5a5e68'); P([[-4, -3.2], [8, -3.2], [8, 1.8], [-3.2, 1.8]], metal(g, 0, -3, 0, 2, '#6a6e78'));
    P([[7.6, -.6], [14, -.6], [14, .8], [7.6, .8]], '#5a5e68'); P([[7, -3], [17, -3], [17, -.4], [7, -.4]], metal(g, 0, -3, 0, 0, l.blade)); P([[15.2, -4.1], [16.4, -4.1], [16.4, -3], [15.2, -3]], '#15161b');
    P([[.6, -3.8], [6.6, -3.8], [6.6, 1.6], [.6, 1.6]], metal(g, 0, -3.8, 0, 1.6, l.blade)); g.fillStyle = 'rgba(0,0,0,.55)'; R(1.2, -2.2, 4.8, .6); R(1.2, -.2, 4.8, .6);
    gem(g, -1.6, -.8, .9, tint);
  }
}
function gun(g, l, len, h, grip, kind) {
  if (kind < 2) return pistolArt(g, l, kind === 1);
  g.translate(50 - len / 2, 52); g.rotate(-.18);
  g.fillStyle = metal(g, 0, -h, 0, h, '#4a4a52'); g.fillRect(0, -h, len, h * 1.6);
  g.fillStyle = metal(g, 0, -2, 0, 2, l.blade); g.fillRect(len * .2, -h - 1, len * .8, 3);                                     // top rail in the item's colour
  g.fillStyle = '#2a1a10'; g.beginPath(); g.moveTo(len * .08, h * .6); g.lineTo(len * .08 + 7, h * .6); g.lineTo(len * .08 + 3, h * .6 + grip); g.lineTo(len * .08 - 5, h * .6 + grip); g.closePath(); g.fill();
  if (kind === 1) { g.fillStyle = metal(g, 0, -h, 0, h, '#5a5a62'); g.beginPath(); g.arc(len * .32, 0, h * .9, 0, Math.PI * 2); g.fill(); }        // cylinder
  if (kind === 2) { g.fillStyle = '#2a2a30'; g.fillRect(len * .35, h * .6, 8, 14); }                                                                  // magazine
  if (kind === 3) { g.fillStyle = '#3a2416'; g.fillRect(-14, -h * .6, 16, h * 1.4); g.fillStyle = '#2a2a30'; g.fillRect(len * .3, h * .6, 6, 12); }   // stock + mag
  if (kind === 4) { g.fillStyle = metal(g, 0, -h, 0, h, '#5a6a4a'); g.fillRect(-4, -h - 2, len + 8, h * 2 + 2); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(len + 4, -1, h * .7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#1a1a1a'; g.fillRect(len - 2, -h * .5, 4, h * .6);
  gem(g, len * .55, h * .1, 2.4, l.el ? l.el[0] : l.rar[1]);
}

// Wearable hands-slot items are always slim gloves, including legacy item IDs.
// Only the weapon renderer calls HANDS.gauntlets for the fighting weapon.
export const handKind = _id => 'gloves';
const HANDS = {
  wraps(g, l, c) { g.translate(50, 54); g.rotate(-.12);
    g.fillStyle = metal(g, -14, -24, 14, 24, c); g.beginPath(); g.roundRect(-13, -20, 24, 40, 8); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-13, -14 + i * 6.5); g.lineTo(11, -18 + i * 6.5); g.stroke(); }
    g.strokeStyle = c; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, 20); g.quadraticCurveTo(-18, 28, -12, 34); g.stroke(); },   // a loose tail
  gloves(g, l, c, trim) { g.translate(50, 56);
    g.fillStyle = metal(g, -14, -10, 14, 16, c); g.beginPath(); g.roundRect(-10, -6, 19, 22, 5); g.fill();        // palm
    for (let i = 0; i < 4; i++) { g.fillStyle = metal(g, 0, -26, 0, -4, c); g.beginPath(); g.roundRect(-10 + i * 4.7, -25 + Math.abs(i - 1.5) * 2, 4.1, 21, 2); g.fill(); }   // slim fingers
    g.fillStyle = metal(g, 0, 0, 0, 12, c); g.beginPath(); g.ellipse(10.5, 2, 3.5, 7, -.6, 0, Math.PI * 2); g.fill();   // thumb
    g.fillStyle = trim; g.fillRect(-10, 14, 19, 4); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.strokeRect(-10, 14, 19, 4);   // short cuff
    gem(g, -1, 6, 1.6, l.el ? l.el[0] : l.rar[1]); },
  gauntlets(g, l, c, trim) { g.translate(50, 52);
    g.fillStyle = metal(g, -24, 10, 24, 34, trim); g.beginPath(); g.moveTo(-15, 12); g.lineTo(15, 12); g.lineTo(24, 36); g.lineTo(-24, 36); g.closePath(); g.fill();   // wide flared cuff
    g.fillStyle = metal(g, -22, -12, 22, 16, c); g.beginPath(); g.roundRect(-20, -12, 38, 28, 7); g.fill();       // broad back plate
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-20, 2); g.lineTo(18, 2); g.stroke();
    for (let i = 0; i < 4; i++) {                                                                                       // thick segmented fingers
      for (let k = 0; k < 2; k++) { g.fillStyle = metal(g, 0, -34, 0, -12, c); g.beginPath(); g.roundRect(-19 + i * 9.2, -24 - k * 10, 8.4, 11, 2.5); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeRect(-19 + i * 9.2, -24 - k * 10, 8.4, 11); }
      g.fillStyle = '#e8e8f0'; g.globalAlpha = .55; g.fillRect(-18 + i * 9.2, -14, 6.4, 2); g.globalAlpha = 1;      // knuckle shine
    }
    g.fillStyle = metal(g, 0, 0, 0, 14, c); g.beginPath(); g.ellipse(21, 0, 6, 11, -.5, 0, Math.PI * 2); g.fill();   // armoured thumb
    for (let i = 0; i < 3; i++) { g.fillStyle = '#d8d8e0'; g.beginPath(); g.arc(-12 + i * 12, 26, 1.6, 0, Math.PI * 2); g.fill(); }   // rivets
    gem(g, -1, -2, 3.6, l.el ? l.el[0] : l.rar[1]); },
};

const ARMOR = {
  head(g, l, b) { g.translate(50, 54); const c = hex(b.color || l.blade);
    if (b.kind === 'hood') { g.fillStyle = metal(g, -24, -30, 24, 30, c); g.beginPath(); g.moveTo(-24, 26); g.quadraticCurveTo(-28, -18, 0, -30); g.quadraticCurveTo(28, -18, 24, 26); g.quadraticCurveTo(0, 14, -24, 26); g.fill(); g.fillStyle = '#05030a'; g.beginPath(); g.ellipse(0, 4, 13, 16, 0, 0, Math.PI * 2); g.fill(); }
    else { g.fillStyle = metal(g, -22, -26, 22, 26, c); g.beginPath(); g.moveTo(-22, 22); g.lineTo(-22, -6); g.quadraticCurveTo(0, -34, 22, -6); g.lineTo(22, 22); g.closePath(); g.fill(); g.fillStyle = '#0a0608'; g.fillRect(-14, -2, 28, 5); g.fillRect(-2, -2, 4, 16); }
    trimLine(g, l, b, -22, 22); },
  chest(g, l, b) { g.translate(50, 52); const c = hex(b.color || l.blade); g.fillStyle = metal(g, -28, -30, 28, 30, c);
    g.beginPath(); g.moveTo(-26, -26); g.lineTo(-10, -30); g.quadraticCurveTo(0, -22, 10, -30); g.lineTo(26, -26); g.lineTo(22, 28); g.quadraticCurveTo(0, 34, -22, 28); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -22); g.lineTo(0, 30); g.stroke(); trimLine(g, l, b, -26, 26); gem(g, 0, -8, 3.4, l.rar[1]); },
  cloak(g, l, b) { g.translate(50, 50); const c = hex(b.color || l.blade); g.fillStyle = metal(g, -30, -30, 30, 30, c);
    g.beginPath(); g.moveTo(-12, -30); g.lineTo(12, -30); g.quadraticCurveTo(30, 0, 30, 34); g.lineTo(18, 28); g.lineTo(8, 36); g.lineTo(-2, 28); g.lineTo(-12, 36); g.lineTo(-22, 28); g.lineTo(-30, 34); g.quadraticCurveTo(-30, 0, -12, -30); g.fill();
    g.fillStyle = hex(b.trim || '#c8a040'); g.beginPath(); g.arc(0, -28, 4, 0, Math.PI * 2); g.fill(); },
  hands(g, l, b) { HANDS[handKind(b.id || l.base || '')](g, l, hex(b.color || l.blade), hex(b.trim || '#5a3a22')); },
  feet(g, l, b) { g.translate(50, 54); const c = hex(b.color || l.blade); g.fillStyle = metal(g, -20, -30, 20, 30, c);
    g.beginPath(); g.moveTo(-10, -30); g.lineTo(8, -30); g.lineTo(8, 12); g.lineTo(26, 18); g.quadraticCurveTo(28, 28, 20, 28); g.lineTo(-12, 28); g.closePath(); g.fill();
    g.fillStyle = '#1a0e08'; g.fillRect(-12, 24, 40, 5); trimLine(g, l, b, -10, 8, -24); },
};
function trimLine(g, l, b, x0, x1, y = -2) { if (!b.trim && l.rar[2] < 2) return; g.strokeStyle = hex(b.trim || l.rar[1]); g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 2, y); g.lineTo(x1 - 2, y); g.stroke(); }

// ── element effects over the item ──
// the part of each portrait where the element shows — the part that does the damage
const D45 = Math.SQRT1_2, diagPt = (x, y) => [50 + (x + y) * D45, 50 + (y - x) * D45];
const quadPt = (A, B, C, u) => [(1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * B[0] + u * u * C[0], (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * B[1] + u * u * C[1]];
const GUN_BOX = { machinegun: [64, 8], rifle: [66, 6], bazooka: [70, 11] };
function zonePt(type, R) {
  const u = R(), j = () => (R() - .5);
  switch (type) {
    case 'sword': return diagPt(-20 + u * 58, j() * 7);
    case 'greatsword': return diagPt(-25 + u * 63, j() * 11);
    case 'daggers': return diagPt(-8 + u * 24, j() * 26);
    case 'scythe': return diagPt(40 - u * 36, 2 + 26 * Math.pow(u, .8) + j() * 4);
    case 'spear': return diagPt(26 + u * 20, j() * 6);
    case 'axe': return diagPt(12 + u * 20, 6 + R() * 12);
    case 'staff': return diagPt(36 + j() * 10, j() * 10);
    case 'wand': return diagPt(24 + j() * 6, j() * 6);
    case 'bow': return diagPt(...quadPt([-36, -4], [0, 34], [36, -4], u < .5 ? .08 + u * .6 : .32 + u * .6));
    case 'crossbow': return diagPt(...quadPt([20, -26], [30, 0], [20, 26], .1 + u * .8));
    case 'whip': return diagPt(25+u*14,j()*4);
    case 'glock': case 'revolver': { const x = (8 + u * 8) * 3.1, y = (-5.2 - R() * 1.6) * 3.1; return [34 + x * .993 + y * .12, 44 - x * .12 + y * .993]; }   // above the muzzle, off the metal
    default: if (GUN_BOX[type]) { const [len, h] = GUN_BOX[type], x = (.45 + u * .55) * len, y = -h - R() * 5, a = -.18; return [50 - len / 2 + x * Math.cos(a) - y * Math.sin(a), 52 + x * Math.sin(a) + y * Math.cos(a)]; }
      return [34 + R() * 32, 36 + R() * 32];                                                    // gauntlets and armor: on the piece
  }
}
function elementFx(g, k, el, R, type) {
  const at = () => zonePt(type, R);
  g.save(); g.globalCompositeOperation = 'lighter';
  if (k === 'fire') for (let i = 0; i < 10; i++) { const [x, y] = at(), h = 6 + R() * 10; const f = g.createLinearGradient(x, y, x, y - h); f.addColorStop(0, '#ff5a1a'); f.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(x - 4, y); g.quadraticCurveTo(x - 3, y - h * .6, x, y - h); g.quadraticCurveTo(x + 3, y - h * .6, x + 4, y); g.fill(); }
  else if (k === 'ice') { g.strokeStyle = el[1]; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const [x, y] = at(), r = 2.5 + R() * 3.5; for (let a = 0; a < 3; a++) { const t = a * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(t) * r, y - Math.sin(t) * r); g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); g.stroke(); } } }
  else if (k === 'lightning') { g.strokeStyle = el[1]; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { let [x, y] = at(); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (R() - .5) * 16; y += (R() - .5) * 16; g.lineTo(x, y); } g.stroke(); } }
  else if (k === 'poison') { g.fillStyle = el[0]; for (let i = 0; i < 7; i++) { const [x, y0] = at(), y = y0 + 6; g.beginPath(); g.arc(x, y, 1.5 + R() * 2, 0, Math.PI * 2); g.fill(); g.fillRect(x - .7, y - 6, 1.4, 6); } }
  else if (k === 'holy') { for (let i = 0; i < 5; i++) { const [x, y] = at(); g.strokeStyle = el[1]; g.globalAlpha = .5; g.lineWidth = 1.2; for (let a = 0; a < 4; a++) { const t = a * Math.PI / 4; g.beginPath(); g.moveTo(x - Math.cos(t) * 5, y - Math.sin(t) * 5); g.lineTo(x + Math.cos(t) * 5, y + Math.sin(t) * 5); g.stroke(); } const q = g.createRadialGradient(x, y, 0, x, y, 7); q.addColorStop(0, el[1]); q.addColorStop(1, 'rgba(255,240,200,0)'); g.globalAlpha = .6; g.fillStyle = q; g.fillRect(x - 7, y - 7, 14, 14); } }   // glints of light on the blade
  else if (k === 'dark') { g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 8; i++) { const [x, y] = at(); g.fillStyle = `rgba(60,10,100,${.3 + R() * .25})`; g.beginPath(); g.arc(x, y - 3, 4 + R() * 5, 0, Math.PI * 2); g.fill(); } g.globalCompositeOperation = 'lighter'; g.fillStyle = el[0]; for (let i = 0; i < 6; i++) { const [x, y] = at(); g.beginPath(); g.arc(x, y, 1.3, 0, Math.PI * 2); g.fill(); } }   // shadow smoke off the blade
  else if (k === 'blood') { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#c8101e'; for (let i = 0; i < 6; i++) { const [x, y] = at(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 2, y + 6, x, y + 8 + R() * 8); g.quadraticCurveTo(x + 2, y + 6, x, y); g.fill(); } g.globalCompositeOperation = 'lighter'; const r = g.createRadialGradient(50, 50, 4, 50, 50, 40); r.addColorStop(0, 'rgba(255,40,60,.35)'); r.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 100, 100); }
  g.restore();
}
function wisps(g, col, R) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = col; g.lineWidth = 1.2; g.globalAlpha = .7;
  for (let i = 0; i < 3; i++) { const x = 20 + R() * 60, y = 80; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 10, y - 20, x + 10, y - 40, x - 4, y - 60); g.stroke(); } g.restore(); }
