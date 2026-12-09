// Camera, screen flash/shake, particles, floating text, notifications, glow sprites, small math helpers.
import { CONFETTI } from './paper.js';
import { S, VW, WORLD_W, cam, floatTexts, particles, shake } from './state.js';
import { player } from '../entities/player.js';

// ── camera ────────────────────────────────────────
export function worldToScreen(wx) { return wx - cam.x; }
export function updateCam() {
  const target = player.x - VW / 2;
  cam.x = Math.max(0, Math.min(WORLD_W - VW, target));
}

// ── utils ──────────────────────────────────────────

export function flash(c, a, sh = 0) { S.flashColor = c; S.flashAlpha = a; if (sh > 0) shake.t = sh; }
export function addPart(wx, y, col, n = 6, spd = 3) {
  // paper confetti: mostly the effect's colour, with a few bright scraps mixed in
  for (let i = 0; i < n; i++) particles.push({ wx, y, vx: (Math.random() - .5) * spd * 1.4, vy: (Math.random() - .5) * spd - 1.5,
    col: Math.random() < .3 ? CONFETTI[(Math.random() * CONFETTI.length) | 0] : col,
    life: 26 + Math.random() * 18, size: 1.4 + Math.random() * 1.8, rot: Math.random() * 6.3, vr: (Math.random() - .5) * .5 });
}
export function floatTxt(wx, y, t, col) { floatTexts.push({ wx, y, t, col, life: 55, vy: -1.1 }); }
export let notifTimer = null;
export function notif(msg) {
  const e = document.getElementById('notif'); e.textContent = msg; e.style.opacity = 1;
  clearTimeout(notifTimer); notifTimer = setTimeout(() => e.style.opacity = 0, 2600);
}
export function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax - aw / 2 < bx + bw / 2 && ax + aw / 2 > bx - bw / 2 &&
         ay - ah / 2 < by + bh / 2 && ay + ah / 2 > by - bh / 2;
}
