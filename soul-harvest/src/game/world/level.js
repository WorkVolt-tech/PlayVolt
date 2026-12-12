// Level geometry, collision and region backdrops for the map that is currently loaded.
import { GROUND, MAP_H, VH, VW, WORLD_W, cam, ctx } from '../core/state.js';
import { worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';

// `platforms` holds only the current map's pieces (world/world.js refills it on every map change):
//   kind 'plat'  — thin one-way ledge: land on it from above, jump up through it, double-tap down to drop.
//   kind 'solid' — ground, walls and ceilings: blocks from every side.

export const platforms = [];
export const level = { theme: 'keep', mini: null, markers: [] };   // markers: portals / waystones for the minimap

// ── collision ─────────────────────────────────────
// Landing on top of any piece. `skip` lets the knight drop through the one-way ledge under his feet.
export function resolveGroundCollision(wx, y, w, h, vy, skip = null) {
  let newY = y, newVY = vy, onGround = false;
  for (const p of platforms) {
    if (p.off || (skip && p.kind === 'plat' && skip(p))) continue;   // off: a phase platform that has faded out
    const el = wx - w / 2, er = wx + w / 2, eb = y + h / 2;
    if (er > p.wx && el < p.wx + p.w && vy >= 0 && eb >= p.y && eb - vy <= p.y + 4) {
      newY = p.y - h / 2; newVY = 0; onGround = true; break;
    }
  }
  return { y: newY, vy: newVY, onGround };
}
// Solid pieces also block from the sides and from below. o has {x or wx, y, w, h, vx, vy}; returns which sides hit.
// Anything found overlapping a solid is pushed out the shortest way (up, down, left or right) — so a bat that dips
// into the floor pops back up instead of being shoved sideways to the far end of the floor.
export function pushOutSolids(o, xKey = 'x') {
  const hit = { wall: 0, ceil: false, floor: false };
  for (const p of platforms) {
    if (p.kind !== 'solid' || (p.spirit && o === player && player.wraith)) continue;   // Wraith Form passes spirit barriers
    const x = o[xKey], l = x - o.w / 2, r = x + o.w / 2, t = o.y - o.h / 2, b = o.y + o.h / 2;
    if (r <= p.wx || l >= p.wx + p.w || b <= p.y + 1 || t >= p.y + p.h) continue;
    const up = b - p.y, down = p.y + p.h - t, left = r - p.wx, right = p.wx + p.w - l;
    const m = Math.min(up, down, left, right);
    if (m === up) { o.y = p.y - o.h / 2; if (o.vy > 0) o.vy = 0; hit.floor = true; }
    else if (m === down) { o.y = p.y + p.h + o.h / 2; if (o.vy < 0) o.vy = 0; hit.ceil = true; }
    else if (m === left) { o[xKey] = p.wx - o.w / 2; hit.wall = 1; if (o.vx > 0) o.vx = 0; }
    else { o[xKey] = p.wx + p.w + o.w / 2; hit.wall = -1; if (o.vx < 0) o.vx = 0; }
  }
  return hit;
}
// Is there something to stand on at x, at foot height footY? (ledge check for walking enemies)
export function groundAt(x, footY) {
  return platforms.some(p => !p.off && x >= p.wx && x <= p.wx + p.w && Math.abs(footY - p.y) < 4);
}
// The surface you'd land on falling straight down at x from height y (the map floor if nothing else).
export function surfaceAt(x, y) {
  let best = GROUND;
  for (const p of platforms) if (!p.off && x >= p.wx && x <= p.wx + p.w && p.y >= y - 2 && p.y < best) best = p.y;
  return best;
}
// Is there solid footing under (x, y)? Used to keep the knight's last safe spot for pit falls.
export function solidUnder(x, footY) {
  return platforms.some(p => !p.off && !p.phase && !p.pad && !p.mover && x > p.wx + 4 && x < p.wx + p.w - 4 && Math.abs(footY - p.y) < 2);
}

// ── region backdrops ──────────────────────────────
// Each theme is a sky (drawn every frame, cheap) plus far/near silhouette layers rendered once per map
// into offscreen canvases and scrolled at different speeds.
const THEMES = {
  keep:  { sky: ['#060008', '#0e0014', '#040006'], far: '#0c0012', near: '#0a000f', plat: '#180820', top: '#2c1040', seam: '#0e0418', torches: true, moon: 'rgba(225,215,195,.82)' },
  road:  { sky: ['#1a1026', '#5a2a3a', '#a0583a'], far: '#2a1828', near: '#140a12', plat: '#2e2018', top: '#5a5a2a', seam: '#1a120c', torches: false, moon: 'rgba(255,190,120,.9)' },
  forest: { sky: ['#050c0a', '#0e2018', '#1a2a1a'], far: '#0a1610', near: '#060c08', plat: '#24180e', top: '#3a5a26', seam: '#140e08', torches: false, moon: 'rgba(200,230,190,.7)' },
  crypt: { sky: ['#060508', '#0e0c12', '#08060a'], far: '#121018', near: '#0a080e', plat: '#26222c', top: '#46404e', seam: '#141018', torches: true, moon: null },
  swamp: { sky: ['#060a06', '#142014', '#2a3a1e'], far: '#0e1a10', near: '#081008', plat: '#22200e', top: '#4a5a22', seam: '#12100a', torches: false, moon: 'rgba(210,230,150,.55)', fog: 'rgba(150,180,110,' },
  clock: { sky: ['#0c0806', '#22160c', '#3a2414'], far: '#1a120a', near: '#0e0a06', plat: '#3a2a16', top: '#b8863a', seam: '#1e140a', torches: true, moon: null },
  frost: { sky: ['#04080e', '#0c1a2a', '#1a3048'], far: '#0e1c2c', near: '#08121e', plat: '#2a3644', top: '#bfe0f0', seam: '#162230', torches: false, moon: null, snow: true },
  sanctuary: { sky: ['#0a0a18', '#1c1a34', '#3a3456'], far: '#24203c', near: '#14122a', plat: '#cfc6b4', top: '#f4e2a0', seam: '#8a8270', torches: false, moon: 'rgba(255,240,200,.85)', motes: true },
  abyss: { sky: ['#000000', '#08020c', '#12041a'], far: '#0e0414', near: '#07020a', plat: '#1a0c22', top: '#6a2a8a', seam: '#0c0410', torches: false, moon: null, dark: true },
  haven: { sky: ['#060a1a', '#141a34', '#2a2238'], far: '#10142a', near: '#0c0e1c', plat: '#2a2632', top: '#56506a', seam: '#1a1822', torches: false, moon: 'rgba(230,230,250,.85)', lanterns: true },
};
const PAR_FAR = .18, PAR_NEAR = .42;
let layers = null;
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function layerCanvas(par) { const c = document.createElement('canvas'); c.width = Math.ceil(VW + Math.max(0, WORLD_W - VW) * par) + 60; c.height = VH; return c; }
function buildLayers(theme) {
  const T = THEMES[theme], R = rng(WORLD_W * 7 + theme.length);
  const far = layerCanvas(PAR_FAR), near = layerCanvas(PAR_NEAR), f = far.getContext('2d'), n = near.getContext('2d');
  f.fillStyle = T.far; n.fillStyle = T.near;
  if (theme === 'keep') {                                         // castle pillars and arches
    for (let x = 0; x < near.width; x += 200) { n.fillRect(x - 14, 0, 28, VH * .7); n.fillRect(x - 18, 0, 36, 28); n.fillRect(x - 16, 28, 32, 7); }
    for (let x = 0; x < far.width; x += 120 + R() * 80) { const h = 120 + R() * 140, w = 30 + R() * 30; f.fillRect(x, VH - 40 - h, w, h + 40); f.beginPath(); f.moveTo(x - 4, VH - 40 - h); f.lineTo(x + w / 2, VH - 70 - h); f.lineTo(x + w + 4, VH - 40 - h); f.fill(); }
  } else if (theme === 'road') {                                  // rolling hills, then dead trees
    f.beginPath(); f.moveTo(0, VH);
    for (let x = 0; x <= far.width; x += 20) f.lineTo(x, VH - 120 - Math.sin(x * .006) * 40 - Math.sin(x * .017 + 2) * 18);
    f.lineTo(far.width, VH); f.fill();
    for (let x = 30; x < near.width; x += 90 + R() * 140) {
      const base = VH - 30, h = 70 + R() * 90;
      n.fillRect(x - 3, base - h, 6, h + 30);
      n.strokeStyle = T.near; n.lineWidth = 3; n.lineCap = 'round';
      for (let k = 0; k < 4; k++) { const by = base - h * (.45 + k * .14), dir = k % 2 ? 1 : -1, len = 18 + R() * 22; n.beginPath(); n.moveTo(x, by); n.lineTo(x + dir * len, by - len * .6); n.lineTo(x + dir * len * 1.3, by - len * .5); n.stroke(); }
    }
  } else if (theme === 'forest') {                                // pine silhouettes, then huge trunks
    for (let x = 0; x < far.width; x += 26 + R() * 30) { const h = 120 + R() * 140, w = 24 + R() * 20, b = VH - 30; f.beginPath(); f.moveTo(x, b); f.lineTo(x + w / 2, b - h); f.lineTo(x + w, b); f.fill(); }
    for (let x = 40; x < near.width; x += 160 + R() * 120) { const w = 26 + R() * 18; n.fillRect(x, 0, w, VH); n.beginPath(); n.moveTo(x - 14, VH); n.lineTo(x, VH - 40); n.lineTo(x + w, VH - 40); n.lineTo(x + w + 14, VH); n.fill(); }
  } else if (theme === 'crypt') {                                 // stone arches with skull niches, then pillars
    for (let x = 0; x < far.width; x += 140) {
      f.fillRect(x, 0, 30, VH); f.beginPath(); f.moveTo(x + 30, 120); f.quadraticCurveTo(x + 85, 40, x + 140, 120); f.lineTo(x + 140, 0); f.lineTo(x + 30, 0); f.fill();
      f.fillStyle = 'rgba(200,190,170,.10)'; for (let k = 0; k < 6; k++) { f.beginPath(); f.arc(x + 50 + (k % 3) * 30, 170 + Math.floor(k / 3) * 34, 6, 0, Math.PI * 2); f.fill(); } f.fillStyle = T.far;
    }
    for (let x = 60; x < near.width; x += 230 + R() * 60) { n.fillRect(x, 0, 34, VH); n.fillRect(x - 6, 0, 46, 18); n.fillRect(x - 6, VH - 60, 46, 16); }
  } else if (theme === 'swamp') {                                 // drooping willows over the water, then reeds and dead stumps
    for (let x = 0; x < far.width; x += 70 + R() * 60) {
      const b = VH - 30, h = 110 + R() * 90, w = 50 + R() * 40;
      f.fillRect(x + w / 2 - 4, b - h, 8, h); f.beginPath(); f.ellipse(x + w / 2, b - h, w * .7, 26, 0, 0, Math.PI * 2); f.fill();
      for (let k = 0; k < 7; k++) f.fillRect(x + w / 2 - w * .6 + k * w * .2, b - h, 2, 40 + R() * 50);   // hanging fronds
    }
    for (let x = 20; x < near.width; x += 120 + R() * 140) {
      const b = VH - 20; n.fillRect(x, b - 50 - R() * 40, 10, 120); n.fillRect(x - 6, b - 40, 6, 3);
      for (let k = 0; k < 9; k++) { const rx = x + 20 + k * 6 + R() * 4, rh = 30 + R() * 40; n.fillRect(rx, b - rh, 2, rh + 20); }
    }
  } else if (theme === 'frost') {                                 // frozen columns with icicle fringes, then jagged ice spires
    for (let x = 0; x < far.width; x += 110 + R() * 60) {
      f.fillRect(x, 0, 34, VH);
      for (let k = 0; k < 5; k++) { const ix = x - 10 + k * 13, ih = 20 + R() * 40; f.beginPath(); f.moveTo(ix, 60); f.lineTo(ix + 5, 60 + ih); f.lineTo(ix + 10, 60); f.fill(); }
      f.fillRect(x - 12, 40, 58, 22);
    }
    for (let x = 30; x < near.width; x += 90 + R() * 120) { const h = 60 + R() * 110, w = 20 + R() * 26, b = VH - 20; n.beginPath(); n.moveTo(x, b + 20); n.lineTo(x + w * .35, b - h); n.lineTo(x + w * .6, b - h * .6); n.lineTo(x + w, b + 20); n.fill(); }
  } else if (theme === 'sanctuary') {                             // white colonnades and great arched windows
    for (let x = 0; x < far.width; x += 160) {
      f.fillRect(x, 40, 24, VH); f.fillRect(x - 6, 40, 36, 10);
      f.fillStyle = 'rgba(255,235,180,.10)'; f.beginPath(); f.moveTo(x + 44, VH - 120); f.lineTo(x + 44, 110); f.quadraticCurveTo(x + 92, 50, x + 140, 110); f.lineTo(x + 140, VH - 120); f.fill(); f.fillStyle = T.far;
    }
    for (let x = 50; x < near.width; x += 300 + R() * 80) { n.fillRect(x, 0, 30, VH); n.fillRect(x - 8, VH - 50, 46, 14); n.fillRect(x - 8, 30, 46, 12); }
  } else if (theme === 'abyss') {                                 // twisting void tendrils rising from below
    for (let x = 0; x < far.width; x += 40 + R() * 60) { f.beginPath(); f.moveTo(x, VH); for (let y = VH; y > VH - 120 - R() * 200; y -= 20) f.lineTo(x + Math.sin(y * .03 + x) * 14, y); f.lineTo(x + 10, VH); f.fill(); }
    for (let x = 0; x < near.width; x += 160 + R() * 160) { n.beginPath(); n.moveTo(x - 30, VH); n.quadraticCurveTo(x, VH - 200 - R() * 100, x + 30, VH); n.fill(); }
  } else if (theme === 'clock') {                                 // huge turning-gear silhouettes and brass pipes
    const cog = (g, x, y, r, teeth) => {
      g.beginPath();
      for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * Math.PI * 2, rr = i % 2 ? r : r * 1.14; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    };
    for (let x = 40; x < far.width; x += 150 + R() * 90) cog(f, x, 60 + R() * (VH - 120), 30 + R() * 50, 10 + ((R() * 6) | 0));
    for (let x = 0; x < near.width; x += 260 + R() * 120) {
      n.fillRect(x, 0, 16, VH); n.fillRect(x - 4, 60 + R() * 80, 24, 10);
      n.fillRect(x + 16, 90 + R() * 120, 90 + R() * 60, 10);                  // pipe across
      cog(n, x + 80, VH - 70, 34, 9);
    }
  } else {                                                        // haven: rooftops with lit windows
    for (let x = 0; x < far.width; x += 60 + R() * 50) { const h = 90 + R() * 80, w = 40 + R() * 40; f.fillRect(x, VH - 40 - h, w, h + 40); f.beginPath(); f.moveTo(x - 6, VH - 40 - h); f.lineTo(x + w / 2, VH - 70 - h - R() * 20); f.lineTo(x + w + 6, VH - 40 - h); f.fill(); }
    for (let x = 20; x < near.width; x += 140 + R() * 90) {
      const w = 70 + R() * 50, h = 80 + R() * 50, base = VH - 30;
      n.fillRect(x, base - h, w, h + 30); n.beginPath(); n.moveTo(x - 8, base - h); n.lineTo(x + w / 2, base - h - 36); n.lineTo(x + w + 8, base - h); n.fill();
      n.fillStyle = 'rgba(255,190,90,.75)';
      for (let k = 0; k < 3; k++) if (R() < .7) n.fillRect(x + 10 + k * (w - 26) / 2, base - h + 16 + (k % 2) * 26, 9, 12);
      n.fillStyle = T.near;
    }
  }
  return { theme, w: WORLD_W, far, near };
}
const stars = Array.from({ length: 120 }, (_, i) => ({ x: (i * 97.3) % VW, y: (i * 53.7) % 200, sz: i % 5 ? 1 : 2, sp: .5 + (i % 7) * .25, off: i }));
export function drawBg() {
  const theme = level.theme, T = THEMES[theme] || THEMES.keep;
  if (!layers || layers.theme !== theme || layers.w !== WORLD_W) layers = buildLayers(theme);
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, T.sky[0]); g.addColorStop(.6, T.sky[1]); g.addColorStop(1, T.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  const now = Date.now();
  if (!['road', 'crypt', 'clock', 'frost', 'abyss'].includes(theme)) for (const s of stars) { ctx.globalAlpha = (.4 + Math.sin(now * .001 * s.sp + s.off) * .6) * .7; ctx.fillStyle = '#fff'; ctx.fillRect(s.x, s.y, s.sz, s.sz); }
  ctx.globalAlpha = 1;
  const moonX = VW * .8, moonY = theme === 'road' ? 110 : 55;
  if (T.moon) {
  const mg = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 52);
  mg.addColorStop(0, T.moon); mg.addColorStop(.7, 'rgba(180,160,130,.2)'); mg.addColorStop(1, 'transparent');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(moonX, moonY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = T.moon; ctx.beginPath(); ctx.arc(moonX, moonY, 34, 0, Math.PI * 2); ctx.fill();
  }
  const lift = (Math.max(0, MAP_H - VH) - cam.y) * .15;          // layers sink a little as you climb a tall map
  ctx.drawImage(layers.far, -Math.round(cam.x * PAR_FAR) - 20, Math.round(lift * .6));
  ctx.drawImage(layers.near, -Math.round(cam.x * PAR_NEAR) - 20, Math.round(lift));
  if (T.motes) for (let i = 0; i < 40; i++) {                     // drifting motes of light
    const x = ((i * 191.3 - cam.x * .25) % VW + VW) % VW, y = VH - ((i * 57.1 + now * .02 * (1 + i % 3)) % VH), a = .3 + Math.sin(now * .002 + i) * .25;
    ctx.fillStyle = `rgba(255,236,170,${a})`; ctx.fillRect(x, y, 2, 2);
  }
  if (T.snow) {                                                    // falling snow, drifting with the camera
    ctx.fillStyle = 'rgba(230,240,255,.7)';
    for (let i = 0; i < 70; i++) { const x = ((i * 137.7 + now * .012 * (1 + i % 3) - cam.x * .5) % VW + VW) % VW, y = ((i * 71.3 + now * .03 * (1 + (i % 4) * .3)) % VH); ctx.fillRect(x, y, i % 5 ? 1.5 : 2.5, i % 5 ? 1.5 : 2.5); }
  }
  if (T.fog) for (let k = 0; k < 3; k++) {                       // drifting swamp mist (two cheap bands per layer)
    const y = VH * (.55 + k * .14), off = ((now * (.01 + k * .006) - cam.x * (.3 + k * .2)) % 400 + 400) % 400;
    ctx.fillStyle = T.fog + (.07 + k * .03) + ')';
    for (let x = -off; x < VW; x += 400) { ctx.beginPath(); ctx.ellipse(x + 200, y, 230, 22 + k * 6, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}

// ── terrain drawing (world space; the caller has already shifted by cam.y) ──
export function drawTorch(sx, y) {
  ctx.fillStyle = '#3a2008'; ctx.fillRect(sx - 2, y, 4, 12);
  const fl = .7 + Math.sin(Date.now() * .003 + sx) * .3;
  ctx.save(); ctx.globalAlpha = fl * .5;
  const fg = ctx.createRadialGradient(sx, y, 0, sx, y, 13);
  fg.addColorStop(0, 'rgba(255,160,30,1)'); fg.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(sx, y, 13, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = `rgba(255,200,80,${fl})`; ctx.beginPath(); ctx.moveTo(sx - 3, y); ctx.quadraticCurveTo(sx, y - 9, sx + 3, y); ctx.fill();
}
function drawLantern(sx, y) {
  ctx.fillStyle = '#1a1622'; ctx.fillRect(sx - 1.5, y - 26, 3, 26);
  ctx.save(); ctx.globalAlpha = .35;
  const g = ctx.createRadialGradient(sx, y - 28, 0, sx, y - 28, 22); g.addColorStop(0, 'rgba(255,200,110,1)'); g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, y - 28, 22, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#ffd890'; ctx.fillRect(sx - 3, y - 32, 6, 7); ctx.fillStyle = '#2a2230'; ctx.fillRect(sx - 4, y - 34, 8, 2);
}
export function drawPlatform(p) {
  const sx = worldToScreen(p.wx);
  if (sx + p.w < 0 || sx > VW || p.y > cam.y + VH + 10 || p.y + p.h < cam.y - 10) return;
  const T = THEMES[level.theme] || THEMES.keep;
  if (p.pad) {                                                     // lily pad on dark water
    if (p.off) return;
    ctx.fillStyle = '#3a6a2a'; ctx.beginPath(); ctx.ellipse(sx + p.w / 2, p.y + 4, p.w / 2, 6, 0, .25, Math.PI * 2 - .25); ctx.lineTo(sx + p.w / 2, p.y + 4); ctx.fill();
    ctx.fillStyle = '#5a8a3a'; ctx.beginPath(); ctx.ellipse(sx + p.w / 2, p.y + 2, p.w / 2 - 3, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a8c8'; ctx.beginPath(); ctx.arc(sx + p.w * .3, p.y, 2.5, 0, 7); ctx.fill();
    return;
  }
  if (p.phase) {                                                   // phase platform: glowing glass, flickers before it fades, ghostly while gone
    const warn = p.warn && Math.floor(Date.now() / 70) % 2 === 0;
    ctx.save(); ctx.globalAlpha = p.off ? .16 : warn ? .45 : .9;
    ctx.fillStyle = p.phase === 1 ? '#bfe6ff' : '#ffe6a8'; ctx.fillRect(sx, p.y, p.w, 8);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, p.y, p.w, 2);
    if (!p.off) glow(sx + p.w / 2, p.y + 4, p.phase === 1 ? '#9fd8ff' : '#ffd88a', p.w * .6, .25);
    ctx.restore(); return;
  }
  if (p.mover) {                                                   // gear lift: a brass beam with teeth and a spinning hub
    ctx.fillStyle = '#6a4a1e'; ctx.fillRect(sx, p.y, p.w, 10); ctx.fillStyle = '#d8a84a'; ctx.fillRect(sx, p.y, p.w, 2);
    ctx.fillStyle = '#4a3214'; for (let i = 4; i < p.w; i += 9) ctx.fillRect(sx + i, p.y + 10, 4, 3);
    const hx = sx + p.w / 2, hy = p.y + 5, a = Date.now() * .004 * (p.spin || 1);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); ctx.fillStyle = '#b8863a';
    for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-1.5, -9, 3, 4); }
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3a2410'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    return;
  }
  ctx.fillStyle = p.kind === 'solid' && p.h > 40 ? T.seam : T.plat; ctx.fillRect(sx, p.y, p.w, p.h);
  ctx.fillStyle = T.top; ctx.fillRect(sx, p.y, p.w, 3);
  ctx.strokeStyle = T.seam; ctx.lineWidth = 1;
  const step = level.theme === 'road' ? 40 : 28;
  for (let i = step; i < p.w; i += step) { ctx.beginPath(); ctx.moveTo(sx + i, p.y + 3); ctx.lineTo(sx + i, p.y + Math.min(p.h, 40)); ctx.stroke(); }
  if ((level.theme === 'road' || level.theme === 'forest' || level.theme === 'swamp') && p.kind === 'solid') {             // grass tufts
    ctx.strokeStyle = '#7a7a3a';
    for (let i = 6; i < p.w; i += 17) { ctx.beginPath(); ctx.moveTo(sx + i, p.y); ctx.lineTo(sx + i - 2, p.y - 4); ctx.moveTo(sx + i + 2, p.y); ctx.lineTo(sx + i + 3, p.y - 3); ctx.stroke(); }
  }
  if (T.torches && p.kind === 'plat' && p.w >= 80) { drawTorch(sx + 16, p.y - 14); drawTorch(sx + p.w - 16, p.y - 14); }
  if (T.lanterns && p.kind === 'solid' && p.h <= 60) for (let i = 120; i < p.w - 40; i += 260) drawLantern(sx + i, p.y);
}

// ── minimap: the whole map in miniature, with portals, waystones, foes and you ──
export function drawMinimap() {
  const mw = VW < 700 ? 84 : 120, mh = Math.max(14, Math.min(VW < 700 ? 48 : 64, Math.round(mw * MAP_H / WORLD_W))), mx = 8, my = 8;   // top-left: clear of the action
  const sx = mw / WORLD_W, sy = mh / MAP_H;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = 'rgba(160,120,170,.45)';
  for (const p of platforms) ctx.fillRect(mx + p.wx * sx, my + p.y * sy, Math.max(1, p.w * sx), Math.max(1, Math.min(p.h, 20) * sy));
  for (const m of level.markers) { ctx.fillStyle = m.col; ctx.fillRect(mx + m.x * sx - 1.5, my + m.y * sy - 3, 3, 4); }
  for (const e of game.enemies) { if (e.dead) continue; ctx.fillStyle = e.isBoss || e.elite ? '#ffaa00' : '#cc3333'; ctx.fillRect(mx + e.wx * sx - 1, my + e.y * sy - 1, 2, 2); }
  ctx.fillStyle = '#ffcc44'; ctx.fillRect(mx + player.x * sx - 2, my + player.y * sy - 2, 4, 4);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, VW * sx, Math.min(mh, VH * sy));
  ctx.strokeStyle = '#3a1a3a'; ctx.strokeRect(mx, my, mw, mh);
}
