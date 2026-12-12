// What your gear does in a fight: elemental damage and its effects, life steal, and special effects.
import { bloodMult } from '../combat/attrs.js';
import { classAttackSpeed, classDamageMult, classOnKill, dashPctMult, lsMult, onClassDodge } from '../combat/classes.js';
import { onMasteryDodge, onMasteryKill } from '../combat/mastery.js';
import { FORMS, echoRing, formOf, shards } from '../combat/soulforms.js';
import { SOUL } from '../combat/souls.js';
import { lightningArc } from '../combat/elemFx.js';
import { addFx } from '../combat/skills.js';
import { S, shake, ctx } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { ELEMENTS } from './items.js';

// All of it reads S.kit.stats (summed from equipped items by applyInstances in keep.js).

const ks = () => (S.kit && S.kit.stats) || {};
const has = id => (ks().specials || []).includes(id);
const UNDEAD = new Set(['Skeleton', 'Ghost', 'Necromancer', 'Bone Colossus', 'Grave Keeper', 'Frost Wraith']);
const fx = { resonance:0,resolve:0,veil:0,recovery:0,hits: 0, shadow: 0, hunger: { n: 0, t: 0 }, frenzy: 0, guard: 0, regenT: 0, echoes: [] };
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
  if(has('soul_resonance')&&fx.resonance<=0&&dmg>0){fx.resonance=1500;player.mp=Math.min(player.maxMp,player.mp+Math.max(1,Math.round(player.maxMp*.03)));S.updateMP?.();}
  if (fx.shadow > 0) fx.shadow = 0;                                  // shadow strike is spent
  if (st.ls) heal(Math.max(1, Math.round(dmg * st.ls * lsMult() / 100)));
  for (const [t, v] of Object.entries(st.elem || {})) {
    if (!v || e.dead) continue;
    let d = Math.round(v * intMul()); if (t === 'holy' && UNDEAD.has(e.type.label)) d = Math.round(d * 1.6);
    e.hit(d); floatTxt(e.wx + 10, e.y - 20, '+' + d, ELEMENTS[t].col);
    if (t === 'fire') e.burn = { t: 2000, d: Math.max(1, Math.round(v * .5)), k: 0 };
    if (t === 'ice' && Math.random() < .08 * ecMul() && !e.isBoss) { e.frozen = 1500; floatTxt(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); }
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
  soulProcs(e, dmg);
}

// ── soul-infused marbles: procs. Damage is a share of the hit that triggered it, so it grows with weapon & attributes ──
const SOUL_CAP = 5;                                   // stacking the same soul tops out at 5 power (e.g. one Radiant + one Clear)
const sfx = () => { const o = {};
  for (const [k, v] of Object.entries(ks().soulFx || {})) { const s = SOUL[k];
    if (s && s.parents) { const [a, b] = s.parents; if (a === b) o[a] = (o[a] || 0) + v; else { o[a] = (o[a] || 0) + v * .65; o[b] = (o[b] || 0) + v * .65; } }   // creature souls combine their two parents
    else o[k] = (o[k] || 0) + v; }
  for (const k in o) o[k] = Math.min(SOUL_CAP, o[k]); return o; };
const ecMul = () => 1 + (ks().ec || 0) / 100;                     // elemental effect chance
const roll = (p, base, per) => p && Math.random() * 100 < (base + per * p) * ecMul();
const near = (e, r, n) => game.enemies.filter(x => x !== e && !x.dead && !x.hidden && Math.hypot(x.wx - e.wx, x.y - e.y) < r).sort((a, b) => Math.hypot(a.wx - e.wx, a.y - e.y) - Math.hypot(b.wx - e.wx, b.y - e.y)).slice(0, n);
const procHit = (x, d, col, label) => { if (x.dead) return;
  const f = formOf();                                    // the class flavours marble procs too (soulforms.js)
  if (f === 'heavy') { d *= 1.15; if (!x.isBoss) x.vx += (Math.sign(x.wx - player.x) || 1) * 2.5; addPart(x.wx, x.y + 12, FORMS.heavy.dark, 5, 3); }
  else if (f === 'swift') { d *= .8; shards(x.wx, x.y, d * .4, 1, x); }
  else if (f === 'spectral') { d *= .85; const wx = x.wx, y = x.y, e2 = d * .3; game.later(300, () => echoRing(wx, y, e2, 40)); }
  d = Math.max(1, Math.round(d)); x.lastWeapon = S.ATK && S.ATK.type; x.hit(d);
  floatTxt(x.wx, x.y - 36, (label ? label + ' ' : '') + '-' + d, f ? FORMS[f].col : col); x.hitFlash = Math.max(x.hitFlash || 0, 90); };
