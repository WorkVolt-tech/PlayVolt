import {recordParticle} from '../combat/visualEvents.js';
import {visualLimits,inView} from './visualBudget.js';
import {verticalViewAnchor} from './viewRules.js';
// Camera, screen flash/shake, particles, floating text, notifications, glow sprites, small math helpers.
import { MAP_H, S, VH, VW, WORLD_W, cam, floatTexts, particles, shake } from './state.js';
import { player } from '../entities/player.js';

// ── camera ────────────────────────────────────────
export function worldToScreen(wx) { return wx - cam.x; }
export function updateCam(snap = false) {
  cam.x = Math.max(0, Math.min(WORLD_W - VW, player.x - VW / 2));
  const ty = verticalViewAnchor(player.y,MAP_H,VH);          // keep the knight a little below centre
  cam.y = snap ? ty : cam.y + (ty - cam.y) * .18;
  if (Math.abs(ty - cam.y) < .3) cam.y = ty;
}

// ── utils ──────────────────────────────────────────

export function flash(c, a, sh = 0) { S.flashColor = c; S.flashAlpha = a; if (sh > 0) shake.t = sh; }
export function addPart(wx, y, col, n = 6, spd = 3) {
  recordParticle(wx,y,col,n,spd);
  const b=visualLimits(S.visualTier||0);
  if(!inView(wx,y,cam,VW,VH,180))return;
  n=Math.min(Math.ceil(n*b.density),Math.max(0,b.particles-particles.length));
  for (let i = 0; i < n; i++)
    particles.push({ wx, y, vx: (Math.random() - .5) * spd, vy: (Math.random() - .5) * spd - 1.5, col, life: 28 + Math.random() * 18, size: 1.5 + Math.random() * 2.5 });
}
export function floatTxt(wx, y, t, col) { const cap=visualLimits(S.visualTier||0).text;if(floatTexts.length>=cap)floatTexts.splice(0,floatTexts.length-cap+1);floatTexts.push({ wx, y, t, col, life: 55, vy: -1.1 }); }
export let notifTimer = null;
export function notif(msg) {
  const e = document.getElementById('notif'); e.textContent = msg; e.style.opacity = 1;
  clearTimeout(notifTimer); notifTimer = setTimeout(() => e.style.opacity = 0, 2600);
}
export function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax - aw / 2 < bx + bw / 2 && ax + aw / 2 > bx - bw / 2 &&
         ay - ah / 2 < by + bh / 2 && ay + ah / 2 > by - bh / 2;
}
