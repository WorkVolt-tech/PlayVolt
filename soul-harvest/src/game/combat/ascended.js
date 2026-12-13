import {createBloodsovereignActives} from './bloodsovereignActiveRules.js';
import {createSoulreaverActives} from './soulreaverActiveRules.js';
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

function soulreaverActives(){return createSoulreaverActives({player,asc,treeRank:nodeRank,skillDmg,skillHit,art,later:(ms,fn)=>game.later(ms,fn),addFx,targets:()=>game.enemies,heal,grantSoul:()=>{player.souls=(player.souls||0)+1;updateSouls();},ctx,worldToScreen,glow,impact:n=>{shake.t=Math.max(shake.t,n);},flash,addPart,floatTxt});}
function bloodsovereignActives(){return createBloodsovereignActives({player,fx:classFx,asc,treeRank:nodeRank,skillDmg,skillHit,art,addFx,targets:()=>game.enemies,heal,ctx,worldToScreen,addPart,floatTxt});}
export const ASC_CAST = {
  reap(r,k){return soulreaverActives().handlers.reap(r,k);},
  eternal(r,k){return soulreaverActives().handlers.eternal(r,k);},
  storm(r,k){return soulreaverActives().handlers.storm(r,k);},

  crimson(r,k){return bloodsovereignActives().handlers.crimson(r,k);},
  transfuse(r,k){return bloodsovereignActives().handlers.transfuse(r,k);},
  thralls(r,k){return bloodsovereignActives().handlers.thralls(r,k);},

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

export function updateAscended(dt) {
  soulreaverActives().tick(dt);
  bloodsovereignActives().tick(dt);
}
export function drawAscended() {
  const eg = asc.eternal;
  if (eg) { const sx = worldToScreen(player.x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + Math.sin(eg.t * .02) * .2; ctx.strokeStyle = '#e8d0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, player.y, 34, 40, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(sx, player.y, '#e8d0ff', 40, .2); }
  const th = asc.thralls;
  if (th) for (let i = 0; i < th.n; i++) { const x = player.x + Math.cos(th.ang + i * 6.28 / th.n) * 40, y = player.y - 20 + Math.sin(th.ang * 1.3 + i) * 12; drawBat(worldToScreen(x), y, th.ang * 8 + i, 1, Math.cos(th.ang + i) > 0 ? -1 : 1); glow(worldToScreen(x), y, '#ff2a3a', 7, .4); }
}
