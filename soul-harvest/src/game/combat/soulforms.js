// Soul forms — the class decides how a soul shows itself. The soul still decides WHAT happens (bone spikes,
import { BASE_ATTR, critChance, critMult, totalAttr } from './attrs.js';
import { addFx } from './skills.js';
import { ctx, shake } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';

// frost, lightning…), the weapon decides HOW a soul weapon delivers it, and the class gives it a FORM:
//
//   Gravewarden → HEAVY    souls erupt from the ground: fewer, bigger, slower hits that knock up, stagger and stun,
//                          with a quake where they land. Dark red / stone. Scales with STR · VIT.
//   Duskrunner  → SWIFT    souls split into fast seeking shards that crit and leave poison. Violet afterimages.
//                          Scales with DEX · LUK.
//   Soulweaver  → SPECTRAL souls become glowing spirit-magic: slow, homing, they pass through foes and pulse again
//                          a moment later. Cyan runes. Scales with INT · LUK.
//
// Applies to the 15 soul skills (projectiles are reshaped; other skills get the class's after-effect), to soul-infused
// weapons (each payload is reshaped), and to the knight's cast animation. Without a class souls keep their neutral form.


export const FORMS = {
  heavy: { name: 'Heavy', col: '#ff5a3a', dark: '#5a1a10', scale: ['str', 'vit'] },
  swift: { name: 'Swift', col: '#b090ff', dark: '#2a1a4a', scale: ['dex', 'luk'] },
  spectral: { name: 'Spectral', col: '#6ae8ff', dark: '#0a3a4a', scale: ['int', 'luk'] },
};
const BY_CLASS = { gravewarden: 'heavy', duskrunner: 'swift', soulweaver: 'spectral', bloodsovereign: 'heavy', voidlord: 'spectral', soulreaver: 'reaver' };   // Soulreaver: all three, in turn
let reaverForm = 0; const REAVER = ['heavy', 'swift', 'spectral'];
let prog = null;
export function bindForms(p) { prog = p; }
export const formOf = () => { const f = (prog && BY_CLASS[prog.cls]) || null; return f === 'reaver' ? REAVER[reaverForm % 3] : f; };
export const formInfo = cls => { const f = BY_CLASS[cls]; return f === 'reaver' ? { id: 'reaver', name: 'Reaver', col: '#e8d0ff' } : f ? { id: f, ...FORMS[f] } : null; };
const pts = k => Math.max(0, totalAttr(k) - BASE_ATTR);

// soul power for soul skills: the class's own attributes replace INT (3 per primary point, 1.5 per secondary)
export function formSpellPow(level, spell, spellPct) {
  const f = formOf(); if (!f) return null;
  const [p, q] = FORMS[f].scale;
  return Math.round((level * 5 + spell + pts(p) * 3 + pts(q) * 1.5) * (1 + spellPct / 100));
}

// ── cast context: set while a soul skill is being cast (and inside timers it schedules) ──
export const cast = { form: null, missiles: 0 };
export function beginCast(isSoul) { if (isSoul && prog && BY_CLASS[prog.cls] === 'reaver') reaverForm++; cast.form = isSoul ? formOf() : null; cast.missiles = 0; cast.n = 0; return cast.form; }
export function endCast() { const f = cast.form, m = cast.missiles; cast.form = null; return { form: f, missiles: m }; }

