// The nine actives of the ascended classes (Soulreaver, Bloodsovereign, Voidlord) — see CLASSES in classes.js.
import { classFx, hasSpec, nodeRank, skillDmg, skillHit } from './classes.js';
import { addFx, drawBat } from './skills.js';
import { art } from './weaponarts.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { updateSouls } from '../ui/hud.js';

// Same rules as every class skill: damage from skillDmg (attributes, ranks, gear), hits through skillHit (crits,
// armor, life steal, Killshot…); Soul Reap and Crimson Tide are also performed with your weapon's art.


const foes = () => game.enemies.filter(e => !e.dead && !e.hidden);
const heal = n => { if (n <= 0 || player.dead) return 0; const before = player.hp; player.hp = Math.min(player.maxHp, player.hp + n); if (S.updateHP) S.updateHP(); return n - (player.hp - before); };   // returns overheal
const feet = () => player.y + player.h / 2;
function ring(x, y, col, R, ms = 380, flat = .35) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(sx, y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
const run = (id, col) => (e, dmg) => skillHit(e, dmg, id, col);
const asc = { thralls: null, eternal: null };
export function resetAscended() { asc.thralls = null; asc.eternal = null; }

export const ASC_CAST = {
  // 💀 a giant spectral scythe sweeps both sides; each foe cut heals and gives a soul
  reap(r, k) {
    const d = skillDmg('reap', r) * k, sweep = (m, delay) => game.later(delay, () => {
      shake.t = Math.max(shake.t, 7);
      const x = player.x, y = player.y;
      addFx({ t: 0, update(dt) { this.t += dt; return this.t < 360; },
        draw() { const kk = this.t / 360, sx = worldToScreen(x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - kk; ctx.strokeStyle = '#e8d0ff'; ctx.lineWidth = 10 * (1 - kk) + 2;
          ctx.beginPath(); ctx.arc(sx, y - 6, 70 + kk * 120, -Math.PI * .95, Math.PI * .95 * (kk * 2 - 1)); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); } });
      art({ mode: 'area', R: 220, D: d * m, col: '#e8d0ff', label: delay === 0, onHit(e, got) { if (got) { heal(Math.round(player.maxHp * .03)); player.souls = (player.souls || 0) + 1; updateSouls(); addPart(e.wx, e.y, '#e8d0ff', 6, 3); } } }, run('reap', '#e8d0ff'));
    });
    sweep(1, 0);
    const t = nodeRank('twinreap'); if (t) sweep([.5, .75, 1][t - 1], 320);
  },
  // 🔱 untouchable; foes near you burn
  eternal(r, k) {
    const ms = (2 + .5 * r) * 1000, d = skillDmg('eternal', r) * k, rad = nodeRank('radiance');
    player.iframes = Math.max(player.iframes, ms); asc.eternal = { t: ms, tick: 0, d, heal: rad ? [.3, .45, .6][rad - 1] * player.maxHp / (ms / 300) : 0 };
    flash('#e8d0ff', .25); floatTxt(player.x, player.y - 64, 'ETERNAL GUARD', '#e8d0ff');
  },
  // 🌠 soul bolts rain on foes around you
  storm(r, k) {
    const d = skillDmg('storm', r) * k, n = 10 + 4 * nodeRank('tempest'), ts = foes().filter(e => Math.abs(e.wx - player.x) < 420 && Math.abs(e.y - player.y) < 260);
    if (!ts.length) return false;
    for (let i = 0; i < n; i++) game.later(i * 80, () => {
      const live = ts.filter(e => !e.dead); const e = live[i % Math.max(1, live.length)]; if (!e) return;
      const x = e.wx + (Math.random() - .5) * 16, y0 = e.y - 220;
      addFx({ t: 0, update(dt) { this.t += dt; if (this.t >= 180 && !this.hit) { this.hit = true; if (!e.dead) skillHit(e, d, 'storm', '#e0c8ff'); addPart(x, e.y, '#e8d0ff', 6, 3); } return this.t < 260; },
        draw() { const kk = Math.min(1, this.t / 180), sx = worldToScreen(x), y = y0 + (e.y - y0) * kk; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#e8d0ff'; ctx.globalAlpha = .8; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, y - 26); ctx.lineTo(sx, y); ctx.stroke(); ctx.restore(); glow(sx, y, '#e8d0ff', 9, .7); } });
    });
    floatTxt(player.x, player.y - 64, 'SOUL STORM', '#e8d0ff');
  },

  // 🌊 weapon strike, then a blood wave through every foe
  crimson(r, k) {
    const d = skillDmg('crimson', r) * k, dir = player.dir, x0 = player.x, y = player.y, hit = new Set(), tor = nodeRank('torrent');
    art({ mode: 'strike', D: d * .5, col: '#ff3a4a', label: true, onHit(e, got) { if (got) heal(Math.round(got * .2)); } }, run('crimson', '#ff3a4a'));
    addFx({ t: 0, x: x0, update(dt) { this.t += dt; this.x += dir * 7 * dt / 16.7;
        for (const e of foes()) if (!hit.has(e) && Math.abs(e.wx - this.x) < 26 && Math.abs(e.y - y) < 50) { hit.add(e); const got = skillHit(e, d, 'crimson', '#ff3a4a'); heal(Math.round(got * .2)); if (!e.isBoss) e.vx += dir * 4; }
        if (tor && Math.floor(this.t / 90) !== Math.floor((this.t - dt) / 90)) pool(this.x, feet(), d * [.15, .25, .35][tor - 1]);
        return this.t < 750; },
      draw() { const sx = worldToScreen(this.x), kk = this.t / 750; ctx.save(); ctx.globalAlpha = 1 - kk * .6; ctx.fillStyle = '#b8101e'; ctx.beginPath(); ctx.moveTo(sx - dir * 22, y + 20); ctx.quadraticCurveTo(sx, y - 40, sx + dir * 16, y + 20); ctx.fill(); ctx.fillStyle = '#ff5a6a'; ctx.beginPath(); ctx.moveTo(sx - dir * 8, y + 20); ctx.quadraticCurveTo(sx + dir * 2, y - 22, sx + dir * 12, y + 20); ctx.fill(); ctx.restore(); } });
  },
  // 💉 heal and a damage surge; Overflow turns overheal into a ward
  transfuse(r) {
    const over = heal(Math.round(player.maxHp * (.25 + .05 * r))), o = nodeRank('overflow');
    classFx.transfuse = 6000; addPart(player.x, player.y, '#ff3a4a', 16, 4); floatTxt(player.x, player.y - 64, 'TRANSFUSION', '#ff5a6a');
    if (o && over > 0) { const cap = Math.round(player.maxHp * [.3, .45, .6][o - 1]), hp = Math.min(cap, Math.round(over)); classFx.ward = { hp, max: hp, t: 8000, reflect: 0 }; floatTxt(player.x, player.y - 50, 'WARD ' + hp, '#ffd27a'); }
  },
  // 🦇 blood bats that bite the nearest foe and heal you
  thralls(r, k) {
    asc.thralls = { n: 3 + nodeRank('brood'), d: skillDmg('thralls', r) * k, t: 12000, cd: [], ang: 0 };
    floatTxt(player.x, player.y - 64, 'BLOOD THRALLS', '#ff5a6a');
  },

  // ⚫ a black hole drags foes in, then collapses
  singularity(r, k) {
    const c = nodeRank('collapse'), d = skillDmg('singularity', r) * k * (1 + .2 * c), R = 160 + 40 * c;
    const t = foes().filter(e => (e.wx - player.x) * player.dir > 0 && Math.abs(e.wx - player.x) < 360 && Math.abs(e.y - player.y) < 140).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const x = t ? t.wx : player.x + player.dir * 200, y = t ? t.y : player.y - 10;
    addFx({ t: 0, k2: 0, update(dt) { this.t += dt;
        if (this.t < 2000) { for (const e of foes()) { const dx = x - e.wx, dy = y - e.y, dd = Math.hypot(dx, dy); if (dd < 240 && dd > 8 && !e.isBoss) { e.wx += dx / dd * 2.2; e.vx *= .8; } }
          if ((this.k2 += dt) >= 200) { this.k2 = 0; for (const e of foes()) if (Math.hypot(e.wx - x, e.y - y) < 70) skillHit(e, d * .03, 'singularity', '#c080ff'); } }
        else if (!this.boom) { this.boom = true; shake.t = Math.max(shake.t, 10); ring(x, y, '#a06aff', R, 450, .7); addPart(x, y, '#c080ff', 24, 7); for (const e of foes()) if (Math.hypot(e.wx - x, e.y - y) < R) skillHit(e, d, 'singularity', '#c080ff'); }
        return this.t < 2100; },
      draw() { const sx = worldToScreen(x), kk = Math.min(1, this.t / 300); ctx.save(); ctx.fillStyle = '#05000a'; ctx.beginPath(); ctx.arc(sx, y, 16 * kk, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a06aff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(sx, y, (26 + i * 14) * kk, (8 + i * 4) * kk, this.t * .004 * (i % 2 ? 1 : -1), 0, Math.PI * 1.6); ctx.stroke(); } ctx.restore(); glow(sx, y, '#8a3aff', 30 * kk, .35); } });
    floatTxt(player.x, player.y - 64, 'SINGULARITY', '#c080ff');
  },
  // ⏳ everything on screen freezes
  timestop(r) {
    const ms = (2.5 + .25 * r) * 1000, rw = nodeRank('rewind');
    for (const e of foes()) if (Math.abs(e.wx - player.x) < 700) { if (e.isBoss) e.slowT = Math.max(e.slowT || 0, ms); else e.frozen = Math.max(e.frozen || 0, ms); }
    flash('#a06aff', .35); floatTxt(player.x, player.y - 64, 'TIME STOP', '#c8a8ff');
    if (rw) { const f = [.15, .25, .35][rw - 1]; heal(Math.round(player.maxHp * f)); player.mp = Math.min(player.maxMp, player.mp + Math.round(player.maxMp * f)); if (S.updateMP) S.updateMP(); }
    addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; }, draw() { ctx.save(); ctx.globalAlpha = .1 * (1 - this.t / ms); ctx.fillStyle = '#6a4aaa'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); } });
  },
  // 💠 a void beam forward (Prism: two angled beams too)
  beam(r, k) {
    const d = skillDmg('beam', r) * k, p = nodeRank('prism'), dir = player.dir, angs = p ? [0, -.22, .22] : [0], mul = [1, [.5, .75, 1][p - 1] || 0, [.5, .75, 1][p - 1] || 0];
    addFx({ t: 0, k2: 0, update(dt) { this.t += dt; player.vx *= .5;
        if ((this.k2 += dt) >= 120) { this.k2 = 0;
          angs.forEach((a, i) => { const c = Math.cos(a), s = Math.sin(a);
            for (const e of foes()) { const dx = (e.wx - player.x) * dir, dy = e.y - (player.y - 8); const along = dx * c + dy * s, across = Math.abs(-dx * s + dy * c); if (along > 0 && along < 600 && across < 18 + e.h / 2) skillHit(e, d * mul[i], 'beam', '#c080ff'); } }); }
        return this.t < 1200; },
      draw() { const sx = worldToScreen(player.x), y = player.y - 8; ctx.save(); ctx.globalCompositeOperation = 'lighter';
        angs.forEach((a, i) => { const w = (i ? 8 : 14) * (1 + Math.sin(this.t * .05) * .15); ctx.strokeStyle = '#8a3aff'; ctx.globalAlpha = .55; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(sx + dir * 14, y); ctx.lineTo(sx + dir * Math.cos(a) * 600, y + Math.sin(a) * 600); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = .9; ctx.lineWidth = w * .25; ctx.stroke(); });
        ctx.restore(); } });
    floatTxt(player.x, player.y - 64, 'ANNIHILATION', '#c080ff');
  },
};

