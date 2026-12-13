import {emitSharedAttack} from '../sharedCombat.js';
// The region bosses. Each has its own body, its own attacks and its own rhythm; every attack is telegraphed and
import { SOULS } from '../combat/souls.js';
import { S, VW, WORLD_W, cam, ctx, shake } from '../core/state.js';
import { addPart, worldToScreen } from '../core/util.js';
import { Enemy, boxHitsPlayer, ease, glow, glowStroke, legs, lerp, shockwave, shoot, swingAngle } from './enemy.js';
import { ET } from './enemyTypes.js';
import { player } from './player.js';
import { game } from '../game.js';
import { surfaceAt } from '../world/level.js';

// leaves a punish window. Below half health each one adds a twist (phase 2).
//
// Ground hazards (spikes, pillars, falling bones, tentacles…) are shared: hazard() marks a spot, shows a warning
// for `warn` ms, then strikes for `active` ms. Single-hit hazards hurt once; `tick` hazards hurt every tick ms.

// ── hazards ──────────────────────────────────────
export const hazards = [];
export function hazard(o) { const h={ t: 0, warn: 700, active: 300, dmg: 15, hit: false, ...o };hazards.push(h);const {x,top,w,floor,style,ceil,warn,active,dmg,tick}=h;emitSharedAttack('hazard',null,{x,y:top,w,h:h.h,floor,style,ceil,warn,active,dmg,tick}); }
export function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.t += dt;
    if (h.t >= h.warn && !h.fired) { h.fired = true; if (h.onFire) h.onFire(h); }
    if (h.t >= h.warn && h.t < h.warn + h.active && !player.dead) {
      const box = { x: h.x, y: h.top + h.h / 2, w: h.w, h: h.h };
      if (h.tick) { h.tickT = (h.tickT || 0) - dt; if (h.tickT <= 0 && boxHitsPlayer(box)) { h.tickT = h.tick; player.takeDmg(Math.max(1,Math.round(h.dmg*S.foeDmg))); } }
      else if (!h.hit && boxHitsPlayer(box)) { h.hit = true; player.takeDmg(h.dmg, h.x); }
    }
    if (h.t > h.warn + h.active + 260) hazards.splice(i, 1);
  }
}
// a hazard standing on the ground under x (height h)
const floorAt = (x, y = player.y) => surfaceAt(x, y);
function groundHazard(x, style, h, opts = {}) { const fl = floorAt(x, opts.fromY ?? player.y); hazard({ x, top: fl - h, w: opts.w || 26, h, floor: fl, style, ...opts }); }

export function drawHazards() {
  const now = Date.now();
  for (const h of hazards) {
    const sx = worldToScreen(h.x); if (h.style !== 'beam' && (sx < -80 || sx > VW + 80)) continue;
    const warn = h.t < h.warn, k = warn ? h.t / h.warn : Math.min(1, (h.t - h.warn) / 90), out = Math.max(0, (h.t - h.warn - h.active) / 260);
    ctx.save(); ctx.globalAlpha = 1 - out;
    switch (h.style) {
      case 'roots': {                                   // cracks glow, then thorned roots burst up
        if (warn) { ctx.fillStyle = `rgba(150,230,90,${.25 + k * .5})`; ctx.fillRect(sx - h.w / 2, h.floor - 3, h.w, 3); if (Math.random() < .3) addPart(h.x + (Math.random() - .5) * h.w, h.floor, '#6a5a2a', 1, 1.5); break; }
        for (let i = -1; i <= 1; i++) {
          const hh = h.h * k * (i ? .7 : 1), bx = sx + i * 8;
          ctx.fillStyle = '#3a2a14'; ctx.beginPath(); ctx.moveTo(bx - 6, h.floor); ctx.quadraticCurveTo(bx + i * 6, h.floor - hh * .6, bx + i * 3, h.floor - hh); ctx.lineTo(bx + 6, h.floor); ctx.fill();
          ctx.fillStyle = '#8acc4a'; for (let j = .3; j < 1; j += .25) ctx.fillRect(bx + i * 3 + (j * 10 % 2 ? 3 : -5), h.floor - hh * j, 3, 2);
        }
        break;
      }
      case 'bones': {                                   // a shadow grows where a bone will land
        const r = h.w / 2;
        ctx.fillStyle = `rgba(0,0,0,${.2 + k * .35})`; ctx.beginPath(); ctx.ellipse(sx, h.floor, r * (.4 + k * .6), 4, 0, 0, Math.PI * 2); ctx.fill();
        const by = warn ? lerp(h.floor - 420, h.floor - 20, ease(Math.max(0, (k - .45) / .55))) : h.floor - 10;
        if (!warn || k > .45) { ctx.save(); ctx.translate(sx, by); ctx.rotate(h.x * .1 + (warn ? k * 6 : 0)); ctx.fillStyle = '#e8dcc0';
          ctx.fillRect(-14, -3, 28, 6); ctx.beginPath(); ctx.arc(-14, -3, 4, 0, 7); ctx.arc(-14, 3, 4, 0, 7); ctx.arc(14, -3, 4, 0, 7); ctx.arc(14, 3, 4, 0, 7); ctx.fill(); ctx.restore(); }
        break;
      }
      case 'poison': {                                  // bubbling green puddle
        const r = h.w / 2;
        ctx.fillStyle = `rgba(90,150,40,${warn ? .3 * k : .7})`; ctx.beginPath(); ctx.ellipse(sx, h.floor - 2, r, 5, 0, 0, Math.PI * 2); ctx.fill();
        if (!warn) for (let i = 0; i < 3; i++) { const ph = (now * .002 + i * .33 + h.x) % 1; ctx.fillStyle = `rgba(170,230,90,${1 - ph})`; ctx.beginPath(); ctx.arc(sx - r * .6 + i * r * .6, h.floor - 4 - ph * 14, 2.5, 0, 7); ctx.fill(); }
        break;
      }
      case 'tentacle': case 'tendril': {                // a glowing crack, then a tentacle lashes up out of it
        const c1 = h.style === 'tentacle' ? '#2a0a3a' : '#2a3a14', c2 = h.style === 'tentacle' ? '#b05aff' : '#9acc4a';
        if (warn) { glow(sx, h.floor, c2, 16 + k * 12, .3 + k * .4); break; }
        const hh = h.h * ease(k), sway = Math.sin(now * .01 + h.x) * 10;
        ctx.strokeStyle = c1; ctx.lineCap = 'round'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(sx, h.floor); ctx.quadraticCurveTo(sx - sway, h.floor - hh * .5, sx + sway * .6, h.floor - hh); ctx.stroke();
        ctx.strokeStyle = c2; ctx.lineWidth = 3; ctx.stroke();
        for (let j = .2; j < 1; j += .2) { ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(sx + Math.sin(j * 9) * 4, h.floor - hh * j, 2, 0, 7); ctx.fill(); }
        break;
      }
      case 'pillar': {                                  // a thin outline of light, then a blinding column
        const top = cam.y - 20, bot = h.floor;
        if (warn) { ctx.strokeStyle = `rgba(255,230,150,${.25 + k * .5})`; ctx.lineWidth = 1; ctx.strokeRect(sx - h.w / 2, top, h.w, bot - top); ctx.fillStyle = `rgba(255,230,150,${k * .12})`; ctx.fillRect(sx - h.w / 2, top, h.w, bot - top); break; }
        const g = ctx.createLinearGradient(sx - h.w / 2, 0, sx + h.w / 2, 0); g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(.5, 'rgba(255,250,220,.95)'); g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.fillRect(sx - h.w / 2 - 6, top, h.w + 12, bot - top); glow(sx, bot, '#ffe8a0', 30, .6);
        break;
      }
      case 'icicle': {                                  // an icicle shivers at the ceiling, then spears down
        const y0 = h.ceil, fall = warn ? 0 : ease(k);
        const iy = y0 + (h.floor - 26 - y0) * fall, shiver = warn ? Math.sin(h.t * .25) * 1.5 * k : 0;
        ctx.fillStyle = '#d8f0ff'; ctx.beginPath(); ctx.moveTo(sx - 7 + shiver, iy); ctx.lineTo(sx + shiver, iy + 28); ctx.lineTo(sx + 7 + shiver, iy); ctx.fill();
        if (warn) { ctx.fillStyle = `rgba(190,230,255,${k * .35})`; ctx.fillRect(sx - 1, iy + 28, 2, h.floor - iy - 28); }
        break;
      }
      case 'steam': {                                   // a vent hisses, then blasts a jet of steam
        ctx.fillStyle = '#6a4a1e'; ctx.fillRect(sx - 12, h.floor - 4, 24, 4);
        if (warn) { if (Math.random() < .4) addPart(h.x + (Math.random() - .5) * 10, h.floor - 4, '#e8e0d0', 1, 1.2); break; }
        const g = ctx.createLinearGradient(0, h.floor, 0, h.floor - h.h); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 10, h.floor); ctx.lineTo(sx - h.w / 2 - 6, h.floor - h.h); ctx.lineTo(sx + h.w / 2 + 6, h.floor - h.h); ctx.lineTo(sx + 10, h.floor); ctx.fill();
        break;
      }
      case 'nova': {                                    // a ring of frost marks the blast, then bursts
        const r = h.w / 2;
        ctx.strokeStyle = `rgba(190,235,255,${warn ? .3 + k * .5 : .9})`; ctx.lineWidth = warn ? 1.5 : 6;
        ctx.beginPath(); ctx.ellipse(sx, h.top + h.h / 2, warn ? r : r * (1 + k * .15), (warn ? r : r * (1 + k * .15)) * .55, 0, 0, Math.PI * 2); ctx.stroke();
        if (!warn) { ctx.fillStyle = 'rgba(200,240,255,.25)'; ctx.fill(); }
        break;
      }
      case 'fire': {                                    // a patch of lantern oil burning on the ground
        const r = h.w / 2;
        if (warn) { ctx.fillStyle = `rgba(255,140,40,${k * .3})`; ctx.beginPath(); ctx.ellipse(sx, h.floor - 1, r, 3, 0, 0, Math.PI * 2); ctx.fill(); break; }
        glow(sx, h.floor - 8, '#ff7a1a', r * .7, .45);
        for (let i = 0; i < 5; i++) { const fx = sx - r + (i + .5) * r * 2 / 5, fh = 10 + Math.sin(now * .02 + i * 1.7 + h.x) * 5;
          ctx.fillStyle = i % 2 ? '#ffb040' : '#ff6a1a'; ctx.beginPath(); ctx.moveTo(fx - 5, h.floor); ctx.quadraticCurveTo(fx, h.floor - fh * 1.6, fx + 5, h.floor); ctx.fill(); }
        break;
      }
      case 'beam': {                                    // a hair-thin line, then a solid beam of frost
        const x0 = worldToScreen(h.x - h.w / 2);
        if (warn) { ctx.fillStyle = `rgba(190,235,255,${.2 + k * .6})`; ctx.fillRect(x0, h.top + h.h / 2 - .5, h.w, 1); break; }
        const g = ctx.createLinearGradient(0, h.top, 0, h.top + h.h); g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(.5, 'rgba(240,250,255,.95)'); g.addColorStop(1, 'rgba(160,220,255,0)');
        ctx.fillStyle = g; ctx.fillRect(x0, h.top - 4, h.w, h.h + 8);
        break;
      }
    }
    ctx.restore();
  }
}

// ── helpers ──────────────────────────────────────
function hoverTo(e, tx, ty, acc = .25, max = 3) {
  e.vx += Math.sign(tx - e.wx) * Math.min(acc, Math.abs(tx - e.wx) * .01); e.vy += Math.sign(ty - e.y) * Math.min(acc, Math.abs(ty - e.y) * .01);
  e.vx = Math.max(-max, Math.min(max, e.vx)); e.vy = Math.max(-max, Math.min(max, e.vy));
}
const pick = (e, list) => { const w = list.reduce((s, [, n]) => s + n, 0); let r = Math.random() * w; for (const [a, n] of list) if ((r -= n) <= 0) return a; return list[0][0]; };
const minions = () => game.enemies.filter(m => m.minion && !m.dead).length;
function summon(type, x, y) { const m = new Enemy({ ...type, hp: Math.round(type.hp * .6) }, x, y, { minion: true }); m.alertT = 30; m.cool = 700; game.enemies.push(m); return m; }
// custom projectile drawings
const thornShot = (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(Math.atan2(o.vy, o.vx)); ctx.fillStyle = '#6a8a2a'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-8, -3); ctx.lineTo(-8, 3); ctx.fill(); ctx.fillStyle = '#c8e070'; ctx.fillRect(-2, -1, 10, 2); ctx.restore(); };
const globShot = (o, sx) => { glow(sx, o.y, '#9acc4a', 12, .6); ctx.fillStyle = '#5a8a2a'; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, 7); ctx.fill(); ctx.fillStyle = '#c8f080'; ctx.beginPath(); ctx.arc(sx - 2, o.y - 2, 2, 0, 7); ctx.fill(); };
const sawShot = (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(o.rot || 0); ctx.fillStyle = '#c8a050';
  for (let i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); ctx.fillRect(-2, -o.r - 3, 4, 5); }
  ctx.beginPath(); ctx.arc(0, 0, o.r, 0, 7); ctx.fill(); ctx.fillStyle = '#5a3a14'; ctx.beginPath(); ctx.arc(0, 0, o.r * .35, 0, 7); ctx.fill(); ctx.restore(); };
