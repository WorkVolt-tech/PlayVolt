// Weapon arts — class skills change with the weapon you hold.
import { ammoHit } from './ranged.js';
import { addFx, missile } from './skills.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';
import { FAMILY } from '../loot/items.js';
import { classSoul } from '../loot/soulweapon.js';

//
// A class skill decides WHAT happens to the foes it reaches (Sundering Slam stuns, Blood Rend heals and bleeds,
// Venom Fan poisons, Glacial Prison freezes…). The weapon decides HOW the skill reaches them: Blood Rend is a
// sweeping cut with a sword, a long piercing thrust with a spear, a boomerang throw with an axe, a hail of arrows
// with a bow and a burst of rounds with a rifle. Each weapon has two arts:
//   strike — the skill aimed ahead of you (Rend, Fan, Comet, Shade Dash's finishing blow, Deadeye's marking shot, Spirits' volleys)
//   area   — the skill all around you (Slam, Glacial Prison, Iron Bastion's shove)
//
// Every art spends about the same damage budget on a single foe (arts that hit many foes hit each a little less),
// so no weapon is simply the best for a skill — it changes the shape, range and feel. Everything else still
// applies: attributes, tree ranks, the class's weapon-family bonus, crits, armor, Killshot, Sanguine Tide, skill
// life steal (all via skillHit), the weapon's radius / pierce / stagger affixes, loaded special ammo on firearms,
// the weapon's infused soul (once per cast), and kills count towards that weapon's mastery.


export const ARTS = {
  sword:      { strike: 'Crescent Cut',        area: 'Whirling Blade',    sDesc: 'a sweeping cut ahead',                         aDesc: 'a full spin cutting both sides', reach: 120 },
  greatsword: { strike: 'Headsman Cleave',     area: 'Earthsplitter',      sDesc: 'a slow overhead cleave that hits very hard',    aDesc: 'the blade driven into the ground — a wide quake', reach: 150 },
  scythe:     { strike: 'Reaping Hook',        area: 'Harvest Whirl',      sDesc: 'a hooked sweep that drags foes in',             aDesc: 'three whirling sweeps that pull foes close', reach: 140 },
  daggers:    { strike: 'Flurry',              area: 'Shadow Step',        sDesc: 'four lightning-fast stabs',                     aDesc: 'you blink between up to four foes, stabbing each', reach: 100 },
  spear:      { strike: 'Piercing Thrust',     area: 'Pinwheel',           sDesc: 'a long lunge that pierces every foe in line',   aDesc: 'the spear spun around you, pushing foes away', reach: 220 },
  axe:        { strike: 'Returning Axe',       area: 'Axe Cyclone',        sDesc: 'an axe thrown out and back, hitting twice',     aDesc: 'two axes orbit you twice', reach: 260 },
  gauntlets:  { strike: 'Three-Fist Rush',     area: 'Ground Breaker',     sDesc: 'a three-punch rush ending in an uppercut',      aDesc: 'a punch into the ground — shockwaves both ways', reach: 95 },
  whip:       { strike: 'Lash',                area: 'Circle Crack',       sDesc: 'a long crack — the tip hits hardest',           aDesc: 'a crack all around you — strongest at the edge', reach: 230 },
  bow:        { strike: 'Arrow Rain',          area: 'Rain of Arrows',     sDesc: 'three arrows fall on the nearest foe ahead',   aDesc: 'arrows rain on every foe around you', reach: 520 },
  crossbow:   { strike: 'Heavy Bolt',          area: 'Twin Bolts',         sDesc: 'one bolt that pierces the whole line',          aDesc: 'bolts fired both ways, piercing', reach: 480 },
  glock:      { strike: 'Double Tap ×2',       area: 'Spin Fire',          sDesc: 'four quick shots at the nearest foe',           aDesc: 'you spin, firing at every foe around you', reach: 420 },
  revolver:   { strike: 'Fan the Hammer',      area: 'Six for Six',        sDesc: 'six shots spread across foes ahead',            aDesc: 'one shot at each of the six closest foes', reach: 420 },
  machinegun: { strike: 'Bullet Hose',         area: 'Suppressing Sweep',  sDesc: 'a ten-round stream',                            aDesc: 'a stream swept across both sides', reach: 440 },
  rifle:      { strike: 'Three-Round Burst',   area: 'Back to Back',       sDesc: 'a tight burst that punches through one foe',     aDesc: 'a burst each way', reach: 500 },
  bazooka:    { strike: 'Rocket',              area: 'Rocket Jump',        sDesc: 'a rocket that explodes on the first foe',       aDesc: 'a rocket at your feet — you are thrown up, foes are blasted', reach: 480 },
  staff:      { strike: 'Soul Orb',            area: 'Nova',               sDesc: 'a slow orb that explodes',                      aDesc: 'a ring of force bursting out from you', reach: 420 },
  wand:       { strike: 'Seeker Bolts',        area: 'Bolt Storm',         sDesc: 'three homing bolts',                            aDesc: 'a homing bolt at each foe around you', reach: 420 },
};
export const weaponType = () => (S.ATK && S.ATK.type) || (S.kit && S.kit.gear && S.kit.gear.weapon && S.kit.gear.weapon.type) || 'sword';
export const artName = mode => (ARTS[weaponType()] || ARTS.sword)[mode];
export const artReach = () => (ARTS[weaponType()] || ARTS.sword).reach;
// the knight's cast pose for a class skill, by weapon kind (melee hacks, ranged points, magic palms)
export function artPose(mode) {
  const f = FAMILY[weaponType()];
  if (f === 'magic') return 'fire';
  if (f === 'firearm' || weaponType() === 'bow' || weaponType() === 'crossbow') return 'lightning';
  return mode === 'area' ? 'ice' : 'bone';
}

