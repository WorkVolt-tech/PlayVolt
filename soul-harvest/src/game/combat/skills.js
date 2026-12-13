import {THORN_TIMING,createThornCast,stepThornCast} from './thornRules.js';
import {BLOOD_TIMING,createBloodCast,stepBloodCast} from './bloodRules.js';
import {createAshCast,stepAshCast,refreshAshBurn} from './ashRules.js';
import {enemyContact,wallContact} from '../loot/soulCombatChecks.js';
import {VOID_TIMING,createVoidCast,stepVoidCast} from './voidRules.js';
import {SUN_TIMING,createSunCast,stepSunCast} from './sunRules.js';
import {RIME_TIMING,createRimeCast,stepRimeCast} from './rimeRules.js';
import {STORM_TIMING,createStormCast,stepStormCast} from './stormRules.js';
import {ROT_TIMING,createRotCast,stepRotCast} from './rotRules.js';
import {surfaceAt,groundAt,pushOutSolids,platforms} from '../world/level.js';
import {GRAVE_TIMING,graveTargets,createGraveCast,stepGraveCast} from './graveRules.js';
// Skill effects: what each skill does when cast, how its visuals move, and when its damage lands.
import { bloodMult } from './attrs.js';
import { formMissiles } from './soulforms.js';
import { SOULS } from './souls.js';
import { GROUND, S, VH, VW, WORLD_W, cam, ctx, fxs, soulInv } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';
import { updateHP } from '../ui/hud.js';

// targeting helpers
export const onScreen = e => !e.dead && Math.abs(e.wx - (cam.x + VW / 2)) < VW / 2 + 10 && Math.abs(e.y - (cam.y + VH / 2)) < VH / 2 + 10;
export const visible = g => g.enemies.filter(onScreen);
export const nearest = (g, px, py, n) => visible(g).sort((a, b) => Math.hypot(a.wx - px, a.y - py) - Math.hypot(b.wx - px, b.y - py)).slice(0, n);

// ── SKILL EFFECTS ─────────────────────────────────
// Each cast spawns effect objects with update(dt) → still alive? and draw(). Damage is dealt by the effect
// when it actually arrives (a bat bites, a bolt lands, the frost ring reaches a foe), not on the key press.
export const addFx = f => (fxs.push(f), f);
export function zap(e, d, col) { if (e.dead) return; e.hit(d); floatTxt(e.wx, e.y - 28, '-' + d, col); e.hitFlash = Math.max(e.hitFlash, 90); const ls = S.kit && S.kit.stats.spellLs; if (ls && !player.dead) { player.hp = Math.min(player.maxHp, player.hp + Math.round(d * ls / 100)); updateHP(); } }
export const enemyAt = (x, y, r, skip) => game.enemies.find(e => !e.dead && !(skip && skip.has(e)) && Math.abs(e.wx - x) < e.w / 2 + r && Math.abs(e.y - y) < e.h / 2 + r);

// Hold Up when casting to throw projectiles at a 40° upward angle (and later, to aim guns).
function aim(vx, vy) {
  if (!game.aimUp) return { vx, vy };
  const sp = Math.hypot(vx, vy), a = Math.atan2(vy, Math.abs(vx)) - .7;
  return { vx: Math.sign(vx || 1) * Math.cos(a) * sp, vy: Math.sin(a) * sp };
}
// a flying missile with its own look; hits the first enemy it touches (or several if pierce)
export function missile(o0) {
  const list = formMissiles(o0);                    // the caster's class reshapes soul projectiles (soulforms.js)
  for (const o of list) launch(o);
  return list[0];
}
function launch(o) {
  o.t = 0; o.hit = new Set(); o.trail = []; o.life = o.life || 1400;
  o.update = function (dt) {
    this.t += dt;
    if (this.delay > 0) { this.delay -= dt; if (this.delay > 0) return true; this.wx = player.x + player.dir * 14; this.y = player.y - 10; this.vx = Math.abs(this.vx) * player.dir; }
    if (this.homing) {
      const tg = game.enemies.filter(e => !e.dead && Math.sign(e.wx - this.wx) === Math.sign(this.vx)).sort((a, b) => Math.abs(a.wx - this.wx) - Math.abs(b.wx - this.wx))[0];
      if (tg) { const want = Math.atan2(tg.y - this.y, tg.wx - this.wx), cur = Math.atan2(this.vy, this.vx), sp = Math.hypot(this.vx, this.vy); let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const na = cur + Math.max(-this.homing, Math.min(this.homing, d)); this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp; }
    }
    this.vy += this.gravity || 0; this.wx += this.vx; this.y += this.vy;
    this.trail.push([this.wx, this.y]); if (this.trail.length > (this.trailN || 8)) this.trail.shift();
    if (this.onTick) this.onTick(this);
    const e = enemyAt(this.wx, this.y, this.r, this.hit);
    if (e) { this.hit.add(e); if (this.dmg) zap(e, this.dmg, this.txt || '#ffcc88'); if (this.impact) this.impact(this, e); if (!this.pierce) return false; }
    if (this.y > GROUND - 2) { if (this.impact) this.impact(this, null); return false; }
    this.life -= dt;
    return this.life > 0 && this.wx > 0 && this.wx < WORLD_W && this.y > -40;
  };
  return addFx(o);
}
export function burst(x, y, cols, n, spd) { for (let i = 0; i < n; i++) addPart(x, y, cols[i % cols.length], 1, spd); }

// little flapping bat (used by Bat Swarm)
export function drawBat(sx, y, t, s, dir, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(sx, y); ctx.scale(dir * s, s);
  const f = Math.sin(t * .045) * .9;
  ctx.fillStyle = '#2a0838';
  ctx.save(); ctx.rotate(f); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-7, -7, -12, 1); ctx.lineTo(-8, 0); ctx.lineTo(-6, 3); ctx.quadraticCurveTo(-3, 1, 0, 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.rotate(-f); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -7, 12, 1); ctx.lineTo(8, 0); ctx.lineTo(6, 3); ctx.quadraticCurveTo(3, 1, 0, 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#4a1460'; ctx.beginPath(); ctx.ellipse(0, 1, 3, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff3355'; ctx.fillRect(-1.8, -.4, 1.2, 1.2); ctx.fillRect(.6, -.4, 1.2, 1.2);
  ctx.restore();
}
// jagged lightning between two points, re-cut every couple of frames so it crackles
export function jagged(x0, y0, x1, y1, segs, amp) {
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let i = 1; i < segs; i++) { const t = i / segs, o = (Math.random() - .5) * amp * 2 * Math.sin(t * Math.PI); pts.push([x0 + dx * t + nx * o, y0 + dy * t + ny * o]); }
  pts.push([x1, y1]); return pts;
}
export function strokePts(pts, col, w, a) { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }

