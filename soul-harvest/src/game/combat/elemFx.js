// One small element particle (flame, frost sparkle, arc, drip, glint, smoke, soul wisp), drawn in whatever space
import { ctx } from '../core/state.js';

// the caller is in. Used on the held weapon (hero.js weaponExtras) and on projectiles (ranged.js drawShots).
// ph: 0→1 life phase of this particle · i: its index · t: time in ms · (px, py): a unit vector across the weapon

export function elemBit(ctx, fx, col, x, y, ph, i, t, px = 0, py = 1, sc = 1) {
  if (fx === 'fire') { ctx.fillStyle = col[0]; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.moveTo(x - 2.2 * sc, y); ctx.lineTo(x, y - (4 + ph * 7) * sc); ctx.lineTo(x + 2.2 * sc, y); ctx.fill(); }
  else if (fx === 'ice') { ctx.strokeStyle = col[1]; ctx.globalAlpha = .5 + .5 * Math.sin(t * .006 + i * 2); ctx.lineWidth = 1; const r = 2.6 * sc; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); }
  else if (fx === 'lightning') { if (Math.floor(t / 90 + i) % 3 === 0) { ctx.strokeStyle = col[1]; ctx.globalAlpha = .9; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (px * 3 + 1) * sc, y + (py * 3 - 1) * sc); ctx.lineTo(x + (px - 1) * sc, y + py * 5 * sc); ctx.stroke(); } }
  else if (fx === 'poison' || fx === 'blood') { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = fx === 'blood' ? '#d01020' : col[0]; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(x, y + ph * 9 * sc, 1.5 * sc, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = op; }
  else if (fx === 'holy') { ctx.fillStyle = col[1]; ctx.globalAlpha = .5 + .5 * Math.sin(t * .005 + i); ctx.beginPath(); ctx.arc(x, y, 2 * sc, 0, Math.PI * 2); ctx.fill(); }
  else if (fx === 'dark') { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(40,0,70,.5)'; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(x, y - ph * 6 * sc, (2 + ph * 2) * sc, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = op; }
  else { ctx.fillStyle = col[0]; ctx.globalAlpha = (1 - ph) * .9; ctx.beginPath(); ctx.arc(x + Math.sin(t * .004 + i) * 2, y - ph * 8 * sc, 1.6 * sc, 0, Math.PI * 2); ctx.fill(); }   // soul wisps
}
