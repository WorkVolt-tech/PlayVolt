// Ranged & magic weapons — bow, crossbow, staff, wand. Same buttons as melee (Attack, Up+Attack, Down+Attack,
import { meleeDamage } from './attrs.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { knock } from '../entities/player.js';
import { ARM, LIFT, SHOULDER } from '../hero.js';
import { onWeaponHit } from '../loot/effects.js';
import { platforms } from '../world/level.js';

// Attack in the air), but the weapon looses a shot at the release time `a0` instead of sweeping a blade.
//
//   Bow      — quick two-arrow chain ending in a 3-arrow volley; arrows arc a little and hit harder after flying
//              a long way (precision: +30% past 260 px).
//   Crossbow — slow, heavy bolts that fly flat and pierce up to 3 foes; the shot kicks you back a step.
//   Staff    — a slow soul orb that bursts on impact, hurting everything around it; the finisher fires three.
//   Wand     — fast little bolts that curve toward the nearest foe ahead.
//
// aim = angle in the knight's facing space (0 forward, negative up). blade = how long the weapon is drawn.


const ARROW = { kind: 'arrow', spd: 13, grav: .05, life: 70, col: '#f4e4c0', r: 4 };
const BOLT = { kind: 'bolt', spd: 17, grav: 0, life: 60, col: '#dfe8f0', r: 4, pierce: 3 };
const ORB = { kind: 'orb', spd: 7.5, grav: 0, life: 75, col: '#b48aff', r: 7, aoe: 58 };
const SPARK = { kind: 'spark', spd: 11, grav: 0, life: 50, col: '#ffb060', r: 4, homing: .09 };

export const RANGED = {
  bow: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'b1', dur: 330, a0: 170, a1: 200, dmg: 15, aim: 0, blade: 22, shot: ARROW },
      { id: 'b2', dur: 330, a0: 170, a1: 200, dmg: 15, aim: -.04, blade: 22, shot: ARROW },
      { id: 'b3', dur: 520, a0: 300, a1: 330, dmg: 11, aim: -.03, blade: 22, shot: { ...ARROW, n: 3, spread: .12 }, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 330, a0: 170, a1: 200, dmg: 15, aim: .04, blade: 22, shot: ARROW },
    air: { id: 'air', dur: 330, a0: 140, a1: 170, dmg: 14, aim: .55, blade: 22, shot: ARROW },
    up: { id: 'up', dur: 340, a0: 170, a1: 200, dmg: 15, aim: -1.15, blade: 22, shot: ARROW },
  },
  crossbow: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'x1', dur: 640, a0: 260, a1: 290, dmg: 30, aim: 0, blade: 20, shot: BOLT, recoil: 3, kb: 8, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 640, a0: 260, a1: 290, dmg: 30, aim: .03, blade: 20, shot: BOLT, recoil: 2, kb: 8 },
    air: { id: 'air', dur: 600, a0: 220, a1: 250, dmg: 28, aim: .6, blade: 20, shot: BOLT, recoil: 0, kb: 6 },
    up: { id: 'up', dur: 640, a0: 260, a1: 290, dmg: 30, aim: -1.15, blade: 20, shot: BOLT, kb: 6 },
  },
  staff: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'o1', dur: 480, a0: 230, a1: 260, dmg: 22, aim: -.05, blade: 40, shot: ORB },
      { id: 'o2', dur: 480, a0: 230, a1: 260, dmg: 22, aim: .02, blade: 40, shot: ORB },
      { id: 'o3', dur: 700, a0: 380, a1: 410, dmg: 18, aim: -.02, blade: 40, shot: { ...ORB, n: 3, spread: .22 }, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 480, a0: 230, a1: 260, dmg: 22, aim: .08, blade: 40, shot: ORB },
    air: { id: 'air', dur: 480, a0: 200, a1: 230, dmg: 20, aim: .7, blade: 40, shot: ORB },
    up: { id: 'up', dur: 500, a0: 230, a1: 260, dmg: 22, aim: -1.15, blade: 40, shot: ORB },
  },
  wand: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'w1', dur: 200, a0: 70, a1: 95, dmg: 8, aim: 0, blade: 16, shot: SPARK },
      { id: 'w2', dur: 200, a0: 70, a1: 95, dmg: 8, aim: -.06, blade: 16, shot: SPARK },
      { id: 'w3', dur: 300, a0: 110, a1: 135, dmg: 7, aim: 0, blade: 16, shot: { ...SPARK, n: 2, spread: .2 } },
    ],
    crouch: { id: 'crouch', dur: 200, a0: 70, a1: 95, dmg: 8, aim: .05, blade: 16, shot: SPARK },
    air: { id: 'air', dur: 220, a0: 70, a1: 95, dmg: 8, aim: .55, blade: 16, shot: SPARK },
    up: { id: 'up', dur: 220, a0: 70, a1: 95, dmg: 8, aim: -1.15, blade: 16, shot: SPARK },
  },
};
// what each weapon looks like when held but not attacking
export const RANGED_IDLE = { bow: { len: 22, idle: 1.05, run: 1.3 }, crossbow: { len: 20, idle: .55, run: .7 }, staff: { len: 40, idle: -1.3, run: -1.1 }, wand: { len: 16, idle: 1.15, run: 2.3 } };
export const isRanged = type => type in RANGED;