// ── helpers ──
const ks = () => (S.kit && S.kit.stats) || {};
const foes = () => game.enemies.filter(e => !e.dead && !e.hidden);
const radiusMul = () => 1 + (ks().radius || 0) / 100;
const kb = n => n * (1 + (ks().stagger || 0) / 100);
const ahead = (x, y, dir, range, h = 60, back = 12) => foes().filter(e => { const dx = (e.wx - x) * dir; return dx > -back && dx < range && Math.abs(e.y - y) < h; });
const around = (x, y, R, h = 90) => foes().filter(e => Math.abs(e.wx - x) < R && Math.abs(e.y - y) < h);
const closestTo = (list, x) => list.slice().sort((a, b) => Math.abs(a.wx - x) - Math.abs(b.wx - x));
export function hasTarget(mode, R) { const x = player.x, y = player.y; return mode === 'area' ? around(x, y, R || 160).length > 0 : ahead(x, y, player.dir, artReach(), 110).length > 0; }

function fx(ms, draw) { addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; }, draw() { draw(this.t / ms); } }); }
function slash(x, y, dir, R, col, a0 = -1.1, a1 = 1.0, ms = 240, w = 6) {
  fx(ms, k => { const sx = worldToScreen(x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = w * (1 - k * .5);
    ctx.beginPath(); if (dir > 0) ctx.arc(sx, y, R, a0, a1); else ctx.arc(sx, y, R, Math.PI - a1, Math.PI - a0); ctx.stroke(); ctx.restore(); });
}
function thrust(x, y, dir, len, col, ms = 200) {
  fx(ms, k => { const sx = worldToScreen(x), e = len * Math.min(1, k * 3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + dir * e, y); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx + dir * (e + 10), y); ctx.lineTo(sx + dir * e, y - 5); ctx.lineTo(sx + dir * e, y + 5); ctx.fill(); ctx.restore(); });
}
function ringFx(x, y, R, col, ms = 360, flat = .4) {
  fx(ms, k => { const sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(sx, y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
}
function tracer(x0, y0, x1, y1, col, ms = 110) {
  fx(ms, k => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(worldToScreen(x0), y0); ctx.lineTo(worldToScreen(x1), y1); ctx.stroke(); ctx.restore(); });
  addPart(x0, y0, '#fff2b0', 2, 2);
}
// a projectile drawn as an arrow, bolt, bullet, rocket, orb, axe or spark
function shot(o) {
  return missile({ wx: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r || 7, dmg: 0, life: o.life || 900, pierce: true, left: o.pierce || 1, homing: o.homing || 0, gravity: o.grav || 0, trailN: 6,
    onTick: o.tick,
    impact(m, e) { if (!e) { if (o.end && !m.ended) { m.ended = true; o.end(m.wx, m.y); } return; } o.hit(e, m); if (--m.left <= 0) { m.life = 0; if (o.end && !m.ended) { m.ended = true; o.end(m.wx, m.y); } } },
    draw() { drawShot(this, o.kind, o.col); } });
}
function drawShot(m, kind, col) {
  const sx = worldToScreen(m.wx), a = Math.atan2(m.vy, m.vx);
  ctx.save(); ctx.translate(sx, m.y);
  if (kind === 'axe') { ctx.rotate(m.t * .03); ctx.fillStyle = '#9aa0aa'; ctx.fillRect(-1.5, -9, 3, 18); ctx.fillStyle = '#d8dde4'; ctx.beginPath(); ctx.moveTo(1, -9); ctx.quadraticCurveTo(10, -4, 1, 1); ctx.fill(); ctx.restore(); glow(sx, m.y, col, 10, .35); return; }
  if (kind === 'orb' || kind === 'spark') { ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, m.y, col, kind === 'orb' ? 16 : 8, .7); glow(sx, m.y, '#ffffff', kind === 'orb' ? 6 : 3, .9); ctx.restore(); return; }
  ctx.rotate(a);
  if (kind === 'arrow' || kind === 'bolt') { ctx.strokeStyle = '#c8a878'; ctx.lineWidth = kind === 'bolt' ? 2.5 : 1.5; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.fillStyle = '#e8ecf0'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(5, -3); ctx.lineTo(5, 3); ctx.fill(); }
  else if (kind === 'rocket') { ctx.fillStyle = '#6a7a5a'; ctx.fillRect(-10, -3, 16, 6); ctx.fillStyle = '#c84a2a'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(6, -3); ctx.lineTo(6, 3); ctx.fill(); ctx.restore(); glow(sx - Math.cos(a) * 12, m.y - Math.sin(a) * 12, '#ffaa33', 8, .8); return; }
  else { ctx.fillStyle = '#fff2b0'; ctx.fillRect(-6, -1, 10, 2); }
  ctx.restore(); glow(sx, m.y, col, 6, .45);
}
function blast(x, y, R, col, cb) {
  ringFx(x, y, R, col, 380, .55); shake.t = Math.max(shake.t, 6); addPart(x, y, col, 16, 6); addPart(x, y, '#5a5a5a', 8, 3);
  for (const e of around(x, y, R, R * .7)) cb(e, Math.hypot(e.wx - x, e.y - y) < R * .45 ? 1 : .7);
}
const later = (ms, fn) => game.later(ms, fn);

// ── the arts ──
// c = { D (damage budget per foe), col, hit(e, mult, push) } — hit applies the class skill to a foe
const STRIKE = {
  sword(c, x, y, d) { slash(x, y - 6, d, 62, c.col); for (const e of ahead(x, y, d, 120)) c.hit(e, 1, 4); },
  greatsword(c, x, y, d) { later(170, () => { slash(x, y - 10, d, 78, c.col, -2.0, .9, 300, 10); shake.t = Math.max(shake.t, 6); for (const e of ahead(x, y, d, 150, 70)) c.hit(e, 1.3, 7); }); },
  scythe(c, x, y, d) { slash(x + d * 30, y - 6, -d, 70, c.col, -1.3, 1.3, 280, 5);
    for (const e of ahead(x, y, d, 140)) { c.hit(e, .9, 0); if (!e.isBoss) e.vx -= d * 4; } },
  daggers(c, x, y, d) { for (let i = 0; i < 4; i++) later(i * 70, () => { thrust(player.x, player.y - 4 + (i % 2 ? -6 : 4), player.dir, 50, c.col, 120); for (const e of ahead(player.x, player.y, player.dir, 100)) c.hit(e, .3, 1); }); },
  spear(c, x, y, d) { if (!c.still) player.vx = d * 6; thrust(x, y - 6, d, 200, c.col, 240);
    for (const e of ahead(x, y, d, 220, 40).slice(0, 3 + (ks().pierce || 0))) c.hit(e, 1, 6); },
  axe(c, x, y, d) { const hitOut = new Set(), hitBack = new Set();
    shot({ x: x + d * 12, y: y - 8, vx: d * 9, vy: 0, kind: 'axe', col: c.col, life: 1400, pierce: 99,
      tick(m) { if (!m.back && Math.abs(m.wx - x) > 250) m.back = true; if (m.back) { m.vx += (player.x > m.wx ? 1 : -1) * .9; m.vx = Math.max(-11, Math.min(11, m.vx)); m.vy = (player.y - 8 - m.y) * .1; if (Math.abs(m.wx - player.x) < 16) m.life = 0; m.hit.clear(); }
        for (const e of foes()) { const S2 = m.back ? hitBack : hitOut; if (!S2.has(e) && Math.abs(e.wx - m.wx) < e.w / 2 + 8 && Math.abs(e.y - m.y) < e.h / 2 + 8) { S2.add(e); c.hit(e, .5, 3); } } },
      hit() {} }); },
  gauntlets(c, x, y, d) { [.35, .35, .5].forEach((m, i) => later(i * 110, () => { const px = player.x, dd = player.dir; addPart(px + dd * 34, player.y - 6, c.col, 4, 3);
    for (const e of ahead(px, player.y, dd, 95)) { c.hit(e, m, i === 2 ? 2 : 2); if (i === 2 && !e.isBoss) e.vy = Math.min(e.vy || 0, -6); } if (i === 2) slash(px + dd * 20, player.y, dd, 30, c.col, -2.2, -.4, 200, 5); })); },
  whip(c, x, y, d) { fx(260, k => { const sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = c.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, y - 8);
      ctx.quadraticCurveTo(sx + d * 110, y - 60 * (1 - k), sx + d * 225, y - 4); ctx.stroke(); ctx.restore(); });
    addPart(x + d * 220, y - 4, '#ffffff', 5, 4);
    for (const e of ahead(x, y, d, 230, 55)) { const far = (e.wx - x) * d > 140; c.hit(e, far ? 1.25 : .6, far ? 3 : 1); } },
  bow(c, x, y, d) { const t = closestTo(ahead(x, y, d, 520, 160), x)[0]; const tx = t ? t.wx : x + d * 220, ty = t ? t.y : y;
    for (let i = 0; i < 3; i++) later(120 + i * 90, () => shot({ x: tx - d * 60 + (i - 1) * 14, y: ty - 260, vx: d * 2.2, vy: 11, r: 10, kind: 'arrow', col: c.col, life: 900, hit: e => c.hit(e, .42, 1) })); },
  crossbow(c, x, y, d) { shot({ x: x + d * 14, y: y - 8, vx: d * 15, vy: 0, kind: 'bolt', col: c.col, life: 700, pierce: 6 + (ks().pierce || 0), hit: e => c.hit(e, 1, 6) }); shake.t = Math.max(shake.t, 3); },
  glock(c, x, y, d) { for (let i = 0; i < 4; i++) later(i * 80, () => gunShot(c, player.x, player.y, player.dir, .3)); },
  revolver(c, x, y, d) { const ts = ahead(x, y, d, 420, 120); for (let i = 0; i < 6; i++) later(i * 70, () => { const t = ts.length ? ts[i % ts.length] : null; gunShot(c, player.x, player.y, player.dir, .22, t); }); },
  machinegun(c, x, y, d) { for (let i = 0; i < 10; i++) later(i * 55, () => gunShot(c, player.x, player.y, player.dir, .11, null, (Math.random() - .5) * .12)); },
  rifle(c, x, y, d) { for (let i = 0; i < 3; i++) later(i * 75, () => gunShot(c, player.x, player.y, player.dir, .38, null, 0, 2)); },
  bazooka(c, x, y, d) { if (!c.still) player.vx = -d * 4; shake.t = Math.max(shake.t, 6);
    shot({ x: x + d * 16, y: y - 10, vx: d * 8, vy: 0, kind: 'rocket', col: '#ffaa33', life: 900, hit() {}, end: (bx, by) => blast(bx, by, 90 * radiusMul(), c.col, (e, m) => c.hit(e, 1.1 * m, 7)) }); },
  staff(c, x, y, d) { shot({ x: x + d * 16, y: y - 14, vx: d * 5, vy: 0, kind: 'orb', col: c.col, life: 1300, hit() {}, end: (bx, by) => blast(bx, by, 75 * radiusMul(), c.col, (e, m) => c.hit(e, .95 * m, 5)) }); },
  wand(c, x, y, d) { for (let i = 0; i < 3; i++) later(i * 90, () => shot({ x: player.x + player.dir * 14, y: player.y - 12, vx: player.dir * 7, vy: (i - 1) * 2, kind: 'spark', col: c.col, homing: .14, life: 1100, hit: e => c.hit(e, .4, 1) })); },
};
// one bullet (hitscan): hits the first foe ahead (or `pierce` foes) — or a chosen target
function gunShot(c, x, y, d, m, target = null, spread = 0, pierce = 1) {
  const sy = y - 10, list = target ? [target] : closestTo(ahead(x, y, d, 440, 34 + Math.abs(spread) * 200), x).slice(0, pierce + (ks().pierce || 0));
  const end = list.length ? list[list.length - 1] : null;
  tracer(x + d * 18, sy, end ? end.wx : x + d * 440, end ? end.y : sy + spread * 440, c.col);
  shake.t = Math.max(shake.t, 1);
  for (const e of list) c.hit(e, m, 1.5);
}
const AREA = {
  sword(c, x, y, R) { slash(x, y - 6, 1, 60, c.col, -Math.PI, Math.PI, 300, 6); for (const e of around(x, y, R * .8, 70)) c.hit(e, 1, 5); },
  greatsword(c, x, y, R) { later(160, () => { ringFx(x, y + 18, R * 1.15, c.col, 420, .3); shake.t = Math.max(shake.t, 9); addPart(x, y + 16, '#8a7a6a', 16, 6); for (const e of around(x, y, R * 1.15, 75)) c.hit(e, 1.2, 8); }); },
  scythe(c, x, y, R) { for (let i = 0; i < 3; i++) later(i * 150, () => { slash(player.x, player.y - 6, i % 2 ? -1 : 1, 66, c.col, -Math.PI, Math.PI, 220, 4);
    for (const e of around(player.x, player.y, R * .85, 75)) { c.hit(e, .4, 0); if (!e.isBoss) e.vx += Math.sign(player.x - e.wx) * 3; } }); },
  daggers(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.2, 100), x).slice(0, 4); if (!ts.length) { slash(x, y, 1, 40, c.col, -Math.PI, Math.PI); return; }
    const x0 = player.x; ts.forEach((e, i) => later(i * 90, () => { if (e.dead) return; player.ghosts.push({ x: player.x, y: player.y, dir: player.dir, life: 10 }); player.x = e.wx - Math.sign(e.wx - x0 || 1) * 18; player.iframes = Math.max(player.iframes, 200); thrust(player.x, player.y - 4, Math.sign(e.wx - player.x) || 1, 30, c.col, 120); c.hit(e, .9, 2); }));
    later(ts.length * 90 + 40, () => { player.ghosts.push({ x: player.x, y: player.y, dir: player.dir, life: 10 }); }); },
  spear(c, x, y, R) { fx(320, k => { const sx = worldToScreen(x), a = k * Math.PI * 2; ctx.save(); ctx.globalAlpha = 1 - k * .7; ctx.strokeStyle = c.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx - Math.cos(a) * 90, y - Math.sin(a) * 30); ctx.lineTo(sx + Math.cos(a) * 90, y + Math.sin(a) * 30); ctx.stroke(); ctx.restore(); });
    for (const e of around(x, y, R * .7, 70)) c.hit(e, 1, 9); },
  axe(c, x, y, R) { const last = new Map();
    addFx({ t: 0, update(dt) { this.t += dt; for (let i = 0; i < 2; i++) { const a = this.t * .012 + i * Math.PI, ax = player.x + Math.cos(a) * 70, ay = player.y - 6 + Math.sin(a) * 26;
        for (const e of foes()) { if (Math.abs(e.wx - ax) < e.w / 2 + 12 && Math.abs(e.y - ay) < e.h / 2 + 12 && (last.get(e) || -1e9) + 260 < this.t) { last.set(e, this.t); c.hit(e, .3, 3); } } } return this.t < 1050; },
      draw() { for (let i = 0; i < 2; i++) { const a = this.t * .012 + i * Math.PI; drawShot({ wx: player.x + Math.cos(a) * 70, y: player.y - 6 + Math.sin(a) * 26, vx: 1, vy: 0, t: this.t }, 'axe', c.col); } } }); },
  gauntlets(c, x, y, R) { ringFx(x, y + 18, 40, c.col, 220, .3); shake.t = Math.max(shake.t, 7);
    for (const s of [-1, 1]) for (let i = 1; i <= 4; i++) later(i * 60, () => { const wx = x + s * i * R / 4; addPart(wx, y + 14, '#8a7a6a', 4, 4); for (const e of foes()) if (Math.abs(e.wx - wx) < R / 8 + e.w / 2 && Math.abs(e.y - y) < 60 && !e._gb) { e._gb = 1; c.hit(e, .9, 5); if (!e.isBoss) e.vy = Math.min(e.vy || 0, -5); } });
    later(320, () => foes().forEach(e => { e._gb = 0; })); },
  whip(c, x, y, R) { const r2 = R + 40; ringFx(x, y, r2, c.col, 300, .45);
    for (const e of around(x, y, r2, 80)) { const edge = Math.abs(e.wx - x) > r2 * .6; c.hit(e, edge ? 1.15 : .65, edge ? 3 : 1); } },
  bow(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.6, 160), x).slice(0, 6);
    ts.forEach((e, i) => { for (let j = 0; j < 2; j++) later(100 + i * 50 + j * 110, () => shot({ x: e.wx - 40, y: e.y - 260, vx: 1.6, vy: 11, kind: 'arrow', col: c.col, life: 900, hit: f => c.hit(f, .45, 1) })); }); },
  crossbow(c, x, y, R) { for (const d of [-1, 1]) shot({ x: x + d * 14, y: y - 8, vx: d * 15, vy: 0, kind: 'bolt', col: c.col, life: Math.max(300, R * 4.5), pierce: 5 + (ks().pierce || 0), hit: e => c.hit(e, .85, 5) }); shake.t = Math.max(shake.t, 3); },
  glock(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.6, 120), x).slice(0, 6), n = ts.length;   // six shots shared out: ~1.1× budget per foe, up to .45 each
    for (let i = 0; i < 6; i++) later(i * 70, () => { const e = ts[i % Math.max(1, n)]; if (e) { const per = Math.ceil(6 / n) - (i % n >= 6 % n && 6 % n ? 1 : 0); player.dir = Math.sign(e.wx - player.x) || player.dir; gunShot(c, player.x, player.y, player.dir, Math.min(.45, 1.1 / per), e); } }); },
  revolver(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.8, 130), x).slice(0, 6); ts.forEach((e, i) => later(i * 80, () => { player.dir = Math.sign(e.wx - player.x) || player.dir; gunShot(c, player.x, player.y, player.dir, .7, e); })); },
  machinegun(c, x, y, R) { for (let i = 0; i < 12; i++) later(i * 50, () => { player.dir = i < 6 ? 1 : -1; gunShot(c, player.x, player.y, player.dir, .2, null, (Math.random() - .5) * .14); }); },
  rifle(c, x, y, R) { [1, -1].forEach((d, k) => { for (let i = 0; i < 3; i++) later(k * 260 + i * 75, () => { player.dir = d; gunShot(c, player.x, player.y, d, .35, null, 0, 2); }); }); },
  bazooka(c, x, y, R) { player.vy = Math.min(player.vy, -9); player.onGround = false; blast(x, y + 10, R * 1.05 * radiusMul(), c.col, (e, m) => c.hit(e, 1.1 * m, 8)); addPart(x, y + 14, '#9a9a9a', 14, 5); },
  staff(c, x, y, R) { ringFx(x, y, R * radiusMul(), c.col, 420, .55); fx(260, k => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(worldToScreen(x), y, c.col, 40 * (1 - k), .6); ctx.restore(); });
    for (const e of around(x, y, R * radiusMul(), 90)) c.hit(e, 1, 6); },
  wand(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.6, 140), x).slice(0, 6);
    ts.forEach((e, i) => later(i * 60, () => { const d = Math.sign(e.wx - player.x) || 1; shot({ x: player.x + d * 12, y: player.y - 14, vx: d * 6, vy: -3, kind: 'spark', col: c.col, homing: .2, life: 1200, hit: f => c.hit(f, .8, 1) }); })); },
};