const featherShot = (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(Math.atan2(o.vy, o.vx)); glow(0, 0, '#ffe6a0', 10, .5); ctx.fillStyle = '#fff4d0';
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.quadraticCurveTo(0, -5, -12, 0); ctx.quadraticCurveTo(0, 5, 12, 0); ctx.fill(); ctx.strokeStyle = '#c8a040'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-12, 0); ctx.stroke(); ctx.restore(); };
const soulShot = (o, sx) => { glow(sx, o.y, '#b05aff', 12, .8); ctx.fillStyle = '#e8d0ff'; ctx.beginPath(); ctx.arc(sx, o.y, o.r * .6, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(176,90,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, o.y); ctx.lineTo(sx - o.vx * 4, o.y - o.vy * 4); ctx.stroke(); };

// ═════════════════════════════════════════════════
// THE ROAD WARDEN — Forgotten Road (miniboss). An iron-masked executioner who has held the Watchtower roof for years.
//   Executioner's chop: a huge overhead axe blow (its blade can lock with yours — clash!).
//   Lantern toss: hurls his lantern in an arc; the oil burns on the ground for a few seconds.
//   Shoulder charge: lowers his head and rushes you (jump over or dash through).
//   Phase 2: a whirling axe spin that walks toward you.
// ═════════════════════════════════════════════════
const roadwarden = {
  hp: 560, xp: 60, w: 34, h: 54, speed: .9, isBoss: true, armor: true, rest: 1000, soul: SOULS[3], label: 'Road Warden',
  blade: { px: 8, py: -16, arm: 12, len: 44, r0: 26, rest: 1.25, raise: -2.6, follow: 1.55 },
  attacks: {
    chop: { swing: true, heavy: true, windup: 760, active: 180, recover: 720, dmg: 20, pose: 'chop',
      box: e => e.strikeBox(74, 56, -10), onStart: e => { e.vx = e.dir * 3; },
      onEnd: e => { shake.t = Math.max(shake.t, 6); addPart(e.wx + e.dir * 50, e.y + e.h / 2, '#8a7a6a', 10, 4); } },
    lantern: { windup: 600, active: 300, recover: 700, dmg: 0, pose: 'throw',
      onStart: e => { const dx = player.x - e.wx, t = 46;
        shoot(e, 0, 0, { wx: e.wx + e.dir * 10, y: e.y - 20, vx: dx / t, vy: -(.22 * t) / 2 - 1, grav: .22, r: 6, dmg: 12, col: '#ffaa33', life: 300,
          onLand: o => groundHazard(o.wx, 'fire', 18, { fromY: o.y - 20, warn: 60, active: 2600, tick: 500, dmg: 7, w: 70 }) }); } },
    charge: { heavy: true, windup: 600, active: 650, recover: 850, dmg: 18, pose: 'charge',
      move: e => { e.vx = e.dir * 7.5; if (e.animT % 3 === 0) addPart(e.wx - e.dir * 12, e.y + e.h / 2, '#6a5a4a', 2, 2); },
      box: e => ({ x: e.wx + e.dir * 10, y: e.y, w: 36, h: 52 }) },
    whirl: { heavy: true, windup: 650, active: 1300, recover: 900, dmg: 16, pose: 'whirl',
      move: e => { e.vx = e.dir * 2.2; if (e.hitDone && (e.whirlT = (e.whirlT || 0) + 16) > 420) { e.hitDone = false; e.whirlT = 0; } if (e.animT % 2 === 0) addPart(e.wx + Math.cos(e.animT * .5) * 40, e.y - 6, '#c8c8d0', 1, 2); },
      box: e => ({ x: e.wx, y: e.y - 4, w: 96, h: 40 }) },
  },
  ai(e) {
    const { dist, dy } = e.toPlayer(); e.face(); const A = roadwarden.attacks;
    if (e.cool <= 0) e.begin(dist < 80 ? (e.phase2 && Math.random() < .35 ? A.whirl : A.chop) : dist > 150 && Math.abs(dy) < 30 ? pick(e, [[A.charge, 2], [A.lantern, 2]]) : e.phase2 ? pick(e, [[A.whirl, 1], [A.lantern, 1]]) : A.lantern);
    else if (dist > 70) e.walk(e.type.speed * (e.phase2 ? 1.3 : 1));
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state;
    if (pose === 'charge' && st === 'active') ctx.rotate(.2);
    ctx.lineCap = 'round'; ctx.lineWidth = 6; legs(ctx, e, '#2a2018', 16, 12);
    ctx.fillStyle = '#3a2a1e'; ctx.fillRect(-14, -16, 28, 30);                                            // leather jerkin
    ctx.fillStyle = '#5a1a1a'; ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(10, -14); ctx.lineTo(8, 16); ctx.lineTo(0, 22); ctx.lineTo(-8, 16); ctx.fill();   // tattered tabard
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(-14, 4, 28, 4);                                                // belt
    ctx.fillStyle = '#4a4a52'; ctx.beginPath(); ctx.ellipse(-12, -14, 8, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(12, -14, 8, 6, 0, 0, Math.PI * 2); ctx.fill();   // pauldrons
    ctx.fillStyle = '#5a5a64'; ctx.fillRect(-8, -34, 18, 18); ctx.fillStyle = '#3a3a42'; ctx.fillRect(-8, -34, 18, 4);   // iron mask
    ctx.fillStyle = '#0a0a0e'; ctx.fillRect(0, -28, 9, 3); ctx.fillRect(2, -22, 2, 4); ctx.fillRect(6, -22, 2, 4);
    const eye = e.phase2 ? '#ff5533' : '#ffaa44'; glow(5, -27, eye, 4, .8);
    if (pose !== 'throw' || st === 'windup') { glow(-12, 10, '#ffaa33', 8, .6); ctx.fillStyle = '#2a2018'; ctx.fillRect(-16, 6, 7, 9); ctx.fillStyle = '#ffcc66'; ctx.fillRect(-14, 8, 3, 5); }   // lantern on the hip
    let ang = swingAngle(e, 1.25, -2.6, 1.55);                                                            // great axe
    if (pose === 'whirl' && st === 'active') ang = e.animT * .55;
    else if (pose === 'charge') ang = .5; else if (pose === 'throw') ang = st === 'windup' ? 1.8 : 1.2;
    const hx = 8 + Math.cos(ang) * 12, hy = -16 + Math.sin(ang) * 12;
    ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(8, -16); ctx.lineTo(hx, hy); ctx.stroke();
    const tx = hx + Math.cos(ang) * 44, ty = hy + Math.sin(ang) * 44;
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 8, hy - Math.sin(ang) * 8); ctx.lineTo(tx, ty); ctx.stroke();
    const nx = -Math.sin(ang), ny = Math.cos(ang), bx = tx - Math.cos(ang) * 6, by = ty - Math.sin(ang) * 6;   // the axe head
    const head = () => { ctx.moveTo(bx - nx * 2, by - ny * 2); ctx.quadraticCurveTo(bx - nx * 18 + Math.cos(ang) * 8, by - ny * 18 + Math.sin(ang) * 8, bx - nx * 16 - Math.cos(ang) * 14, by - ny * 16 - Math.sin(ang) * 14); ctx.lineTo(bx - Math.cos(ang) * 10, by - Math.sin(ang) * 10); ctx.closePath(); };
    ctx.fillStyle = st === 'active' && (pose === 'chop' || pose === 'whirl') ? '#ffffff' : '#a8a8b4'; ctx.beginPath(); head(); ctx.fill();
    ctx.strokeStyle = '#5a5a64'; ctx.lineWidth = 1; ctx.stroke();
  },
};

// ═════════════════════════════════════════════════
// THE HOLLOW STAG — Darkwood (miniboss). A great stag of bark and moss with glowing antlers.
//   Ram: paws the ground, lowers its antlers and charges (jump over it, or dash through).
//   Rear and stomp: rises on its hind legs and crashes down — a shockwave runs along the ground.
//   Antler toss: if you're above it, it flings its head up to catch you in the air.
//   Phase 2: charges, wheels around and charges straight back.
// ═════════════════════════════════════════════════
const hollowstag = {
  hp: 650, xp: 70, w: 74, h: 58, speed: 1.1, isBoss: true, armor: true, rest: 900, soul: SOULS[2], label: 'Hollow Stag',
  attacks: {
    ram: { heavy: true, windup: 650, active: 900, recover: 850, dmg: 20, pose: 'ram',
      windupMove: e => { e.vx = 0; if (e.animT % 5 === 0) addPart(e.wx - e.dir * 20, e.y + e.h / 2, '#5a4a2a', 2, 2); },
      move: e => { e.vx = e.dir * 9; if (e.animT % 2 === 0) addPart(e.wx - e.dir * 30, e.y + e.h / 2, '#6a5a3a', 2, 2);
        if (e.stuck === e.wx) { e.state = 'recover'; e.stateT = 0; shake.t = Math.max(shake.t, 8); } e.stuck = e.wx; },
      box: e => ({ x: e.wx + e.dir * 26 * e.size, y: e.y - 6, w: 60 * e.size, h: 54 * e.size }),
      onEnd: e => { if (e.phase2 && !e.doubled) { e.doubled = true; e.dir = -e.dir; e.cool = 0; e.again = true; } else e.doubled = false; } },
    stomp: { heavy: true, windup: 750, active: 150, recover: 800, dmg: 0, pose: 'rear',
      onStart: e => { shockwave(e, 190, 18, '#9aff6a'); addPart(e.wx + e.dir * 20, e.y + e.h / 2, '#5a4a2a', 14, 5); } },
    toss: { heavy: true, windup: 420, active: 220, recover: 650, dmg: 18, pose: 'toss',
      box: e => ({ x: e.wx + e.dir * 24, y: e.y - e.h * .9, w: 80, h: 70 }) },
  },
  ai(e) {
    const { dist, dy } = e.toPlayer(); const A = hollowstag.attacks;
    if (e.again) { e.again = false; e.begin(A.ram); e.dir = Math.sign(player.x - e.wx) || e.dir; return; }   // phase 2: wheels around and charges back
    e.face();
    if (e.cool <= 0) e.begin(dy < -40 && dist < 90 ? A.toss : dist < 110 ? pick(e, [[A.stomp, 2], [A.toss, 1]]) : pick(e, [[A.ram, 3], [A.stomp, 1]]));
    else if (dist > 140) e.walk(e.type.speed); else if (dist < 70) e.vx = -e.dir * .8;
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, run = pose === 'ram' && st === 'active', moving = Math.abs(e.vx) > .3;
    let tilt = 0; if (pose === 'rear' && st === 'windup') tilt = -.55 * ease(e.prog); else if (pose === 'rear' && st === 'active') tilt = .1;
    ctx.rotate(tilt);
    const ph = e.animT * (run ? .45 : .2);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#2a2014'; ctx.lineWidth = 5;
    for (const [x, o] of [[-22, 0], [-14, Math.PI], [16, Math.PI / 2], [24, Math.PI * 1.5]]) {          // four legs
      const sw = moving || run ? Math.sin(ph + o) * 7 : 0, bend = pose === 'rear' && st !== 'recover' && x > 0 ? -10 : 0;
      ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x + sw * .5, 16 + bend); ctx.lineTo(x + sw, 29 + bend); ctx.stroke();
    }
    ctx.fillStyle = '#3a2e1c'; ctx.beginPath(); ctx.ellipse(0, 0, 32, 15, 0, 0, Math.PI * 2); ctx.fill();          // body of bark
    ctx.fillStyle = '#4a6a2a'; ctx.beginPath(); ctx.ellipse(-6, -10, 22, 6, 0, Math.PI, 0); ctx.fill();          // moss on its back
    ctx.strokeStyle = '#2a2014'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-24 + i * 14, -6); ctx.lineTo(-20 + i * 14, 8); ctx.stroke(); }
    const low = pose === 'ram' ? (st === 'windup' ? e.prog : st === 'active' ? 1 : 1 - e.prog) : 0, up = pose === 'toss' && st !== 'recover' ? (st === 'windup' ? e.prog * .4 : 1) : 0;
    const nx = 26, ny = -8, hx = nx + 14 + low * 6, hy = ny - 18 + low * 22 - up * 6;
    ctx.strokeStyle = '#3a2e1c'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(nx - 4, ny + 2); ctx.lineTo(hx - 4, hy + 4); ctx.stroke();   // neck
    ctx.fillStyle = '#3a2e1c'; ctx.beginPath(); ctx.ellipse(hx + 4, hy, 11, 7, .3 + low * .6 - up, 0, Math.PI * 2); ctx.fill();   // head
    const eye = e.phase2 ? '#ffdd44' : '#9aff6a'; glow(hx + 6, hy - 2, eye, 5, .9); ctx.fillStyle = eye; ctx.fillRect(hx + 4, hy - 3, 3, 2);
    ctx.save(); ctx.translate(hx, hy - 4); ctx.rotate(-.2 + low * 1.1 - up * .9);                          // antlers
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 2.5;
    for (const s of [1, .7]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8 * s, -22 * s); ctx.lineTo(-18 * s, -34 * s); ctx.moveTo(-6 * s, -16 * s); ctx.lineTo(4 * s, -30 * s); ctx.moveTo(-12 * s, -27 * s); ctx.lineTo(-26 * s, -26 * s); ctx.stroke(); }
    for (const [x, y] of [[-18, -34], [4, -30], [-26, -26]]) glow(x, y, '#9aff6a', 5, .6);
    ctx.restore();
    ctx.fillStyle = '#4a6a2a'; ctx.beginPath(); ctx.moveTo(-32, -2); ctx.lineTo(-40, -8 + Math.sin(e.animT * .2) * 2); ctx.lineTo(-34, 4); ctx.fill();   // tail
  },
};