export const wshots = [];

// release the shot(s) of a ranged move from the tip of the weapon
export function fireShots(p, d) {
  const sh = d.shot, dir = p.dir, upY = (p.crouchAmt || 0) * 11.5 - LIFT, reach = ARM + d.blade * (sh.kind === 'orb' ? 1 : .6);
  const n = sh.n || 1, col = (S.kit.gear.weapon.glow && (sh.kind === 'orb' || sh.kind === 'spark')) ? S.kit.gear.weapon.glow : sh.col;
  for (let i = 0; i < n; i++) {
    const aim = d.aim + (n > 1 ? (i - (n - 1) / 2) * sh.spread : 0), c = Math.cos(aim), s = Math.sin(aim);
    const x = p.x + dir * (SHOULDER.x + c * reach), y = p.y + upY + SHOULDER.y + s * reach;
    wshots.push({ ...sh, col, x, y, x0: x, vx: dir * c * sh.spd, vy: s * sh.spd, dmg: d.dmg, kb: d.kb || (sh.kind === 'orb' ? 5 : 3), hit: new Set(), left: sh.pierce || 1, dir, trail: [] });
  }
  if (d.recoil && p.onGround) p.vx = -dir * d.recoil;
  addPart(p.x + dir * (SHOULDER.x + reach), p.y + upY + SHOULDER.y, col, sh.kind === 'arrow' ? 3 : 6, 3);
  if (sh.kind === 'bolt') shake.t = Math.max(shake.t, 3);
}

const inSolid = (x, y) => platforms.some(q => q.kind === 'solid' && !q.off && !q.spirit && x > q.wx && x < q.wx + q.w && y > q.y && y < q.y + q.h);

function strike(s, e, scale = 1) {
  let base = s.dmg * scale;
  if (s.kind === 'arrow' && Math.abs(s.x - s.x0) > 260) base *= 1.3;              // precision at long range
  const roll = meleeDamage(base, e, S.ATK.type), dmg = roll.dmg;
  e.hit(dmg); floatTxt(e.wx, e.y - 32, '-' + dmg, roll.crit ? '#ffffff' : '#ffcc44');
  if (roll.crit) floatTxt(e.wx, e.y - 46, 'CRIT!', '#fff0a0');
  onWeaponHit(e, dmg, roll.crit);
  knock(e, Math.sign(e.wx - s.x) || s.dir, s.kb);
  addPart(e.wx, e.y, s.col, 5, 5);
}

function orbBurst(s, enemies) {
  addPart(s.x, s.y, s.col, 14, 6); addPart(s.x, s.y, '#ffffff', 6, 4); shake.t = Math.max(shake.t, 4);
  s.boom = 14;
  for (const e of enemies) if (!e.dead && !e.hidden && Math.hypot(e.wx - s.x, e.y - s.y) < s.aoe + e.w / 2) strike(s, e);
}