// perform an art. o = { mode: 'strike'|'area', D, col, id, R?, onHit(e, dealt, mult)?, mult?, from? }
// returns nothing — hits arrive now or over the next moments; the skill's onHit runs for each.
export function art(o, run) {
  const t = weaponType(), gun = FAMILY[t] === 'firearm', st = ks(), load = gun && st.ammo ? st.ammo : null;
  let soulDone = false;
  const c = { col: o.col, still: !!o.still, hit(e, m, push) {
    if (!e || e.dead) return 0;
    e.lastWeapon = t;                                          // kills train this weapon's mastery
    const got = run(e, o.D * m);
    if (push && !e.isBoss) knock(e, Math.sign(e.wx - player.x) || player.dir, kb(push));
    if (load && got) ammoHit({ ammo: load }, e, got);          // special ammo rides on firearm arts
    if (!soulDone && got) { soulDone = true; classSoul(e, o.D * .3); }   // the weapon's infused soul, once per cast
    if (o.onHit) o.onHit(e, got, m);
    return got;
  } };
  const tbl = o.mode === 'area' ? AREA : STRIKE, f = tbl[t] || tbl.sword;
  if (o.mode === 'area') f(c, player.x, player.y, o.R || 160); else f(c, player.x, player.y, player.dir);
  if (o.mode !== 'area' || o.label !== false) floatTxt(player.x, player.y - 74, (o.mode === 'area' ? ARTS[t] || ARTS.sword : ARTS[t] || ARTS.sword)[o.mode].toUpperCase(), o.col);
}
export const artLine = (mode, t = weaponType()) => { const a = ARTS[t] || ARTS.sword; return `${a[mode]} — ${mode === 'area' ? a.aDesc : a.sDesc}`; };
export const WEAPON_LABEL = { sword: 'Sword', greatsword: 'Greatsword', scythe: 'Scythe', daggers: 'Daggers', spear: 'Spear', axe: 'Axe', gauntlets: 'Gauntlets', whip: 'Whip', bow: 'Bow', crossbow: 'Crossbow', glock: 'Glock', revolver: 'Revolver', machinegun: 'Machine gun', rifle: 'Assault rifle', bazooka: 'Bazooka', staff: 'Staff', wand: 'Wand' };
void glow;