// ═════════════════════════════════════════════════
// THE GRAVE KEEPER — Catacombs (miniboss). A hunched gravedigger in a wide hat who tends the dead with his shovel.
//   Shovel swing: a wide two-handed swing (its blade can lock with yours — clash!).
//   Clod toss: scoops and flings three clods of grave dirt in arcs.
//   Burrow: digs down and tunnels after you — a mound of earth follows you, then stops and he bursts out (move off the mound!).
//   Phase 2: skeletons climb out of the graves he digs.
// ═════════════════════════════════════════════════
const clodShot = (o, sx) => { ctx.fillStyle = '#4a3a24'; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, 7); ctx.fill(); ctx.fillStyle = '#6a5a3a'; ctx.fillRect(sx - 3, o.y - 3, 3, 3); };
const gravekeeper = {
  hp: 800, xp: 80, w: 32, h: 52, speed: .8, isBoss: true, armor: true, rest: 900, soul: SOULS[1], label: 'Grave Keeper',
  blade: { px: 8, py: -8, arm: 10, len: 42, r0: 8, rest: 1.1, raise: -2.5, follow: 1.45 },
  attacks: {
    swing: { swing: true, heavy: true, windup: 620, active: 190, recover: 650, dmg: 18, pose: 'swing',
      box: e => e.strikeBox(70, 50, -6), onStart: e => { e.vx = e.dir * 2.5; } },
    clods: { windup: 550, active: 300, recover: 650, dmg: 0, pose: 'scoop',
      onStart: e => { for (const off of [-70, 0, 70]) { const dx = player.x + off - e.wx, t = 44;
        shoot(e, 0, 0, { wx: e.wx + e.dir * 12, y: e.y - 10, vx: dx / t, vy: -(.22 * t) / 2 - .5, grav: .22, r: 6, dmg: 11, col: '#6a5a3a', draw: clodShot, life: 240,
          onLand: o => addPart(o.wx, o.y, '#5a4a2a', 6, 3) }); } } },
    burrow: { heavy: true, windup: 520, active: 1200, recover: 700, dmg: 0, pose: 'dig',
      onStart: e => { e.hidden = true; addPart(e.wx, e.y + e.h / 2, '#5a4a2a', 14, 4); },
      move: (e, p) => { e.vx = 0; if (p < .62) e.wx = lerp(e.wx, player.x, .09); e.mound = p;
        if (e.animT % 3 === 0) addPart(e.wx + (Math.random() - .5) * 20, e.y + e.h / 2, '#5a4a2a', 1, p < .62 ? 1.5 : 3); },
      onEnd: e => { e.hidden = false; e.mound = 0; e.face(); shake.t = Math.max(shake.t, 8);
        addPart(e.wx, e.y + e.h / 2, '#5a4a2a', 22, 6); shockwave(e, 64, 20, '#8a7a5a');
        if (e.phase2 && minions() < 2) for (const s of [-1, 1]) summon(ET.skeleton, e.wx + s * 70, e.y + e.h / 2 - ET.skeleton.h / 2).rise = 450; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = gravekeeper.attacks;
    if (e.cool <= 0) e.begin(dist < 80 ? pick(e, [[A.swing, 3], [A.burrow, 1]]) : pick(e, [[A.clods, 3], [A.burrow, 2]]));
    else if (dist > 90) e.walk(e.type.speed * (e.phase2 ? 1.3 : 1));
  },
  draw(ctx, e) {
    const base = e.h / 2, pose = e.atk && e.atk.pose, st = e.state;
    if (e.hidden) {                                                       // only the travelling mound of earth shows
      const settle = (e.mound || 0) > .62, sh = settle ? Math.sin(e.animT * 1.3) * 1.5 : 0;
      ctx.fillStyle = '#4a3a24'; ctx.beginPath(); ctx.ellipse(sh, base, 26, settle ? 11 : 7, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#6a5a3a'; ctx.fillRect(-8 + sh, base - 6, 4, 3); ctx.fillRect(6 + sh, base - 8, 3, 3);
      return;
    }
    const dig = pose === 'dig' ? (st === 'windup' ? e.prog : 0) : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(-60, -80, 120, base + 80); ctx.clip(); ctx.translate(0, dig * e.h);
    ctx.lineCap = 'round'; ctx.lineWidth = 4; legs(ctx, e, '#1a1610', 13, 13);
    ctx.fillStyle = '#2a2418'; ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(10, -16); ctx.lineTo(13, 16); ctx.lineTo(-14, 16); ctx.closePath(); ctx.fill();   // long coat
    ctx.fillStyle = '#3a3222'; ctx.fillRect(-10, -14, 4, 28);
    ctx.fillStyle = '#8a8070'; ctx.beginPath(); ctx.arc(4, -22, 8, 0, Math.PI * 2); ctx.fill();               // gaunt face
    ctx.fillStyle = '#1a1610'; ctx.beginPath(); ctx.ellipse(2, -29, 17, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-6, -40, 16, 11);   // wide hat
    const eye = e.phase2 ? '#ff6a3a' : '#c8e8ff'; glow(7, -23, eye, 4, .9); ctx.fillStyle = eye; ctx.fillRect(5, -24, 3, 2); ctx.fillRect(0, -24, 2, 2);
    let ang = swingAngle(e, 1.1, -2.5, 1.45);                                                            // shovel
    if (pose === 'scoop') ang = st === 'windup' ? lerp(1.1, 2.4, e.prog) : st === 'active' ? lerp(2.4, -.8, ease(e.prog)) : -.8;
    else if (pose === 'dig') ang = 1.5;
    const hx = 8 + Math.cos(ang) * 10, hy = -8 + Math.sin(ang) * 10, tx = hx + Math.cos(ang) * 40, ty = hy + Math.sin(ang) * 40;
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 8, hy - Math.sin(ang) * 8); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang); ctx.fillStyle = st === 'active' && pose === 'swing' ? '#ffffff' : '#8a8a92';
    ctx.beginPath(); ctx.moveTo(-2, -7); ctx.lineTo(14, -6); ctx.quadraticCurveTo(20, 0, 14, 6); ctx.lineTo(-2, 7); ctx.closePath(); ctx.fill(); ctx.restore();   // spade
    ctx.restore();
  },
};

// ═════════════════════════════════════════════════
// THE TOAD KING — Cursed Swamp (miniboss). A bloated, warty toad wearing a rusted crown.
//   Tongue lash: puffs its cheeks, then shoots its tongue across the water — if it catches you, it reels you in.
//   Belly flop: leaps high and lands on you; the splash runs along the ground.
//   Poison spit: lobs bubbles that burst into rotting puddles.
//   Phase 2: a second flop straight after the first.
// ═════════════════════════════════════════════════
const toadking = {
  hp: 900, xp: 85, w: 70, h: 50, speed: .5, isBoss: true, armor: true, rest: 900, soul: SOULS[7], label: 'Toad King',
  attacks: {
    tongue: { heavy: true, windup: 520, active: 380, recover: 650, dmg: 14, pose: 'tongue',
      box: e => { const len = 280 * Math.min(1, e.prog * 2.2); return { x: e.wx + e.dir * (30 + len / 2), y: e.y - 2, w: len, h: 16 }; },
      move: e => { e.vx = 0; if (e.hitDone && !e.reeled) { e.reeled = true; player.vx = -e.dir * 9; player.vy = -3; } },
      onStart: e => { e.reeled = false; } },
    flop: { heavy: true, windup: 560, active: 2000, recover: 800, dmg: 22, untilLand: true, pose: 'flop',
      onStart: e => { const dx = player.x - e.wx; e.vy = -13; e.vx = Math.max(-9, Math.min(9, dx / 24)); },
      box: e => (e.vy > 0 ? { x: e.wx, y: e.y, w: 70, h: 50 } : null),
      onLand: e => { if (e.state !== 'active') return; shockwave(e, 160, 16, '#9acc4a'); addPart(e.wx, e.y + e.h / 2, '#5a7a2a', 18, 5); e.state = 'recover'; e.stateT = 0;
        if (e.phase2 && !e.twice) { e.twice = true; e.again = true; } else e.twice = false; } },
    spit: { windup: 600, active: 250, recover: 650, dmg: 0, pose: 'tongue',
      onStart: e => { for (const off of [-80, 0, 80]) { const dx = player.x + off - e.wx, t = 50;
        shoot(e, 0, 0, { wx: e.wx + e.dir * 30, y: e.y - 8, vx: dx / t, vy: -(.2 * t) / 2 - .5, grav: .2, r: 7, dmg: 11, col: '#9acc4a', draw: globShot, life: 300,
          onLand: o => groundHazard(o.wx, 'poison', 16, { fromY: o.y - 20, warn: 80, active: 2200, tick: 600, dmg: 6, w: 60 }) }); } } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); const A = toadking.attacks;
    if (e.again && e.onGround) { e.again = false; e.face(); e.begin(A.flop); return; }
    e.face();
    if (e.cool <= 0 && e.onGround) e.begin(dist < 300 && dist > 60 ? pick(e, [[A.tongue, 3], [A.flop, 2], [A.spit, 1]]) : pick(e, [[A.flop, 2], [A.spit, 2]]));
    else if (dist > 320) e.walk(e.type.speed);
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, air = !e.onGround, puff = pose === 'tongue' && st === 'windup' ? e.prog : 0;
    const squash = air ? -.15 : st === 'recover' && pose === 'flop' ? .2 * (1 - e.prog) : Math.sin(e.animT * .08) * .03;
    ctx.save(); ctx.scale(1 - squash * .5, 1 + squash);
    ctx.fillStyle = '#3a4a1e'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 26, 18, 14, 8, 0, 0, Math.PI * 2); ctx.fill(); }   // haunches
    ctx.fillStyle = '#4a5a24'; ctx.beginPath(); ctx.ellipse(0, 4, 36, 22, 0, 0, Math.PI * 2); ctx.fill();                         // body
    ctx.fillStyle = '#c8c070'; ctx.beginPath(); ctx.ellipse(10, 12 + puff * 2, 22 + puff * 8, 12 + puff * 8, 0, 0, Math.PI); ctx.fill();   // pale belly / throat sac
    ctx.fillStyle = '#3a4a1e'; for (const [x, y, r] of [[-20, -6, 3], [-8, -14, 2.5], [6, -12, 2], [-26, 6, 2.5], [18, -6, 2]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }   // warts
    ctx.fillStyle = '#4a5a24'; ctx.beginPath(); ctx.arc(20, -16, 9, 0, 7); ctx.arc(6, -18, 8, 0, 7); ctx.fill();                  // eye bumps
    const eye = e.phase2 ? '#ff7a2a' : '#ffe040'; ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(22, -17, 4, 0, 7); ctx.arc(8, -19, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1a0a'; ctx.fillRect(21, -20, 2, 6); ctx.fillRect(7, -22, 2, 6);
    ctx.fillStyle = '#a88a3a'; ctx.fillRect(4, -30, 22, 5); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(5 + i * 6, -30); ctx.lineTo(7 + i * 6, -37); ctx.lineTo(9 + i * 6, -30); ctx.fill(); }   // rusted crown
    ctx.strokeStyle = '#2a2a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(22, 0); ctx.quadraticCurveTo(32, 2, 36, -2); ctx.stroke();   // mouth line
    ctx.restore();
    if (pose === 'tongue' && st === 'active' && e.atk.box) {                                   // the tongue
      const len = 280 * Math.min(1, e.prog * 2.2) / e.size;
      ctx.strokeStyle = '#c85a6a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(34, -2); ctx.lineTo(34 + len, -2); ctx.stroke();
      ctx.fillStyle = '#e87a8a'; ctx.beginPath(); ctx.arc(34 + len, -2, 7, 0, 7); ctx.fill();
    }
  },
};