export function updateWeaponShots(dt, enemies) {
  for (const s of wshots) {
    if (s.boom) { s.boom--; continue; }
    if (s.homing) {                                       // wand sparks bend toward the nearest foe ahead
      let best = null, bd = 260;
      for (const e of enemies) { if (e.dead || e.hidden || Math.sign(e.wx - s.x) !== Math.sign(s.vx)) continue; const d = Math.hypot(e.wx - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } }
      if (best) { const want = Math.atan2(best.y - s.y, best.wx - s.x), cur = Math.atan2(s.vy, s.vx); let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da)); const a = cur + Math.max(-s.homing, Math.min(s.homing, da)); s.vx = Math.cos(a) * s.spd; s.vy = Math.sin(a) * s.spd; }
    }
    s.trail.push([s.x, s.y]); if (s.trail.length > (s.kind === 'orb' ? 8 : 5)) s.trail.shift();
    for (let k = 0; k < 2 && s.life > 0; k++) {          // two half-steps so fast bolts can't skip a thin foe
      s.x += s.vx / 2; s.y += s.vy / 2; s.vy += s.grav / 2;
      if (inSolid(s.x, s.y)) { if (s.aoe) orbBurst(s, enemies); else addPart(s.x, s.y, '#bba890', 4, 3); s.life = 0; s.stuck = s.kind === 'arrow' || s.kind === 'bolt'; break; }
      for (const e of enemies) {
        if (e.dead || e.hidden || s.hit.has(e)) continue;
        if (Math.abs(e.wx - s.x) < e.w / 2 + s.r && Math.abs(e.y - s.y) < e.h / 2 + s.r) {
          s.hit.add(e);
          if (s.aoe) { orbBurst(s, enemies); s.life = 0; break; }
          strike(s, e);
          if (--s.left <= 0) { s.life = 0; break; }
        }
      }
    }
    if (s.life > 0 && --s.life <= 0 && s.aoe) orbBurst(s, enemies);           // orbs pop at the end of their flight
  }
  for (let i = wshots.length - 1; i >= 0; i--) if (wshots[i].life <= 0 && !wshots[i].boom) wshots.splice(i, 1);
}

