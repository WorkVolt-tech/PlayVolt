// Blade lock: when swings meet, mash Attack to win the push.
import { ptsMeet } from './blade.js';
import { primaryLabel } from '../controls.js';
import { S, VH, VW, cam, ctx, floatTexts, particles, shake } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { player } from '../entities/player.js';

// ── blade lock (sword clash) ──────────────────────
// When the knight's swing meets an enemy's sword swing, time freezes into a clash: mash Attack to push.
// First to drive the lock all the way to the other end wins: Win → the enemy is BROKEN (stunned ~1.8 s, takes +50% damage);
// Lose → knocked back, dazed and hurt. If neither side breaks through in time, both are thrown apart. Dash to disengage.
export const CLASH_PUSH = { skeleton: .17, blood_knight: .3, boss: .36 };     // how hard each enemy pushes back (bar / second)
export function dizzy(x, y, t) {
  ctx.save(); ctx.fillStyle = '#ffdd55'; ctx.font = '9px serif'; ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) { const a = t * .12 + i * 2.1; ctx.fillText('✦', x + Math.cos(a) * 10, y + Math.sin(a) * 3); }
  ctx.restore();
}
export function tryClash(e) {
  if (S.clash || !player.atkBox || e.dead || e.clashCD > 0 || !e.atk || !e.atk.swing || !e.atk.box) return false;
  const lateWindup = e.state === 'windup' && e.atk.windup - e.stateT < 130;
  if (!(e.state === 'active' || lateWindup) || e.hitDone) return false;
  // the blades themselves have to touch
  if (!player.atkBox.pts || !e.blade || !ptsMeet(player.atkBox.pts, e.blade, 9)) return false;
  if (Math.sign(e.wx - player.x) !== player.dir) return false;   // only a foe in front of you can lock blades with you
  return startClash(e);
}
// the enemy's blade is about to land while the knight is mid-swing and facing it → blades meet instead
export function swingsMeet(e) {
  const a = player.atk;
  return !S.clash && e.clashCD <= 0 && a && a.def.id !== 'plunge' && a.t >= a.def.a0 * .4 && a.t <= a.def.a1 + 40 && player.dir === -e.dir
    && Math.sign(e.wx - player.x) === player.dir;                   // facing each other, not back to back
}
export function startClash(e) {
  const side = Math.sign(e.wx - player.x) || player.dir;
  player.dir = side; e.dir = -side;                                 // always face to face
  const kind = e.isBoss ? 'boss' : e.type.armor ? 'blood_knight' : 'skeleton';
  S.clash = { e, v: .5, t: 0, max: 3200, push: CLASH_PUSH[kind] * (e.phase2 ? 1.15 : 1), taps: 0, pop: 0,
            x: (player.x + e.wx) / 2, y: player.y - 28, side, cx: (player.x + e.wx) / 2, name: e.isBoss ? (e.name || e.type.label || 'BOSS').toUpperCase() : e.type.armor ? 'BLOOD KNIGHT' : 'SKELETON', result: null, endT: 0 };
  player.atk = null; player.atkBox = null; player.vx = 0;
  flash('#ffffff', .5, 6); S.hitStop = 0;
  return true;
}
export function clashTap() {
  if (!S.clash || S.clash.result) return;
  S.clash.v = Math.min(1, S.clash.v + .065 * (S.ATK.trait.clashPow || 1));   // the sword holds a lock best
  S.clash.taps++; S.clash.pop = 1;
  if (S.clash.v >= 1) endClash('win');                                // reached their end: you overpowered them
  for (let i = 0; i < 3; i++) addPart(S.clash.cx, S.clash.y, Math.random() < .5 ? '#ffd27a' : '#ffffff', 1, 3);
}
export function updateClash(dt) {
  const c = S.clash; c.t += dt; c.pop = Math.max(0, c.pop - dt / 120);
  if (!c.result) {
    const side = c.side, shift = (c.v - .5) * 26;
    player.x += (c.x - side * 22 + side * shift - player.x) * .3;
    c.e.wx += (c.x + side * (c.e.w / 2 + 14) + side * shift - c.e.wx) * .3;
    player.dir = side; c.e.dir = -side;
    player.animT++; c.e.animT++;
    c.cx = player.x + side * 26;                                   // where the blades actually meet
  }
  if (!c.result) {
    c.v -= c.push * dt / 1000 * (1 + c.t / 6000);                   // the enemy pushes harder the longer it lasts
    if (Math.random() < .25) addPart(c.cx + (Math.random() - .5) * 6, c.y, Math.random() < .5 ? '#ffaa33' : '#ffeeaa', 1, 2.5);
    if (c.v >= 1) endClash('win'); else if (c.v <= 0) endClash('lose'); else if (c.t >= c.max) endClash('draw');
  } else if ((c.endT -= dt) <= 0) S.clash = null;
  for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.life--; if (p.life <= 0) particles.splice(i, 1); else { p.wx += p.vx; p.y += p.vy; p.vy += .08; } }
  for (let i = floatTexts.length - 1; i >= 0; i--) { floatTexts[i].y += floatTexts[i].vy; floatTexts[i].life--; if (floatTexts[i].life <= 0) floatTexts.splice(i, 1); }
  if (S.flashAlpha > 0) S.flashAlpha -= .03;
}
// Dash during a lock: slip out of it backwards (no winner, no damage)
export function clashDodge() {
  const c = S.clash; if (!c || c.result) return;
  endClash('escape');
}
export function endClash(result) {
  const c = S.clash, e = c.e, side = c.side;
  c.result = result; c.endT = result === 'escape' ? 220 : 450;
  e.clashCD = 2500; e.state = 'chase'; e.atk = null; e.cool = Math.max(e.cool, 600);
  if (result === 'escape') {                                          // dash out backwards, still facing the foe
    Object.assign(player, { dashing: true, dashDir: -side, dashT: 150, dodgeT: 300, dodged: false, dashCD: 450, atk: null, atkBox: null });
    e.vx = side * 2; floatTxt(player.x, player.y - 44, 'DISENGAGE', '#9fd4ff'); addPart(c.cx, c.y, '#9fd4ff', 8, 4);
    return;
  }
  shake.t = Math.max(shake.t, 10); S.hitStop = 90;
  for (let i = 0; i < 4; i++) addPart(c.cx, c.y, '#ffffff', 6, 9);
  if (result === 'draw') {                                            // nobody broke through: both thrown apart
    player.vx = -side * 5; e.vx = side * 5; floatTxt(c.cx, c.y - 26, 'STALEMATE', '#d8d0c0');
    return;
  }
  if (result === 'win') {
    if(e.isBoss){e.breakCount=(e.breakCount||0)+1;e.breakDecay=10000;e.broken=Math.max(650,1400-(e.breakCount-1)*250);}else e.broken=1800; e.vx = side * (e.isBoss ? 4 : 7); e.hitFlash = 200;
    floatTxt(e.wx, e.y - e.h / 2 - 20, 'BROKEN!', '#ffdd55'); flash('#ffffff', .35);
    player.vx = -side * 2.5;
  } else {
    const dmg = Math.round(((e.isBoss ? 24 : e.type.armor ? 20 : 11)) * 1.2);
    player.iframes = 0; player.dodgeT = 0; player.takeDmg(dmg, e.wx); player.stunT = 650;
    floatTxt(player.x, player.y - 50, 'OVERPOWERED', '#ff5566');
  }
}
export function drawClash() {
  const c = S.clash; if (!c) return;
  const sx = worldToScreen(c.cx), cy = c.y - cam.y, fade = c.result ? Math.max(0, c.endT / 450) : 1;
  ctx.save();
  // vignette: the fighters stay fully visible in a clear circle, the rest of the screen dims
  const vg = ctx.createRadialGradient(sx, cy + 10, 70, sx, cy + 10, 330);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (.6 * fade) + ')');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  if (!c.result) {
    // small, see-through spark exactly where the blades touch
    ctx.globalCompositeOperation = 'lighter';
    const r = 14 + c.pop * 8 + Math.random() * 3;
    const g = ctx.createRadialGradient(sx, cy, 0, sx, cy, r);
    g.addColorStop(0, 'rgba(255,245,210,.9)'); g.addColorStop(.4, 'rgba(255,170,60,.45)'); g.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,.75)'; ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + c.t * .004, l = 8 + (k % 2) * 6 + c.pop * 6; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 4, cy + Math.sin(a) * 4); ctx.lineTo(sx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    // tug-of-war bar along the top, away from the action
    const bw = 300, bx = VW / 2 - bw / 2, by = 54;
    ctx.fillStyle = 'rgba(10,0,8,.85)'; ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
    const left = c.side > 0;                                           // your colour on your side of the screen
    ctx.fillStyle = '#7a1020'; ctx.fillRect(bx, by, bw, 14);
    ctx.fillStyle = '#e8c870'; if (left) ctx.fillRect(bx, by, bw * c.v, 14); else ctx.fillRect(bx + bw * (1 - c.v), by, bw * c.v, 14);
    ctx.fillStyle = '#fff'; ctx.fillRect(bx + bw * (left ? c.v : 1 - c.v) - 1.5, by - 3, 3, 20);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx, by + 16, bw * (1 - c.t / c.max), 2);
    ctx.font = 'bold 10px "Cinzel",serif'; ctx.textBaseline = 'middle';
    ctx.textAlign = left ? 'left' : 'right'; ctx.fillStyle = '#e8c870'; ctx.fillText('YOU', left ? bx : bx + bw, by - 12);
    ctx.textAlign = left ? 'right' : 'left'; ctx.fillStyle = '#ff6677'; ctx.fillText(c.name, left ? bx + bw : bx, by - 12);
    const key = window.matchMedia && matchMedia('(pointer:coarse)').matches ? 'B' : primaryLabel(S.binds, 'attack');
    ctx.textAlign = 'center'; ctx.font = 'bold ' + (16 + c.pop * 5) + 'px "Cinzel",serif'; ctx.fillStyle = Math.floor(c.t / 150) % 2 ? '#ffffff' : '#ffdd66';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText('CLASH!  MASH ' + key + '!', VW / 2, by + 40);
    const dk = window.matchMedia && matchMedia('(pointer:coarse)').matches ? 'X' : primaryLabel(S.binds, 'dash');
    ctx.font = '10px "Cinzel",serif'; ctx.fillStyle = 'rgba(200,225,255,.8)'; ctx.shadowBlur = 4; ctx.fillText('Push to their end to win  ·  ' + dk + ' to disengage', VW / 2, by + 60);
  }
  ctx.restore();
}
