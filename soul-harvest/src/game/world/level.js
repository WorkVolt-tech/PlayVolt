// The Crimson Keep level: platforms, background, torches, ground collision, minimap.
import { GROUND, VH, VW, WORLD_W, cam, ctx } from '../core/state.js';
import { worldToScreen } from '../core/util.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';

// ── platforms (world coords) ──────────────────────
export const platforms = [
  { wx: 0,    y: GROUND, w: WORLD_W, h: 40 },
  { wx: 80,   y: 278, w: 120, h: 14 },
  { wx: 260,  y: 230, w: 100, h: 14 },
  { wx: 80,   y: 182, w: 80,  h: 14 },
  { wx: 220,  y: 160, w: 90,  h: 14 },
  { wx: 430,  y: 278, w: 120, h: 14 },
  { wx: 600,  y: 230, w: 100, h: 14 },
  { wx: 760,  y: 278, w: 120, h: 14 },
  { wx: 530,  y: 160, w: 80,  h: 14 },
  { wx: 680,  y: 190, w: 90,  h: 14 },
  { wx: 950,  y: 278, w: 120, h: 14 },
  { wx: 1100, y: 230, w: 100, h: 14 },
  { wx: 1260, y: 278, w: 120, h: 14 },
  { wx: 1000, y: 178, w: 80,  h: 14 },
  { wx: 1150, y: 160, w: 90,  h: 14 },
  { wx: 1450, y: 278, w: 120, h: 14 },
  { wx: 1600, y: 230, w: 100, h: 14 },
  { wx: 1760, y: 278, w: 120, h: 14 },
  { wx: 1500, y: 178, w: 80,  h: 14 },
  { wx: 1650, y: 160, w: 90,  h: 14 },
  { wx: 1950, y: 278, w: 120, h: 14 },
  { wx: 2100, y: 230, w: 100, h: 14 },
  { wx: 2000, y: 178, w: 80,  h: 14 },
  { wx: 2150, y: 155, w: 90,  h: 14 },
];

// ── background stars ──────────────────────────────
export const stars = Array.from({ length: 200 }, () => ({
  wx: Math.random() * WORLD_W, y: Math.random() * 220,
  sz: Math.random() < .8 ? 1 : 2, sp: .5 + Math.random() * 2, off: Math.random() * Math.PI * 2
}));

// ── drawing helpers ───────────────────────────────
export function drawTorch(sx, y) {
  ctx.fillStyle = '#3a2008'; ctx.fillRect(sx - 2, y, 4, 12);
  const fl = .7 + Math.sin(Date.now() * .003 + sx) * .3;
  ctx.save(); ctx.globalAlpha = fl * .5;
  const fg = ctx.createRadialGradient(sx, y, 0, sx, y, 13);
  fg.addColorStop(0, 'rgba(255,160,30,1)'); fg.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(sx, y, 13, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = `rgba(255,200,80,${fl})`; ctx.beginPath(); ctx.moveTo(sx - 3, y); ctx.quadraticCurveTo(sx, y - 9, sx + 3, y); ctx.fill();
}

export function drawBg() {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#060008'); g.addColorStop(.6, '#0e0014'); g.addColorStop(1, '#040006');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = '#0a000f';
  for (let i = 0; i < Math.ceil(WORLD_W / 200) + 2; i++) {
    const sx = worldToScreen(i * 200);
    if (sx < -30 || sx > VW + 30) continue;
    ctx.fillRect(sx - 14, 0, 28, VH * .7); ctx.fillRect(sx - 18, 0, 36, 28); ctx.fillRect(sx - 16, 28, 32, 7);
  }
  const moonX = VW * .8;
  const mg = ctx.createRadialGradient(moonX, 55, 4, moonX, 55, 52);
  mg.addColorStop(0, 'rgba(225,215,195,.9)'); mg.addColorStop(.7, 'rgba(180,160,130,.25)'); mg.addColorStop(1, 'transparent');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(moonX, 55, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(225,215,195,.82)'; ctx.beginPath(); ctx.arc(moonX, 55, 36, 0, Math.PI * 2); ctx.fill();
  const now = Date.now();
  for (const s of stars) {
    const sx = worldToScreen(s.wx);
    if (sx < -4 || sx > VW + 4) continue;
    const tw = .4 + Math.sin(now * .001 * s.sp + s.off) * .6;
    ctx.globalAlpha = tw * .7; ctx.fillStyle = '#fff'; ctx.fillRect(sx, s.y, s.sz, s.sz);
  }
  ctx.globalAlpha = 1;
}

export function drawPlatform(p) {
  const sx = worldToScreen(p.wx);
  if (sx + p.w < 0 || sx > VW) return;
  ctx.fillStyle = '#180820'; ctx.fillRect(sx, p.y, p.w, p.h);
  ctx.fillStyle = '#2c1040'; ctx.fillRect(sx, p.y, p.w, 3);
  ctx.strokeStyle = '#0e0418'; ctx.lineWidth = 1;
  for (let i = 0; i < p.w; i += 28) { ctx.beginPath(); ctx.moveTo(sx + i, p.y); ctx.lineTo(sx + i, p.y + p.h); ctx.stroke(); }
  if (p.h === 14) { drawTorch(sx + 16, p.y - 14); drawTorch(sx + p.w - 16, p.y - 14); }
}

// ── collision ─────────────────────────────────────
export function resolveGroundCollision(wx, y, w, h, vy, skip = null) {
  let newY = y, newVY = vy, onGround = false;
  for (const p of platforms) {
    if (skip && p.y < GROUND && skip(p)) continue;
    const el = wx - w / 2, er = wx + w / 2, eb = y + h / 2;
    const pl = p.wx, pr = p.wx + p.w, pt = p.y;
    if (er > pl && el < pr && vy >= 0 && eb >= pt && eb - vy <= pt + 4) {
      newY = pt - h / 2; newVY = 0; onGround = true; break;
    }
  }
  return { y: newY, vy: newVY, onGround };
}

// ── minimap ───────────────────────────────────────
export function drawMinimap() {
  const mw = 120, mh = 16, mx = 8, my = VH - 24;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#3a1a3a'; ctx.lineWidth = 1; ctx.strokeRect(mx, my, mw, mh);
  const px = mx + Math.floor((player.x / WORLD_W) * mw);
  ctx.fillStyle = '#ffcc44'; ctx.fillRect(px - 2, my + 4, 4, 8);
  for (const e of game.enemies) { if (e.dead) continue; const ex = mx + Math.floor((e.wx / WORLD_W) * mw); ctx.fillStyle = e.isBoss ? '#ff0033' : '#cc3333'; ctx.fillRect(ex - 1, my + 5, 2, 6); }
  const cvx = mx + Math.floor((cam.x / WORLD_W) * mw);
  const cvw = Math.floor((VW / WORLD_W) * mw);
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.strokeRect(cvx, my, cvw, mh);
}