function soulProcs(e, dmg) {
  const s = sfx();
  if (roll(s.bat, 4, 2)) { for (const x of [e, ...near(e, 120, 2)]) { procHit(x, dmg * (.25 + .1 * s.bat), '#b88aff', '🦇'); addPart(x.wx, x.y - 6, '#4a1460', 6, 4); } }
  if (roll(s.bone, 5, 2) && !e.dead) { procHit(e, dmg * (.5 + .15 * s.bone), '#e8d8b0', '🦴'); addPart(e.wx, e.y + 12, '#e8e4d8', 10, 6); e.stun = Math.max(e.stun || 0, 300); }
  if (roll(s.shadow, 5, 2) && !e.dead) fx.echoes.push({ e, d: Math.max(1, Math.round(dmg * (.4 + .15 * s.shadow))), t: 120 });
  if (roll(s.lightning, 5, 2)) { let from = e; for (const x of near(e, 170, 1 + s.lightning)) { procHit(x, dmg * (.3 + .1 * s.lightning), '#ffee66', '⚡'); arc(from, x); from = x; } }
  if (s.ice && !e.dead && !e.isBoss && !(e.iceCD > Date.now()) && roll(s.ice, 3, 2)) { e.frozen = Math.max(e.frozen || 0, 800 + 100 * s.ice); e.iceCD = Date.now() + 3000; floatTxt(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); }   // a foe can't be re-frozen for 3 s
  if (roll(s.skull, 4, 2)) { const t = near(e, 300, 1)[0] || e; procHit(t, dmg * (.45 + .15 * s.skull), '#bbffbb', '💀'); addPart(t.wx, t.y, '#88ff99', 8, 4); }
  if (roll(s.drain, 3, 1)) { const h = Math.round(player.maxHp * (2 + s.drain) / 100); heal(h); floatTxt(player.x, player.y - 48, '+' + h + ' HP', '#55ff99'); }
  if (roll(s.fire, 5, 2) && !e.dead) { addPart(e.wx, e.y, '#ff6600', 14, 6); for (const x of [e, ...near(e, 80, 4)]) procHit(x, dmg * (.35 + .12 * s.fire), '#ffaa44', '🔥'); }
  if (roll(s.venom, 5, 2)) for (const x of [e, ...near(e, 110, 1 + s.venom)]) { x.poison = { t: 3000, n: 3, d: Math.max(2, Math.round(dmg * (.08 + .03 * s.venom))), k: 0 }; addPart(x.wx, x.y, '#7acc2a', 4, 2); }
  if (roll(s.thorn, 4, 2) && !e.dead && !e.isBoss) { e.stun = Math.max(e.stun || 0, 700 + 120 * s.thorn); procHit(e, dmg * (.25 + .08 * s.thorn), '#9aff7a', '🌿'); addPart(e.wx, e.y + e.h / 2, '#3a6a1a', 8, 4); }
  if (roll(s.gear, 5, 2)) { const t = near(e, 220, 1)[0]; if (t) { procHit(t, dmg * (.4 + .12 * s.gear), '#ffd27a', '⚙️'); addPart(t.wx, t.y, '#d8a040', 6, 4); } }
  if (roll(s.holy, 4, 2) && !e.dead) { const und = UNDEAD.has(e.type.label) || /Wraith|Ghoul|Husk|Wisp|Walker|Bones/.test(e.type.label || ''); procHit(e, dmg * (.45 + .12 * s.holy) * (und ? 1.6 : 1), '#fff0b0', '✨'); addPart(e.wx, e.y - 30, '#ffe08a', 10, 5); }
  if (roll(s.void, 4, 2)) { for (const x of [e, ...near(e, 100, 4)]) { if (!x.isBoss) x.vx += Math.sign(e.wx - x.wx) * 4; procHit(x, dmg * (.25 + .08 * s.void), '#d0a0ff'); } addPart(e.wx, e.y, '#8a2aff', 12, 5); }
}
// Ghost marble: chance to phase through a hit entirely
export function soulPhase() { const g = sfx().ghost; if (roll(g, 4, 2)) { floatTxt(player.x, player.y - 46, 'PHASED', '#cfe4ff'); addPart(player.x, player.y, '#aaccff', 8, 3); return true; } return false; }
function soulOnKill(e) {
  const b = sfx().blood; if (!b || !e) return;
  for (const x of near(e, 160, 2 + b)) { procHit(x, Math.max(6, Math.round(e.maxHp * .12 * bloodMult())), '#ff3355', '🩸'); addPart(x.wx, x.y, '#cc0033', 6, 4); }
  addPart(e.wx, e.y, '#cc0033', 12, 5);
}
export function onKill(e) {
  classOnKill(e); soulOnKill(e); onMasteryKill(e);
  if (has('soul_feast')) heal(Math.round(player.maxHp * .04));
  if (has('devourers_hunger')) { fx.hunger.n = Math.min(5, fx.hunger.t > 0 ? fx.hunger.n + 1 : 1); fx.hunger.t = 6000; }
}
export function onDodge() {
  onClassDodge(); onMasteryDodge();
  if(has('phantom_veil')&&fx.veil<=0){fx.veil=8000;player.iframes=Math.max(player.iframes||0,700);}
  if(has('astral_recovery')&&fx.recovery<=0){fx.recovery=6000;game.skillCD=game.skillCD.map(t=>Math.max(0,t*.8));}
  if (has('shadow_strike')) fx.shadow = 1500;
  if (has('frost_step')) for (const e of game.enemies) if (!e.dead && !e.isBoss && Math.abs(e.wx - player.x) < 100 && Math.abs(e.y - player.y) < 70) { e.frozen = 1200; addPart(e.wx, e.y, '#cfefff', 8, 3); }
}
// incoming damage: Guardian halves one hit every 8 s
export function guardHit(d) { if(has('immortal_resolve')&&fx.resolve<=0&&d>0&&player.hp-d<player.maxHp*.25){fx.resolve=45000;d=Math.max(1,Math.round(d*.35));floatTxt(player.x,player.y-56,'RESOLVE','#ff7694');} if (has('guardian') && fx.guard <= 0) { fx.guard = 8000; floatTxt(player.x, player.y - 56, 'GUARDED', '#c8d8e8'); return Math.max(1, Math.round(d / 2)); } return d; }
export const dashCDMult = () => (has('fleet_foot') ? .65 : 1) * dashPctMult();

function bloodWave(src, dmg) {
  const r = 120, d = Math.round(dmg * 1.2 * bloodMult());
  for (const e of game.enemies) if (!e.dead && !e.hidden && Math.abs(e.wx - player.x) < r && Math.abs(e.y - player.y) < 80) { e.hit(d); floatTxt(e.wx, e.y - 40, '-' + d, '#ff2a4a'); }
  addPart(player.x, player.y, '#cc1a2a', 26, 7); floatTxt(player.x, player.y - 64, 'BLOOD HARVEST', '#ff4a5a'); shake.t = Math.max(shake.t, 6);
}
function arc(a,b){const x=a.wx,y=a.y,tx=b.wx,ty=b.y;addFx({t:0,update(dt){this.t+=dt;return this.t<220;},draw(){lightningArc(ctx,worldToScreen(x),y,worldToScreen(tx),ty,this.t,3,1.15,1-this.t/220);}});}

// burning / poisoned foes, timers, Second Wind, echo strikes
export function updateEffects(dt) {
  for (const k of ['shadow', 'frenzy', 'guard','resonance','resolve','veil','recovery']) if (fx[k] > 0) fx[k] -= dt;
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