// blood pool left by Torrent
function pool(x, y, d) {
  addFx({ t: 0, k2: 0, update(dt) { this.t += dt; if ((this.k2 += dt) >= 500) { this.k2 = 0; for (const e of foes()) if (Math.abs(e.wx - x) < 26 && Math.abs(e.y + e.h / 2 - y) < 30) skillHit(e, d, 'crimson', '#cc2244'); } return this.t < 3000; },
    draw() { ctx.save(); ctx.globalAlpha = .55 * (1 - this.t / 3000); ctx.fillStyle = '#8a0a18'; ctx.beginPath(); ctx.ellipse(worldToScreen(x), y - 2, 22, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
}

// per frame: Eternal Guard's burning aura, the blood thralls
export function updateAscended(dt) {
  const eg = asc.eternal;
  if (eg) { eg.t -= dt; if ((eg.tick += dt) >= 300) { eg.tick = 0; for (const e of foes()) if (Math.abs(e.wx - player.x) < 70 && Math.abs(e.y - player.y) < 60) skillHit(e, eg.d, 'eternal', '#e8d0ff'); if (eg.heal) heal(Math.round(eg.heal)); } if (eg.t <= 0) asc.eternal = null; }
  const th = asc.thralls;
  if (th) {
    if (!(hasSpec('bloodlord') && player.hp > player.maxHp * .5)) th.t -= dt;
    th.ang += dt * .004;
    if (th.t <= 0 || player.dead) { asc.thralls = null; return; }
    for (let i = 0; i < th.n; i++) {
      th.cd[i] = (th.cd[i] || i * 230) - dt; if (th.cd[i] > 0) continue;
      const x = player.x + Math.cos(th.ang + i * 6.28 / th.n) * 40, y = player.y - 20 + Math.sin(th.ang * 1.3 + i) * 12;
      const e = foes().filter(o => Math.hypot(o.wx - x, o.y - y) < 220).sort((a, b) => Math.hypot(a.wx - x, a.y - y) - Math.hypot(b.wx - x, b.y - y))[0];
      if (!e) { th.cd[i] = 200; continue; }
      th.cd[i] = 700; const got = skillHit(e, th.d, 'thralls', '#ff5a6a'); if (got) heal(Math.round(player.maxHp * .01));
      if (hasSpec('bloodlord') && !e.dead) e.bleed = { left: Math.round(th.d * .4), t: 2500, k: 0 };
      addPart(e.wx, e.y, '#c8101e', 4, 3);
    }
  }
}
export function drawAscended() {
  const eg = asc.eternal;
  if (eg) { const sx = worldToScreen(player.x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + Math.sin(eg.t * .02) * .2; ctx.strokeStyle = '#e8d0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, player.y, 34, 40, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(sx, player.y, '#e8d0ff', 40, .2); }
  const th = asc.thralls;
  if (th) for (let i = 0; i < th.n; i++) { const x = player.x + Math.cos(th.ang + i * 6.28 / th.n) * 40, y = player.y - 20 + Math.sin(th.ang * 1.3 + i) * 12; drawBat(worldToScreen(x), y, th.ang * 8 + i, 1, Math.cos(th.ang + i) > 0 ? -1 : 1); glow(worldToScreen(x), y, '#ff2a3a', 7, .4); }
}
