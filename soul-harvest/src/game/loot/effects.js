// What your gear does in a fight: elemental damage and its effects, life steal, and special effects.
import { classAttackSpeed, classDamageMult, classOnKill, dashPctMult, lsMult, onClassDodge } from '../combat/classes.js';
import { S, shake } from '../core/state.js';
import { addPart, floatTxt } from '../core/util.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { ELEMENTS } from './items.js';

// All of it reads S.kit.stats (summed from equipped items by applyInstances in keep.js).

const ks = () => (S.kit && S.kit.stats) || {};
const has = id => (ks().specials || []).includes(id);
const UNDEAD = new Set(['Skeleton', 'Ghost', 'Necromancer', 'Bone Colossus', 'Grave Keeper', 'Frost Wraith']);
const fx = { hits: 0, shadow: 0, hunger: { n: 0, t: 0 }, frenzy: 0, guard: 0, regenT: 0, echoes: [] };
export const effects = fx;

const heal = n => { if (n <= 0 || player.dead) return; player.hp = Math.min(player.maxHp, player.hp + n); S.updateHP && S.updateHP(); };
const intMul = () => 1 + Math.max(0, ((S.attrs && S.attrs.int) || 5) + ((ks().attr && ks().attr.int) || 0) - 5) * .02;   // INT feeds elements

// damage multiplier from gear before the hit lands
export function gearDamageMult(e) {
  let m = (1 + (ks().dmgPct || 0) / 100) * classDamageMult(e);
  if (e.frozen > 0 && ks().frozenPct) m *= 1 + ks().frozenPct / 100;
  if (has('executioner') && e.hp < e.maxHp * .3) m *= 1.5;
  if (fx.shadow > 0) m *= 1.6;
  if (fx.hunger.t > 0) m *= 1 + fx.hunger.n * .08;
  return m;
}
export const gearCrit = () => (ks().crit || 0) / 100;
export const gearAttackSpeed = () => (ks().as || 0) / 100 + (fx.frenzy > 0 ? .25 : 0) + classAttackSpeed();

// after a melee hit lands
export function onWeaponHit(e, dmg, crit) {
  const st = ks();
  if (fx.shadow > 0) fx.shadow = 0;                                  // shadow strike is spent
  if (st.ls) heal(Math.max(1, Math.round(dmg * st.ls * lsMult() / 100)));
  for (const [t, v] of Object.entries(st.elem || {})) {
    if (!v || e.dead) continue;
    let d = Math.round(v * intMul()); if (t === 'holy' && UNDEAD.has(e.type.label)) d = Math.round(d * 1.6);
    e.hit(d); floatTxt(e.wx + 10, e.y - 20, '+' + d, ELEMENTS[t].col);
    if (t === 'fire') e.burn = { t: 2000, d: Math.max(1, Math.round(v * .5)), k: 0 };
    if (t === 'ice' && Math.random() < .08 && !e.isBoss) { e.frozen = 1500; floatTxt(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); }
    if (t === 'poison') { const p = e.poison || { n: 0 }; e.poison = { t: 3000, n: Math.min(3, p.n + 1), d: Math.max(1, Math.round(v * .4)), k: 0 }; }
    if (t === 'dark') heal(Math.max(1, Math.round(d * .3)));
    if (t === 'lightning') {
      const o = game.enemies.filter(x => x !== e && !x.dead && !x.hidden && Math.abs(x.wx - e.wx) < 150 && Math.abs(x.y - e.y) < 90).sort((a, b) => Math.abs(a.wx - e.wx) - Math.abs(b.wx - e.wx))[0];
      if (o) { o.hit(d); floatTxt(o.wx, o.y - 30, '-' + d, '#ffee66'); arc(e, o); }
    }
  }
  if (has('blood_harvest') && ++fx.hits % 5 === 0) bloodWave(e, dmg);
  if (crit && has('thunderstrike') && !e.dead) { const d = Math.round(dmg * .8); e.hit(d); floatTxt(e.wx, e.y - 60, 'THUNDER -' + d, '#ffee66'); arc({ wx: e.wx, y: e.y - 200 }, e); shake.t = Math.max(shake.t, 5); }
  if (crit && has('frenzy')) fx.frenzy = 3000;
  if (has('echo_blade')) fx.echoes.push({ e, d: Math.max(1, Math.round(dmg * .35)), t: 150 });
}
export function onKill(e) {
  classOnKill(e);
  if (has('soul_feast')) heal(Math.round(player.maxHp * .04));
  if (has('devourers_hunger')) { fx.hunger.n = Math.min(5, fx.hunger.t > 0 ? fx.hunger.n + 1 : 1); fx.hunger.t = 6000; }
}
export function onDodge() {
  onClassDodge();
  if (has('shadow_strike')) fx.shadow = 1500;
  if (has('frost_step')) for (const e of game.enemies) if (!e.dead && !e.isBoss && Math.abs(e.wx - player.x) < 100 && Math.abs(e.y - player.y) < 70) { e.frozen = 1200; addPart(e.wx, e.y, '#cfefff', 8, 3); }
}
// incoming damage: Guardian halves one hit every 8 s
export function guardHit(d) { if (has('guardian') && fx.guard <= 0) { fx.guard = 8000; floatTxt(player.x, player.y - 56, 'GUARDED', '#c8d8e8'); return Math.max(1, Math.round(d / 2)); } return d; }
export const dashCDMult = () => (has('fleet_foot') ? .65 : 1) * dashPctMult();

