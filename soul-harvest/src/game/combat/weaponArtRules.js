// Original 17 weapon-specific class art delivery bodies, shared with renderer-free callers.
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

const noop=()=>{};
import {drawConfirmedArt} from './artVisuals.js';
export function createWeaponArtRules({player,weaponType,family,ks=()=>({}),targets,schedule,addFx,missile,knock,ammoHit,classSoul,ctx=null,shake={t:0},addPart=noop,floatTxt=noop,worldToScreen=x=>x,glow=noop,random=Math.random,active=()=>!player.dead&&player.connected!==false,isCurrent=e=>!e.dead&&!e.hidden,ghost=g=>player.ghosts.push(g)}){
const artReach=()=>(ARTS[weaponType()]||ARTS.sword).reach;
// ── helpers ──
const foes = () => targets().filter(isCurrent);
const radiusMul = () => 1 + (ks().radius || 0) / 100;
const kb = n => n * (1 + (ks().stagger || 0) / 100);
const ahead = (x, y, dir, range, h = 60, back = 12) => foes().filter(e => { const dx = (e.wx - x) * dir; return dx > -back && dx < range && Math.abs(e.y - y) < h; });
const around = (x, y, R, h = 90) => foes().filter(e => Math.abs(e.wx - x) < R && Math.abs(e.y - y) < h);
const closestTo = (list, x) => list.slice().sort((a, b) => Math.abs(a.wx - x) - Math.abs(b.wx - x));
function hasTarget(mode, R) { const x = player.x, y = player.y; return mode === 'area' ? around(x, y, R || 160).length > 0 : ahead(x, y, player.dir, artReach(), 110).length > 0; }

function fx(ms, draw,visual=null) { addFx({ t: 0,visual:visual?{...visual,ms}:null, update(dt) { this.t += dt; return this.t < ms; }, draw() { draw(this.t / ms); } }); }
const drawArt = v => fx(v.ms, k => drawConfirmedArt(ctx, { ...v, t: k * v.ms }, worldToScreen), v);
function slash(x, y, dir, R, col, a0 = -1.1, a1 = 1.0, ms = 240, w = 6) { drawArt({ kind: 'slash', x, y, dir, R, col, a0, a1, w, ms }); }
function thrust(x, y, dir, len, col, ms = 200) { drawArt({ kind: 'thrust', x, y, dir, len, col, ms }); }
function ringFx(x, y, R, col, ms = 360, flat = .4) { drawArt({ kind: 'ring', x, y, R, col, flat, ms }); }
function tracer(x0, y0, x1, y1, col, ms = 110) { drawArt({ kind: 'tracer', x: x0, y: y0, x0, y0, x1, y1, col, ms }); addPart(x0, y0, '#fff2b0', 2, 2); }
// impact spark where a skill connects: white star, coloured rays thrown away from the caster
function hitSpark(x, y, col, dir) {
  if (!ctx) return;
  const seed = Math.floor(random() * 6283) / 1000;
  fx(170, k => { const sx = worldToScreen(x), q = 1 - k, r = 6 + 22 * (1 - q * q); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = col; for (let i = 0; i < 6; i++) { const a = seed + i * 1.047, push = Math.cos(a) * dir > 0 ? 1.35 : .8; ctx.globalAlpha = q; ctx.lineWidth = 2.5 * q + .5;
      ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35); ctx.lineTo(sx + Math.cos(a) * r * push, y + Math.sin(a) * r * push); ctx.stroke(); }
    ctx.globalAlpha = q; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, y, Math.max(.5, 5 * q), 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
}
// a projectile drawn as an arrow, bolt, bullet, rocket, orb, axe or spark
function shot(o) {
  return missile({ visualKind:o.kind,txt:o.col,wx: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r || 7, dmg: 0, life: o.life || 900, pierce: true, left: o.pierce || 1, homing: o.homing || 0, gravity: o.grav || 0, trailN: 6,
    onTick: o.tick,
    impact(m, e) { if (!e) { if (o.end && !m.ended) { m.ended = true; o.end(m.wx, m.y); } return; } o.hit(e, m); if (--m.left <= 0) { m.life = 0; if (o.end && !m.ended) { m.ended = true; o.end(m.wx, m.y); } } },
    draw() { drawShot(this, o.kind, o.col); } });
}
function trailRibbon(m, col, w, fade = 1) {
  const tr = m.trail || []; if (tr.length < 2) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = col;
  for (let i = 1; i < tr.length; i++) { const u = i / tr.length; ctx.globalAlpha = .5 * u * fade; ctx.lineWidth = Math.max(.5, w * u);
    ctx.beginPath(); ctx.moveTo(worldToScreen(tr[i - 1][0]), tr[i - 1][1]); ctx.lineTo(worldToScreen(tr[i][0]), tr[i][1]); ctx.stroke(); }
  const l = tr[tr.length - 1]; ctx.globalAlpha = .6 * fade; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(worldToScreen(l[0]), l[1]); ctx.lineTo(worldToScreen(m.wx), m.y); ctx.stroke(); ctx.restore();
}
function drawShot(m, kind, col) {
  const sx = worldToScreen(m.wx), a = Math.atan2(m.vy, m.vx), t = m.t || 0;
  if (kind === 'axe') {   // spinning hatchet with motion-blur ghosts
    trailRibbon(m, col, 6, .7); const spin = t * .03;
    for (let g = 3; g >= 0; g--) { ctx.save(); ctx.translate(sx, m.y); ctx.rotate(spin - g * .45); ctx.globalAlpha = g ? .18 * (4 - g) / 3 : 1;
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-1.5, -10, 3, 20); ctx.fillStyle = g ? col : '#d8dde4'; ctx.beginPath(); ctx.moveTo(1, -10); ctx.quadraticCurveTo(12, -5, 1, 2); ctx.fill();
      if (!g) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(4, -8); ctx.quadraticCurveTo(10, -5, 4, 0); ctx.stroke(); } ctx.restore(); }
    glow(sx, m.y, col, 14, .4); return;
  }
  if (kind === 'orb') {   // pulsing core with orbiting motes
    trailRibbon(m, col, 10, .8); const pulse = 1 + .18 * Math.sin(t * .025);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, m.y, col, 20 * pulse, .7); glow(sx, m.y, '#ffffff', 6 * pulse, .95);
    ctx.fillStyle = col; for (let i = 0; i < 3; i++) { const q = t * .012 + i * 2.094; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(sx + Math.cos(q) * 13, m.y + Math.sin(q) * 6, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); return;
  }
  if (kind === 'spark') {   // flickering four-point star
    trailRibbon(m, col, 4, 1); const f = .8 + .35 * Math.sin(t * .06), r = 7 * f;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, m.y, col, 11, .7); ctx.translate(sx, m.y); ctx.rotate(t * .01); ctx.fillStyle = '#ffffff';
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, rr = i % 2 ? r * .3 : r; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); ctx.fill(); ctx.restore(); return;
  }
  if (kind === 'rocket') {   // body, fins, flickering exhaust and smoke
    const tr = m.trail || []; ctx.save(); ctx.fillStyle = '#8a8a8a';
    tr.forEach((p, i) => { const u = i / Math.max(1, tr.length); ctx.globalAlpha = .25 * u; ctx.beginPath(); ctx.arc(worldToScreen(p[0]), p[1] + (1 - u) * -4, 3 + (1 - u) * 6, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore(); ctx.save(); ctx.translate(sx, m.y); ctx.rotate(a);
    const fl = 10 + 6 * Math.abs(Math.sin(t * .09)); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffaa33'; ctx.beginPath(); ctx.moveTo(-10, -3); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-10, 3); ctx.fill();
    ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.moveTo(-10, -1.5); ctx.lineTo(-10 - fl * .5, 0); ctx.lineTo(-10, 1.5); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#6a7a5a'; ctx.fillRect(-10, -3, 16, 6); ctx.fillStyle = '#4a5a3a'; ctx.beginPath(); ctx.moveTo(-10, -3); ctx.lineTo(-13, -7); ctx.lineTo(-6, -3); ctx.moveTo(-10, 3); ctx.lineTo(-13, 7); ctx.lineTo(-6, 3); ctx.fill();
    ctx.fillStyle = '#c84a2a'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(6, -3); ctx.lineTo(6, 3); ctx.fill(); ctx.restore();
    glow(sx - Math.cos(a) * 16, m.y - Math.sin(a) * 16, '#ffaa33', 12, .8); return;
  }
  if (kind === 'arrow' || kind === 'bolt') {   // shaft, fletching and a glowing head
    trailRibbon(m, col, kind === 'bolt' ? 4 : 3, .9); const bolt = kind === 'bolt';
    ctx.save(); ctx.translate(sx, m.y); ctx.rotate(a); ctx.strokeStyle = '#c8a878'; ctx.lineWidth = bolt ? 2.5 : 1.5; ctx.beginPath(); ctx.moveTo(bolt ? -10 : -14, 0); ctx.lineTo(6, 0); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-18, -4); ctx.lineTo(-10, 0); ctx.lineTo(-18, 4); ctx.fill();
    ctx.fillStyle = '#e8ecf0'; ctx.beginPath(); ctx.moveTo(bolt ? 12 : 10, 0); ctx.lineTo(5, bolt ? -4 : -3); ctx.lineTo(5, bolt ? 4 : 3); ctx.fill(); ctx.restore();
    glow(sx + Math.cos(a) * 8, m.y + Math.sin(a) * 8, col, bolt ? 9 : 7, .6); return;
  }
  trailRibbon(m, '#fff2b0', 2.5, 1);   // bullet
  ctx.save(); ctx.translate(sx, m.y); ctx.rotate(a); ctx.fillStyle = '#fff2b0'; ctx.fillRect(-8, -1, 12, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(1, -1.5, 4, 3); ctx.restore(); glow(sx, m.y, col, 7, .5);
}
function blast(x, y, R, col, cb) {
  ringFx(x, y, R, col, 380, .55); drawArt({ kind: 'nova', x, y, col, ms: 300 }); shake.t = Math.max(shake.t, 6); addPart(x, y, col, 16, 6); addPart(x, y, '#5a5a5a', 8, 3);
  for (const e of around(x, y, R, R * .7)) cb(e, Math.hypot(e.wx - x, e.y - y) < R * .45 ? 1 : .7);
}
const later = (ms, fn) => schedule(ms,()=>{if(active())fn();});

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
  whip(c, x, y, d) { drawArt({ kind: 'whip', x, y, dir: d, col: c.col, ms: 260 });
    addPart(x + d * 220, y - 4, '#ffffff', 5, 4);
    for (const e of ahead(x, y, d, 230, 55)) { const far = (e.wx - x) * d > 140; c.hit(e, far ? 1.25 : .6, far ? 3 : 1); } },
  bow(c, x, y, d) { const t = closestTo(ahead(x, y, d, 520, 160), x)[0]; const tx = t ? t.wx : x + d * 220, ty = t ? t.y : y;
    for (let i = 0; i < 3; i++) later(120 + i * 90, () => shot({ x: tx - d * 60 + (i - 1) * 14, y: ty - 260, vx: d * 2.2, vy: 11, r: 10, kind: 'arrow', col: c.col, life: 900, hit: e => c.hit(e, .42, 1) })); },
  crossbow(c, x, y, d) { shot({ x: x + d * 14, y: y - 8, vx: d * 15, vy: 0, kind: 'bolt', col: c.col, life: 700, pierce: 6 + (ks().pierce || 0), hit: e => c.hit(e, 1, 6) }); shake.t = Math.max(shake.t, 3); },
  glock(c, x, y, d) { for (let i = 0; i < 4; i++) later(i * 80, () => gunShot(c, player.x, player.y, player.dir, .3)); },
  revolver(c, x, y, d) { const ts = ahead(x, y, d, 420, 120); for (let i = 0; i < 6; i++) later(i * 70, () => { const t = ts.length ? ts[i % ts.length] : null; gunShot(c, player.x, player.y, player.dir, .22, t); }); },
  machinegun(c, x, y, d) { for (let i = 0; i < 10; i++) later(i * 55, () => gunShot(c, player.x, player.y, player.dir, .11, null, (random() - .5) * .12)); },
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
    const x0 = player.x; ts.forEach((e, i) => later(i * 90, () => { if (!isCurrent(e)) return; ghost({ x: player.x, y: player.y, dir: player.dir, life: 10 }); player.x = e.wx - Math.sign(e.wx - x0 || 1) * 18; player.iframes = Math.max(player.iframes, 200); thrust(player.x, player.y - 4, Math.sign(e.wx - player.x) || 1, 30, c.col, 120); c.hit(e, .9, 2); }));
    later(ts.length * 90 + 40, () => { ghost({ x: player.x, y: player.y, dir: player.dir, life: 10 }); }); },
  spear(c, x, y, R) { drawArt({ kind: 'pinwheel', x, y, col: c.col, ms: 320 });
    for (const e of around(x, y, R * .7, 70)) c.hit(e, 1, 9); },
  axe(c, x, y, R) { const last = new Map();
    addFx({ t: 0, update(dt) { this.t += dt; for (let i = 0; i < 2; i++) { const a = this.t * .012 + i * Math.PI, ax = player.x + Math.cos(a) * 70, ay = player.y - 6 + Math.sin(a) * 26;
        for (const e of foes()) { if (Math.abs(e.wx - ax) < e.w / 2 + 12 && Math.abs(e.y - ay) < e.h / 2 + 12 && (last.get(e) || -1e9) + 260 < this.t) { last.set(e, this.t); c.hit(e, .3, 3); } } } return this.t < 1050; },
      draw() { for (let i = 0; i < 2; i++) { const a = this.t * .012 + i * Math.PI; drawShot({ wx: player.x + Math.cos(a) * 70, y: player.y - 6 + Math.sin(a) * 26, vx: 1, vy: 0, t: this.t }, 'axe', c.col); } } }); },
  gauntlets(c, x, y, R) { const hit=new Set(); ringFx(x, y + 18, 40, c.col, 220, .3); shake.t = Math.max(shake.t, 7);
    for (const s of [-1, 1]) for (let i = 1; i <= 4; i++) later(i * 60, () => { const wx = x + s * i * R / 4; addPart(wx, y + 14, '#8a7a6a', 4, 4); for (const e of foes()) if (Math.abs(e.wx - wx) < R / 8 + e.w / 2 && Math.abs(e.y - y) < 60 && !hit.has(e)) { hit.add(e); c.hit(e, .9, 5); if (!e.isBoss) e.vy = Math.min(e.vy || 0, -5); } });
 },
  whip(c, x, y, R) { const r2 = R + 40; ringFx(x, y, r2, c.col, 300, .45);
    for (const e of around(x, y, r2, 80)) { const edge = Math.abs(e.wx - x) > r2 * .6; c.hit(e, edge ? 1.15 : .65, edge ? 3 : 1); } },
  bow(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.6, 160), x).slice(0, 6);
    ts.forEach((e, i) => { for (let j = 0; j < 2; j++) later(100 + i * 50 + j * 110, () => shot({ x: e.wx - 40, y: e.y - 260, vx: 1.6, vy: 11, kind: 'arrow', col: c.col, life: 900, hit: f => c.hit(f, .45, 1) })); }); },
  crossbow(c, x, y, R) { for (const d of [-1, 1]) shot({ x: x + d * 14, y: y - 8, vx: d * 15, vy: 0, kind: 'bolt', col: c.col, life: Math.max(300, R * 4.5), pierce: 5 + (ks().pierce || 0), hit: e => c.hit(e, .85, 5) }); shake.t = Math.max(shake.t, 3); },
  glock(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.6, 120), x).slice(0, 6), n = ts.length;   // six shots shared out: ~1.1× budget per foe, up to .45 each
    for (let i = 0; i < 6; i++) later(i * 70, () => { const e = ts[i % Math.max(1, n)]; if (e) { const per = Math.ceil(6 / n) - (i % n >= 6 % n && 6 % n ? 1 : 0); player.dir = Math.sign(e.wx - player.x) || player.dir; gunShot(c, player.x, player.y, player.dir, Math.min(.45, 1.1 / per), e); } }); },
  revolver(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.8, 130), x).slice(0, 6); ts.forEach((e, i) => later(i * 80, () => { player.dir = Math.sign(e.wx - player.x) || player.dir; gunShot(c, player.x, player.y, player.dir, .7, e); })); },
  machinegun(c, x, y, R) { for (let i = 0; i < 12; i++) later(i * 50, () => { player.dir = i < 6 ? 1 : -1; gunShot(c, player.x, player.y, player.dir, .2, null, (random() - .5) * .14); }); },
  rifle(c, x, y, R) { [1, -1].forEach((d, k) => { for (let i = 0; i < 3; i++) later(k * 260 + i * 75, () => { player.dir = d; gunShot(c, player.x, player.y, d, .35, null, 0, 2); }); }); },
  bazooka(c, x, y, R) { player.vy = Math.min(player.vy, -9); player.onGround = false; blast(x, y + 10, R * 1.05 * radiusMul(), c.col, (e, m) => c.hit(e, 1.1 * m, 8)); addPart(x, y + 14, '#9a9a9a', 14, 5); },
  staff(c, x, y, R) { ringFx(x, y, R * radiusMul(), c.col, 420, .55); drawArt({ kind: 'nova', x, y, col: c.col, ms: 260 });
    for (const e of around(x, y, R * radiusMul(), 90)) c.hit(e, 1, 6); },
  wand(c, x, y, R) { const ts = closestTo(around(x, y, R * 1.6, 140), x).slice(0, 6);
    ts.forEach((e, i) => later(i * 60, () => { const d = Math.sign(e.wx - player.x) || 1; shot({ x: player.x + d * 12, y: player.y - 14, vx: d * 6, vy: -3, kind: 'spark', col: c.col, homing: .2, life: 1200, hit: f => c.hit(f, .8, 1) }); })); },
};

