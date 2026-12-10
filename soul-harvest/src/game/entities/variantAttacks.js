// Signature attacks: every regional creature keeps its base creature's moves (so they stay readable) and adds one
import { ctx, enemyShots } from '../core/state.js';
import { addPart, worldToScreen } from '../core/util.js';
import { glow } from './enemy.js';
import { player } from './player.js';
import { game } from '../game.js';

// attack of its own, used when its condition fits (range, height). Projectiles can be cut out of the air, ducked or
// dodged like any enemy shot; ground eruptions are telegraphed by a wind-up. Element = the creature's affliction.


const dm = (e, n) => Math.round(n * (e.dmgMul || 1));
const aim = (e, yOff = -10) => Math.atan2(player.y + yOff - e.y, player.x - e.wx);
function shot(e, ang, speed, o) { enemyShots.push({ wx: e.wx + Math.cos(ang) * 14, y: e.y - 6 + Math.sin(ang) * 14, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 6, col: '#ffffff', life: 220, homing: 0, elem: e.type.elem, ...o, dmg: dm(e, o.dmg || 10) }); }
function zone(e, x, y, o) { enemyShots.push({ wx: x, y, vx: 0, vy: 0, r: 12, col: '#ffffff', life: 18, homing: 0, elem: e.type.elem, ...o, dmg: dm(e, o.dmg || 10) }); }
const feetOf = e => e.y + e.h / 2, pFeet = () => player.y + player.h / 2;

