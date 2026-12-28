import {combatTargets,damageSoldier} from '../combat/summons.js';
import {attackBoxOverlap} from '../combat/enemyAttackRules.js';
import {createEndBossAttacks,applyEndBossForce} from '../combat/endBossAttacks.js';
import {createFinalRegionAttacks} from '../combat/finalRegionAttacks.js';
import {createLateBossAttacks} from '../combat/lateBossAttacks.js';
import {createMidBossAttacks} from '../combat/midBossAttacks.js';
import {createEarlyBossAttacks} from '../combat/earlyBossAttacks.js';
import {createChallengeAttacks,challengeAI} from '../combat/eliteEnemyRules.js';
import {BOSS_STATS} from '../combat/enemyCatalogue.js';
import {createHazard,advanceHazard,groundHazardOptions} from '../combat/hazardRules.js';
import {emitSharedAttack} from '../sharedCombat.js';
// The region bosses. Each has its own body, its own attacks and its own rhythm; every attack is telegraphed and
import { SOULS } from '../combat/souls.js';
import { S, VW, WORLD_W, cam, ctx, shake } from '../core/state.js';
import { addPart, worldToScreen } from '../core/util.js';
import { Enemy, boxHitsPlayer, ease, glow, glowStroke, lerp, shockwave, shoot, swingAngle } from './enemy.js';
import { ET } from './enemyTypes.js';
import { player } from './player.js';
import * as gothic from './gothicBosses.js';
import { game } from '../game.js';
import { surfaceAt } from '../world/level.js';

// leaves a punish window. Below half health each one adds a twist (phase 2).
//
// Ground hazards (spikes, pillars, falling bones, tentacles…) are shared: hazard() marks a spot, shows a warning
// for `warn` ms, then strikes for `active` ms. Single-hit hazards hurt once; `tick` hazards hurt every tick ms.

// ── hazards ──────────────────────────────────────
export const hazards = [];
export function hazard(o) { const h=createHazard(o);hazards.push(h);const {x,top,w,floor,style,ceil,warn,active,dmg,tick}=h;emitSharedAttack('hazard',null,{x,y:top,w,h:h.h,floor,style,ceil,warn,active,dmg,tick}); }
export function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h=hazards[i];
    // Preserve original solo contact state (h.hit/h.tickT) and damage path.
    h.soldierContacts??=Object.create(null);
    const contacts=[{state:h,eligible:()=>!player.dead,overlaps:boxHitsPlayer},...combatTargets().map(s=>({soldier:s,state:h.soldierContacts[s.combatId]??={hit:false},eligible:()=>s.hp>0,overlaps:b=>attackBoxOverlap(b,s)}))];
    if(advanceHazard(h,dt,contacts,{
      onFire:h=>{if(h.onFire)h.onFire(h);},
      onHit:(c,h)=>c.soldier?damageSoldier(c.soldier,h.dmg):player.takeDmg(h.dmg,h.x)
    }))hazards.splice(i,1);
  }
}
// a hazard standing on the ground under x (height h)
const floorAt = (x, y = player.y) => surfaceAt(x, y);
function groundHazard(x,style,h,opts={}){hazard(groundHazardOptions(surfaceAt,player.y,x,style,h,opts));}