export function drawWeaponShots() {
  for (const s of wshots) {
    const sx = worldToScreen(s.x);
    ctx.save();
    if (s.boom) {                                         // staff burst
      const k = 1 - s.boom / 14;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = s.col; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(sx, s.y, 10 + k * s.aoe, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); continue;
    }
    const a = Math.atan2(s.vy, s.vx);
    if (s.kind === 'arrow' || s.kind === 'bolt') {
      ctx.globalAlpha = .35; ctx.strokeStyle = s.col; ctx.lineWidth = 1;
      if (s.trail.length) { ctx.beginPath(); ctx.moveTo(worldToScreen(s.trail[0][0]), s.trail[0][1]); ctx.lineTo(sx, s.y); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.translate(sx, s.y); ctx.rotate(a);
      const L = s.kind === 'bolt' ? 14 : 18;
      ctx.strokeStyle = s.kind === 'bolt' ? '#5a4a3a' : '#8a6a3a'; ctx.lineWidth = s.kind === 'bolt' ? 2.4 : 1.6;
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = '#d8dde4'; ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-3, -2.4); ctx.lineTo(-3, 2.4); ctx.fill();       // head
      ctx.fillStyle = s.kind === 'bolt' ? '#8a2a2a' : '#e8e0d0';                                                                   // fletching
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L - 4, -3); ctx.lineTo(-L + 4, 0); ctx.lineTo(-L - 4, 3); ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      s.trail.forEach(([tx, ty], i) => { ctx.globalAlpha = (i + 1) / s.trail.length * .4; ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(worldToScreen(tx), ty, s.r * (i + 1) / s.trail.length, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(sx, s.y, 0, sx, s.y, s.r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.35, s.col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, s.y, s.r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// how the four weapons look in the hand. pull = how far the string / charge is drawn (0..1)
export function drawRangedWeapon(c2, w, ang, hx, hy, pull, live) {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;       // along the aim, and across it
  c2.lineCap = 'round';
  if (w.type === 'bow') {
    const tip = 15, bend = 6, nock = 2 + pull * 11;
    c2.strokeStyle = w.blade; c2.lineWidth = 2.6;
    c2.beginPath(); c2.moveTo(hx + px * tip - c * 3, hy + py * tip - s * 3); c2.quadraticCurveTo(hx + c * bend, hy + s * bend, hx - px * tip - c * 3, hy - py * tip - s * 3); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 3.2; c2.beginPath(); c2.moveTo(hx - px * 2.5, hy - py * 2.5); c2.lineTo(hx + px * 2.5, hy + py * 2.5); c2.stroke();   // grip
    c2.strokeStyle = 'rgba(240,235,220,.85)'; c2.lineWidth = .8;
    c2.beginPath(); c2.moveTo(hx + px * tip - c * 3, hy + py * tip - s * 3); c2.lineTo(hx - c * nock, hy - s * nock); c2.lineTo(hx - px * tip - c * 3, hy - py * tip - s * 3); c2.stroke();
    if (pull > 0) { c2.strokeStyle = '#8a6a3a'; c2.lineWidth = 1.4; c2.beginPath(); c2.moveTo(hx - c * nock, hy - s * nock); c2.lineTo(hx + c * 8, hy + s * 8); c2.stroke(); }
  } else if (w.type === 'crossbow') {
    const cocked = pull > 0 || !live;
    c2.strokeStyle = w.guard; c2.lineWidth = 3.6;
    c2.beginPath(); c2.moveTo(hx - c * 9, hy - s * 9); c2.lineTo(hx + c * 13, hy + s * 13); c2.stroke();         // stock
    const fx = hx + c * 11, fy = hy + s * 11, lb = cocked ? 4 : 1;
    c2.strokeStyle = w.blade; c2.lineWidth = 2.4;                                                                 // the prod
    c2.beginPath(); c2.moveTo(fx + px * 10 - c * lb, fy + py * 10 - s * lb); c2.quadraticCurveTo(fx + c * 2, fy + s * 2, fx - px * 10 - c * lb, fy - py * 10 - s * lb); c2.stroke();
    const sx2 = cocked ? hx - c * 1 : fx - c * 1, sy2 = cocked ? hy - s * 1 : fy - s * 1;
    c2.strokeStyle = 'rgba(230,225,210,.85)'; c2.lineWidth = .8;
    c2.beginPath(); c2.moveTo(fx + px * 10 - c * lb, fy + py * 10 - s * lb); c2.lineTo(sx2, sy2); c2.lineTo(fx - px * 10 - c * lb, fy - py * 10 - s * lb); c2.stroke();
    if (cocked) { c2.strokeStyle = '#5a4a3a'; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(hx, hy); c2.lineTo(hx + c * 15, hy + s * 15); c2.stroke(); }
  } else if (w.type === 'staff') {
    const len = 40, tx = hx + c * len, ty = hy + s * len, tint = w.glow || '#b48aff';
    c2.strokeStyle = w.blade; c2.lineWidth = 3;
    c2.beginPath(); c2.moveTo(hx - c * 16, hy - s * 16); c2.lineTo(tx, ty); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 1.6;                                                                 // claws around the stone
    for (const k of [-1, 1]) { c2.beginPath(); c2.moveTo(tx - c * 4, ty - s * 4); c2.quadraticCurveTo(tx + px * k * 6, ty + py * k * 6, tx + c * 6 + px * k * 2, ty + s * 6 + py * k * 2); c2.stroke(); }
    const r = 3.4 + pull * 2.5, g = c2.createRadialGradient(tx + c * 3, ty + s * 3, 0, tx + c * 3, ty + s * 3, r * 2.6);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(tx + c * 3, ty + s * 3, r * 2.6, 0, Math.PI * 2); c2.fill(); c2.restore();
  } else {                                                // wand
    const len = 16, tx = hx + c * len, ty = hy + s * len, tint = w.glow || '#ffb060';
    c2.strokeStyle = w.blade; c2.lineWidth = 2.2; c2.beginPath(); c2.moveTo(hx - c * 3, hy - s * 3); c2.lineTo(tx, ty); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 2.8; c2.beginPath(); c2.moveTo(hx + c * 1, hy + s * 1); c2.lineTo(hx + c * 3, hy + s * 3); c2.stroke();
    const r = 2 + pull * 2 + (live ? 2 : 0), g = c2.createRadialGradient(tx, ty, 0, tx, ty, r * 2.5);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(tx, ty, r * 2.5, 0, Math.PI * 2); c2.fill(); c2.restore();
  }
}