export const SKILL_FX = {
  // 🦇 a swarm erupts from the cloak, each bat curves to its prey and bites
  bat(g, k) {
    const t = visible(g); if (!t.length) return false;
    const n = Math.min(12, Math.max(6, t.length * 2)), per = new Map();
    for (let i = 0; i < n; i++) { const e = t[i % t.length]; per.set(e, (per.get(e) || 0) + 1); }
    const dmgFor = e => Math.round((20 + g.spellPow) * k / per.get(e));
    burst(player.x, player.y - 6, ['#4a1460', '#2a0838', '#8844bb'], 18, 4);
    for (let i = 0; i < n; i++) {
      const e = t[i % t.length], sx0 = player.x + (Math.random() - .5) * 16, sy0 = player.y - 8 + (Math.random() - .5) * 10;
      const ctrl = [(sx0 + e.wx) / 2 + (Math.random() - .5) * 140, Math.min(sy0, e.y) - 60 - Math.random() * 70];
      addFx({ t: -i * 45, dur: 420 + Math.random() * 220, s0: [sx0, sy0], ctrl, e, bit: false, flee: 0, x: sx0, y: sy0, dir: 1, seed: Math.random() * 1000,
        update(dt) {
          this.t += dt; if (this.t < 0) return true;
          if (!this.bit) {
            const p = Math.min(1, this.t / this.dur), q = 1 - p, ex = this.e.wx, ey = this.e.y - 6;
            const nx = q * q * this.s0[0] + 2 * q * p * this.ctrl[0] + p * p * ex, ny = q * q * this.s0[1] + 2 * q * p * this.ctrl[1] + p * p * ey;
            this.dir = nx >= this.x ? 1 : -1; this.x = nx; this.y = ny;
            if (p >= 1) { this.bit = true; if (!this.e.dead) zap(this.e, dmgFor(this.e), '#cc77ff'); burst(this.x, this.y, ['#ff3355', '#8844bb', '#2a0838'], 6, 3.5); }
            return true;
          }
          this.flee += dt; this.x += this.dir * 2.2; this.y -= 2.6; return this.flee < 380;
        },
        draw() { if (this.t < 0) return; drawBat(worldToScreen(this.x), this.y, this.t + this.seed, 1.15, this.dir, this.bit ? 1 - this.flee / 380 : 1); },
      });
    }
  },
  // 🦴 three sharpened bones spin out, shattering into shards on impact
  bone(g, k) {
    for (let i = -1; i <= 1; i++) missile({ wx: player.x + player.dir * 22, y: player.y - 8 + i * 12, ...aim(player.dir * 9.5, i * .5), r: 6, dmg: Math.round((32 + g.spellPow) * k), txt: '#e8dcc0', delay: (i + 1) * 60,
      impact(m) { burst(m.wx, m.y, ['#efe6d2', '#c8b890', '#ffffff'], 9, 4); },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx), a = Math.atan2(this.vy, this.vx);
        ctx.save(); ctx.strokeStyle = 'rgba(232,220,192,.25)'; ctx.lineWidth = 3; ctx.beginPath(); this.trail.forEach((p, j) => (j ? ctx.lineTo(worldToScreen(p[0]), p[1]) : ctx.moveTo(worldToScreen(p[0]), p[1]))); ctx.stroke();
        ctx.translate(sx, this.y); ctx.rotate(a);
        ctx.fillStyle = '#efe6d2'; ctx.beginPath(); ctx.moveTo(-11, -2.2); ctx.lineTo(8, -2); ctx.lineTo(14, 0); ctx.lineTo(8, 2); ctx.lineTo(-11, 2.2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(-12, -2.6, 2.8, 0, Math.PI * 2); ctx.arc(-12, 2.6, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(120,100,70,.5)'; ctx.fillRect(-9, .6, 16, 1.2); ctx.restore(); } });
  },
  // 👻 the knight dissolves into a wraith: blue wisps and after-images while untouchable
  ghost(g) {
    player.wraith = true; player.wraithT = 2500;
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 420; },
      draw() { const k = this.t / 420, sx = worldToScreen(player.x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#aaccff'; ctx.lineWidth = 3 * (1 - k) + 1;
        ctx.beginPath(); ctx.ellipse(sx, player.y, 10 + k * 46, 14 + k * 54, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
    addFx({ t: 0, update(dt) { this.t += dt; if (player.wraith && Math.random() < .5) addPart(player.x + (Math.random() - .5) * 18, player.y + 10, Math.random() < .5 ? '#aaccff' : '#ffffff', 1, 1.2); return player.wraith; }, draw() {} });
    burst(player.x, player.y, ['#aaccff', '#ffffff', '#5577cc'], 20, 4);
  },
  // 🩸 blood gathers into the knight, then bursts out as a ring of droplets and a shockwave
  blood(g, k) {
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 220; },
      draw() { const sx = worldToScreen(player.x), k2 = this.t / 220; ctx.save(); ctx.fillStyle = '#aa0022';
        for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + this.t * .004, r = 60 * (1 - k2) + 6; ctx.globalAlpha = .4 + k2 * .6; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * r, player.y + Math.sin(a) * r * .8, 2.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore(); } });
    g.later(220, () => {
      addFx({ t: 0, update(dt) { this.t += dt; return this.t < 380; },
        draw() { const k2 = this.t / 380, sx = worldToScreen(player.x); ctx.save(); ctx.globalAlpha = (1 - k2) * .8; ctx.strokeStyle = '#cc0033'; ctx.lineWidth = 6 * (1 - k2) + 1;
          ctx.beginPath(); ctx.ellipse(sx, player.y, 8 + k2 * 130, 6 + k2 * 100, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
      for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2;
        missile({ wx: player.x, y: player.y, vx: Math.cos(ang) * 8.5, vy: Math.sin(ang) * 8.5, r: 6, dmg: Math.round((38 + g.spellPow) * k * bloodMult()), txt: '#ff4466', life: 700, gravity: .05,
          impact(m) { burst(m.wx, m.y, ['#cc0033', '#880018', '#ff6688'], 6, 3); },
          draw() { const sx = worldToScreen(this.wx), a2 = Math.atan2(this.vy, this.vx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(a2);
            ctx.fillStyle = '#9a0020'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.quadraticCurveTo(0, -5, -6, 0); ctx.quadraticCurveTo(0, 5, 8, 0); ctx.fill();
            ctx.fillStyle = '#ff5a70'; ctx.beginPath(); ctx.ellipse(1, -1.4, 2.4, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
      }
      flash('#440000', .4, 8);
    });
  },
  // 🌑 vanish in smoke, a shadow streak, reappear behind the target and cut it
  shadow(g, k) {
    const [t] = nearest(g, player.x, player.y, 1); if (!t) return false;
    const side = t.wx >= player.x ? 1 : -1, ox = player.x, oy = player.y;
    const nx = Math.max(20, Math.min(WORLD_W - 20, t.wx + side * (t.w / 2 + 22)));
    const smoke = (x, y) => addFx({ t: 0, x, y, puffs: Array.from({ length: 9 }, () => [(Math.random() - .5) * 26, (Math.random() - .5) * 30, 5 + Math.random() * 7]),
      update(dt) { this.t += dt; return this.t < 520; },
      draw() { const k2 = this.t / 520, sx = worldToScreen(this.x); ctx.save(); ctx.fillStyle = '#140a24';
        for (const [dx, dy, r] of this.puffs) { ctx.globalAlpha = .75 * (1 - k2); ctx.beginPath(); ctx.arc(sx + dx * (1 + k2), this.y + dy * (1 + k2) - k2 * 10, r * (1 + k2 * .8), 0, Math.PI * 2); ctx.fill(); }
        ctx.restore(); } });
    smoke(ox, oy);
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 260; },
      draw() { const k2 = this.t / 260; ctx.save(); ctx.globalAlpha = .7 * (1 - k2); ctx.strokeStyle = '#2a1a44'; ctx.lineWidth = 10 * (1 - k2) + 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(worldToScreen(ox), oy); ctx.lineTo(worldToScreen(nx), Math.min(oy, t.y)); ctx.stroke(); ctx.restore(); } });
    player.x = nx; player.y = Math.min(player.y, t.y); player.vy = 0; player.dir = -side; player.iframes = Math.max(player.iframes, 300);
    smoke(nx, player.y);
    const d = Math.round((26 + g.spellPow) * k); zap(t, d, '#aa99dd'); knock(t, -side, 6);
    addFx({ t: 0, x: t.wx, y: t.y - 6, dir: -side, update(dt) { this.t += dt; return this.t < 300; },
      draw() { const k2 = this.t / 300, sx = worldToScreen(this.x); ctx.save(); ctx.globalAlpha = 1 - k2; ctx.strokeStyle = '#d8ccff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx - this.dir * 18, this.y - 16); ctx.quadraticCurveTo(sx + this.dir * 4, this.y - 2, sx + this.dir * 16, this.y + 18); ctx.stroke(); ctx.restore(); } });
    flash('#000011', .3);
  },
  // ⚡ a crackling bolt leaps from the knight's hand to the nearest foe, then on to the next
  lightning(g, k) {
    const chain = nearest(g, player.x, player.y, 5); if (!chain.length) return false;
    let fx = player.x + player.dir * 10, fy = player.y - 14;
    chain.forEach((e, i) => {
      const from = [fx, fy]; fx = e.wx; fy = e.y - 6;
      const d = Math.max(8, Math.round(((38 + g.spellPow) - i * 6) * k));
      addFx({ t: -i * 70, from, e, pts: null, done: false,
        update(dt) { this.t += dt; if (this.t < 0) return true;
          if (!this.done) { this.done = true; zap(this.e, d, '#ffee55'); burst(this.e.wx, this.e.y - 6, ['#ffffff', '#ffee55', '#88ccff'], 8, 4); }
          if (!this.pts || Math.random() < .5) this.pts = jagged(this.from[0], this.from[1], this.e.wx, this.e.y - 6, 9, 14);
          return this.t < 260; },
        draw() { if (this.t < 0 || !this.pts) return; const k2 = this.t / 260, P = this.pts.map(p => [worldToScreen(p[0]), p[1]]);
          ctx.save(); ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
          strokePts(P, '#6688ff', 7, .25 * (1 - k2)); strokePts(P, '#ffee55', 3, .8 * (1 - k2)); strokePts(P, '#ffffff', 1.2, 1 - k2);
          const mid = P[Math.floor(P.length / 2)]; strokePts(jagged(mid[0], mid[1], mid[0] + (Math.random() - .5) * 40, mid[1] + 20 + Math.random() * 20, 4, 6), '#ffee55', 1.2, .7 * (1 - k2));
          ctx.restore(); } });
    });
    flash('#222244', .25);
  },
  // ❄️ a ring of frost sweeps out; enemies freeze inside ice as it reaches them
  ice(g, k) {
    const t = visible(g); if (!t.length) return false;
    const ox = player.x, oy = player.y, R = 480, dur = 520, done = new Set();
    addFx({ t: 0, shards: Array.from({ length: 22 }, (_, i) => i / 22 * Math.PI * 2),
      update(dt) { this.t += dt; const r = R * Math.min(1, this.t / dur);
        for (const e of t) if (!done.has(e) && Math.hypot(e.wx - ox, (e.y - oy) * 1.6) < r) { done.add(e); if (!e.dead) { e.frozen = 2500 + 1500 * (k - 1); zap(e, Math.round((14 + g.spellPow) * k), '#bfeaff'); burst(e.wx, e.y, ['#ffffff', '#bfeaff', '#88ddff'], 10, 3); } }
        if (Math.random() < .6) addPart(ox + (Math.random() - .5) * r * 2, oy - 60 + Math.random() * 40, '#e8f8ff', 1, .6);
        return this.t < dur + 200; },
      draw() { const k2 = Math.min(1, this.t / dur), r = R * k2, sx = worldToScreen(ox), fade = this.t > dur ? 1 - (this.t - dur) / 200 : 1;
        ctx.save(); ctx.globalAlpha = .12 * fade; ctx.fillStyle = '#bfeaff'; ctx.beginPath(); ctx.ellipse(sx, oy, r, r * .6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = .8 * fade; ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (const a of this.shards) { const x = sx + Math.cos(a) * r, y = oy + Math.sin(a) * r * .6; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 2.5, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 2.5, y); ctx.closePath(); ctx.fill(); }
        ctx.restore(); } });
    flash('#002233', .3);
  },
  // 💀 grinning skulls with green ghost-fire tails, drifting toward the nearest foe
  skull(g, k) {
    for (let i = 0; i < 5; i++) missile({ wx: player.x, y: player.y - 10, ...aim(player.dir * (6.5 + Math.random() * 2), (Math.random() - .5) * 3), r: 7, dmg: Math.round((24 + g.spellPow) * k), txt: '#bbffbb', delay: i * 110, homing: .06, trailN: 10, life: 1500,
      impact(m) { burst(m.wx, m.y, ['#88ff99', '#e8e4d8', '#33aa55'], 10, 4); },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        this.trail.forEach((p, j) => { glow(worldToScreen(p[0]), p[1] + Math.sin(this.t * .02 + j) * 1.5, '#33cc66', 3 + j * .6, j / this.trail.length * .7); });
        ctx.globalCompositeOperation = 'source-over'; ctx.translate(sx, this.y); if (this.vx < 0) ctx.scale(-1, 1); ctx.rotate(Math.sin(this.t * .015) * .15);
        ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(0, -1, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-3.5, 3, 8, 4);
        ctx.fillStyle = '#1a1010'; ctx.beginPath(); ctx.arc(-.5, -1.5, 2, 0, Math.PI * 2); ctx.arc(3.6, -1.5, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-2, 4.2, 1, 2.2); ctx.fillRect(.5, 4.2, 1, 2.2); ctx.fillRect(3, 4.2, 1, 2.2);
        ctx.fillStyle = '#66ff88'; ctx.fillRect(-1, -2, 1.2, 1.2); ctx.fillRect(3.1, -2, 1.2, 1.2);
        ctx.restore(); } });
  },
  // 💜 crimson tendrils latch onto every foe on screen; life flows back along them as orbs
  drain(g, k) {
    const t = visible(g); if (!t.length) return false;
    let total = 0, pending = 0, shown = false;
    for (const e of t) {
      const before = e.hp, d = Math.round((22 + g.spellPow) * k); zap(e, d, '#dd77dd');
      const heal = Math.max(1, Math.round((before - e.hp) * .5)); total += heal; pending += 3;
      addFx({ t: 0, e, ex: e.wx, ey: e.y, update(dt) { this.t += dt; if (!this.e.dead) { this.ex = this.e.wx; this.ey = this.e.y; } return this.t < 650; },
        draw() { const k2 = this.t / 650, x0 = worldToScreen(this.ex), y0 = this.ey - 4, x1 = worldToScreen(player.x), y1 = player.y - 6, n = 16;
          ctx.save(); ctx.globalAlpha = (k2 < .2 ? k2 / .2 : 1 - (k2 - .2) / .8) * .8; ctx.strokeStyle = '#aa2266'; ctx.lineWidth = 2.2; ctx.beginPath();
          for (let i = 0; i <= n; i++) { const s = i / n, w = Math.sin(s * Math.PI * 3 + this.t * .02) * 7 * Math.sin(s * Math.PI); const x = x0 + (x1 - x0) * s, y = y0 + (y1 - y0) * s + w; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke(); ctx.restore(); } });
      for (let j = 0; j < 3; j++) addFx({ t: -j * 120 - 80, e, x: e.wx, y: e.y, amt: Math.floor(heal / 3) + (j < heal % 3 ? 1 : 0),
        update(dt) { this.t += dt; if (this.t < 0) { this.x = this.e.wx; this.y = this.e.y; return true; }
          const dx = player.x - this.x, dy = player.y - 6 - this.y, d2 = Math.hypot(dx, dy);
          if (d2 < 10) { player.hp = Math.min(player.maxHp, player.hp + this.amt); updateHP(); addPart(player.x, player.y, '#55ff99', 2, 2);
            if (--pending <= 0 && !shown) { shown = true; floatTxt(player.x, player.y - 48, '+' + total + ' HP', '#55ff99'); } return false; }
          const sp = Math.min(9, 3 + this.t * .02); this.x += dx / d2 * sp; this.y += dy / d2 * sp; return true; },
        draw() { if (this.t < 0) return; const sx = worldToScreen(this.x); glow(sx, this.y, '#ff3388', 6, .9); ctx.fillStyle = '#ffd0e8'; ctx.beginPath(); ctx.arc(sx, this.y, 2.2, 0, Math.PI * 2); ctx.fill(); } });
    }
    flash('#220022', .3);
  },
  // 🔥 a spray of roaring fireballs that arc down and explode
  fire(g, k) {
    for (let i = 0; i < 8; i++) missile({ wx: player.x, y: player.y, ...aim(player.dir * (5 + Math.random() * 6), -3 + Math.random() * 5), r: 7, dmg: Math.round((30 + g.spellPow) * k), txt: '#ffaa44', delay: i * 70, gravity: .14, life: 1200, seed: Math.random() * 100,
      onTick(m) { if (Math.random() < .5) addPart(m.wx, m.y, Math.random() < .5 ? '#ff6600' : '#ffcc33', 1, 1.2); },
      impact(m) {
        addFx({ t: 0, x: m.wx, y: m.y, update(dt) { this.t += dt; return this.t < 320; },
          draw() { const k2 = this.t / 320, sx = worldToScreen(this.x); ctx.save(); ctx.globalCompositeOperation = 'lighter';
            glow(sx, this.y, '#ff6600', 10 + k2 * 22, 1 - k2); glow(sx, this.y, '#ffdd66', 6 + k2 * 10, (1 - k2) * .9); ctx.restore(); } });
        burst(m.wx, m.y, ['#ff6600', '#ffcc33', '#661100'], 12, 5); },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx), fl = Math.sin(this.t * .05 + this.seed);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        this.trail.forEach((p, j) => glow(worldToScreen(p[0]), p[1], '#ff5500', 3 + j * .8, j / this.trail.length * .6));
        glow(sx, this.y, '#ff6600', 11 + fl * 1.5, .9); glow(sx, this.y, '#ffcc33', 6, 1);
        ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(sx, this.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
    flash('#440000', .35, 5);
  },
  // 🐍 three globs arc out and leave bubbling poison pools
  venom(g, k) {
    const d = Math.round((12 + g.spellPow * .7) * k);
    for (let i = 0; i < 3; i++) missile({ wx: player.x, y: player.y - 8, ...aim(player.dir * (4 + i * 2.2), -4 - i * .6), r: 7, dmg: d, txt: '#aaff66', gravity: .2, life: 1400,
      impact(m) { const x = m.wx, y = Math.min(m.y, GROUND - 4); burst(x, y, ['#7acc2a', '#3a6a14'], 8, 3);
        addFx({ t: 0, tick: 0, update(dt) { this.t += dt; if ((this.tick += dt) >= 400) { this.tick = 0; for (const e of game.enemies) if (!e.dead && Math.abs(e.wx - x) < 48 && Math.abs(e.y - y) < 50) { zap(e, Math.max(2, Math.round(d * .25)), '#aaff66'); e.poison = { t: 2000, n: 3, d: Math.max(2, Math.round(d * .15)), k: 0 }; } }
            if (Math.random() < .3) addPart(x + (Math.random() - .5) * 70, y, '#9aff4a', 1, .8); return this.t < 2400; },
          draw() { ctx.save(); ctx.globalAlpha = .45 * (1 - this.t / 2400) + .15; ctx.fillStyle = '#5aaa1a'; ctx.beginPath(); ctx.ellipse(worldToScreen(x), y + 2, 44, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }); },
      draw() { const sx = worldToScreen(this.wx); glow(sx, this.y, '#7acc2a', 9, .7); ctx.fillStyle = '#c8ff8a'; ctx.beginPath(); ctx.arc(sx, this.y, 3.5, 0, Math.PI * 2); ctx.fill(); } });
  },
  // 🌿 thorns burst from the ground one after another, rooting what they catch
  thorn(g, k) {
    const d = Math.round((20 + g.spellPow) * k), dir = player.dir, hit = new Set();
    for (let i = 0; i < 6; i++) { const x = player.x + dir * (40 + i * 38), y = GROUND - 2;
      g.later(i * 70, () => { const ground = player.onGround ? player.y + player.h / 2 : y;
        for (const e of game.enemies) if (!e.dead && !hit.has(e) && Math.abs(e.wx - x) < 26 && Math.abs(e.y + e.h / 2 - ground) < 60) { hit.add(e); zap(e, d, '#9aff7a'); e.stun = Math.max(e.stun, 900); e.vy = Math.min(e.vy || 0, -3); }
        addFx({ t: 0, update(dt) { this.t += dt; return this.t < 420; }, draw() { const kk = this.t < 90 ? this.t / 90 : 1 - (this.t - 90) / 330, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = Math.max(0, kk); ctx.fillStyle = '#3a6a1a';
          for (const o of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(sx + o - 4, ground); ctx.lineTo(sx + o + (o ? o * .3 : 0), ground - (o ? 24 : 34) * kk); ctx.lineTo(sx + o + 4, ground); ctx.fill(); } ctx.restore(); } }); }); }
  },
  // ⚙️ brass cogs spin out and bounce along the floor, cutting through foes
  gear(g, k) {
    const d = Math.round((16 + g.spellPow * .8) * k);
    for (let i = 0; i < 4; i++) missile({ wx: player.x, y: player.y - 6, ...aim(player.dir * (6 + i * .8), -2 - i), r: 8, dmg: d, txt: '#ffd27a', delay: i * 90, gravity: .25, life: 1500, pierce: true, seed: i,
      onTick(m) { if (m.y > GROUND - 10 && m.vy > 0) { m.vy = -Math.abs(m.vy) * .75; m.hit.clear(); addPart(m.wx, GROUND - 4, '#ffcc66', 3, 2); } },
      draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(this.t * .02 * Math.sign(this.vx)); ctx.fillStyle = '#d8a040';
        for (let t = 0; t < 8; t++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-1.5, -8.5, 3, 3); } ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#5a3a10'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
  },
  // ✨ a lance of light across the screen; the dead suffer most
  holy(g, k) {
    const d = Math.round((26 + g.spellPow) * k), x0 = player.x + player.dir * 16, y = player.y - 8, x1 = x0 + player.dir * (g.aimUp ? 300 : 440), y1 = g.aimUp ? y - 220 : y;
    const UNDEAD = /Skeleton|Ghost|Wraith|Ghoul|Husk|Bones|Walker|Necromancer|Caller|Witch|Wisp/;
    let n = 0;
    for (const e of game.enemies) { if (e.dead) continue; const t = Math.max(0, Math.min(1, ((e.wx - x0) * (x1 - x0) + (e.y - y) * (y1 - y)) / ((x1 - x0) ** 2 + (y1 - y) ** 2)));
      if (Math.hypot(x0 + (x1 - x0) * t - e.wx, y + (y1 - y) * t - e.y) < e.h / 2 + 8) { zap(e, Math.round(d * (UNDEAD.test(e.type.label || '') ? 1.6 : 1)), '#fff0b0'); n++; } }
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < 320; }, draw() { const kk = 1 - this.t / 320; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = kk;
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 12 * kk + 2; ctx.beginPath(); ctx.moveTo(worldToScreen(x0), y); ctx.lineTo(worldToScreen(x1), y1); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); } });
    flash('#332a00', .2);
    void n;
  },
  // 🌀 a rift opens on the nearest foe ahead, drags everything near it in, then bursts
  void(g, k) {
    const d = Math.round((30 + g.spellPow * 1.1) * k);
    const t = game.enemies.filter(e => !e.dead && (e.wx - player.x) * player.dir > -20 && Math.abs(e.wx - player.x) < 480).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const x = t ? t.wx : player.x + player.dir * 200, y = t ? t.y : player.y - 10;
    addFx({ t: 0, update(dt) { this.t += dt;
        for (const e of game.enemies) if (!e.dead && !e.isBoss && Math.hypot(e.wx - x, e.y - y) < 150) { e.vx += Math.sign(x - e.wx) * .6; if (e.type.flying) e.vy += Math.sign(y - e.y) * .4; }
        if (this.t >= 900 && !this.done) { this.done = true; burst(x, y, ['#8a2aff', '#2a0848', '#e0b0ff'], 22, 6); for (const e of game.enemies) if (!e.dead && Math.hypot(e.wx - x, e.y - y) < 110) zap(e, d, '#d0a0ff'); }
        return this.t < 1000; },
      draw() { const kk = Math.min(1, this.t / 200), sx = worldToScreen(x); ctx.save(); ctx.translate(sx, y); ctx.rotate(this.t * .01); ctx.globalCompositeOperation = 'lighter';
        glow(0, 0, '#8a2aff', 30 * kk, .6); ctx.strokeStyle = '#d0a0ff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, (10 + i * 8) * kk, i, i + 4); ctx.stroke(); } ctx.restore(); } });
  },
};


// Cumulative creature-soul collection thresholds; rank 1 unlocks the skill.
export const RANK_AT = [1,3,6,10,15,25,40,60,85,120,160,220,300];
export const soulEvolution=rank=>rank>=13?'Eternal':rank>=12?'Transcendent':rank>=11?'Ascended':rank>=10?'Awakened':null;
export const SOUL_MAX_RANK=RANK_AT.length;
export const soulSkillBonus=rank=>10*Math.max(0,Math.min(10,rank)-1)+15*Math.max(0,Math.min(SOUL_MAX_RANK,rank)-10);
// Preserve the old approximate passive/summon/weapon power ceiling while extending progression.
export const soulPassivePower=rank=>rank>0?1+.5*(Math.min(SOUL_MAX_RANK,rank)-1):0;
export const soulWeaponMultiplier=rank=>1+.06*Math.max(0,Math.min(SOUL_MAX_RANK,rank)-1);
export const rankForCount = count => RANK_AT.filter(n=>count>=n).length;
export const rankOf = id => rankForCount(soulInv[id]||0);
export const POTION_MAX = 5;
SOULS.forEach(s => soulInv[s.id] = 0);

// Reconciled legendary Grave: retain story power scaling; use the refined three-pulse mechanic.
SKILL_FX.legendary_soul_grave=(g,k)=>{
 if(!graveTargets(player,g.enemies).length)return false;
 const state=createGraveCast(Math.round((22+g.spellPow)*k*1.45));
 addFx({
  update(dt){
   // Keep the effect alive briefly after its final pulse so its confirmed hit can be rendered.
   if(this.finished){state.elapsed+=dt;return state.elapsed-this.finished<300;}
   const active=stepGraveCast(state,dt,player,g.enemies,{
    canCast:()=>!player.dead&&player.hp>0&&!(player.stunT>0)&&!(player.stonePose&&!player.stonePose.done),
    hit:(e,d)=>zap(e,d,'#b5b2df'),
    heal:n=>{if(n>0&&!player.dead){player.hp=Math.min(player.maxHp,player.hp+n);updateHP();floatTxt(player.x,player.y-48,'+'+n+' HP','#55ff99');}},
    onContact:e=>burst(e.wx,e.y,['#b5b2df','#dd77dd','#ffd0e8'],6,3)
   });
   if(!active)this.finished=state.elapsed;
   return true;
  },
  draw(){
   ctx.save();
   const sx=worldToScreen(player.x);
   if(!this.finished){ctx.globalAlpha=.24;ctx.strokeStyle='#b5b2df';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(sx,player.y,GRAVE_TIMING.range,GRAVE_TIMING.height,0,0,Math.PI*2);ctx.stroke();}
   for(const c of state.contacts){const age=state.elapsed-c.t;if(age>=300)continue;ctx.globalAlpha=(1-age/300)*.8;ctx.strokeStyle='#dd77dd';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(worldToScreen(c.x),c.y-4);ctx.quadraticCurveTo((worldToScreen(c.x)+sx)/2,player.y-30,sx,player.y-6);ctx.stroke();}
   ctx.restore();
  }
 });
};
// Reconciled legendary Rot: existing story venom scaling, one refined stationary cloud.
SKILL_FX.legendary_soul_rot=(g,k)=>{
 const target=g.enemies.filter(e=>!e.dead&&!e.hidden).sort((a,b)=>Math.abs(a.wx-player.x)-Math.abs(b.wx-player.x))[0];
 if(!target)return false;
 const d=Math.round((12+g.spellPow*.7)*k*1.45);
 const state=createRotCast({
  casterX:player.x,targetX:target.wx,minX:0,maxX:WORLD_W,total:3*d,
  groundY:x=>surfaceAt(x,target.y)
 });
 addFx({
  finished:null,
  update(dt){
   if(this.finished!==null){state.elapsed+=dt;return state.elapsed-this.finished<300;}
   const live=stepRotCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    heightAboveGround:e=>state.y-(e.y+e.h/2),
    hit:(e,damage)=>{const before=e.hp;zap(e,damage,'#b4db56');return {damage:Math.max(0,before-e.hp),guarded:false};},
    // Preserve the prior venom pool's three-stack damage rate as a single dose; refreshing never stacks.
    poison:(e,duration)=>{e.poison={t:duration,n:1,d:3*Math.max(2,Math.round(d*.15)),k:e.poison?.k||0};},
    onPulse:st=>burst(st.x,st.y-8,['#7acc2a','#b4db56','#3a6a14'],12,3),
    onContact:e=>addPart(e.wx,e.y,'#b4db56',5,2)
   });
   if(!live)this.finished=state.elapsed;
   return true;
  },
  draw(){
   const x=worldToScreen(state.x),y=state.y,r=state.radius;
   const warning=state.elapsed<ROT_TIMING.windup;
   const fade=this.finished===null?1:Math.max(0,1-(state.elapsed-this.finished)/300);
   ctx.save();ctx.globalAlpha=fade*(warning?.35:.25);ctx.fillStyle='#5aaa1a';ctx.strokeStyle='#b4db56';ctx.lineWidth=2;
   ctx.beginPath();ctx.ellipse(x,y-4,r,Math.max(7,r*.13),0,0,Math.PI*2);ctx.fill();ctx.stroke();
   if(!warning){
    for(let i=0;i<7;i++){const a=i*Math.PI*2/7+state.elapsed*.001,px=x+Math.cos(a)*r*.72,py=y-12-Math.abs(Math.sin(a))*28;
     glow(px,py,'#7acc2a',12+r*.14,.35*fade);}
    const age=state.pulseAt===null?Infinity:state.elapsed-state.pulseAt;
    if(age<300){ctx.globalAlpha=fade*(1-age/300)*.7;ctx.strokeStyle='#d8ff88';ctx.beginPath();ctx.ellipse(x,y-5,r*(.6+.4*age/300),10+age/25,0,0,Math.PI*2);ctx.stroke();}
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Storm: fixed, independently telegraphed lightning columns.
SKILL_FX.legendary_soul_storm=(g,k)=>{
 const target=visible(g).filter(e=>!e.hidden).sort((a,b)=>Math.hypot(a.wx-player.x,a.y-player.y)-Math.hypot(b.wx-player.x,b.y-player.y))[0];
 if(!target)return false;
 // Keep the former first-target enhanced chain damage as the total column budget.
 const total=Math.max(8,Math.round((38+g.spellPow)*k*1.45));
 const state=createStormCast({casterX:player.x,targetX:target.wx,minX:0,maxX:WORLD_W,total});
 addFx({
  update(dt){
   return stepStormCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#6edbff');return {damage:Math.max(0,before-e.hp)};},
    onStrike:c=>burst(c.x,surfaceAt(c.x,target.y)-8,['#ffffff','#6edbff','#88ccff'],12,4),
    onContact:e=>burst(e.wx,e.y-6,['#ffffff','#6edbff','#88ccff'],8,4)
   });
  },
  draw(){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const c of state.columns){
    if(state.elapsed>=c.end)continue;
    const x=worldToScreen(c.x),top=cam.y-20,bottom=cam.y+VH+20;
    if(state.elapsed<c.start){
     ctx.globalAlpha=.14+.12*Math.sin(state.elapsed*.025)**2;
     ctx.fillStyle='#6edbff';ctx.fillRect(x-STORM_TIMING.radius,top,STORM_TIMING.radius*2,bottom-top);
     ctx.strokeStyle='#b9eaff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
    }else if(c.spent){
     const fade=Math.max(0,1-(state.elapsed-c.pulseAt)/STORM_TIMING.window);
     const pts=jagged(x,top,x,bottom,14,14);
     strokePts(pts,'#6688ff',12,.28*fade);strokePts(pts,'#6edbff',5,.85*fade);strokePts(pts,'#ffffff',2,fade);
    }
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Rime: a telegraphed frost burst and delayed shatter.
SKILL_FX.legendary_soul_rime=(g,k)=>{
 const target=visible(g).filter(e=>!e.hidden).sort((a,b)=>Math.hypot(a.wx-player.x,a.y-player.y)-Math.hypot(b.wx-player.x,b.y-player.y))[0];
 if(!target)return false;
 const total=Math.round((14+g.spellPow)*k*1.45);
 const state=createRimeCast({casterX:player.x,targetX:target.wx,minX:0,maxX:WORLD_W,total,groundY:x=>surfaceAt(x,target.y)});
 addFx({
  update(dt){
   return stepRimeCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    heightAboveGround:e=>state.y-(e.y+e.h/2),
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#b6e9ff');return {damage:Math.max(0,before-e.hp),guarded:false};},
    freeze:(e,ms)=>{e.frozen=Math.max(e.frozen||0,ms);},
    thaw:e=>{e.frozen=0;},
    onPhase:(p,st)=>burst(st.x,st.y-8,['#ffffff','#b6e9ff','#88ddff'],p.kind==='frost'?12:24,4),
    onContact:(e,d,p,shattered)=>{burst(e.wx,e.y,['#ffffff','#bfeaff','#88ddff'],shattered?18:8,4);if(shattered)floatTxt(e.wx,e.y-46,'SHATTER','#b6e9ff');}
   });
  },
  draw(){
   const x=worldToScreen(state.x),y=state.y;
   ctx.save();
   for(const p of state.phases){
    if(state.elapsed>=p.end)continue;
    const warning=state.elapsed<p.start;
    const age=p.pulseAt===null?0:state.elapsed-p.pulseAt;
    const fade=warning?1:Math.max(0,1-age/RIME_TIMING.window);
    ctx.globalAlpha=warning?.16:.32*fade;ctx.fillStyle='#88ddff';ctx.strokeStyle='#b6e9ff';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(x,y-3,p.radius,Math.max(8,p.radius*.2),0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(!warning&&p.spent){
     ctx.globalAlpha=fade;ctx.fillStyle='#d8f4ff';
     for(let i=0;i<9;i++){
      const xx=x+(i-4)*p.radius/4,h=(p.kind==='frost'?28:42)*(1+.2*Math.sin(i*3));
      const lift=p.kind==='shatter'?age*.12:0;
      ctx.beginPath();ctx.moveTo(xx-4,y-lift);ctx.lineTo(xx+2,y-h-lift);ctx.lineTo(xx+7,y-lift);ctx.closePath();ctx.fill();
     }
    }
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Sun: two beams retain their cast origin and direction.
SKILL_FX.legendary_soul_sun=(g,k)=>{
 const total=Math.round((26+g.spellPow)*k*1.45);
 const state=createSunCast({casterX:player.x,casterY:player.y,dir:player.dir,minX:0,maxX:WORLD_W,total,slope:g.aimUp?-220/300:0});
 const undead=/Skeleton|Ghost|Wraith|Ghoul|Husk|Bones|Walker|Necromancer|Caller|Witch|Wisp/;
 addFx({
  update(dt){
   return stepSunCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    hit:(e,d)=>{const before=e.hp;zap(e,Math.round(d*(undead.test(e.type?.label||'')?1.6:1)),'#fff0b0');return {damage:Math.max(0,before-e.hp)};},
    onPhase:()=>flash('#332a00',.2),
    onContact:e=>burst(e.wx,e.y,['#ffffff','#ffe08a','#fff0b0'],8,4)
   });
  },
  draw(){
   const x0=worldToScreen(state.x0),x1=worldToScreen(state.x1);
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const p of state.phases){
    if(state.elapsed>=p.end)continue;
    const warning=state.elapsed<p.start;
    const fade=warning?1:Math.max(0,1-(state.elapsed-p.pulseAt)/SUN_TIMING.window);
    if(!warning&&!p.spent)continue;
    ctx.globalAlpha=warning?.12:.3*fade;ctx.fillStyle='#ffe08a';
    ctx.beginPath();ctx.moveTo(x0,state.y0-p.height);ctx.lineTo(x1,state.y1-p.height);ctx.lineTo(x1,state.y1+p.height);ctx.lineTo(x0,state.y0+p.height);ctx.closePath();ctx.fill();
    ctx.globalAlpha=warning?.55:fade;ctx.strokeStyle=warning?'#ffe0a0':'#fff0b0';ctx.lineWidth=warning?1:Math.max(2,p.height*.7*fade);
    ctx.beginPath();ctx.moveTo(x0,state.y0);ctx.lineTo(x1,state.y1);ctx.stroke();
    if(!warning){ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.stroke();}
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Void: the refined fixed singularity, with story boss pull immunity.
SKILL_FX.legendary_soul_void=(g,k)=>{
 const target=g.enemies.filter(e=>!e.dead&&!e.hidden&&(e.wx-player.x)*player.dir>-20&&Math.abs(e.wx-player.x)<480).sort((a,b)=>Math.abs(a.wx-player.x)-Math.abs(b.wx-player.x))[0];
 const total=Math.round((30+g.spellPow*1.1)*k*1.45);
 const state=createVoidCast({casterX:player.x,casterY:player.y,targetX:target?target.wx:player.x+player.dir*200,minX:0,maxX:WORLD_W,total});
 addFx({
  update(dt){
   return stepVoidCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    pullFactor:e=>e.isBoss?0:1,
    // Small substeps reuse the original solid collision resolver instead of teleporting through walls.
    move:(e,dx)=>{
     const count=Math.max(1,Math.ceil(Math.abs(dx)/4)),step=dx/count;
     for(let i=0;i<count;i++){
      e.wx=Math.max(e.w/2,Math.min(WORLD_W-e.w/2,e.wx+step));
      const contact=pushOutSolids(e,'wx');
      if(contact.wall)break;
     }
    },
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#c0a0ff');return {damage:Math.max(0,before-e.hp)};},
    onCollapse:st=>burst(st.x,st.y,['#8a2aff','#2a0848','#e0b0ff'],32,7),
    onContact:e=>burst(e.wx,e.y,['#d0a0ff','#8a2aff'],10,4)
   });
  },
  draw(){
   const sx=worldToScreen(state.x),y=state.y;
   const progress=Math.min(1,state.elapsed/VOID_TIMING.duration);
   const fade=state.spent?Math.max(0,1-(state.elapsed-state.collapseAt)/VOID_TIMING.window):1;
   ctx.save();ctx.translate(sx,y);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.18*fade;
   ctx.strokeStyle='#c0a0ff';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.pullRadius,VOID_TIMING.height,0,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha=.5*fade;ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.collapseRadius,VOID_TIMING.height,0,0,Math.PI*2);ctx.stroke();
   if(!state.spent){
    ctx.rotate(state.elapsed*.005*(1+progress));glow(0,0,'#8a2aff',22+progress*20,.7);
    for(let i=0;i<4;i++){ctx.globalAlpha=(.4+progress*.4)*fade;ctx.strokeStyle='#d0a0ff';ctx.lineWidth=1.5+i*.4;ctx.beginPath();ctx.arc(0,0,(18+i*9)*(1-progress*.3),i*Math.PI/2,i*Math.PI/2+4.2);ctx.stroke();}
    ctx.globalAlpha=.9;ctx.fillStyle='#180826';ctx.beginPath();ctx.arc(0,0,9+progress*6,0,Math.PI*2);ctx.fill();
   }else{
    ctx.globalAlpha=.8*fade;ctx.strokeStyle='#e0b0ff';ctx.lineWidth=4*fade+1;
    ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.collapseRadius*(1-fade*.7),VOID_TIMING.height*(1-fade*.7),0,0,Math.PI*2);ctx.stroke();
    glow(0,0,'#c0a0ff',45*fade,.8*fade);
   }
   ctx.restore();
  }
 });
};

// Cinder Rupture uses the staged five-bolt spread and existing story power coefficient.
SKILL_FX.legendary_soul_ash=(g,k)=>{
 const perBolt=Math.round((30+g.spellPow)*k*1.45);
 const state=createAshCast({x:player.x,y:player.y,dir:player.dir,total:8*perBolt,aimUp:g.aimUp});
 addFx({
  update(dt){
   return stepAshCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    wall:(ax,ay,bx,by)=>Math.min(wallContact(platforms,ax,ay,bx,by),by>GROUND-2&&ay<=GROUND-2?(GROUND-2-ay)/(by-ay):Infinity),
    contact:(e,ax,ay,bx,by)=>enemyContact(e,ax,ay,bx,by,7,7),
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#ef9b61');return {damage:Math.max(0,before-e.hp),guarded:false};},
    // Story DOT uses its existing 500ms tick; refresh one dose, never stack.
    burn:(e,duration,d)=>{e.burn=refreshAshBurn(e.burn,duration,Math.max(1,Math.round(d*.1)));},
    onImpact:p=>burst(p.x,p.y,['#ff6600','#ef9b61','#ffdd66'],12,5)
   });
  },
  draw(){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const p of state.bolts){
    if(!p.launched||p.spent)continue;
    p.trail.forEach((point,i)=>glow(worldToScreen(point[0]),point[1],'#ff5500',3+i*.8,i/p.trail.length*.6));
    const x=worldToScreen(p.x);glow(x,p.y,'#ff6600',12,.9);glow(x,p.y,'#ffdd66',6,1);
    ctx.fillStyle='#fff6d0';ctx.beginPath();ctx.arc(x,p.y,2.6,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
  }
 });
 flash('#440000',.35,5);
};

// Sable Flurry retains blood/VIT scaling but replaces radial missiles with four directional strikes.
SKILL_FX.legendary_soul_blood=(g,k)=>{
 const total=Math.round((38+g.spellPow)*k*1.45*bloodMult());
 const state=createBloodCast({dir:player.dir,total});
 addFx({
  update(dt){
   return stepBloodCast(state,dt,player,g.enemies,{
    active:()=>!player.dead&&player.hp>0&&!(player.stunT>0)&&!(player.stonePose&&!player.stonePose.done)&&!(player.frozen>0),
    clearPath:(ax,ay,bx,by)=>wallContact(platforms,ax,ay,bx,by)>1,
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#ff4466');return {damage:Math.max(0,before-e.hp)};},
    onSlash:p=>burst(p.x+state.dir*30,p.y,['#cc0033','#880018','#ff6688'],8,3),
    onContact:e=>burst(e.wx,e.y,['#cc0033','#ff6688'],6,3)
   });
  },
  draw(){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let i=0;i<state.phases.length;i++){
    const p=state.phases[i];if(state.elapsed>=p.end)continue;
    if(!p.spent){
     if(state.elapsed>=p.start||p.start-state.elapsed>220)continue;
     const x=worldToScreen(player.x),y=player.y;
     ctx.globalAlpha=.13;ctx.fillStyle='#cc0033';
     ctx.fillRect(Math.min(x,x+state.dir*BLOOD_TIMING.reach),y-BLOOD_TIMING.height,BLOOD_TIMING.reach,BLOOD_TIMING.height*2);
     continue;
    }
    const age=state.elapsed-p.pulseAt,fade=Math.max(0,1-age/BLOOD_TIMING.window),x=worldToScreen(p.x),y=p.y;
    ctx.globalAlpha=fade*.8;ctx.strokeStyle='#e75b79';ctx.lineWidth=6*fade+1;ctx.beginPath();
    ctx.moveTo(x+state.dir*12,y+(i%2?45:-45));
    ctx.quadraticCurveTo(x+state.dir*BLOOD_TIMING.reach,y,x+state.dir*24,y+(i%2?-45:45));ctx.stroke();
    ctx.strokeStyle='#ffd0da';ctx.lineWidth=2;ctx.stroke();
   }
   ctx.restore();
  }
 });
};

// Ancient Rootburst follows actual terrain and preserves the story thorn stun/launch hook.
SKILL_FX.legendary_soul_thorn=(g,k)=>{
 const total=Math.round((20+g.spellPow)*k*1.45);
 const state=createThornCast({x:player.x,footY:player.y+player.h/2,dir:player.dir,minX:0,maxX:WORLD_W,total,
  surface:(x,y)=>{const floor=surfaceAt(x,y);return groundAt(x,floor)?floor:null;}
 });
 if(!state.phases.some(p=>p.valid))return false;
 addFx({
  update(dt){
   return stepThornCast(state,dt,g.enemies,{
    active:()=>!player.dead&&player.hp>0,
    feet:e=>e.y+e.h/2,
    hit:(e,d)=>{const before=e.hp;zap(e,d,'#9aff7a');return {damage:Math.max(0,before-e.hp),guarded:false};},
    root:e=>{e.stun=Math.max(e.stun||0,900);e.vy=Math.min(e.vy||0,-3);},
    onErupt:p=>burst(p.x,p.y-8,['#3a6a1a','#9eda72','#c4f5a2'],12,3),
    onContact:e=>burst(e.wx,e.y,['#5aaa3a','#9eda72'],6,3)
   });
  },
  draw(){
   ctx.save();
   for(const p of state.phases){
    if(!p.valid||state.elapsed>=p.end)continue;
    const x=worldToScreen(p.x),y=p.y;
    if(state.elapsed<p.start){
     ctx.globalAlpha=.22;ctx.fillStyle='#9eda72';ctx.fillRect(x-THORN_TIMING.radius,y-4,THORN_TIMING.radius*2,5);
     continue;
    }
    if(!p.spent)continue;
    const age=state.elapsed-p.pulseAt,kk=Math.min(1,age/25)*Math.max(0,1-age/THORN_TIMING.window);
    ctx.globalAlpha=Math.min(1,kk*1.6);ctx.fillStyle='#3a6a1a';ctx.strokeStyle='#9eda72';ctx.lineWidth=1.5;
    for(const o of [-16,-8,0,8,16]){
     const height=(o===0?60:45-Math.abs(o))*kk;
     ctx.beginPath();ctx.moveTo(x+o-5,y);ctx.quadraticCurveTo(x+o+8,y-height*.6,x+o*.45,y-height);ctx.lineTo(x+o+5,y);ctx.closePath();ctx.fill();ctx.stroke();
    }
   }
   ctx.restore();
  }
 });
};

for (const s of SOULS) s.use = (g, px, py, dir, k) => s.recipe ? castFusion(s,g,k) : s.legendary ? (SKILL_FX[s.id] ? SKILL_FX[s.id](g,k) : SKILL_FX[s.baseSkill](g,k*1.45)) : SKILL_FX[s.id](g, k);

function castFusion(s,g,k){const a=SKILL_FX[s.recipe[0]](g,k*.8);const b=SKILL_FX[s.recipe[1]](g,k*.8);return a!==false||b!==false;}