export function drawHazards(rows=hazards,{particles=true}={}) {
  const now = Date.now();
  for (const h of rows) {
    if(h.contactOnly)continue;
    const sx = worldToScreen(h.x); if (h.style !== 'beam' && (sx < -80 || sx > VW + 80)) continue;
    const warn = h.t < h.warn, k = warn ? h.t / h.warn : Math.min(1, (h.t - h.warn) / 90), out = Math.max(0, (h.t - h.warn - h.active) / 260);
    ctx.save(); ctx.globalAlpha = 1 - out;
    switch (h.style) {
      case 'roots': {                                   // cracks glow, then thorned roots burst up
        if (warn) { ctx.fillStyle = `rgba(150,230,90,${.25 + k * .5})`; ctx.fillRect(sx - h.w / 2, h.floor - 3, h.w, 3); if (particles && Math.random() < .3) addPart(h.x + (Math.random() - .5) * h.w, h.floor, '#6a5a2a', 1, 1.5); break; }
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
        if (warn) { if (particles && Math.random() < .4) addPart(h.x + (Math.random() - .5) * 10, h.floor - 4, '#e8e0d0', 1, 1.2); break; }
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
const earlyBosses=createEarlyBossAttacks({
 target:()=>player,random:()=>Math.random(),addPart:(...args)=>addPart(...args),
 shake:n=>{shake.t=Math.max(shake.t,n);},
 shockwave:(...args)=>shockwave(...args),minionCount:()=>minions(),
 type:id=>ET[id],summon:(id,x,y)=>summon(ET[id],x,y),
 groundHazard:(e,...args)=>groundHazard(...args),
 shoot:(e,angle,speed,o)=>{
  const opts={...o};
  if(o.visual==='clod')opts.draw=clodShot;
  if(o.landEffect)opts.onLand=s=>earlyBosses.land(e,s);
  shoot(e,angle,speed,opts);
 }
});
const roadwarden = {
  ...BOSS_STATS.roadwarden,
  ...earlyBosses.groups.roadwarden,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state;
    if (pose === 'charge' && st === 'active') ctx.rotate(.2);
    gothic.roadwarden(ctx, e);
    glow(5, -27, e.phase2 ? '#ff5533' : '#ffaa44', 4, .8);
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
  ...BOSS_STATS.hollowstag,
  ...earlyBosses.groups.hollowstag,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, run = pose === 'ram' && st === 'active', moving = Math.abs(e.vx) > .3;
    let tilt = 0; if (pose === 'rear' && st === 'windup') tilt = -.55 * ease(e.prog); else if (pose === 'rear' && st === 'active') tilt = .1;
    ctx.rotate(tilt);
    const ph = e.animT * (run ? .45 : .2);
    const low = pose === 'ram' ? (st === 'windup' ? e.prog : st === 'active' ? 1 : 1 - e.prog) : 0, up = pose === 'toss' && st !== 'recover' ? (st === 'windup' ? e.prog * .4 : 1) : 0;
    const nx = 26, ny = -8, hx = nx + 14 + low * 6, hy = ny - 18 + low * 22 - up * 6;
    gothic.hollowstag(ctx, e, { ph, run, moving, rear: pose === 'rear' && st !== 'recover', low, up, hx, hy });
    glow(hx + 6, hy - 2, e.phase2 ? '#ffdd44' : '#9aff6a', 5, .9);
    ctx.save(); ctx.translate(hx, hy - 4); ctx.rotate(-.2 + low * 1.1 - up * .9);                          // antlers
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 2.5;
    for (const s of [1, .7]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8 * s, -22 * s); ctx.lineTo(-18 * s, -34 * s); ctx.moveTo(-6 * s, -16 * s); ctx.lineTo(4 * s, -30 * s); ctx.moveTo(-12 * s, -27 * s); ctx.lineTo(-26 * s, -26 * s); ctx.stroke(); }
    for (const [x, y] of [[-18, -34], [4, -30], [-26, -26]]) glow(x, y, '#9aff6a', 5, .6);
    ctx.restore();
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
  ...BOSS_STATS.gravekeeper,
  ...earlyBosses.groups.gravekeeper,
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
    gothic.gravekeeper(ctx, e, e.type.hurtId === 'archivist');
    glow(7, -23, e.phase2 ? '#ff6a3a' : '#c8e8ff', 3, .35);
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
const midBosses=createMidBossAttacks({
 target:()=>player,random:()=>Math.random(),addPart:(...args)=>addPart(...args),
 shake:n=>{shake.t=Math.max(shake.t,n);},shockwave:(...args)=>shockwave(...args),
 reel:(e,vx,vy)=>{player.vx=vx;player.vy=vy;},
 cameraY:()=>cam.y,surfaceAt:(...args)=>surfaceAt(...args),
 turretCount:()=>game.enemies.filter(m=>m.type===turret&&!m.dead).length,
 spawnTurret:(e,x,y,opts)=>{
  const t=new Enemy(turret,x,y,{minion:true,lvl:opts.level});t.rise=opts.rise;t.alertT=opts.alertT;t.cool=opts.cool;game.enemies.push(t);return t;
 },
 hazard:(e,o)=>hazard(o),groundHazard:(e,...args)=>groundHazard(...args),
 shoot:(e,angle,speed,o,origin=e)=>{
  const opts={...o};
  if(o.visual)opts.draw=({glob:globShot,bomb:bombShot,ice:iceShot})[o.visual];
  if(o.landEffect)opts.onLand=s=>midBosses.land(e,s);
  shoot(origin,angle,speed,opts);
 }
});
const toadking = {
  ...BOSS_STATS.toadking,
  ...midBosses.groups.toadking,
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
  ...BOSS_STATS.turret,
  ...midBosses.groups.turret,
  draw(ctx, e) {
    ctx.strokeStyle = '#6a4a1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-9, 13); ctx.moveTo(0, 2); ctx.lineTo(9, 13); ctx.moveTo(0, 2); ctx.lineTo(0, 13); ctx.stroke();
    ctx.fillStyle = '#a8783a'; ctx.beginPath(); ctx.arc(0, -2, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3a14'; ctx.fillRect(4, -5, 12, 5); const lit = e.state === 'windup'; glow(4, -3, lit ? '#ffcc66' : '#ff7a2a', 5, lit ? .9 : .5);
  },
};
const artificer = {
  ...BOSS_STATS.artificer,
  ...midBosses.groups.artificer,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, kneel = pose === 'kneel' && st !== 'recover' ? 6 : 0;
    ctx.translate(0, kneel);
    gothic.artificerLegs(ctx, e, kneel);
    ctx.save(); ctx.translate(-12, -6); ctx.rotate(e.animT * .08); ctx.fillStyle = '#8a6a2a'; for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-1.5, -8, 3, 3); } ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill(); ctx.restore();   // spring-gear on its back
    gothic.artificer(ctx, e);
    glow(8, -23, e.phase2 ? '#ff5533' : '#66ddff', 4, .4);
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
  ...BOSS_STATS.rimetroll,
  ...midBosses.groups.rimetroll,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, w = e.state === 'windup' ? e.prog : 0;
    gothic.rimetroll(ctx, e);
    let a1 = .9, a2 = 1.1;                                                                         // the two great arms
    if (pose === 'heave') { a1 = a2 = st === 'windup' ? lerp(.9, -2.2, ease(w)) : st === 'active' ? -.3 : .6; }
    else if (pose === 'pound') { a1 = a2 = st === 'windup' ? lerp(.9, -2.4, ease(w)) : st === 'active' ? 1.5 : 1.4; }
    else if (pose === 'leap' && st === 'active') { a1 = -1.8; a2 = -1.5; }
    gothic.trollArm(ctx, -10, a2, false); gothic.trollArm(ctx, 18, a1, true); gothic.rimetrollHead(ctx, e); glow(14, -28, e.phase2 ? '#ff6a3a' : '#ffffff', 3, .4);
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
const lateBosses=createLateBossAttacks({
 target:()=>player,random:()=>Math.random(),width:()=>WORLD_W,surfaceAt:(...args)=>surfaceAt(...args),
 addPart:(...args)=>addPart(...args),shake:n=>{shake.t=Math.max(shake.t,n);},
 hazard:(e,o)=>hazard(o),groundHazard:(e,...args)=>groundHazard(...args),
 shockwave:(e,radius,dmg,col,origin=e)=>shockwave(origin,radius,dmg,col),
 minionCount:()=>minions(),type:id=>ET[id],summon:(id,x,y)=>summon(ET[id],x,y),
 schedule:(ms,e,event)=>game.timers.push({t:ms,fn:()=>lateBosses.execute(e,event)}),
 shoot:(e,angle,speed,o)=>{
  const opts={...o};if(o.visual)opts.draw=({phantom:phantomShot,thorn:thornShot})[o.visual];
  shoot(e,angle,speed,opts);
 }
});
const mirrorknight = {
  ...BOSS_STATS.mirrorknight,
  ...lateBosses.groups.mirrorknight,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT;
    gothic.mirrorknight(ctx, e);
    glow(6, -31, e.phase2 ? '#ff6a9a' : '#7ad8ff', 4, .45);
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
  ...BOSS_STATS.thornwing,
  ...lateBosses.groups.thornwing,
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
  ...BOSS_STATS.colossus,
  ...lateBosses.groups.colossus,
  draw(ctx, e) {
    const bone = '#e8dcc0', dim = '#b8ac90', a = e.atk, pose = a && a.pose, p = e.prog, st = e.state;
    ctx.lineCap = 'round'; gothic.colossusBase(ctx, e);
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
const finalRegionBosses=createFinalRegionAttacks({
 target:()=>player,random:()=>Math.random(),width:()=>WORLD_W,surfaceAt:(...args)=>surfaceAt(...args),cameraY:()=>cam.y,
 addPart:(...args)=>addPart(...args),shake:n=>{shake.t=Math.max(shake.t,n);},
 hazard:(e,o)=>hazard(o),groundHazard:(e,...args)=>groundHazard(...args),shockwave:(...args)=>shockwave(...args),
 minionCount:()=>minions(),summon:(id,x,y)=>summon(ET[id],x,y),
 schedule:(ms,e,event)=>game.timers.push({t:ms,fn:()=>finalRegionBosses.execute(e,event)}),
 shoot:(e,angle,speed,o)=>{
  const opts={...o};if(o.visual)opts.draw=({glob:globShot,saw:sawShot})[o.visual];
  if(o.landEffect)opts.onLand=s=>finalRegionBosses.land(e,s);
  shoot(e,angle,speed,opts);
 }
});
const bogmother = {
  ...BOSS_STATS.bogmother,
  ...finalRegionBosses.groups.bogmother,
  draw(ctx, e) {
    const now = e.animT, sink = e.atk && e.atk.pose === 'sink' ? (e.state === 'windup' ? e.prog : e.state === 'active' ? 1 : 1 - e.prog) : 0;
    const base = e.h / 2;
    if (sink >= 1) {                                                   // under the bog: only ripples move
      ctx.strokeStyle = 'rgba(150,200,90,.7)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) { const r = 10 + ((now * 1.2 + i * 12) % 36); ctx.beginPath(); ctx.ellipse(0, base, r, r * .22, 0, 0, Math.PI * 2); ctx.stroke(); }
      return;
    }
    ctx.save(); ctx.beginPath(); ctx.rect(-80, -120, 160, base + 120); ctx.clip(); ctx.translate(0, sink * e.h);
    gothic.bogmother(ctx, e, base, now);
    glow(8, -31, e.phase2 ? '#ffaa33' : '#e8ff60', 4, .4);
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
  ...BOSS_STATS.clockwork,
  ...finalRegionBosses.groups.clockwork,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, hot = pose === 'charge' && st === 'recover';
    if (pose === 'charge' && st === 'active') ctx.rotate(.12);
    gothic.clockworkLegs(ctx, e);
    ctx.save(); ctx.translate(-14, -12); ctx.rotate(e.animT * (st === 'active' ? .3 : .04));   // gear on its back
    ctx.fillStyle = '#8a6a2a'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -19, 6, 6); } ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a3214'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.restore();
    gothic.clockwork(ctx, e, hot);
    glow(8, -34, hot ? '#ffffff' : e.phase2 ? '#ff4a2a' : '#ffaa33', 6, .8);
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
  ...BOSS_STATS.frostwraith,
  ...finalRegionBosses.groups.frostwraith,
  draw(ctx, e) {
    if (e.hidden) return;
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT;
    gothic.frostwraith(ctx, e);
    { const eye = e.phase2 ? '#ffffff' : '#7ad8ff'; glow(6, -33, eye, 3, .4); glow(-1, -33, eye, 3, .35); }
    let hy = 0, hx = 22, hy2 = 6;                                                     // floating hands
    if (pose === 'raise' && st !== 'recover') { hy = -46; hx = 16; hy2 = -40; }
    else if (pose === 'beam' && st !== 'recover') { hy = -8; hx = 30; hy2 = -4; }
    else { hy = Math.sin(t * .07) * 4; hy2 = 6 + Math.cos(t * .07) * 4; }
    for (const [x, y, near] of [[hx, hy, true], [-14, hy2, false]]) { glow(x, y, '#9fe0ff', 9, .5); gothic.wraithHand(ctx, x, y, near); }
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
const endBosses=createEndBossAttacks({
 target:()=>player,random:()=>Math.random(),surfaceAt:(...args)=>surfaceAt(...args),
 addPart:(...args)=>addPart(...args),shockwave:(...args)=>shockwave(...args),
 groundHazard:(e,...args)=>groundHazard(...args),
 force:(e,kind)=>applyEndBossForce(e,player,kind),
 schedule:(ms,e,event)=>game.timers.push({t:ms,fn:()=>endBosses.execute(e,event)}),
 shoot:(e,angle,speed,o)=>{
  const opts={...o};if(o.visual)opts.draw=({feather:featherShot,soul:soulShot})[o.visual];
  shoot(e,angle,speed,opts);
 }
},earlyBosses.groups.gravekeeper);
const seraph = {
  ...BOSS_STATS.seraph,
  ...endBosses.groups.seraph,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT, flap = pose === 'dive' && st === 'active' ? -.8 : pose === 'gust' && st === 'active' ? .9 : Math.sin(t * .12) * .25;
    glow(0, -48, '#ffe6a0', 16, .6); ctx.strokeStyle = '#ffe6a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -50, 12, 4, 0, 0, Math.PI * 2); ctx.stroke();   // halo
    for (const [s, len, a0] of [[-1, 50, -.5], [-1, 40, .3], [1, 50, -.5], [1, 40, .3]]) {    // four wings of feathers
      ctx.save(); ctx.translate(-4, -18); ctx.rotate(s * (a0 + flap * (s < 0 ? 1 : -1) * .5) + (s < 0 ? Math.PI : 0)); ctx.scale(1, s < 0 ? -1 : 1);
      gothic.seraphWing(ctx, len, s > 0);
      ctx.restore();
    }
    gothic.seraph(ctx, e);
    glow(7, -31, e.phase2 ? '#ff8a3a' : '#ffffff', 5, .8);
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
  ...BOSS_STATS.devourer,
  ...endBosses.groups.devourer,
  draw(ctx, e) {
    const pose = e.atk && e.atk.pose, st = e.state, t = e.animT;
    const open = pose === 'mouth' ? (st === 'windup' ? e.prog : st === 'active' ? 1 : 1 - e.prog) : .15 + Math.sin(t * .05) * .05;
    for (let i = 0; i < 7; i++) {                                                      // tentacle skirt
      const bx = -40 + i * 13, sway = Math.sin(t * .07 + i) * 10;
      gothic.devourerTentacle(ctx, bx, sway, i, 5.4 - Math.abs(i - 3) * .6);
    }
    gothic.devourer(ctx, e);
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
const archivist={...gravekeeper,...BOSS_STATS.archivist,...endBosses.groups.archivist,draw(c,e){gravekeeper.draw(c,e);c.strokeStyle='#d7bb80';c.lineWidth=2;c.beginPath();c.ellipse(0,-e.type.h*.32,22,10,0,0,Math.PI*2);c.stroke();for(let i=0;i<4;i++){c.save();const a=e.animT*.035+i*Math.PI/2;c.translate(Math.cos(a)*30,Math.sin(a)*18-18);c.rotate(a);c.fillStyle='#dfcaa1';c.fillRect(-5,-7,10,14);c.restore();}}};
const sovereign={...devourer,...BOSS_STATS.sovereign,...endBosses.groups.sovereign,draw(c,e){devourer.draw(c,e);c.fillStyle='#d2ad68';c.beginPath();c.moveTo(-35,-40);c.lineTo(-43,-65);c.lineTo(-16,-51);c.lineTo(0,-72);c.lineTo(16,-51);c.lineTo(43,-65);c.lineTo(35,-40);c.closePath();c.fill();c.fillStyle='#463344';c.fillRect(-31,-45,62,5);}};
export function bossShotRenderer(id){const rows={clod:clodShot,glob:globShot,bomb:bombShot,ice:iceShot,phantom:phantomShot,thorn:thornShot,saw:sawShot,feather:featherShot,soul:soulShot};return Object.hasOwn(rows,id)?rows[id]:null;}
export const BOSSES = { archivist, sovereign, roadwarden, hollowstag, gravekeeper, toadking, artificer, rimetroll, mirrorknight, thornwing, colossus, bogmother, clockwork, frostwraith, seraph, devourer };
for(const [id,type] of Object.entries(BOSSES))type.hurtId=id;
turret.hurtId='turret';
for (const b of Object.values(BOSSES)) for (const [k, a] of Object.entries(b.attacks)) a.name = k;

// Additional telegraphed patterns. Existing signature moves stay in the rotation.
// Different regional hazards demand different spacing; each has a punish window.
export function challengeType(type,pattern,elite=false){
 const original=type.ai,sequence=createChallengeAttacks(type,pattern,elite,{target:()=>player,shoot,groundHazard:(e,...args)=>groundHazard(...args)});
 return {...type,sharedChallengeAttacks:sequence,ai(e,dt){challengeAI(e,dt,sequence,elite,original);}};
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