// ═════════════════════════════════════════════════
// THE ARTIFICER — Clockwork Tower (miniboss). The tower's mad tinkerer: goggles, a leather apron and an enormous wrench.
//   Wrench smash: a heavy overhead swing (its blade can lock with yours — clash!).
//   Turret: sets down a little brass turret that keeps firing bolts until you break it (up to two).
//   Arc trap: plants a coil — a crackling line along the floor, then a jolt (jump it).
//   Phase 2: lobs fizzing bombs that burst where they land.
// ═════════════════════════════════════════════════
const bombShot = (o, sx) => { glow(sx, o.y, '#ffaa33', 10, .5 + Math.sin(Date.now() * .03) * .3); ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, 7); ctx.fill(); ctx.fillStyle = '#ffcc66'; ctx.fillRect(sx - 1, o.y - o.r - 4, 2, 4); };
const turret = {
  hp: 60, xp: 4, w: 24, h: 26, speed: 0, armor: true, rest: 2200, label: 'Turret', soul: SOULS[5],
  attacks: { bolt: { windup: 550, active: 60, recover: 400, dmg: 0, track: true,
    onStart: e => shoot(e, Math.atan2(player.y - 8 - e.y, player.x - e.wx), 4.4, { dmg: 11, r: 4, col: '#ffcc66' }) } },
  ai(e) { e.face(); e.vx = 0; if (e.cool <= 0 && Math.abs(player.x - e.wx) < 520) e.begin(turret.attacks.bolt); },
  draw(ctx, e) {
    ctx.strokeStyle = '#6a4a1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-9, 13); ctx.moveTo(0, 2); ctx.lineTo(9, 13); ctx.moveTo(0, 2); ctx.lineTo(0, 13); ctx.stroke();
    ctx.fillStyle = '#a8783a'; ctx.beginPath(); ctx.arc(0, -2, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3a14'; ctx.fillRect(4, -5, 12, 5); const lit = e.state === 'windup'; glow(4, -3, lit ? '#ffcc66' : '#ff7a2a', 5, lit ? .9 : .5);
  },
};
const artificer = {
  hp: 1000, xp: 95, w: 32, h: 50, speed: 1, isBoss: true, armor: true, rest: 850, soul: SOULS[5], label: 'Artificer',
  blade: { px: 8, py: -10, arm: 10, len: 36, r0: 20, rest: 1.2, raise: -2.6, follow: 1.5 },
  attacks: {
    smash: { swing: true, heavy: true, windup: 650, active: 180, recover: 700, dmg: 20, pose: 'smash',
      box: e => e.strikeBox(70, 50, -6), onEnd: e => { shake.t = Math.max(shake.t, 6); addPart(e.wx + e.dir * 44, e.y + e.h / 2, '#c8a050', 10, 4); } },
    turret: { windup: 600, active: 200, recover: 500, dmg: 0, pose: 'kneel',
      onStart: e => { const t = new Enemy(turret, e.wx + e.dir * 40, e.y + e.h / 2 - 15, { minion: true, lvl: 12 }); t.rise = 0; t.alertT = 30; t.cool = 600; game.enemies.push(t); addPart(t.wx, t.y, '#c8a050', 10, 3); } },
    arc: { heavy: true, windup: 500, active: 200, recover: 650, dmg: 0, pose: 'kneel',
      onStart: e => { const y = surfaceAt(player.x, player.y); hazard({ x: player.x, top: y - 14, w: 360, h: 14, floor: y - 7, style: 'beam', warn: 800, active: 350, dmg: 17 }); } },
    bombs: { windup: 550, active: 300, recover: 600, dmg: 0, pose: 'throw',
      onStart: e => { for (const off of [-60, 40, 140]) { const dx = player.x + off * e.dir - e.wx, t = 48;
        shoot(e, 0, 0, { wx: e.wx, y: e.y - 20, vx: dx / t, vy: -(.22 * t) / 2 - .5, grav: .22, r: 6, dmg: 12, col: '#ffaa33', draw: bombShot, life: 300,
          onLand: o => hazard({ x: o.wx, top: o.y - 60, w: 110, h: 70, style: 'nova', warn: 350, active: 180, dmg: 16 }) }); } } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = artificer.attacks;
    const turrets = game.enemies.filter(m => m.type === turret && !m.dead).length;
    if (e.cool <= 0) e.begin(dist < 80 ? A.smash : pick(e, [[A.turret, turrets < (e.phase2 ? 2 : 1) ? 3 : 0], [A.arc, 3], [A.bombs, e.phase2 ? 3 : 0], [A.smash, dist < 150 ? 2 : 0]]));
    else if (dist > 260) e.walk(e.type.speed); else if (dist < 120 && dist > 70) e.vx = -e.dir * .7;
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, kneel = pose === 'kneel' && st !== 'recover' ? 6 : 0;
    ctx.translate(0, kneel);
    ctx.lineCap = 'round'; ctx.lineWidth = 4; legs(ctx, e, '#3a2a1a', 13 - kneel * .6, 12);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-11, -14, 22, 28); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(-7, -10, 14, 24);   // coat and apron
    ctx.fillStyle = '#a8783a'; ctx.fillRect(-7, 2, 14, 3); ctx.fillStyle = '#c8a050'; for (const y of [-6, 8]) ctx.fillRect(-9, y, 3, 3);   // tools on the belt
    ctx.save(); ctx.translate(-12, -6); ctx.rotate(e.animT * .08); ctx.fillStyle = '#8a6a2a'; for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-1.5, -8, 3, 3); } ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill(); ctx.restore();   // spring-gear on its back
    ctx.fillStyle = '#c8a888'; ctx.beginPath(); ctx.arc(3, -22, 8, 0, 7); ctx.fill();                   // face
    ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.moveTo(-6, -26); ctx.quadraticCurveTo(-12, -30, -10, -20); ctx.fill();   // wild white hair
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-4, -25, 15, 5);                                          // goggle strap
    const lens = e.phase2 ? '#ff5533' : '#66ddff'; glow(8, -23, lens, 5, .8); ctx.fillStyle = lens; ctx.beginPath(); ctx.arc(8, -23, 3.5, 0, 7); ctx.arc(1, -23, 3, 0, 7); ctx.fill();
    let ang = swingAngle(e, 1.2, -2.6, 1.5);                                                        // giant wrench
    if (pose === 'throw') ang = st === 'windup' ? lerp(1.2, -2.2, e.prog) : .6; else if (pose === 'kneel') ang = .3;
    const hx = 8 + Math.cos(ang) * 10, hy = -10 + Math.sin(ang) * 10, tx = hx + Math.cos(ang) * 36, ty = hy + Math.sin(ang) * 36;
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#8a8a92'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang); ctx.fillStyle = st === 'active' && pose === 'smash' ? '#ffffff' : '#a8a8b0';
    ctx.fillRect(-2, -9, 10, 18); ctx.fillStyle = '#2a2a2e'; ctx.fillRect(4, -4, 6, 8); ctx.restore();   // the jaw of the wrench
  },
};

// ═════════════════════════════════════════════════
// THE RIME TROLL — Frozen Crypt (miniboss). A hulking white-furred troll with a frost-blue face and tusks.
//   Boulder: heaves a block of ice in an arc; it shatters into shards where it lands.
//   Ground pound: beats the ground with both fists — a shockwave, and icicles shake loose from the ceiling.
//   Leap: bounds onto you with a crash.
//   Phase 2: two boulders at once, more icicles.
// ═════════════════════════════════════════════════
const iceShot = (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate((o.rot || 0) + o.wx * .02); ctx.fillStyle = '#cfefff'; ctx.beginPath(); ctx.moveTo(-o.r, -o.r * .6); ctx.lineTo(o.r * .3, -o.r); ctx.lineTo(o.r, o.r * .2); ctx.lineTo(-o.r * .2, o.r); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(-o.r * .4, -o.r * .4, o.r * .5, o.r * .3); ctx.restore(); };
const rimetroll = {
  hp: 1100, xp: 105, w: 52, h: 70, speed: .8, isBoss: true, armor: true, rest: 950, soul: SOULS[6], label: 'Rime Troll',
  attacks: {
    boulder: { windup: 700, active: 300, recover: 650, dmg: 0, pose: 'heave',
      onStart: e => { const n = e.phase2 ? 2 : 1;
        for (let i = 0; i < n; i++) { const dx = player.x + (i ? (Math.random() - .5) * 220 : 0) - e.wx, t = 52;
          shoot(e, 0, 0, { wx: e.wx, y: e.y - 40, vx: dx / t, vy: -(.24 * t) / 2 - .5, grav: .24, r: 13, dmg: 20, col: '#cfefff', draw: iceShot, life: 300,
            onLand: o => { addPart(o.wx, o.y, '#cfefff', 14, 4); for (const a of [-2.6, -2.0, -1.1, -.5]) shoot({ wx: o.wx, y: o.y + 4 }, a, 4.2, { dmg: 10, r: 5, grav: .18, col: '#cfefff', draw: iceShot, life: 90 }); } }); } } },
    pound: { heavy: true, windup: 750, active: 160, recover: 800, dmg: 0, pose: 'pound',
      onStart: e => { shockwave(e, 170, 17, '#cfefff'); shake.t = Math.max(shake.t, 12); const ceil = Math.max(cam.y, 90), n = e.phase2 ? 6 : 4;
        for (let i = 0; i < n; i++) { const x = player.x + (i - n / 2 + .5) * 90 + (Math.random() - .5) * 30, fl = floorAt(x); hazard({ x, top: ceil, w: 18, h: fl - ceil, floor: fl, ceil, style: 'icicle', warn: 750 + i * 110, active: 220, dmg: 15 }); } } },
    leap: { heavy: true, windup: 550, active: 2000, recover: 750, dmg: 22, untilLand: true, pose: 'leap',
      onStart: e => { const dx = player.x - e.wx; e.vy = -12; e.vx = Math.max(-9, Math.min(9, dx / 22)); },
      box: e => (e.vy > 0 ? { x: e.wx, y: e.y, w: 56, h: 66 } : null),
      onLand: e => { if (e.state !== 'active') return; shockwave(e, 120, 14, '#cfefff'); e.state = 'recover'; e.stateT = 0; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = rimetroll.attacks;
    if (e.cool <= 0 && e.onGround) e.begin(dist < 110 ? pick(e, [[A.pound, 3], [A.leap, 1]]) : pick(e, [[A.boulder, 3], [A.leap, 2], [A.pound, 1]]));
    else if (dist > 160) e.walk(e.type.speed);
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, w = e.state === 'windup' ? e.prog : 0;
    ctx.lineCap = 'round'; ctx.lineWidth = 9; legs(ctx, e, '#b8c8d0', 18, 17);
    ctx.fillStyle = '#d8e4ea'; ctx.beginPath(); ctx.ellipse(0, -2, 24, 26, 0, 0, Math.PI * 2); ctx.fill();         // shaggy body
    ctx.fillStyle = '#b8c8d0'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-22 + i * 7, 18); ctx.lineTo(-19 + i * 7, 26); ctx.lineTo(-16 + i * 7, 18); ctx.fill(); }   // fur fringe
    ctx.fillStyle = '#d8e4ea'; ctx.beginPath(); ctx.arc(8, -26, 13, 0, Math.PI * 2); ctx.fill();                  // head
    ctx.fillStyle = '#5a8ab0'; ctx.beginPath(); ctx.ellipse(13, -24, 8, 7, 0, 0, Math.PI * 2); ctx.fill();         // frost-blue face
    const eye = e.phase2 ? '#ff6a3a' : '#ffffff'; glow(14, -27, eye, 4, .8); ctx.fillStyle = eye; ctx.fillRect(12, -28, 4, 2);
    ctx.fillStyle = '#f4f0e0'; ctx.beginPath(); ctx.moveTo(13, -19); ctx.lineTo(16, -12); ctx.lineTo(17, -19); ctx.fill(); ctx.beginPath(); ctx.moveTo(18, -19); ctx.lineTo(21, -13); ctx.lineTo(21, -19); ctx.fill();   // tusks
    let a1 = .9, a2 = 1.1;                                                                         // the two great arms
    if (pose === 'heave') { a1 = a2 = st === 'windup' ? lerp(.9, -2.2, ease(w)) : st === 'active' ? -.3 : .6; }
    else if (pose === 'pound') { a1 = a2 = st === 'windup' ? lerp(.9, -2.4, ease(w)) : st === 'active' ? 1.5 : 1.4; }
    else if (pose === 'leap' && st === 'active') { a1 = -1.8; a2 = -1.5; }
    for (const [sx, a] of [[-8, a2], [12, a1]]) {
      const ex = sx + Math.cos(a) * 26, ey = -14 + Math.sin(a) * 26;
      ctx.strokeStyle = '#c8d8e0'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(sx, -14); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = '#5a8ab0'; ctx.beginPath(); ctx.arc(ex, ey, 7, 0, 7); ctx.fill();                       // fists
    }
    if (pose === 'heave' && st === 'windup') { const bx = 2, by = -14 - 26 * ease(w); ctx.save(); ctx.translate(bx, by); ctx.fillStyle = '#cfefff'; ctx.fillRect(-12, -12, 24, 22); ctx.fillStyle = '#fff'; ctx.fillRect(-8, -8, 8, 5); ctx.restore(); }
  },
};

// ═════════════════════════════════════════════════
// THE MIRROR KNIGHT — Soul Sanctuary (miniboss). A knight of living crystal; every surface of it shows you back to yourself.
//   Mirror slash: a quick, bright sword stroke (its blade can lock with yours — clash!).
//   Phantoms: sends mirror images of itself dashing across the floor at you (jump them).
//   Light lance: a line of light at your height, then a beam (crouch or jump).
//   Phase 2: blinks behind you before it strikes.
// ═════════════════════════════════════════════════
const phantomShot = (o, sx) => { ctx.save(); ctx.globalAlpha = .6; ctx.translate(sx, o.y); ctx.scale(Math.sign(o.vx) || 1, 1); glow(0, 0, '#bfe6ff', 18, .5);
  ctx.fillStyle = '#d8f0ff'; ctx.beginPath(); ctx.moveTo(-10, 18); ctx.lineTo(-8, -10); ctx.lineTo(0, -22); ctx.lineTo(8, -10); ctx.lineTo(10, 18); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(26, -12); ctx.stroke(); ctx.restore(); };
const mirrorknight = {
  hp: 1300, xp: 120, w: 32, h: 56, speed: 1.2, isBoss: true, armor: true, rest: 800, soul: SOULS[5], label: 'Mirror Knight',
  blade: { px: 8, py: -10, arm: 11, len: 40, rest: 1.2, raise: -2.4, follow: 1.5 },
  attacks: {
    slash: { swing: true, heavy: true, windup: 520, active: 160, recover: 600, dmg: 20, pose: 'slash',
      box: e => e.strikeBox(66, 48, -8), onStart: e => { e.vx = e.dir * 4; },
      onWindup: e => { if (e.phase2 && Math.random() < .5) { addPart(e.wx, e.y, '#bfe6ff', 14, 4); e.wx = Math.max(40, Math.min(WORLD_W - 40, player.x - player.dir * 50)); e.face(); addPart(e.wx, e.y, '#bfe6ff', 14, 4); } } },
    phantoms: { windup: 600, active: 300, recover: 650, dmg: 0, pose: 'raise',
      onStart: e => { const n = e.phase2 ? 3 : 2, y = surfaceAt(player.x, player.y) - 20, from = Math.sign(e.wx - player.x) || 1;
        for (let i = 0; i < n; i++) game.timers.push({ t: i * 420, fn: () => { if (e.dead) return; shoot(e, 0, 0, { wx: player.x + from * 380, y, vx: -from * 7.5, vy: 0, r: 14, dmg: 16, col: '#bfe6ff', draw: phantomShot, life: 120 }); } }); } },
    lance: { heavy: true, windup: 350, active: 300, recover: 650, dmg: 0, pose: 'raise',
      onStart: e => { const y = player.y - 6; hazard({ x: e.wx + e.dir * 450, top: y - 7, w: 900, h: 14, floor: y, style: 'beam', warn: 750, active: 380, dmg: 18 }); } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = mirrorknight.attacks;
    if (e.cool <= 0) e.begin(dist < 80 ? A.slash : pick(e, [[A.phantoms, 3], [A.lance, 2], [A.slash, dist < 200 ? 2 : 0]]));
    else if (dist > 110) e.walk(e.type.speed);
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT;
    ctx.lineCap = 'round'; ctx.lineWidth = 5; legs(ctx, e, '#8ab8d8', 14, 12);
    const facet = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
    facet([[-12, -16], [12, -16], [14, 14], [0, 20], [-14, 14]], '#a8d0ec');                           // crystal torso
    facet([[-12, -16], [0, -16], [0, 20], [-14, 14]], '#d8f0ff');
    facet([[-6, -40], [10, -40], [12, -20], [-8, -20]], '#c8e4f8');                                    // faceted helm
    facet([[2, -40], [10, -40], [12, -20], [4, -20]], '#f0faff');
    const sh = .4 + Math.sin(t * .1) * .3; ctx.fillStyle = `rgba(255,255,255,${sh})`; ctx.fillRect(-6, -10, 3, 18); ctx.fillRect(4, -36, 2, 10);   // moving glints
    const eye = e.phase2 ? '#ff6a9a' : '#7ad8ff'; glow(6, -31, eye, 5, .9); ctx.fillStyle = eye; ctx.fillRect(1, -32, 9, 2);
    const ang = pose === 'raise' && st !== 'recover' ? -1.6 : swingAngle(e, 1.2, -2.4, 1.5);
    const hx = 8 + Math.cos(ang) * 11, hy = -10 + Math.sin(ang) * 11, tx = hx + Math.cos(ang) * 40, ty = hy + Math.sin(ang) * 40;
    ctx.strokeStyle = '#8ab8d8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(hx, hy); ctx.stroke();
    glowStroke('#bfe6ff', 4, () => { ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); });
    ctx.strokeStyle = st === 'active' && pose === 'slash' ? '#ffffff' : '#e0f4ff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
  },
};