// shapes for the new shots
const D = {
  spike: col => (o, sx) => { const k = Math.min(1, (18 - o.life) / 5 + .2); ctx.save(); ctx.fillStyle = col; for (const d of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(sx + d - 4, o.y + 12); ctx.lineTo(sx + d, o.y + 12 - (d ? 20 : 28) * k); ctx.lineTo(sx + d + 4, o.y + 12); ctx.fill(); } ctx.restore(); },
  needle: col => (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(Math.atan2(o.vy, o.vx)); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -2); ctx.lineTo(-6, 2); ctx.fill(); ctx.restore(); },
  saw: col => (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(o.rot || 0); ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? o.r : o.r * 1.35; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.fillStyle = '#3a2a10'; ctx.beginPath(); ctx.arc(0, 0, o.r * .35, 0, Math.PI * 2); ctx.fill(); ctx.restore(); },
  cloud: col => (o, sx) => { ctx.save(); ctx.globalAlpha = Math.min(.55, o.life / 60); ctx.fillStyle = col; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx + (i - 1) * o.r * .6, o.y + Math.sin(o.life * .1 + i) * 2, o.r * .7, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); },
  bubble: col => (o, sx) => { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = .25; ctx.fillStyle = col; ctx.fill(); ctx.restore(); },
  feather: col => (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(Math.atan2(o.vy, o.vx)); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 8, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); glow(sx, o.y, col, 6, .35); },
  pool: col => (o, sx) => { ctx.save(); ctx.globalAlpha = Math.min(.6, o.life / 30); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(sx, o.y + o.r * .6, o.r * 1.4, o.r * .45, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); },
  pillar: col => (o, sx) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, o.life / 8); ctx.fillStyle = col; ctx.fillRect(sx - o.r * .6, o.y - 120, o.r * 1.2, 120 + o.r); ctx.restore(); glow(sx, o.y, col, o.r * 1.4, .6); },
  rift: col => (o, sx) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, o.y, o.r * (1.2 - o.life / 30), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(sx, o.y, col, o.r, .6); },
  wave: col => (o, sx) => { const s = Math.sign(o.vx) || 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(sx - s * 10, o.y, 18, s > 0 ? -1 : Math.PI - 1, s > 0 ? 1 : Math.PI + 1); ctx.stroke(); ctx.restore(); },
};
// a line of eruptions walking out from the creature
function eruptLine(e, n, step, dmg, col) {
  const dir = Math.sign(player.x - e.wx) || e.dir, y = feetOf(e) - 12, x0 = e.wx;
  for (let i = 0; i < n; i++) game.later(i * 90, () => { if (e.dead) return; zone(e, x0 + dir * (40 + i * step), y, { r: 12, dmg, col, life: 18, draw: D.spike(col) }); addPart(x0 + dir * (40 + i * step), y + 10, col, 3, 2); });
}
// a marked spot under the player that erupts when the wind-up ends
const markFx = col => (e, sx) => { if (e.state !== 'windup' || !e.marks) return; ctx.save(); ctx.globalAlpha = .4 + .5 * e.prog; ctx.strokeStyle = col; ctx.lineWidth = 2;
  for (const m of e.marks) { ctx.beginPath(); ctx.ellipse(worldToScreen(m.x), m.y, 14 + 8 * (1 - e.prog), 4, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); };
const aimLineFx = col => (e, sx) => { if (e.state !== 'windup' || !e.marks) return; const m = e.marks[0]; ctx.save(); ctx.globalAlpha = .2 + .5 * e.prog; ctx.strokeStyle = col; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(sx, e.y); ctx.lineTo(worldToScreen(m.x), m.y); ctx.stroke(); ctx.restore(); };
const markPlayer = (spread = [0]) => e => { e.marks = spread.map(o => ({ x: player.x + o, y: pFeet() - 4 })); };
const lob = (e, dist, o) => { const dir = Math.sign(player.x - e.wx) || e.dir, v = Math.sqrt(Math.max(40, dist) * .22); shot(e, dir > 0 ? -Math.PI / 4 : -3 * Math.PI / 4, v, { grav: .22, life: 300, ...o }); };

const SIG = {
  // ── skeletons ──
  bramble_husk: { when: (e, t) => e.onGround && t.dist > 50 && t.dist < 230, atk: { windup: 600, active: 60, recover: 500, dmg: 0, heavy: true, onStart: e => eruptLine(e, 5, 40, 11, '#6a9a3a') } },   // Root Snare
  crypt_ghoul: { when: (e, t) => e.onGround && t.dist > 50 && t.dist < 200, atk: { windup: 420, active: 900, recover: 500, dmg: 12, untilLand: true,                  // Pounce
    onStart: e => { e.vy = -7; e.vx = (Math.sign(player.x - e.wx) || e.dir) * 6.5; }, box: e => ({ x: e.wx + e.dir * 6, y: e.y, w: 30, h: 32 }),
    onLand: e => { if (e.state === 'active') { e.state = 'recover'; e.stateT = 0; addPart(e.wx, feetOf(e), '#6a6a5a', 6, 3); } } } },
  rot_walker: { when: (e, t) => e.onGround && t.dist < 300, atk: { windup: 650, active: 60, recover: 600, dmg: 0,                                       // Bile Lob
    onStart: e => { const dd = Math.abs(player.x - e.wx); for (const m of [.8, 1, 1.2]) lob(e, dd * m, { r: 7, dmg: 8, col: '#9acc33', onLand: o => zone(e, o.wx, o.y - 4, { r: 18, dmg: 5, col: '#88aa33', life: 150, draw: D.pool('#88aa33') }) }); } } },
  tinker_bones: { when: (e, t) => e.onGround && t.dist < 340 && Math.abs(t.dy) < 40, atk: { windup: 520, active: 60, recover: 500, dmg: 0,             // Saw Toss
    onStart: e => shot(e, (Math.sign(player.x - e.wx) || e.dir) > 0 ? -.3 : Math.PI + .3, 4.5, { grav: .3, roll: true, spin: true, r: 8, dmg: 11, col: '#d8b070', life: 170, draw: D.saw('#d8b070') }) } },
  frost_skeleton: { when: (e, t) => t.dist < 320, atk: { windup: 520, active: 60, recover: 500, dmg: 0,                                                 // Ice Shards
    onStart: e => { const a = aim(e); for (const o of [-.15, 0, .15]) shot(e, a + o, 5, { r: 5, dmg: 9, col: '#bfeaff', draw: D.needle('#dff4ff') }); } } },
  void_husk: { when: (e, t) => t.dist < 280, atk: { windup: 750, active: 60, recover: 600, dmg: 0, heavy: true, onWindup: markPlayer(),                 // Void Grasp: pulls you in, then bursts
    windupMove: (e) => { e.vx *= .7; if (e.marks && player.onGround) player.vx += Math.sign(e.marks[0].x - player.x) * .35; },
    onStart: e => { const m = e.marks[0]; zone(e, m.x, m.y - 14, { r: 26, dmg: 13, col: '#a050ff', life: 16, draw: D.rift('#a050ff') }); }, drawFx: markFx('#a050ff') } },

  // ── bats ──
  briar_bat: { when: (e, t) => t.d2 < 320, atk: { windup: 450, active: 60, recover: 500, dmg: 0,                                                        // Thorn Volley
    onStart: e => { const a = aim(e); for (const o of [-.2, 0, .2]) shot(e, a + o, 4.5, { r: 4, dmg: 7, col: '#9ac85a', draw: D.needle('#9ac85a') }); } } },
  plague_bat: { when: (e, t) => t.d2 < 260, atk: { windup: 400, active: 60, recover: 600, dmg: 0,                                                                     // Plague Cloud
    onStart: e => { const a = aim(e); for (const o of [-.4, 0, .4]) shot(e, a + o, 1.1, { r: 14, dmg: 6, col: 'rgba(160,210,60,.8)', life: 200, draw: D.cloud('rgba(150,200,60,1)') }); } } },
  brass_bat: { when: (e, t) => t.d2 < 220, atk: { windup: 500, active: 60, recover: 600, dmg: 0,                                                                       // Rivet Ring
    onStart: e => { for (let i = 0; i < 8; i++) shot(e, i / 8 * Math.PI * 2, 4, { r: 4, dmg: 7, col: '#ffd27a' }); } } },
  frost_bat: { when: (e, t) => Math.abs(t.dx) < 90 && t.dy > 40, atk: { windup: 350, active: 60, recover: 500, dmg: 0,                                                // Icicle Drop
    onStart: e => { for (const o of [-14, 0, 14]) enemyShots.push({ wx: e.wx + o, y: e.y + 10, vx: 0, vy: 2, grav: .35, r: 5, dmg: dm(e, 9), col: '#dff4ff', life: 160, homing: 0, elem: e.type.elem, draw: D.needle('#dff4ff') }); } } },
  void_bat: { when: (e, t) => t.d2 < 300, atk: { windup: 450, active: 300, recover: 500, dmg: 10,                                                       // Blink Bite: vanishes, reappears behind you
    onStart: e => { addPart(e.wx, e.y, '#a050ff', 8, 3); e.wx = player.x - player.dir * 40; e.y = player.y - 12; addPart(e.wx, e.y, '#a050ff', 8, 3); },
    move: e => { e.vx = Math.sign(player.x - e.wx) * 5; e.vy = Math.sign(player.y - 8 - e.y) * 2; }, box: e => ({ x: e.wx, y: e.y, w: 24, h: 20 }) } },

  // ── ghosts ──
  forest_wisp: { when: (e, t) => t.d2 < 320, atk: { windup: 550, active: 60, recover: 600, dmg: 0,                                                      // Spore Orbs
    onStart: e => { const a = aim(e); for (const o of [-.5, 0, .5]) shot(e, a + o, 2, { r: 6, dmg: 8, col: '#9aff8a', homing: .03, life: 260 }); } } },
  bog_wisp: { when: (e, t) => t.d2 < 300, atk: { windup: 500, active: 60, recover: 600, dmg: 0,                                                                       // Bubble Burst
    onStart: e => { const a = aim(e); for (let i = 0; i < 5; i++) shot(e, a + (i - 2) * .22, 1.4 + i * .15, { r: 7, dmg: 6, col: '#c8ff88', life: 240, draw: D.bubble('#c8ff88') }); } } },
  spark_wisp: { when: (e, t) => t.d2 < 360, atk: { windup: 600, active: 60, recover: 500, dmg: 0, onWindup: e => { e.marks = [{ x: player.x, y: player.y - 8 }]; },   // Spark Arc: aims, then a fast bolt
    onStart: e => { const m = e.marks[0]; shot(e, Math.atan2(m.y - e.y, m.x - e.wx), 11, { r: 5, dmg: 12, col: '#fff080' }); }, drawFx: aimLineFx('#fff080') } },
  rime_wraith: { when: (e, t) => t.d2 < 200, atk: { windup: 550, active: 60, recover: 700, dmg: 0, heavy: true,                                                       // Ice Ring
    onStart: e => { for (let i = 0; i < 8; i++) shot(e, i / 8 * Math.PI * 2, 3.2, { r: 5, dmg: 8, col: '#dff4ff', draw: D.needle('#dff4ff') }); } } },
  seraph_wisp: { when: (e, t) => t.d2 < 340, atk: { windup: 500, active: 60, recover: 600, dmg: 0,                                                      // Feather Fan
    onStart: e => { const a = aim(e); for (let i = 0; i < 5; i++) shot(e, a + (i - 2) * .15, 5, { r: 5, dmg: 8, col: '#fff4d0', draw: D.feather('#fff4d0') }); } } },
  void_wraith: { when: (e, t) => t.d2 < 360, atk: { windup: 600, active: 450, recover: 600, dmg: 0, heavy: true,                                         // Dark Stream
    onStart: e => { for (let i = 0; i < 5; i++) game.later(i * 90, () => { if (!e.dead) shot(e, aim(e), 5.5, { r: 6, dmg: 7, col: '#c080ff' }); }); } } },

  // ── knights ──
  brass_sentinel: { when: (e, t) => t.dist < 340 && Math.abs(t.dy) < 40, atk: { windup: 600, active: 60, recover: 700, dmg: 0, heavy: true,          // Cog Launcher
    onStart: e => { const dir = Math.sign(player.x - e.wx) || e.dir; for (const v of [4.5, 6]) shot(e, dir > 0 ? -.5 : Math.PI + .5, v, { grav: .3, roll: true, spin: true, r: 9, dmg: 13, col: '#d8a040', life: 200, draw: D.saw('#d8a040') }); } } },
  frostbound_knight: { when: (e, t) => e.onGround && t.dist > 50 && t.dist < 260, atk: { windup: 650, active: 60, recover: 700, dmg: 0, heavy: true, onStart: e => eruptLine(e, 4, 48, 14, '#bfeaff') } },   // Glacier Spikes
  radiant_sentinel: { when: (e, t) => t.dist < 360, atk: { windup: 800, active: 60, recover: 700, dmg: 0, heavy: true, onWindup: markPlayer([-60, 0, 60]),   // Sun Pillars
    onStart: e => { for (const m of e.marks) zone(e, m.x, m.y - 14, { r: 16, dmg: 14, col: '#fff0b0', life: 16, draw: D.pillar('#fff0b0') }); }, drawFx: markFx('#ffe08a') } },
  abyssal_knight: { when: (e, t) => e.onGround && t.dist < 320 && Math.abs(t.dy) < 40, atk: { windup: 650, active: 60, recover: 700, dmg: 0, heavy: true,   // Void Wave along the floor
    onStart: e => { const dir = Math.sign(player.x - e.wx) || e.dir; enemyShots.push({ wx: e.wx + dir * 20, y: feetOf(e) - 14, vx: dir * 5.5, vy: 0, r: 12, dmg: dm(e, 16), col: '#a050ff', life: 140, homing: 0, elem: e.type.elem, draw: D.wave('#a050ff') }); } } },

  // ── casters ──
  bog_witch: { when: (e, t) => t.dist < 380 && t.dist > 50, atk: { windup: 750, active: 60, recover: 700, dmg: 0, heavy: true, onWindup: markPlayer(),               // Mire Snare under your feet
    onStart: e => { const m = e.marks[0]; zone(e, m.x, m.y - 10, { r: 24, dmg: 12, col: '#88aa33', life: 26, draw: D.pool('#88aa33') }); }, drawFx: markFx('#aaff66') } },
  abyss_caller: { when: (e, t) => t.dist < 420 && t.dist > 50, atk: { windup: 800, active: 450, recover: 700, dmg: 0, heavy: true, onWindup: e => { e.marks = [{ x: player.x, y: player.y - 8 }]; },   // Eye Beam
    onStart: e => { const m = e.marks[0], a = Math.atan2(m.y - e.y, m.x - e.wx); for (let i = 0; i < 8; i++) game.later(i * 50, () => { if (!e.dead) shot(e, a, 9, { r: 5, dmg: 6, col: '#d080ff' }); }); }, drawFx: aimLineFx('#d080ff') } },

  // ── gargoyles ──
  tesla_drone: { when: (e, t) => t.d2 < 300 && t.dy > 20, atk: { windup: 550, active: 60, recover: 700, dmg: 0,                                                       // Tesla Burst
    onStart: e => { for (const a of [.7, 1.2, 1.94, 2.44]) shot(e, a, 6, { r: 5, dmg: 9, col: '#aee8ff' }); } } },
  frost_gargoyle: { when: (e, t) => t.d2 < 340, atk: { windup: 600, active: 60, recover: 800, dmg: 0, heavy: true,                                                    // Hail
    onStart: e => { for (let i = 0; i < 5; i++) game.later(i * 80, () => enemyShots.push({ wx: player.x + (i - 2) * 40, y: player.y - 220, vx: 0, vy: 1, grav: .3, r: 6, dmg: dm(e, 9), col: '#dff4ff', life: 200, homing: 0, elem: e.type.elem })); } } },
  marble_gargoyle: { when: (e, t) => t.d2 < 360, atk: { windup: 850, active: 60, recover: 800, dmg: 0, heavy: true, onWindup: markPlayer([-70, 0, 70]),              // Judgement
    onStart: e => { for (const m of e.marks) zone(e, m.x, m.y - 14, { r: 16, dmg: 14, col: '#fff0b0', life: 16, draw: D.pillar('#fff0b0') }); }, drawFx: markFx('#ffe08a') } },
};
export const SIGNATURE_NAMES = { bramble_husk: 'Root Snare', crypt_ghoul: 'Pounce', rot_walker: 'Bile Lob', tinker_bones: 'Saw Toss', frost_skeleton: 'Ice Shards', void_husk: 'Void Grasp', briar_bat: 'Thorn Volley', plague_bat: 'Plague Cloud', brass_bat: 'Rivet Ring', frost_bat: 'Icicle Drop', void_bat: 'Blink Bite', forest_wisp: 'Spore Orbs', bog_wisp: 'Bubble Burst', spark_wisp: 'Spark Arc', rime_wraith: 'Ice Ring', seraph_wisp: 'Feather Fan', void_wraith: 'Dark Stream', brass_sentinel: 'Cog Launcher', frostbound_knight: 'Glacier Spikes', radiant_sentinel: 'Sun Pillars', abyssal_knight: 'Void Wave', bog_witch: 'Mire Snare', abyss_caller: 'Eye Beam', tesla_drone: 'Tesla Burst', frost_gargoyle: 'Hail', marble_gargoyle: 'Judgement' };

// add the signature to each variant: when it's ready to attack and the condition fits, it sometimes uses it
export function applySignatures(ET) {
  for (const [id, sig] of Object.entries(SIG)) {
    const t = ET[id]; if (!t) continue;
    const base = t.ai;
    sig.atk.sig = id; t.signature = sig.atk;
    t.ai = (e, dt) => {
      // strict alternation: signature, then a normal attack, then the signature again (when it fits)
      if (e.cool <= 0 && !e.atk && !e.sigDone) { const info = e.toPlayer(); if (sig.when(e, info)) { e.sigDone = true; e.begin(sig.atk); return; } }
      base(e, dt);
      if (e.atk && !e.atk.sig) e.sigDone = false;
    };
  }
}