function bloodWave(src, dmg) {
  const r = 120, d = Math.round(dmg * 1.2);
  for (const e of game.enemies) if (!e.dead && !e.hidden && Math.abs(e.wx - player.x) < r && Math.abs(e.y - player.y) < 80) { e.hit(d); floatTxt(e.wx, e.y - 40, '-' + d, '#ff2a4a'); }
  addPart(player.x, player.y, '#cc1a2a', 26, 7); floatTxt(player.x, player.y - 64, 'BLOOD HARVEST', '#ff4a5a'); shake.t = Math.max(shake.t, 6);
}
function arc(a, b) { for (let i = 0; i <= 6; i++) addPart(a.wx + (b.wx - a.wx) * i / 6 + (Math.random() - .5) * 10, a.y + (b.y - a.y) * i / 6 + (Math.random() - .5) * 10, '#ffee66', 1, 1); }

// burning / poisoned foes, timers, Second Wind, echo strikes
export function updateEffects(dt) {
  for (const k of ['shadow', 'frenzy', 'guard']) if (fx[k] > 0) fx[k] -= dt;
  if (fx.hunger.t > 0) fx.hunger.t -= dt;
  for (let i = fx.echoes.length - 1; i >= 0; i--) { const x = fx.echoes[i]; if ((x.t -= dt) <= 0) { if (!x.e.dead) { x.e.hit(x.d); floatTxt(x.e.wx - 8, x.e.y - 24, '-' + x.d, '#bfe6ff'); addPart(x.e.wx, x.e.y, '#bfe6ff', 4, 3); } fx.echoes.splice(i, 1); } }
  for (const e of game.enemies) {
    if (e.dead) continue;
    for (const [key, col] of [['burn', '#ff7a2a'], ['poison', '#8acc4a']]) {
      const s = e[key]; if (!s) continue;
      s.t -= dt; s.k += dt;
      if (s.k >= 500) { s.k -= 500; const d = s.d * (s.n || 1); e.hit(d); floatTxt(e.wx, e.y - 28, '-' + d, col); addPart(e.wx, e.y, col, 2, 1.5); }
      if (s.t <= 0) e[key] = null;
    }
  }
  if (has('second_wind') && !player.dead && player.hp < player.maxHp * .3 && (fx.regenT += dt) >= 1000) { fx.regenT = 0; heal(Math.max(1, Math.round(player.maxHp * .02))); }
}