// ═════════════════════════════════════════════════
// THORNWING — Darkwood. A giant bramble-winged moth that never lands.
//   Swoop: climbs, then dives across the grove in an arc (get under it or dash through).
//   Thorn volley: a fan of thorns raining down (slash them or keep moving).
//   Root burst: roots erupt under you and beside you (watch the glowing cracks).
//   Phase 2: a second volley and roots in a wider spread.
// ═════════════════════════════════════════════════
const thornwing = {
  hp: 900, xp: 90, w: 64, h: 40, flying: true, isBoss: true, armor: true, rest: 900, soul: SOULS[0], label: 'Thornwing',
  attacks: {
    swoop: { heavy: true, windup: 650, active: 1100, recover: 600, dmg: 20,
      windupMove: (e, p) => { e.vy = -2.2; e.vx = -e.dir * 1.2; },
      onStart: e => { e.sw = { x0: e.wx, y0: e.y, dir: e.dir, len: Math.max(260, Math.min(760, 2 * Math.abs(player.x - e.wx))), depth: Math.max(80, Math.min(300, player.y - e.y + 4)) }; },
      move: (e, p) => { const s = e.sw; e.vx = 0; e.vy = 0; e.wx = s.x0 + s.dir * s.len * p; e.y = s.y0 + Math.sin(p * Math.PI) * s.depth; if (e.animT % 2 === 0) addPart(e.wx, e.y, '#6a8a2a', 1, 2); },
      box: e => ({ x: e.wx, y: e.y, w: 70 * e.size, h: 34 * e.size }) },
    volley: { windup: 700, active: 400, recover: 650, dmg: 0, track: true,
      onStart: e => { const n = e.phase2 ? 9 : 6, base = Math.atan2(player.y - e.y, player.x - e.wx);
        for (let i = 0; i < n; i++) shoot(e, base + (i - (n - 1) / 2) * .17, 4.6, { dmg: 13, r: 5, col: '#9acc4a', draw: thornShot });
        if (e.phase2) game.timers.push({ t: 380, fn: () => { if (e.dead) return; const b = Math.atan2(player.y - e.y, player.x - e.wx); for (let i = 0; i < 5; i++) shoot(e, b + (i - 2) * .22, 4.2, { dmg: 12, r: 5, col: '#9acc4a', draw: thornShot }); } }); } },
    roots: { heavy: true, windup: 500, active: 200, recover: 900, dmg: 0,
      onStart: e => { const px = player.x, n = e.phase2 ? 5 : 3, gap = e.phase2 ? 110 : 140;
        for (let i = 0; i < n; i++) { const x = px + (i - (n - 1) / 2) * gap; groundHazard(x, 'roots', 80, { warn: 750 + Math.abs(i - (n - 1) / 2) * 120, active: 380, dmg: 18, w: 30 }); } } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face();
    e.orbit += .012; hoverTo(e, player.x + Math.cos(e.orbit) * 200, player.y - 160 + Math.sin(e.orbit * 2) * 20, .22, 2.6);
    const A = thornwing.attacks;
    if (e.cool <= 0) e.begin(dist > 120 && dist < 420 ? pick(e, [[A.swoop, 4], [A.volley, 3], [A.roots, 3]]) : pick(e, [[A.volley, 1], [A.roots, 1]]));
  },
  draw(ctx, e) {
    const diving = e.state === 'active' && e.atk && e.atk.move, flap = diving ? -1.1 : e.state === 'windup' ? .9 : Math.sin(e.animT * .2) * .55;
    for (const s of [-1, 1]) {                                        // bramble wings, back then front
      ctx.save(); ctx.rotate(s * (flap * .6) - (s < 0 ? .2 : 0)); ctx.scale(s, 1);
      ctx.fillStyle = s < 0 ? '#16200e' : '#1e2c12';
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(26, -44, 62, -26); ctx.quadraticCurveTo(50, -10, 58, 4); ctx.quadraticCurveTo(40, 0, 44, 14); ctx.quadraticCurveTo(22, 6, 0, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a4a1e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(56, -22); ctx.moveTo(4, 0); ctx.lineTo(50, 2); ctx.moveTo(4, 2); ctx.lineTo(40, 12); ctx.stroke();
      ctx.fillStyle = '#5a4a22'; for (const [x, y] of [[62, -26], [58, 4], [44, 14], [36, -36]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x + 1, y + 3); ctx.fill(); }   // thorn tips
      ctx.restore();
    }
    ctx.fillStyle = '#2a1e10'; ctx.beginPath(); ctx.ellipse(-4, 2, 22, 11, 0, 0, Math.PI * 2); ctx.fill();          // body
    ctx.fillStyle = '#3a2a16'; for (let i = 0; i < 4; i++) ctx.fillRect(-22 + i * 9, -2, 3, 9);                      // segments
    ctx.fillStyle = '#1e140a'; ctx.beginPath(); ctx.moveTo(-24, 2); ctx.lineTo(-40, -6); ctx.lineTo(-36, 4); ctx.lineTo(-44, 10); ctx.closePath(); ctx.fill();   // thorny tail
    ctx.fillStyle = '#2a1e10'; ctx.beginPath(); ctx.arc(18, -2, 10, 0, Math.PI * 2); ctx.fill();                  // head
    ctx.strokeStyle = '#4a3a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(22, -10); ctx.quadraticCurveTo(30, -26, 38, -24); ctx.moveTo(18, -11); ctx.quadraticCurveTo(22, -28, 30, -30); ctx.stroke();   // feelers
    const eye = e.phase2 ? '#e8ff60' : '#8aff4a'; glow(22, -4, eye, 7, .9); glow(14, -4, eye, 5, .6); ctx.fillStyle = eye; ctx.fillRect(20, -6, 5, 4); ctx.fillRect(13, -5, 3, 3);
    ctx.strokeStyle = '#c8b080'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(26, 4); ctx.lineTo(31, 9); ctx.moveTo(24, 6); ctx.lineTo(27, 12); ctx.stroke();   // mandibles
  },
};

// ═════════════════════════════════════════════════
// BONE COLOSSUS — Catacombs. A towering skeleton swinging a giant femur.
//   Club smash: overhead slam in front of it plus a shockwave along the floor (jump it).
//   Floor sweep: a low swing across its whole reach (jump over the bone).
//   Bone rain: it roars and bones fall from the dark onto marked shadows.
//   Phase 2: raises skeletons from the bone pile, and the rain gets heavier.
// ═════════════════════════════════════════════════
const colossus = {
  hp: 1100, xp: 100, w: 70, h: 110, speed: .55, isBoss: true, armor: true, rest: 1000, soul: SOULS[1], label: 'Bone Colossus',
  attacks: {
    smash: { heavy: true, windup: 850, active: 160, recover: 800, dmg: 26, pose: 'smash',
      box: e => e.strikeBox(120, 70, 20),
      onStart: e => { shockwave({ wx: e.wx + e.dir * 80, y: e.y, h: e.h, type: e.type }, 230, 16, '#e8dcc0'); e.ring = { r: 0, max: 230, col: '#e8dcc0', life: 260 }; addPart(e.wx + e.dir * 90, e.y + e.h / 2, '#a89880', 14, 5); } },
    sweep: { heavy: true, windup: 650, active: 260, recover: 700, dmg: 20, pose: 'sweep',
      box: e => ({ x: e.wx + e.dir * 60, y: e.y + e.h / 2 - 14, w: 190, h: 26 }) },
    rain: { windup: 800, active: 100, recover: 900, dmg: 0, pose: 'roar',
      onStart: e => { shake.t = Math.max(shake.t, 10); const n = e.phase2 ? 8 : 5;
        for (let i = 0; i < n; i++) { const x = i === 0 ? player.x : player.x + (Math.random() - .5) * 520; groundHazard(x, 'bones', 30, { warn: 800 + i * 140, active: 140, dmg: 16, w: 36 }); }
        if (e.phase2 && minions() < 2) for (const s of [-1, 1]) summon(ET.skeleton, e.wx + s * 90, e.y + e.h / 2 - ET.skeleton.h / 2).rise = 450; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = colossus.attacks;
    if (e.cool <= 0) e.begin(dist < 110 ? pick(e, [[A.smash, 3], [A.sweep, 2]]) : dist < 210 ? pick(e, [[A.sweep, 2], [A.rain, 1], [A.smash, 1]]) : A.rain);
    else if (dist > 90) e.walk(e.type.speed * (e.phase2 ? 1.4 : 1));
  },
  draw(ctx, e) {
    const bone = '#e8dcc0', dim = '#b8ac90', a = e.atk, pose = a && a.pose, p = e.prog, st = e.state;
    ctx.lineCap = 'round'; ctx.lineWidth = 8; legs(ctx, e, dim, 32, 23);
    ctx.fillStyle = bone; ctx.beginPath(); ctx.ellipse(0, 22, 18, 8, 0, 0, Math.PI * 2); ctx.fill();              // pelvis
    ctx.strokeStyle = bone; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -34); ctx.stroke();   // spine
    ctx.lineWidth = 3.5; for (let i = 0; i < 5; i++) { const y = -28 + i * 9, w = 20 - i * 1.5; ctx.beginPath(); ctx.ellipse(0, y, w, 4, 0, Math.PI * .1, Math.PI * .9); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, y, w, 4, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    glow(0, -12, e.phase2 ? '#ff6a3a' : '#7aff8a', 14, .5);                                                              // soul fire in the ribs
    const roar = pose === 'roar' && st !== 'recover';
    ctx.fillStyle = bone; ctx.beginPath(); ctx.arc(4, -46, 15, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-4, -40, 20, 12 + (roar ? 6 : 0));   // skull + jaw
    ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.arc(9, -48, 4, 0, 7); ctx.arc(-1, -48, 3.5, 0, 7); ctx.fill(); ctx.fillRect(4, -40, 2, 3); ctx.fillRect(9, -40, 2, 3);
    const eye = e.phase2 ? '#ff7a3a' : '#7aff8a'; ctx.fillStyle = eye; ctx.fillRect(8, -49, 2, 2); ctx.fillRect(-2, -49, 2, 2);
    // the club arm
    let ang = .9 + Math.sin(e.animT * .05) * .05;
    if (pose === 'smash') ang = st === 'windup' ? lerp(.9, -2.4, ease(p)) : st === 'active' ? lerp(-2.4, 1.35, ease(p)) : 1.35;
    else if (pose === 'sweep') ang = st === 'windup' ? lerp(.9, 2.6, ease(p)) : st === 'active' ? lerp(2.6, .25, ease(p)) : .25;
    else if (roar) ang = -1.7;
    const sxp = 8, syp = -26, hx = sxp + Math.cos(ang) * 26, hy = syp + Math.sin(ang) * 26;
    ctx.strokeStyle = dim; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sxp, syp); ctx.lineTo(hx, hy); ctx.stroke();
    const ex = hx + Math.cos(ang) * 62, ey = hy + Math.sin(ang) * 62;
    glowStroke(st === 'active' ? '#ffffff' : '#e8dcc0', 6, () => { ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); });
    ctx.strokeStyle = bone; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = bone; ctx.beginPath(); ctx.arc(ex + Math.cos(ang + 1.3) * 5, ey + Math.sin(ang + 1.3) * 5, 8, 0, 7); ctx.arc(ex + Math.cos(ang - 1.3) * 5, ey + Math.sin(ang - 1.3) * 5, 8, 0, 7); ctx.fill();   // knuckle of the femur
    ctx.strokeStyle = dim; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(-14, -4); ctx.lineTo(-10, 14); ctx.stroke();   // far arm
  },
};

// ═════════════════════════════════════════════════
// THE BOG MOTHER — Cursed Swamp. A hunched hag rising out of a mound of sludge, lantern-staff in hand.
//   Submerge: sinks into the bog (can't be hit) and resurfaces on your other side.
//   Poison lob: arcs globs that burst into rotting puddles.
//   Tendril line: swamp tendrils erupt in a line racing toward you (jump between them / outrun them).
//   Phase 2: calls her swamp ghosts, lobs more globs.
// ═════════════════════════════════════════════════
const bogmother = {
  hp: 1300, xp: 110, w: 60, h: 76, speed: .6, isBoss: true, armor: true, rest: 900, soul: SOULS[7], label: 'The Bog Mother',
  attacks: {
    submerge: { windup: 500, active: 700, recover: 450, dmg: 0, pose: 'sink',
      onStart: e => { e.hidden = true; e.dest = Math.max(80, Math.min(WORLD_W - 80, player.x + (player.x > e.wx ? 170 : -170))); addPart(e.wx, e.y + e.h / 2, '#5a7a2a', 14, 4); },
      move: (e, p) => { e.vx = 0; e.wx = lerp(e.wx, e.dest, .08); if (e.animT % 3 === 0) addPart(e.wx, e.y + e.h / 2, '#7a9a3a', 1, 2); },
      onEnd: e => { e.hidden = false; e.face(); addPart(e.wx, e.y + e.h / 2, '#7a9a3a', 18, 5); shockwave(e, 70, 14, '#9acc4a'); } },
    lob: { windup: 650, active: 300, recover: 650, dmg: 0, pose: 'cast',
      onStart: e => { const n = e.phase2 ? 5 : 3;
        for (let i = 0; i < n; i++) { const tx = player.x + (i - (n - 1) / 2) * 90, dx = tx - e.wx, t = 55, vx = dx / t, vy = -(.18 * t) / 2 - 1;
          shoot(e, 0, 0, { wx: e.wx + e.dir * 14, y: e.y - 30, vx, vy, grav: .18, r: 7, dmg: 12, col: '#9acc4a', draw: globShot, life: 400,
            onLand: o => groundHazard(o.wx, 'poison', 16, { fromY: o.y - 20, warn: 80, active: 2600, tick: 600, dmg: 6, w: 64 }) }); } } },
    tendrils: { heavy: true, windup: 600, active: 200, recover: 800, dmg: 0, pose: 'cast',
      onStart: e => { const dir = Math.sign(player.x - e.wx) || e.dir;
        for (let i = 1; i <= 7; i++) groundHazard(e.wx + dir * (50 + i * 70), 'tendril', 90, { fromY: e.y, warn: 350 + i * 130, active: 300, dmg: 17, w: 28 });
        if (e.phase2 && minions() < 2) summon(ET.ghost, e.wx - dir * 60, e.y - 60).rise = 0; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = bogmother.attacks;
    if (e.cool <= 0) e.begin(dist < 90 ? A.submerge : pick(e, [[A.lob, 3], [A.tendrils, 3], [A.submerge, 2]]));
    else if (dist > 260) e.walk(e.type.speed); else if (dist < 120) e.vx = -e.dir * e.type.speed;
  },
  draw(ctx, e) {
    const now = e.animT, sink = e.atk && e.atk.pose === 'sink' ? (e.state === 'windup' ? e.prog : e.state === 'active' ? 1 : 1 - e.prog) : 0;
    const base = e.h / 2;
    if (sink >= 1) {                                                   // under the bog: only ripples move
      ctx.strokeStyle = 'rgba(150,200,90,.7)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) { const r = 10 + ((now * 1.2 + i * 12) % 36); ctx.beginPath(); ctx.ellipse(0, base, r, r * .22, 0, 0, Math.PI * 2); ctx.stroke(); }
      return;
    }
    ctx.save(); ctx.beginPath(); ctx.rect(-80, -120, 160, base + 120); ctx.clip(); ctx.translate(0, sink * e.h);
    ctx.fillStyle = '#2a3216'; ctx.beginPath(); ctx.ellipse(0, base - 8, 34, 16, 0, Math.PI, 0); ctx.fill();          // sludge mound
    ctx.fillStyle = '#3a4a1e'; for (let i = 0; i < 4; i++) { const ph = (now * .03 + i * .25) % 1; ctx.beginPath(); ctx.arc(-24 + i * 16, base - 14 - ph * 10, 3 * (1 - ph) + 1, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#2a3a14'; ctx.lineWidth = 3; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 26, base - 10); ctx.quadraticCurveTo(s * 40, base - 20 + Math.sin(now * .1 + s) * 5, s * 44, base - 4); ctx.stroke(); }
    ctx.fillStyle = '#3a3a2a'; ctx.beginPath(); ctx.moveTo(-14, base - 18); ctx.quadraticCurveTo(-22, -10, -6, -26); ctx.lineTo(10, -24); ctx.quadraticCurveTo(18, -6, 14, base - 18); ctx.fill();   // hunched body
    ctx.fillStyle = '#8a8a7a'; ctx.beginPath(); ctx.moveTo(-10, -30); ctx.quadraticCurveTo(-22, -10, -18, 6); ctx.lineTo(-8, -16); ctx.fill();   // lank grey hair
    ctx.fillStyle = '#6a7a5a'; ctx.beginPath(); ctx.arc(4, -30, 10, 0, Math.PI * 2); ctx.fill();                // face
    ctx.fillStyle = '#8a8a7a'; ctx.beginPath(); ctx.arc(2, -34, 11, Math.PI, Math.PI * 1.9); ctx.fill();
    const eye = e.phase2 ? '#ffaa33' : '#e8ff60'; glow(8, -31, eye, 5, .9); ctx.fillStyle = eye; ctx.fillRect(6, -32, 4, 2); ctx.fillRect(0, -32, 3, 2);
    ctx.fillStyle = '#2a2a1e'; ctx.fillRect(4, -25, 8, 2);
    const casting = e.atk && e.atk.pose === 'cast' && e.state !== 'recover', ang = casting ? lerp(-.3, -1.3, e.state === 'windup' ? e.prog : 1) : -.2;
    ctx.strokeStyle = '#3a2a14'; ctx.lineWidth = 3; const tx = 14 + Math.cos(ang) * 46, ty = -10 + Math.sin(ang) * 46;
    ctx.beginPath(); ctx.moveTo(14 - Math.cos(ang) * 10, -10 - Math.sin(ang) * 10); ctx.lineTo(tx, ty); ctx.stroke();   // staff
    ctx.strokeStyle = '#5a5a4a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(6, -18); ctx.lineTo(14, -10); ctx.stroke();   // arm
    glow(tx, ty + 6, '#9aff4a', casting ? 16 : 11, .7); ctx.fillStyle = '#2a2a1e'; ctx.fillRect(tx - 4, ty, 8, 10); ctx.fillStyle = '#c8ff80'; ctx.fillRect(tx - 2, ty + 2, 4, 6);   // lantern
    ctx.restore();
    if (sink > 0) { ctx.fillStyle = 'rgba(60,80,30,.9)'; ctx.beginPath(); ctx.ellipse(0, base, 40, 6, 0, 0, Math.PI * 2); ctx.fill(); }
  },
};

// ═════════════════════════════════════════════════
// THE CLOCKWORK KNIGHT — Clockwork Tower. A brass automaton with a lance and a turning gear for a heart.
//   Lance charge: vents steam, then rushes the length of the chamber — and OVERHEATS after (long punish window).
//   Sawblades: hurls spinning gears that roll along the floor (jump them).
//   Thrust: a quick lance jab up close (its blade can lock with yours — clash!).
//   Phase 2: steam vents burst along the floor between moves.
// ═════════════════════════════════════════════════
const clockwork = {
  hp: 1500, xp: 120, w: 46, h: 72, speed: 1, isBoss: true, armor: true, rest: 800, soul: SOULS[5], label: 'Clockwork Knight',
  blade: { px: 12, py: -8, arm: 12, len: 58, rest: .25, raise: -.35, follow: .45 },   // jab angles down at a knight half its height
  attacks: {
    charge: { heavy: true, windup: 750, active: 950, recover: 1400, dmg: 24, pose: 'charge',
      windupMove: e => { e.vx = -e.dir * .6; if (e.animT % 2 === 0) addPart(e.wx - e.dir * 20, e.y - 20, '#e8e0d0', 1, 2); },
      move: (e, p) => { e.vx = e.dir * 10.5; if (e.animT % 2 === 0) addPart(e.wx - e.dir * 20, e.y + 30, '#c8a050', 2, 3);
        if (e.stuck === e.wx) { e.state = 'recover'; e.stateT = 0; shake.t = Math.max(shake.t, 8); } e.stuck = e.wx; },
      box: e => ({ x: e.wx + e.dir * 30 * e.size, y: e.y - 4, w: 70 * e.size, h: 50 * e.size }),
      onEnd: () => {}, recoverMove: e => { if (e.animT % 3 === 0) addPart(e.wx + (Math.random() - .5) * 30, e.y - 30, '#ffffff', 1, 2); } },   // overheated: steam pours off it
    saws: { windup: 600, active: 300, recover: 600, dmg: 0, pose: 'throw',
      onStart: e => { const n = e.phase2 ? 3 : 2;
        for (let i = 0; i < n; i++) game.timers.push({ t: i * 260, fn: () => { if (e.dead) return; shoot(e, 0, 0, { wx: e.wx + e.dir * 20, y: e.y - 10, vx: e.dir * (4 + i * .6), vy: -3, grav: .4, roll: true, spin: true, r: 11, dmg: 16, col: '#c8a050', draw: sawShot, life: 260 }); } }); } },
    thrust: { swing: true, heavy: true, windup: 520, active: 170, recover: 600, dmg: 22, pose: 'thrust',
      box: e => e.strikeBox(96 * e.size, 30, -8), onStart: e => { e.vx = e.dir * 5; } },
  },
  ai(e) {
    const { dist, dy } = e.toPlayer(); e.face(); const A = clockwork.attacks;
    if (e.phase2 && (e.ventT = (e.ventT || 0) - 16) <= 0) {             // phase 2: vents hiss open under the floor
      e.ventT = 2600; for (let i = 0; i < 3; i++) groundHazard(player.x + (i - 1) * 160 + (Math.random() - .5) * 40, 'steam', 110, { warn: 900, active: 500, dmg: 14, w: 30 });
    }
    if (e.cool <= 0) e.begin(dist < 100 ? A.thrust : Math.abs(dy) < 40 && dist > 160 ? pick(e, [[A.charge, 3], [A.saws, 2]]) : A.saws);
    else if (dist > 90) e.walk(e.type.speed * (e.phase2 ? 1.3 : 1));
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, hot = pose === 'charge' && st === 'recover';
    if (pose === 'charge' && st === 'active') ctx.rotate(.12);
    ctx.lineCap = 'round'; ctx.lineWidth = 7; legs(ctx, e, '#6a4a1e', 20, 16);
    ctx.save(); ctx.translate(-14, -12); ctx.rotate(e.animT * (st === 'active' ? .3 : .04));   // gear on its back
    ctx.fillStyle = '#8a6a2a'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -19, 6, 6); } ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a3214'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = hot ? '#c8502a' : '#a8783a'; ctx.fillRect(-16, -26, 32, 42);                     // brass torso (glows red when overheated)
    ctx.fillStyle = hot ? '#ff7a3a' : '#d8a84a'; ctx.fillRect(-12, -22, 24, 6); ctx.fillRect(-12, -4, 24, 4);
    ctx.fillStyle = '#5a3a14'; for (const [x, y] of [[-12, -12], [10, -12], [-12, 8], [10, 8]]) ctx.fillRect(x, y, 2, 2);   // rivets
    ctx.fillStyle = '#a8783a'; ctx.fillRect(-11, -44, 24, 20); ctx.fillStyle = '#d8a84a'; ctx.fillRect(-11, -44, 24, 4);   // helm
    ctx.fillStyle = '#2a1a0a'; ctx.fillRect(-2, -36, 16, 4); const eye = hot ? '#ffffff' : e.phase2 ? '#ff4a2a' : '#ffaa33'; glow(8, -34, eye, 6, .8); ctx.fillStyle = eye; ctx.fillRect(0, -35, 12, 2);
    ctx.fillStyle = '#d8a84a'; ctx.beginPath(); ctx.moveTo(-6, -44); ctx.lineTo(0, -54); ctx.lineTo(6, -44); ctx.fill();   // crest
    let ang = .15 + Math.sin(e.animT * .05) * .04;                                                 // lance
    if (pose === 'charge') ang = st === 'windup' ? lerp(.15, .05, e.prog) : .05;
    else if (pose === 'thrust') ang = swingAngle(e, .25, -.35, .45);
    else if (pose === 'throw') ang = st === 'windup' ? lerp(.15, -1.8, e.prog) : -.3;
    const reach = pose === 'thrust' && st === 'active' ? 14 : 0, hx = 12 + Math.cos(ang) * (12 + reach), hy = -8 + Math.sin(ang) * (12 + reach);
    ctx.strokeStyle = '#6a4a1e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(hx, hy); ctx.stroke();
    const tx = hx + Math.cos(ang) * 58, ty = hy + Math.sin(ang) * 58;
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 10, hy - Math.sin(ang) * 10); ctx.lineTo(tx, ty); ctx.stroke();
    glowStroke('#ffcc66', 3, () => { ctx.moveTo(tx - Math.cos(ang) * 14, ty - Math.sin(ang) * 14); ctx.lineTo(tx, ty); });
    ctx.fillStyle = '#a8783a'; ctx.beginPath(); ctx.moveTo(hx + Math.cos(ang) * 6 - Math.sin(ang) * 8, hy + Math.sin(ang) * 6 + Math.cos(ang) * 8); ctx.lineTo(hx + Math.cos(ang) * 14, hy + Math.sin(ang) * 14); ctx.lineTo(hx + Math.cos(ang) * 6 + Math.sin(ang) * 8, hy + Math.sin(ang) * 6 - Math.cos(ang) * 8); ctx.fill();   // vamplate
  },
};

// ═════════════════════════════════════════════════
// THE FROST WRAITH — Frozen Crypt. A tall robed specter with an icicle crown and two floating hands.
//   Icicle storm: icicles shiver along the ceiling, then spear down where they hang.
//   Frost beam: a hair-thin line at your height, then a beam across the hall (crouch or jump).
//   Blink nova: vanishes, reappears beside you and bursts a ring of frost (dash out of it).
//   Phase 2: two beams (head and knee height), bigger storms.
// ═════════════════════════════════════════════════
const frostwraith = {
  hp: 1700, xp: 130, w: 46, h: 84, flying: true, isBoss: true, armor: true, rest: 850, soul: SOULS[6], label: 'Frost Wraith',
  attacks: {
    storm: { windup: 600, active: 200, recover: 700, dmg: 0, pose: 'raise',
      onStart: e => { const n = e.phase2 ? 9 : 6, ceil = Math.max(cam.y, 90);
        for (let i = 0; i < n; i++) { const x = i === 0 ? player.x : player.x + (i - n / 2) * 70 + (Math.random() - .5) * 30;
          const fl = floorAt(x); hazard({ x, top: ceil, w: 18, h: fl - ceil, floor: fl, ceil, style: 'icicle', warn: 900 + (i % 3) * 160, active: 220, dmg: 16 }); } } },
    beam: { heavy: true, windup: 300, active: 1400, recover: 700, dmg: 0, pose: 'beam',
      onStart: e => { const rows = e.phase2 ? [player.y - 12, player.y + 12] : [player.y - 6];
        for (const y of rows) hazard({ x: e.wx + e.dir * 520, top: y - 7, w: 1000, h: 14, floor: y, style: 'beam', warn: 850, active: 450, dmg: 18 }); },
      move: e => { e.vx = 0; e.vy = 0; } },
    blink: { windup: 450, active: 350, recover: 700, dmg: 0, pose: 'blink',
      onStart: e => { addPart(e.wx, e.y, '#cfefff', 18, 4); e.hidden = true; },
      move: (e, p) => { if (p > .5 && e.hidden) { e.hidden = false; e.wx = player.x + (Math.random() < .5 ? -1 : 1) * 70; e.y = player.y - 20; e.face(); addPart(e.wx, e.y, '#cfefff', 18, 4);
        hazard({ x: e.wx, top: e.y - 60, w: 200, h: 120, style: 'nova', warn: 520, active: 200, dmg: 20 }); } },
      onEnd: e => { e.hidden=false; e.hiddenT=0; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = frostwraith.attacks;
    e.orbit += .01; hoverTo(e, player.x + Math.cos(e.orbit) * 220, player.y - 70 + Math.sin(e.orbit * 1.7) * 30, .2, 2.2);
    if (e.cool <= 0) e.begin(dist < 120 ? pick(e, [[A.blink, 1], [A.storm, 1]]) : pick(e, [[A.storm, 3], [A.beam, 3], [A.blink, 2]]));
  },
  draw(ctx, e) {
    if (e.hidden) return;
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT;
    ctx.fillStyle = 'rgba(160,210,240,.25)'; ctx.beginPath(); ctx.moveTo(-18, -10); ctx.quadraticCurveTo(-24, 30, -10 + Math.sin(t * .1) * 6, 46); ctx.lineTo(6 + Math.sin(t * .12) * 6, 40); ctx.quadraticCurveTo(22, 20, 16, -10); ctx.fill();   // trailing wisps
    ctx.fillStyle = '#c8e4f4'; ctx.beginPath(); ctx.moveTo(-14, -26); ctx.quadraticCurveTo(-20, 10, -12 + Math.sin(t * .08) * 3, 34); ctx.lineTo(-2, 28); ctx.lineTo(6 + Math.sin(t * .09) * 3, 36); ctx.quadraticCurveTo(18, 6, 14, -26); ctx.closePath(); ctx.fill();   // robe
    ctx.fillStyle = '#8ab8d8'; ctx.beginPath(); ctx.moveTo(-4, -24); ctx.lineTo(-6, 26); ctx.lineTo(2, 24); ctx.lineTo(6, -24); ctx.fill();
    ctx.fillStyle = '#0c1a2a'; ctx.beginPath(); ctx.ellipse(2, -32, 11, 13, 0, 0, Math.PI * 2); ctx.fill();          // hood shadow
    ctx.fillStyle = '#c8e4f4'; ctx.beginPath(); ctx.arc(2, -34, 13, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(14, -24); ctx.lineTo(-10, -24); ctx.fill();
    const eye = e.phase2 ? '#ffffff' : '#7ad8ff'; glow(6, -32, eye, 6, .9); glow(-1, -32, eye, 5, .7); ctx.fillStyle = eye; ctx.fillRect(4, -33, 4, 3); ctx.fillRect(-2, -33, 3, 3);
    ctx.fillStyle = '#e8f8ff'; for (let i = 0; i < 5; i++) { const x = -8 + i * 5, hgt = 8 + (i % 2) * 6; ctx.beginPath(); ctx.moveTo(x - 2, -44); ctx.lineTo(x, -44 - hgt); ctx.lineTo(x + 2, -44); ctx.fill(); }   // icicle crown
    let hy = 0, hx = 22, hy2 = 6;                                                     // floating hands
    if (pose === 'raise' && st !== 'recover') { hy = -46; hx = 16; hy2 = -40; }
    else if (pose === 'beam' && st !== 'recover') { hy = -8; hx = 30; hy2 = -4; }
    else { hy = Math.sin(t * .07) * 4; hy2 = 6 + Math.cos(t * .07) * 4; }
    for (const [x, y] of [[hx, hy], [-14, hy2]]) { glow(x, y, '#9fe0ff', 9, .5); ctx.fillStyle = '#e8f8ff'; ctx.beginPath(); ctx.ellipse(x, y, 5, 6, 0, 0, 7); ctx.fill(); ctx.fillRect(x - 4, y - 9, 2, 5); ctx.fillRect(x, y - 10, 2, 6); ctx.fillRect(x + 3, y - 8, 2, 4); }
    if (pose === 'beam' && st === 'active') glow(hx + 6, hy, '#ffffff', 16, .9);
  },
};

// ═════════════════════════════════════════════════
// THE SERAPH — Soul Sanctuary. A golden four-winged guardian with a spear of light and a halo.
//   Light pillars: columns of light fall on you and either side (keep moving).
//   Spear dive: soars up, then dives spear-first at where you stand; it lands hard and kneels (punish).
//   Wing gust: a blast of wind pushes you back while feathers fly at two heights (jump the low row or duck the high).
//   Phase 2: pillars come in a sweeping sequence; the gust throws three rows of feathers.
// ═════════════════════════════════════════════════
const seraph = {
  hp: 2400, xp: 150, w: 50, h: 76, flying: true, isBoss: true, armor: true, rest: 800, soul: SOULS[5], label: 'The Seraph',
  attacks: {
    pillars: { windup: 600, active: 200, recover: 650, dmg: 0, pose: 'raise',
      onStart: e => { if (e.phase2) { const dir = Math.sign(player.x - e.wx) || 1; for (let i = 0; i < 7; i++) groundHazard(e.wx + dir * (i - 1) * 110, 'pillar', 900, { warn: 650 + i * 170, active: 320, dmg: 20, w: 40 }); }
        else for (let i = -1; i <= 1; i++) groundHazard(player.x + i * 150, 'pillar', 900, { warn: 850, active: 380, dmg: 20, w: 44 }); } },
    dive: { heavy: true, windup: 700, active: 1600, recover: 1100, dmg: 24, untilLand: true, pose: 'dive',
      windupMove: e => { e.vy = -3; e.vx *= .8; },
      onStart: e => { const tx = player.x, ty = floorAt(player.x) - e.h / 2, d = Math.hypot(tx - e.wx, ty - e.y) || 1; e.dv = { vx: (tx - e.wx) / d * 13, vy: (ty - e.y) / d * 13, ty }; e.dir = Math.sign(tx - e.wx) || e.dir; },
      move: e => { e.vx = e.dv.vx; e.vy = e.dv.vy; if (e.y >= e.dv.ty - 2 || e.stateT > 1400) { e.y = e.dv.ty; e.vx = 0; e.vy = 0; shockwave(e, 120, 14, '#ffe6a0'); e.state = 'recover'; e.stateT = 0; } },
      box: e => ({ x: e.wx + e.dir * 10, y: e.y + 10, w: 40, h: 60 }) },
    gust: { windup: 650, active: 700, recover: 600, dmg: 0, pose: 'gust',
      onStart: e => { const rows = e.phase2 ? [-30, 0, 26] : [-28, 18], skip = Math.floor(Math.random() * rows.length);
        rows.forEach((oy, i) => { if (i === skip && rows.length > 2) return; for (let k = 0; k < 3; k++) game.timers.push({ t: k * 120, fn: () => { if (e.dead) return; shoot(e, 0, 0, { wx: e.wx + e.dir * 20, y: player.y + oy, vx: e.dir * 6.5, vy: 0, r: 6, dmg: 13, col: '#ffe6a0', draw: featherShot, life: 160 }); } }); }); },
      move: e => { e.vx = 0; e.vy = 0; if (Math.abs(player.x - e.wx) < 420 && !player.dashing) player.vx += e.dir * .35; if (e.animT % 2 === 0) addPart(e.wx + e.dir * 40, e.y + (Math.random() - .5) * 60, '#fff4d0', 1, 3); } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = seraph.attacks;
    if (e.state === 'chase') { e.orbit += .011; hoverTo(e, player.x + Math.cos(e.orbit) * 180, Math.min(player.y - 120, floorAt(player.x) - 150), .24, 2.6); }
    if (e.cool <= 0) e.begin(pick(e, [[A.pillars, 3], [A.dive, dist < 380 ? 3 : 1], [A.gust, 2]]));
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT, flap = pose === 'dive' && st === 'active' ? -.8 : pose === 'gust' && st === 'active' ? .9 : Math.sin(t * .12) * .25;
    glow(0, -48, '#ffe6a0', 16, .6); ctx.strokeStyle = '#ffe6a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -50, 12, 4, 0, 0, Math.PI * 2); ctx.stroke();   // halo
    for (const [s, len, a0] of [[-1, 50, -.5], [-1, 40, .3], [1, 50, -.5], [1, 40, .3]]) {    // four wings of feathers
      ctx.save(); ctx.translate(-4, -18); ctx.rotate(s * (a0 + flap * (s < 0 ? 1 : -1) * .5) + (s < 0 ? Math.PI : 0)); ctx.scale(1, s < 0 ? -1 : 1);
      ctx.fillStyle = s < 0 ? '#c8b890' : '#f4ecd8'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(len * (.3 + k * .15), k * 3, len * .22, 4, .25, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    ctx.fillStyle = '#e8d8a8'; ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(12, -22); ctx.lineTo(14, 18); ctx.lineTo(4, 34); ctx.lineTo(-4, 34); ctx.lineTo(-14, 18); ctx.closePath(); ctx.fill();   // armored robe
    ctx.fillStyle = '#c89a3a'; ctx.fillRect(-12, -22, 24, 4); ctx.fillRect(-10, 2, 20, 3); ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(5, -8); ctx.lineTo(0, 2); ctx.lineTo(-5, -8); ctx.fill();
    ctx.fillStyle = '#f4e8c8'; ctx.beginPath(); ctx.arc(2, -32, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#c89a3a'; ctx.fillRect(-7, -40, 18, 6);   // helm
    ctx.fillStyle = '#1a1408'; ctx.fillRect(2, -32, 9, 2); const eye = e.phase2 ? '#ff8a3a' : '#ffffff'; glow(7, -31, eye, 5, .8);
    let ang = -1.2;                                                                                    // spear of light
    if (pose === 'dive') ang = st === 'windup' ? lerp(-1.2, -.2, e.prog) : st === 'active' ? Math.atan2(e.vy, Math.abs(e.vx) || .01) : .6;
    else if (pose === 'raise' && st !== 'recover') ang = -1.5;
    const hx = 12, hy = -14, tx = hx + Math.cos(ang) * 44, ty = hy + Math.sin(ang) * 44, bx = hx - Math.cos(ang) * 20, by = hy - Math.sin(ang) * 20;
    glowStroke('#ffe6a0', 3, () => { ctx.moveTo(bx, by); ctx.lineTo(tx, ty); });
    ctx.strokeStyle = '#fff8e0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.moveTo(tx + Math.cos(ang) * 12, ty + Math.sin(ang) * 12); ctx.lineTo(tx - Math.sin(ang) * 5, ty + Math.cos(ang) * 5); ctx.lineTo(tx + Math.sin(ang) * 5, ty - Math.cos(ang) * 5); ctx.fill();
  },
};

// ═════════════════════════════════════════════════
// THE SOUL DEVOURER — The Abyss. A drifting maw of the void: one great eye, rows of teeth, a skirt of tentacles.
//   Devour: inhales, dragging you toward its mouth — get away (dash!) or be bitten hard.
//   Tentacles: tentacles burst from the floor beneath you and around you.
//   Soul barrage: waves of homing souls (slash them out of the air).
//   Phase 2: the eye opens fully — it chains attacks back to back and tentacles rise in rings.
// ═════════════════════════════════════════════════
const devourer = {
  hp: 3600, xp: 250, w: 110, h: 100, flying: true, isBoss: true, armor: true, rest: 750, soul: SOULS[8], label: 'Soul Devourer',
  attacks: {
    devour: { heavy: true, windup: 700, active: 1700, recover: 900, dmg: 34, pose: 'mouth',
      windupMove: e => { e.vx *= .85; hoverTo(e, e.wx, player.y - 14 * e.size, .5, 3.5); },     // sinks until its maw is level with you
      move: e => { e.vx = 0; e.vy = (player.y - 14 * e.size - e.y) * .1; const dx = e.wx - player.x;
        if (Math.abs(dx) < 520 && !player.dashing) player.vx += Math.sign(dx) * .55;
        if (e.animT % 2 === 0) addPart(player.x + (Math.random() - .5) * 60, player.y + (Math.random() - .5) * 40, '#b05aff', 1, 3); },
      box: e => ({ x: e.wx + e.dir * 38 * e.size, y: e.y + 14 * e.size, w: 70 * e.size, h: 54 * e.size }) },
    tentacles: { windup: 600, active: 200, recover: 700, dmg: 0, pose: 'eye',
      onStart: e => { const xs = e.phase2 ? [-240, -160, -80, 0, 80, 160, 240] : [-150, 0, 150, 300 * (Math.random() < .5 ? -1 : 1)];
        xs.forEach((dx, i) => groundHazard(player.x + dx, 'tentacle', 150, { warn: 700 + (e.phase2 ? Math.abs(dx) * 1.6 : i * 90), active: 420, dmg: 22, w: 32 })); } },
    barrage: { windup: 650, active: 900, recover: 700, dmg: 0, pose: 'eye', track: true,
      onStart: e => { const waves = e.phase2 ? 4 : 3;
        for (let w = 0; w < waves; w++) game.timers.push({ t: w * 260, fn: () => { if (e.dead) return; for (let i = 0; i < 4; i++) { const a = Math.atan2(player.y - e.y, player.x - e.wx) + (i - 1.5) * .45; shoot(e, a, 3.4, { dmg: 13, r: 6, col: '#b05aff', homing: .025, draw: soulShot, life: 260 }); } } }); },
      move: e => { e.vx *= .9; e.vy *= .9; } },
  },
  ai(e) {
    const { dist } = e.toPlayer(); e.face(); const A = devourer.attacks;
    hoverTo(e, player.x + (e.wx > player.x ? 150 : -150), floorAt(player.x) - 140 + Math.sin(e.animT * .03) * 16, .12, 1.6);
    if (e.cool <= 0) e.begin(dist < 260 ? pick(e, [[A.devour, 3], [A.tentacles, 2], [A.barrage, 1]]) : pick(e, [[A.barrage, 3], [A.tentacles, 3], [A.devour, 1]]));
    if (e.phase2 && e.cool > 300) e.cool = 300;                          // phase 2: no rest between attacks
  },
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT;
    const open = pose === 'mouth' ? (st === 'windup' ? e.prog : st === 'active' ? 1 : 1 - e.prog) : .15 + Math.sin(t * .05) * .05;
    for (let i = 0; i < 7; i++) {                                                      // tentacle skirt
      const bx = -40 + i * 13, sway = Math.sin(t * .07 + i) * 10;
      ctx.strokeStyle = '#1a0824'; ctx.lineWidth = 7 - Math.abs(i - 3); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, 26); ctx.quadraticCurveTo(bx + sway, 50, bx - sway * .6, 70 + (i % 2) * 8); ctx.stroke();
      ctx.strokeStyle = '#7a3aaa'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.fillStyle = '#12061a'; ctx.beginPath(); ctx.ellipse(0, 0, 56, 46, 0, 0, Math.PI * 2); ctx.fill();          // the mass
    ctx.fillStyle = '#1e0a2a'; ctx.beginPath(); ctx.ellipse(-6, -6, 48, 36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a1450'; ctx.lineWidth = 1.5; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-10, 0, 20 + i * 7, -1.2 + i * .1, .4 + i * .1); ctx.stroke(); }   // veins
    const mo = 6 + open * 26;                                                                 // the maw
    ctx.fillStyle = '#05010a'; ctx.beginPath(); ctx.ellipse(26, 14, 22, mo / 2 + 2, 0, 0, Math.PI * 2); ctx.fill();
    if (open > .5) glow(30, 14, '#b05aff', 18 * open, .6 * open);
    ctx.fillStyle = '#e8d8f0'; for (let i = 0; i < 6; i++) { const x = 10 + i * 6.4; ctx.beginPath(); ctx.moveTo(x, 14 - mo / 2); ctx.lineTo(x + 3, 14 - mo / 2 + 7); ctx.lineTo(x + 6, 14 - mo / 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(x, 14 + mo / 2); ctx.lineTo(x + 3, 14 + mo / 2 - 7); ctx.lineTo(x + 6, 14 + mo / 2); ctx.fill(); }
    const lid = pose === 'eye' && st !== 'recover' ? 1 : e.phase2 ? .85 : .45 + Math.sin(t * .02) * .1;   // the great eye
    ctx.fillStyle = '#2a0e38'; ctx.beginPath(); ctx.ellipse(6, -20, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(6, -20, 20, 12 * lid, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#e8d0ff'; ctx.fillRect(-16, -34, 44, 28);
    const lx = Math.max(-6, Math.min(6, (player.x - e.wx) * e.dir * .02)), ly = Math.max(-4, Math.min(4, (player.y - e.y) * .02));
    ctx.fillStyle = e.phase2 ? '#ff3a6a' : '#8a2aff'; ctx.beginPath(); ctx.arc(6 + lx, -20 + ly, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#05010a'; ctx.fillRect(5 + lx, -27 + ly, 2.5, 14);
    ctx.restore(); glow(6, -20, e.phase2 ? '#ff3a6a' : '#b05aff', 14, .35 * lid);
  },
};

// The Archivist seals rows of names; the Sovereign attacks in alternating lanes.
const archiveSeal={name:'seal of silence',windup:850,active:160,recover:1000,dmg:0,onStart:e=>{const x=player.x;for(let i=-2;i<=2;i++)groundHazard(x+i*95,'bones',110,{warn:650+Math.abs(i)*180,active:400,dmg:26,w:42});}};
const archivePages={name:'falling pages',windup:650,active:160,recover:850,dmg:0,onStart:e=>{const a=Math.atan2(player.y-e.y,player.x-e.wx);for(let i=-3;i<=3;i++)shoot(e,a+i*.19,4.7,{dmg:19,col:'#e8d29f',r:6});}};
const archivist={...gravekeeper,label:'The Nameless Archivist',attacks:{...gravekeeper.attacks,archiveSeal,archivePages},ai(e,dt){if(e.cool<=0&&Math.abs(player.x-e.wx)<500){e.echoTurn=(e.echoTurn||0)+1;if(e.phase2||e.echoTurn%2===0){e.begin(e.echoTurn%2===0?archiveSeal:archivePages);return;}}gravekeeper.ai(e,dt);},draw(c,e){gravekeeper.draw(c,e);c.strokeStyle='#d7bb80';c.lineWidth=2;c.beginPath();c.ellipse(0,-e.type.h*.32,22,10,0,0,Math.PI*2);c.stroke();for(let i=0;i<4;i++){c.save();const a=e.animT*.035+i*Math.PI/2;c.translate(Math.cos(a)*30,Math.sin(a)*18-18);c.rotate(a);c.fillStyle='#dfcaa1';c.fillRect(-5,-7,10,14);c.restore();}}};
const throneLanes={name:'empty throne decree',windup:1000,active:180,recover:1100,dmg:0,onStart:e=>{const x=player.x;for(let i=-3;i<=3;i++)if(i!==1)groundHazard(x+i*85,'tentacle',150,{warn:850,active:450,dmg:32,w:48});}};
const crownBurst={name:'shattered crown',windup:800,active:120,recover:900,dmg:0,onStart:e=>{for(let i=0;i<12;i++)shoot(e,i*Math.PI/6,4.8,{dmg:22,col:'#ffd17a',r:7});}};
const sovereign={...devourer,label:'The Hollow Sovereign',attacks:{...devourer.attacks,throneLanes,crownBurst},ai(e,dt){if(e.cool<=0){e.echoTurn=(e.echoTurn||0)+1;if(e.phase2||e.echoTurn%2===0){e.begin(e.echoTurn%2===0?throneLanes:crownBurst);return;}}devourer.ai(e,dt);},draw(c,e){devourer.draw(c,e);c.fillStyle='#d2ad68';c.beginPath();c.moveTo(-35,-40);c.lineTo(-43,-65);c.lineTo(-16,-51);c.lineTo(0,-72);c.lineTo(16,-51);c.lineTo(43,-65);c.lineTo(35,-40);c.closePath();c.fill();c.fillStyle='#463344';c.fillRect(-31,-45,62,5);}};
export const BOSSES = { archivist, sovereign, roadwarden, hollowstag, gravekeeper, toadking, artificer, rimetroll, mirrorknight, thornwing, colossus, bogmother, clockwork, frostwraith, seraph, devourer };
for(const [id,type] of Object.entries(BOSSES))type.hurtId=id;
turret.hurtId='turret';
for (const b of Object.values(BOSSES)) for (const [k, a] of Object.entries(b.attacks)) a.name = k;

// Additional telegraphed patterns. Existing signature moves stay in the rotation.
// Different regional hazards demand different spacing; each has a punish window.
export function challengeType(type, pattern, elite=false) {
  const original=type.ai;
  const style=pattern||({skeleton:'bones',blood_knight:'fire',necromancer:'pillar',bat:'roots',ghost:'nova',gargoyle:'steam'}[type.base||type.hurtId]||'bones');
  const sequence=[
    {name:'delayed pursuit',heavy:true,windup:780,active:180,recover:elite?650:850,dmg:0,track:true,
      onStart:e=>{const x=player.x;for(const [i,dx] of [0,-85,85].entries())groundHazard(x+dx,style,style==='fire'||style==='poison'?20:65,{warn:500+i*200,active:270,dmg:elite?9:15,w:38});}},
    {name:'rolling barrage',windup:560,active:240,recover:elite?700:900,dmg:0,
      onStart:e=>{const x=player.x,dir=Math.sign(x-e.wx)||1;for(let i=0;i<(elite?3:5);i++)groundHazard(x+dir*(i-1)*65,style,style==='fire'||style==='poison'?20:80,{warn:550+i*150,active:260,dmg:elite?8:14,w:34});}},
    {name:'crossfire',heavy:true,windup:850,active:160,recover:1050,dmg:0,
      onStart:e=>{const a=Math.atan2(player.y-e.y,player.x-e.wx);for(let i=-1;i<=1;i++)shoot(e,a+i*.32,4.2,{dmg:elite?8:13,r:5,col:'#ffb36a',life:150});}}
  ];
  return {...type,ai(e,dt){
    const {dist,dy}=e.toPlayer();
    if(e.cool<=0&&dist<360&&Math.abs(dy)<150&&!e.hidden){
      e.challengeTurn=(e.challengeTurn||0)+1;
      if(e.challengeTurn%(elite?4:3)===0){
        const i=(Math.floor(e.challengeTurn/(elite?4:3))-1+(e.phase2?1:0))%sequence.length;
        e.begin(sequence[i]);return;
      }
    }
    original(e,dt);
  }};
}

// Cosmetic armour, masks and magical apparatus keep the original body and weapon motion.
// Draw behind / over the original rig without changing the damageable silhouette or ground anchor.
export function distinctMiniBoss(type, id) {
  const palettes={
    road:['#532c24','#c99552','#ffca74'],keep:['#390b20','#a72f40','#ff465d'],
    wood:['#2c4024','#6c8b42','#bcf17b'],crypt:['#3e354d','#b4a58a','#d6c3ff'],
    swamp:['#354821','#849b3d','#bfff43'],clock:['#493124','#b57532','#ffbf53'],
    frost:['#29485e','#94c9e6','#d9f8ff'],sanctuary:['#594526','#dfbd69','#fff0b4'],
    abyss:['#241438','#7553a6','#c78aff']
  };
  const [dark,metal,light]=palettes[id]||palettes.road, base=type.draw;
  const poly=(c,pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
  return {...type,draw(c,e){
    const t=e.animT, pulse=.65+.35*Math.sin(t*.075), hw=type.w/2, hh=type.h/2;
    c.save();
    // Region-specific back silhouette: cloak, thorns, ice, halo or orbiting machinery.
    if(id==='road'||id==='keep'||id==='crypt'){
      poly(c,[[-hw*.65,-hh*.62],[-hw*1.05,hh*.73],[-hw*.25,hh*.45],[hw*.3,hh*.7],[hw*.45,-hh*.55]],dark);
      c.strokeStyle=metal;c.lineWidth=1.7;c.beginPath();c.moveTo(-hw*.6,-hh*.45);c.lineTo(-hw*.95,hh*.68);c.stroke();
    }else if(id==='wood'||id==='frost'){
      for(let i=0;i<5;i++){const x=-hw*.75+i*hw*.32,y=-hh*.45;poly(c,[[x-5,y+8],[x-10,y-8-i%2*7],[x+2,y-4],[x+6,y+8]],i%2?metal:dark);}
    }else if(id==='clock'||id==='sanctuary'||id==='abyss'){
      c.strokeStyle=metal;c.lineWidth=2;c.globalAlpha*=pulse;c.beginPath();c.ellipse(0,-hh*.18,hw*.95,hh*.85,0,0,Math.PI*2);c.stroke();
      for(let i=0;i<6;i++){const a=t*.025+i*Math.PI/3,x=Math.cos(a)*hw*.95,y=Math.sin(a)*hh*.85-hh*.18;poly(c,[[x,y-4],[x+4,y],[x,y+4],[x-4,y]],light);}
    }else if(id==='swamp'){
      for(let i=0;i<5;i++){const x=(i-2)*hw*.32,y=-hh*.42+Math.sin(t*.07+i)*4;c.fillStyle=dark;c.beginPath();c.arc(x,y,6+i%2*3,0,Math.PI*2);c.fill();c.fillStyle=light;c.beginPath();c.arc(x+1,y-2,2,0,Math.PI*2);c.fill();}
    }
    c.restore();base(c,e);
    if(e.hidden)return;
    c.save();
    // Distinct heraldic marks placed on the torso rather than over weapon or feet.
    const cy=id==='abyss'?0:-hh*.1, r=Math.min(8,hw*.35);
    c.strokeStyle=metal;c.lineWidth=2;c.fillStyle=dark;c.beginPath();c.moveTo(0,cy-r);c.lineTo(r,cy);c.lineTo(0,cy+r);c.lineTo(-r,cy);c.closePath();c.fill();c.stroke();
    c.strokeStyle=light;c.lineWidth=1.5;c.beginPath();
    if(id==='road'){c.moveTo(-r*.5,cy);c.lineTo(r*.5,cy);c.moveTo(0,cy-r*.6);c.lineTo(0,cy+r*.6);}
    else if(id==='keep'){c.moveTo(-r*.55,cy-r*.4);c.lineTo(0,cy+r*.55);c.lineTo(r*.55,cy-r*.4);}
    else if(id==='wood'){c.moveTo(0,cy+r*.55);c.lineTo(0,cy-r*.55);c.moveTo(-r*.45,cy);c.lineTo(0,cy-r*.25);c.lineTo(r*.45,cy);}
    else if(id==='crypt'){c.arc(0,cy-r*.12,r*.33,0,Math.PI*2);c.moveTo(-r*.4,cy+r*.4);c.lineTo(r*.4,cy+r*.4);}
    else if(id==='swamp'){c.arc(0,cy,r*.45,0,Math.PI*1.7);}
    else if(id==='clock'){for(let i=0;i<4;i++){const a=i*Math.PI/2;c.moveTo(Math.cos(a)*r*.2,cy+Math.sin(a)*r*.2);c.lineTo(Math.cos(a)*r*.65,cy+Math.sin(a)*r*.65);}}
    else if(id==='frost'){for(let i=0;i<3;i++){const a=i*Math.PI/3;c.moveTo(-Math.cos(a)*r*.65,cy-Math.sin(a)*r*.65);c.lineTo(Math.cos(a)*r*.65,cy+Math.sin(a)*r*.65);}}
    else if(id==='sanctuary'){c.moveTo(0,cy-r*.65);c.lineTo(0,cy+r*.65);c.moveTo(-r*.55,cy-r*.15);c.lineTo(r*.55,cy-r*.15);}
    else{c.arc(0,cy,r*.45,0,Math.PI*2);c.moveTo(0,cy-r*.4);c.lineTo(0,cy+r*.4);}
    c.stroke();c.restore();
  }};
}