// ── projectiles of soul skills ──
// returns the missiles to actually launch (heavy: fewer & bigger, swift: twins, spectral: one ghostly)
export function formMissiles(o) {
  const f = cast.form; if (!f) return [o];
  cast.missiles++; cast.n = (cast.n || 0) + 1;
  const baseDraw = o.draw, baseImpact = o.impact, F = FORMS[f];
  if (f === 'heavy') {
    if (cast.n % 3 === 0) return [];                                       // every third one is folded into the others
    Object.assign(o, { r: o.r * 1.5, vx: o.vx * .8, vy: o.vy * .9, dmg: Math.round(o.dmg * 1.35), heavyForm: true });
    o.impact = function (m, e) { if (baseImpact) baseImpact.call(this, m, e); quake(m.wx, Math.min(m.y, 9999), m.dmg * .3, 70); };
    o.draw = function () { if (this.delay > 0) return; const sx = worldToScreen(this.wx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; this.trail.forEach(([x, y], i) => glow(worldToScreen(x), y, F.col, 4 + i, i / this.trail.length * .35)); ctx.restore();
      ctx.save(); ctx.translate(sx, this.y); ctx.scale(1.5, 1.5); ctx.translate(-sx, -this.y); if (baseDraw) baseDraw.call(this); ctx.restore(); };
    return [o];
  }
  if (f === 'swift') {
    const mk = a => { const sp = Math.hypot(o.vx, o.vy), ang = Math.atan2(o.vy, o.vx) + a;
      const m = { ...o, r: o.r * .7, vx: Math.cos(ang) * sp * 1.45, vy: Math.sin(ang) * sp * 1.45, dmg: Math.round(o.dmg * .45), homing: Math.max(o.homing || 0, .08), gravity: (o.gravity || 0) * .5 };
      m.impact = function (mm, e) { if (baseImpact) baseImpact.call(this, mm, e); if (e && !e.dead) { if (Math.random() < critChance()) { const x = Math.round(mm.dmg * (critMult() - 1)); e.hit(x); floatTxt(e.wx, e.y - 46, 'CRIT +' + x, '#fff0a0'); } e.poison = { t: 2500, n: Math.min(3, ((e.poison && e.poison.n) || 0) + 1), d: Math.max(1, Math.round(mm.dmg * .12)), k: 0 }; } };
      m.draw = function () { if (this.delay > 0) return; const sx = worldToScreen(this.wx);
        ctx.save(); ctx.strokeStyle = F.col; ctx.globalAlpha = .55; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, this.y); ctx.lineTo(sx - this.vx * 3, this.y - this.vy * 3); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.translate(sx, this.y); ctx.scale(.75, .75); ctx.translate(-sx, -this.y); if (baseDraw) baseDraw.call(this); ctx.restore(); };
      return m; };
    return [mk(-.1), mk(.1)];
  }
  // spectral: slower, homing, passes through, then pulses again where it hit
  Object.assign(o, { vx: o.vx * .75, vy: o.vy * .75, r: o.r * 1.2, homing: Math.max(o.homing || 0, .06), pierce: true, passes: 2, dmg: Math.round(o.dmg * .65), gravity: (o.gravity || 0) * .3, life: (o.life || 1400) * 1.3 });
  o.impact = function (m, e) {                                         // passes through one foe, stops at the second; echoes once
    if (baseImpact) baseImpact.call(this, m, e);
    if (!m.echoed) { m.echoed = true; const x = m.wx, y = m.y, d = m.dmg * .3; game.later(400, () => { echoRing(x, y, d, 55); }); }
    if (e && --m.passes <= 0) m.life = 0; };
  o.draw = function () { if (this.delay > 0) return; const sx = worldToScreen(this.wx);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, this.y, F.col, this.r * 2.4, .55);
    ctx.strokeStyle = F.col; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sx, this.y, this.r * 1.6, this.t * .006, this.t * .006 + 4.4); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= .7; if (baseDraw) baseDraw.call(this); ctx.restore(); };
  return [o];
}

// ── shared pieces ──
function hit(e, d, col, label) { if (!e || e.dead) return; d = Math.max(1, Math.round(d)); e.hit(d); e.hitFlash = Math.max(e.hitFlash || 0, 90); floatTxt(e.wx, e.y - 34, (label ? label + ' ' : '') + '-' + d, col); }
const foesNear = (x, y, r, n = 99) => game.enemies.filter(e => !e.dead && !e.hidden && Math.hypot(e.wx - x, e.y - y) < r).sort((a, b) => Math.hypot(a.wx - x, a.y - y) - Math.hypot(b.wx - x, b.y - y)).slice(0, n);
// heavy: the ground cracks and throws foes up
export function quake(x, y, d, R) {
  const F = FORMS.heavy; shake.t = Math.max(shake.t, 5); addPart(x, y + 8, '#6a4a3a', 10, 5);
  for (const e of foesNear(x, y, R)) { hit(e, d, F.col); if (!e.isBoss) { e.vy = Math.min(e.vy || 0, -5); e.stun = Math.max(e.stun || 0, 500); knock(e, Math.sign(e.wx - x) || 1, 4); } }
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < 420; },
    draw() { const k = this.t / 420, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = F.dark; ctx.lineWidth = 3;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx, y + 12); for (let i = 1; i <= 4; i++) ctx.lineTo(sx + s * i * R / 4 * Math.min(1, k * 3), y + 12 + (i % 2 ? -3 : 3)); ctx.stroke(); }
      ctx.fillStyle = F.col; for (const s of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(sx + s * 14 - 5, y + 12); ctx.lineTo(sx + s * 14, y + 12 - 20 * (1 - k)); ctx.lineTo(sx + s * 14 + 5, y + 12); ctx.fill(); } ctx.restore(); } });
}
// spectral: a ghostly ring pulses where the soul struck
export function echoRing(x, y, d, R) {
  const F = FORMS.spectral;
  for (const e of foesNear(x, y, R)) hit(e, d, F.col, '✧');
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < 380; },
    draw() { const k = this.t / 380, sx = worldToScreen(x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = F.col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, y, 10 + k * R, 0, Math.PI * 2); ctx.stroke(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + k * 2; ctx.fillStyle = F.col; ctx.fillRect(sx + Math.cos(a) * (10 + k * R) - 1.5, y + Math.sin(a) * (10 + k * R) - 1.5, 3, 3); } ctx.restore(); } });
}
// swift: shards fly from the struck point to nearby foes
export function shards(x, y, d, n, skip) {
  const F = FORMS.swift;
  for (const e of foesNear(x, y, 200, n + 1).filter(e => e !== skip).slice(0, n)) {
    const crit = Math.random() < critChance(); hit(e, d * (crit ? critMult() : 1), crit ? '#ffffff' : F.col, crit ? 'CRIT' : '');
    for (let i = 0; i <= 5; i++) addPart(x + (e.wx - x) * i / 5, y + (e.y - y) * i / 5, F.col, 1, .6);
  }
}