// perform an art. o = { mode: 'strike'|'area', D, col, id, R?, onHit(e, dealt, mult)?, mult?, from? }
// returns nothing — hits arrive now or over the next moments; the skill's onHit runs for each.
function art(o, run) {
  if(!active())return false;
  const t = weaponType(), gun = family(t) === 'firearm', st = ks(), load = gun && st.ammo ? st.ammo : null;
  let soulDone = false;
  const c = { col: o.col, still: !!o.still, hit(e, m, push) {
    if (!active() || !e || !isCurrent(e)) return 0;
    e.lastWeapon = t;                                          // kills train this weapon's mastery
    const got = run(e, o.D * m);
    if (push && !e.isBoss) knock(e, Math.sign(e.wx - player.x) || player.dir, kb(push));
    if (load && got) ammoHit({ ammo: load }, e, got);          // special ammo rides on firearm arts
    if (!soulDone && got) { soulDone = true; classSoul(e, o.D * .3); }   // the weapon's infused soul, once per cast
    if (got) hitSpark(e.wx, e.y - 8, o.col, Math.sign(e.wx - player.x) || player.dir);
    if (o.onHit) o.onHit(e, got, m);
    return got;
  } };
  const tbl = o.mode === 'area' ? AREA : STRIKE, f = tbl[t] || tbl.sword;
  if (o.mode === 'area') f(c, player.x, player.y, o.R || 160); else f(c, player.x, player.y, player.dir);
  if (o.mode !== 'area' || o.label !== false) floatTxt(player.x, player.y - 74, (o.mode === 'area' ? ARTS[t] || ARTS.sword : ARTS[t] || ARTS.sword)[o.mode].toUpperCase(), o.col);
}

return {art,hasTarget,artReach};
}