// skills that are not projectiles get the class's after-effect when cast
export function afterCast(form, power, redo) {
  if (!form) return;
  if (form === 'heavy') { quake(player.x, player.y, power * .45, 130); floatTxt(player.x, player.y - 70, 'GRAVE QUAKE', FORMS.heavy.col); }
  else if (form === 'swift') { swift.crits = 2; swift.haste = 1500; floatTxt(player.x, player.y - 70, 'AFTERIMAGE', FORMS.swift.col); for (let i = 0; i < 4; i++) player.ghosts.push({ x: player.x - player.dir * i * 10, y: player.y, dir: player.dir, life: 12 }); }
  else if (form === 'spectral' && redo) game.later(700, () => { /* the echo: the same skill again at 35% */ echo.on = true; redo(); echo.on = false; floatTxt(player.x, player.y - 70, 'ECHO', FORMS.spectral.col); });
}
export const swift = { crits: 0, haste: 0 };
export const echo = { on: false };
export const formCrit = () => { if (swift.crits > 0) { swift.crits--; return true; } return false; };
export const formHaste = () => (swift.haste > 0 ? .2 : 0);
export function updateForms(dt) { if (swift.haste > 0) swift.haste -= dt; }

// ── soul-infused weapons: reshape the payload by class ──
export function formPayload(run, x, y, e, D) {
  const f = formOf();
  if (!f) return run(x, y, e, D);
  if (f === 'heavy') { run(x, y, e, D * 1.25); quake(x, y, D * .3, 55); return; }
  if (f === 'swift') { run(x, y, e, D * .65); shards(x, y, D * .4, 2, e); return; }
  run(x, y, e, D * .7); game.later(450, () => echoRing(x, y, D * .5, 60));
}

// ── how the knight casts, by class ──
export function formPose(form, k, ease) {
  const rel = ease(Math.max(0, Math.min(1, (k - .3) / .25))), mix = (a, b) => a + (b - a) * rel, glw = k < .3 ? k / .3 * .5 : 1 - Math.max(0, (k - .7) / .3);
  if (form === 'heavy') return { a: mix(-2.4, 1.3), reach: 12, hand: 'fist', glow: glw };          // fist raised, then slammed down
  if (form === 'swift') return { a: mix(2.3, -.15), reach: mix(6, 13), hand: 'point', glow: glw * .7 }; // a fast flick from behind
  return { a: mix(-.4, -1.35), reach: 12, hand: 'palm', glow: glw };                                // palm lifted to the sky, channelling
}
// marks under the knight while casting
export function drawCastMark() {
  if (!(player.castT > 0) || !player.castForm) return;
  const f = player.castForm, F = FORMS[f], sx = worldToScreen(player.x), y = player.y + 19, k = player.castT / 420;
  ctx.save();
  if (f === 'spectral') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.strokeStyle = F.col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(sx, y, 26, 6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(sx, y, 18, 4, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + player.animT * .05; ctx.fillStyle = F.col; ctx.fillRect(sx + Math.cos(a) * 22 - 1, y + Math.sin(a) * 5 - 1, 2, 2); } }
  else if (f === 'heavy') { ctx.globalAlpha = Math.min(1, k * 1.5); ctx.strokeStyle = F.dark; ctx.lineWidth = 2.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + s * 12, y - 2); ctx.lineTo(sx + s * 24, y + 1); ctx.stroke(); } }
  else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, k * 1.5) * .5; glow(sx, player.y, F.col, 22, .4); }
  ctx.restore();
}
export const formText = cls => { const f = formInfo(cls); if (!f) return ''; return { heavy: 'Souls take a HEAVY form: they erupt from the ground — bigger, slower hits that knock up and stun (STR · VIT)', swift: 'Souls take a SWIFT form: fast seeking shards that crit and poison (DEX · LUK)', spectral: 'Souls take a SPECTRAL form: glowing spirit-magic that homes in and pulses again (INT · LUK)', reaver: 'Souls take EVERY form in turn: heavy, then swift, then spectral (all attributes)' }[f.id]; };
