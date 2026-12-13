import { enemyAreaHit } from '../entities/enemyHurtboxes.js';
// Ranged & magic weapons — bow, crossbow, staff, wand. Same buttons as melee (Attack, Up+Attack, Down+Attack,
import { bloodMult, critMult, meleeDamage } from './attrs.js';
import { elemBit } from './elemFx.js';
import { staffCast, wandAttunement } from './summons.js';
import { onMasteryHit, shotMarks, recordMachineRound, momentum } from './mastery.js';
import { addFx } from './skills.js';
import { S, ctx, shake, cam, VW, VH } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';
import { LIFT, SHOULDER, reachAt, bazookaMuzzle } from '../hero.js';
import { onWeaponHit } from '../loot/effects.js';
import { AMMO, FAMILY } from '../loot/items.js';
import { visible, enemyContact, wallContact } from '../loot/soulCombatChecks.js';
import { drawSoulShot } from '../loot/weaponSoulVisuals.js';
import { shotPayload, soulShot } from '../loot/soulweapon.js';
import { platforms } from '../world/level.js';

// Attack in the air), but the weapon looses a shot at the release time `a0` instead of sweeping a blade.
//
//   Bow      — quick two-arrow chain ending in a 3-arrow volley; arrows arc a little and hit harder after flying
//              a long way (precision: +30% past 260 px).
//   Crossbow — slow, heavy bolts that fly flat and pierce up to 3 foes; the shot kicks you back a step.
//   Staff    — slow soul bolts; Up + Attack summons, Down + Attack recalls.
//   Wand     — fast elemental bolts with selectable attunements.
// Staff and wand attacks cost mana (staff 4 per orb, double on the finisher; wand 1 per spark). With too little
// mana they still fire, but fizzle: 40% damage and no blast.
// Guns carry a magazine: when it runs dry the knight reloads (and tops up on his own after a pause — firing cuts a top-up short).
//   Glock         — quick pistol shots, 12 rounds.          Revolver     — slow, heavy, piercing, +20% crit chance.
//   Machine gun   — hold Attack: a stream of bullets, 40.   Assault rifle— accurate 3-round bursts.
//   Bazooka       — one rocket, a big blast, a big kick.
//
// aim = angle in the knight's facing space (0 forward, negative up). blade = how long the weapon is drawn.


const ARROW = { kind: 'arrow', spd: 13, grav: .05, life: 70, col: '#f4e4c0', r: 4 };
const BOLT = { kind: 'bolt', spd: 17, grav: 0, life: 60, col: '#dfe8f0', r: 4, pierce: 3 };
const ORB = { kind: 'orb', spd: 7.5, grav: 0, life: 75, col: '#b48aff', r: 7, aoe: 58 };
// A small, low-DPS spirit bolt, separate from the heavy orbs used by soul/weapon skills.
const SOUL_BOLT = { kind:'orb', spd:7, grav:0, life:48, col:'#a48aff', r:5, aoe:19, staffBolt:true };
const SPARK = { kind: 'spark', spd: 11, grav: 0, life: 50, col: '#ffb060', r: 4, homing: .09 };

const BULLET = { kind: 'bullet', spd: 22, grav: 0, life: 42, col: '#ffe9a0', r: 3, muzzle: 1 };
const ROCKET = { kind: 'rocket', spd: 5, accel: .45, max: 15, grav: 0, life: 80, col: '#ff8a3a', r: 6, aoe: 95, muzzle: 1 };
export const AMMO_KIND = { arrow: ARROW, bolt: BOLT, orb: ORB, spark: SPARK, bullet: BULLET, rocket: ROCKET };
// one gun move = the same shot pointed four ways
const gun = (base, extra = {}) => ({
  trait: { clashPow: .6, ...extra },
  combo: (base.combo || [base]).map((d, i) => ({ id: 'g' + i, aim: 0, ...d })),
  crouch: { ...base, id: 'crouch', aim: .03 }, air: { ...base, id: 'air', aim: .55 }, up: { ...base, id: 'up', aim: -1.15 },
});

export const RANGED = {
  glock: gun({ combo: [{ dur: 170, a0: 40, a1: 60, dmg: 9, blade: 12, shot: BULLET, kb: 2 }, { dur: 170, a0: 40, a1: 60, dmg: 9, blade: 12, aim: -.03, shot: BULLET, kb: 2 }], dur: 170, a0: 40, a1: 60, dmg: 9, blade: 12, shot: BULLET, kb: 2 }, { mag: 12, reload: 900 }),
  revolver: gun({ dur: 430, a0: 60, a1: 80, dmg: 26, blade: 14, shot: { ...BULLET, pierce: 2, critBonus: .2, spd: 25 }, kb: 7, recoil: 1.5 }, { mag: 6, reload: 1500 }),
  machinegun: gun({ dur: 95, a0: 20, a1: 40, dmg: 5, blade: 24, shot: { ...BULLET, jitter: .06 }, kb: 1.5 }, { mag: 40, reload: 1800, auto: true }),
  rifle: gun({ dur: 430, a0: 50, a1: 70, fires: [50, 120, 190], dmg: 9, blade: 26, shot: { ...BULLET, spd: 24 }, kb: 2.5 }, { mag: 24, reload: 1300 }),
  bazooka: gun({ dur: 650, a0: 140, a1: 160, dmg: 60, blade: 26, shot: ROCKET, kb: 10, recoil: 6, heavy: true }, { mag: 1, reload: 1100 }),

  bow: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'b1', dur: 330, a0: 170, a1: 200, dmg: 15, aim: 0, blade: 22, shot: ARROW },
      { id: 'b2', dur: 330, a0: 170, a1: 200, dmg: 15, aim: -.04, blade: 22, shot: ARROW },
      { id: 'b3', dur: 520, a0: 300, a1: 330, dmg: 11, aim: -.03, blade: 22, shot: { ...ARROW, n: 3, spread: .12 }, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 330, a0: 170, a1: 200, dmg: 15, aim: .04, blade: 22, shot: ARROW },
    air: { id: 'air', dur: 330, a0: 140, a1: 170, dmg: 14, aim: .55, blade: 22, shot: ARROW },
    up: { id: 'up', dur: 340, a0: 170, a1: 200, dmg: 15, aim: -1.15, blade: 22, shot: ARROW },
  },
  crossbow: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'x1', dur: 640, a0: 260, a1: 290, dmg: 30, aim: 0, blade: 20, shot: BOLT, recoil: 3, kb: 8, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 640, a0: 260, a1: 290, dmg: 30, aim: .03, blade: 20, shot: BOLT, recoil: 2, kb: 8 },
    air: { id: 'air', dur: 600, a0: 220, a1: 250, dmg: 28, aim: .6, blade: 20, shot: BOLT, recoil: 0, kb: 6 },
    up: { id: 'up', dur: 640, a0: 260, a1: 290, dmg: 30, aim: -1.15, blade: 20, shot: BOLT, kb: 6 },
  },
  staff: {
    trait: { clashPow: .7, mana: 1, castSlow: .55 },
    combo: [{ id:'soulbolt',dur:460,a0:210,a1:245,dmg:10,aim:-.04,blade:40,shot:SOUL_BOLT,kb:2 }],
    crouch: { id:'crouch',dur:400,a0:150,a1:185,dmg:0,aim:-.9,blade:40,shot:{kind:'summon'} },
    air: { id:'air',dur:440,a0:180,a1:215,dmg:10,aim:.85,blade:40,shot:SOUL_BOLT,kb:2 },
    up: { id:'up',dur:600,a0:290,a1:325,dmg:0,aim:-1.2,blade:40,shot:{kind:'summon'} },
  },
  wand: {
    trait: { clashPow: .7, mana: 1 },                             // cheap, fast, cast on the move
    combo: [
      { id: 'w1', dur: 200, a0: 70, a1: 95, dmg: 8, aim: 0, blade: 16, shot: SPARK },
      { id: 'w2', dur: 200, a0: 70, a1: 95, dmg: 8, aim: -.06, blade: 16, shot: SPARK },
      { id: 'w3', dur: 300, a0: 110, a1: 135, dmg: 7, aim: 0, blade: 16, shot: { ...SPARK, n: 2, spread: .2 } },
    ],
    crouch: { id: 'crouch', dur: 200, a0: 70, a1: 95, dmg: 8, aim: .05, blade: 16, shot: SPARK },
    air: { id: 'air', dur: 220, a0: 70, a1: 95, dmg: 8, aim: .55, blade: 16, shot: SPARK },
    up: { id: 'up', dur: 220, a0: 70, a1: 95, dmg: 8, aim: -1.15, blade: 16, shot: SPARK },
  },
};
// what each weapon looks like when held but not attacking
export const RANGED_IDLE = { glock: { len: 12, idle: 1.2, run: 1.3 }, revolver: { len: 14, idle: 1.2, run: 1.3 }, machinegun: { len: 24, idle: .5, run: .6 }, rifle: { len: 26, idle: .45, run: .55 }, bazooka: { len: 26, idle: -.15, run: -.1 }, bow: { len: 22, idle: 1.05, run: 1.3 }, crossbow: { len: 20, idle: .55, run: .7 }, staff: { len: 40, idle: -1.3, run: -1.1 }, wand: { len: 16, idle: 1.15, run: 2.3 } };
export const isRanged = type => type in RANGED;

export const wshots = [];
export const GUNS = new Set(['glock', 'revolver', 'machinegun', 'rifle', 'bazooka']);

// magazine for the gun in hand
export const ammo = { type: null, left: 0, mag: 0, reloadT: 0, idleT: 0 };
function syncAmmo() {
  const t = S.ATK && S.ATK.trait && S.ATK.trait.mag ? S.ATK.type : null;
  const mag = t ? Math.max(1, Math.round(S.ATK.trait.mag * (1 + (S.kit.stats.mag || 0) / 100))) : 0;   // + magazine capacity
  if (ammo.type !== t) { ammo.type = t; ammo.mag = mag; ammo.left = ammo.mag; ammo.reloadT = 0; }
  else if (ammo.mag !== mag) { ammo.left = Math.min(mag, ammo.left + Math.max(0, mag - ammo.mag)); ammo.mag = mag; }
}
export function canFire() {
  syncAmmo();
  if (!ammo.type) return true;
  if(ammo.type==='machinegun'&&momentum.storm>0)return true;
  // a reload with rounds still in the magazine (the automatic top-up, or a reload you started) can be cut short:
  // pulling the trigger keeps the rounds you have and fires. An empty magazine has nothing to fire, so it must finish.
  if (ammo.reloadT > 0 && ammo.left > 0) { ammo.reloadT = 0; ammo.idleT = 0; }
  if (ammo.reloadT > 0) return false;
  if (ammo.left <= 0) { startReload(); return false; }
  return true;
}
function startReload() { if (ammo.reloadT > 0 || ammo.left >= ammo.mag) return; ammo.reloadT = ammo.reloadMax = reloadTime(); dropMag(); floatTxt(player.x, player.y - 48, 'RELOAD', '#c8d8e8'); }
// a spent magazine (or shell, or rocket tube cap) tumbling out of the gun
function dropMag() {
  const x0 = player.x + player.dir * 10, y0 = player.y - 2, vx = -player.dir * 1.2; let t = 0, y = y0, vy = -1.5, x = x0, rot = 0;
  addFx({ update(dt) { t += dt; vy += .35; y += vy; x += vx; rot += .2; return t < 700 && y < player.y + 30; },
    draw() { ctx.save(); ctx.translate(worldToScreen(x), y); ctx.rotate(rot); ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-2, -4, 4, 8); ctx.fillStyle = '#c8a050'; ctx.fillRect(-2, -4, 4, 1.5); ctx.restore(); } });
}
// how the gun is held mid-reload: tipped down to pull the magazine, then brought back up (0 = not reloading)
export function reloadPose() {
  if (!ammo.type || !(ammo.reloadT > 0)) return null;
  const k = 1 - ammo.reloadT / (ammo.reloadMax || 1);
  return k < .35 ? .2 + k / .35 * .9 : k < .75 ? 1.1 + Math.sin(k * 40) * .05 : 1.1 - (k - .75) / .25 * .9;
}
export const reloadTime = () => Math.round(S.ATK.trait.reload / (1 + (S.kit.stats.reload || 0) / 100));   // reload speed bonus
export const autoFire = () => !!(S.ATK && S.ATK.trait && S.ATK.trait.auto);

// release the shot(s) of a ranged move from the tip of the weapon
// one shot from anywhere (mastery techniques: aimed shots, rain from the sky)
export function pushShot(x, y, vx, vy, sh, dmg, extra = {}) {
  const st = S.kit.stats;
  wshots.push({ ...sh, aoe: sh.aoe ? Math.round(sh.aoe * (1 + (st.radius || 0) / 100)) : 0, col: extra.spectral ? '#c8a0ff' : sh.col, x, y, x0: x, vx, vy, dmg: Math.round(dmg), kb: 4 * (1 + (st.stagger || 0) / 100),
    hit: new Set(), left: (sh.pierce || 1) + (sh.aoe ? 0 : (st.pierce || 0)), dir: Math.sign(vx) || player.dir, trail: [], ...extra });
}
export function fireShots(p, d) {
  if(d.shot?.kind==='summon'){staffCast(p,d);return;}
  const att=S.ATK.type==='wand'&&d.shot?.kind==='spark'?wandAttunement():null;
  const sh = d.shot, dir = p.dir, upY = (p.crouchAmt || 0) * 11.5 - LIFT, reach0 = d.blade * (sh.muzzle || (sh.kind === 'orb' ? 1 : .6));
  syncAmmo();
  const mk = d.mark || shotMarks(d);                       // weapon mastery: special rounds, crits, Lead Storm
  if (ammo.type && !d.free && !mk.free) { if (ammo.left <= 0) return; ammo.left--; ammo.idleT = 0; if (ammo.left <= 0) startReload(); }
  if(S.ATK.type==='machinegun'&&!d.free)recordMachineRound();
  const st = S.kit.stats; let weak = false;
  if (S.ATK.trait.mana && !d.free) {                         // staff / wand: mana per cast
    const cost = S.ATK.trait.mana * (d.heavy ? 2 : 1) * (1 - (st.manaCost || 0) / 100);
    if (p.mp >= cost) { p.mp -= cost; if (S.updateMP) S.updateMP(); } else { weak = true; if (!p.fizzleT || p.fizzleT < Date.now()) { floatTxt(p.x, p.y - 48, 'NO MANA', '#6a8aff'); p.fizzleT = Date.now() + 1200; } }
  }
  const shoulderShot = S.ATK.type === 'bazooka' ? bazookaMuzzle(d.aim) : null;
  const hot=S.ATK.type==='machinegun'&&(momentum.overdrive||momentum.storm>0);
  const n = sh.n || 1, col = sh.staffBolt ? sh.col : att ? att.col : (S.kit.gear.weapon.glow && (sh.kind === 'orb' || sh.kind === 'spark')) ? S.kit.gear.weapon.glow : sh.col;
  const volleySoul=!weak&&S.ATK.type==='bow'?soulShot(d):null;
  for (let i = 0; i < n; i++) {
    const aim = d.aim + (n > 1 ? (i - (n - 1) / 2) * sh.spread : 0) + (sh.jitter ? (Math.random() - .5) * 2 * sh.jitter : 0), c = Math.cos(aim), s = Math.sin(aim), reach = reachAt(aim) + reach0;   // muzzle sits where the drawn hand + weapon put it
    const x = p.x + dir * (shoulderShot ? shoulderShot[0] : SHOULDER.x + c * reach),
      y = p.y + upY + (shoulderShot ? shoulderShot[1] : SHOULDER.y + s * reach);
    const soul=weak?null:S.ATK.type==='bow'?volleySoul:soulShot(d);
    const aoe = sh.aoe && !weak ? Math.round(sh.aoe * (1 + (st.radius || 0) / 100)) : 0;          // + explosion radius
    const am = FAMILY[S.ATK.type] === 'firearm' && st.ammo && AMMO[st.ammo];
    const look = S.kit.gear.weapon.look, el = look && look.el, elCol = el && look.elCol;   // the weapon's element rides on its shots
    wshots.push({ ...sh, weapon:S.ATK.type, momentumTracer:hot?(momentum.storm>0?'#ffad52':'#ffdf86'):null, wandElement:att?.id, ammo: am ? st.ammo : null, aoe, r: weak ? sh.r * .6 : sh.r, col: sh.staffBolt ? col : att ? att.col : soul ? soul.col : am ? am.col : elCol && sh.kind !== 'orb' && sh.kind !== 'spark' ? elCol[0] : col, soul: weak ? null : soul, el, elCol, x, y, x0: x, ...(sh.staffBolt?{staffLaunch:{x:p.x,y:p.y-4},staffGround:d.id==='soulbolt'}:{}), vx: dir * c * sh.spd, vy: s * sh.spd, dmg: Math.max(1,Math.round(d.dmg * (weak ? .4 : 1) * (mk.dmgMul || 1))), crit: d.crit || mk.crit, spectral: mk.spectral, split: mk.split, burst: mk.burst, napalm: mk.napalm, field: mk.field, chain: mk.chain, cluster: sh.cluster, kb: (d.kb || (sh.kind === 'orb' ? 5 : 3)) * (1 + (st.stagger || 0) / 100), hit: new Set(), left: (sh.pierce || 1) + (sh.aoe ? 0 : (st.pierce || 0)), dir, trail: [] });
  }
  if (d.recoil && p.onGround) p.vx = -dir * d.recoil;
  addPart(p.x + dir * (shoulderShot ? shoulderShot[0] : SHOULDER.x + reachAt(d.aim) + reach0),
    p.y + upY + (shoulderShot ? shoulderShot[1] : SHOULDER.y), col, sh.kind === 'arrow' ? 3 : 6, 3);
  if(hot)addPart(p.x+dir*(SHOULDER.x+reachAt(d.aim)+reach0),p.y+upY+SHOULDER.y,momentum.storm>0?'#ffad52':'#ffdf86',3,4);
  if (sh.kind === 'bolt' || sh.kind === 'bullet') shake.t = Math.max(shake.t, sh.kind === 'bullet' ? 1 : 3);
  if (sh.kind === 'rocket') { shake.t = Math.max(shake.t, 7); addPart(p.x - dir * 14, p.y - 14, '#9a9a9a', 10, 4); }
  p.flashT = sh.kind === 'bullet' || sh.kind === 'rocket' ? 60 : 0;
}

const inSolid = (x, y) => platforms.some(q => q.kind === 'solid' && !q.off && !q.spirit && x > q.wx && x < q.wx + q.w && y > q.y && y < q.y + q.h);

function strike(s, e, scale = 1) {
  let base = s.dmg * scale;
  if (s.kind === 'arrow' && Math.abs(s.x - s.x0) > 260) base *= 1.3;              // precision at long range
  const roll = meleeDamage(base,e,s.weapon||S.ATK.type);
  if (!roll.crit && s.crit) { roll.crit = true; roll.dmg = Math.round(roll.dmg * critMult()); }
  if (!roll.crit && s.critBonus && Math.random() < s.critBonus) { roll.crit = true; roll.dmg = Math.round(roll.dmg * critMult()); }
  const dmg = roll.dmg;
  e.lastWeapon=s.weapon||S.ATK.type;e.hit(dmg); floatTxt(e.wx, e.y - 32, '-' + dmg, roll.crit ? '#ffffff' : '#ffcc44');
  if (roll.crit) floatTxt(e.wx, e.y - 46, 'CRIT!', '#fff0a0');
  onWeaponHit(e, dmg, roll.crit);
  if (s.ammo) ammoHit(s, e, dmg);
  if(s.wandElement && !e.dead){
    if(s.wandElement==='fire')e.burn={t:Math.max(1800,e.burn?.t||0),d:Math.max(1,e.burn?.d||0,Math.round(dmg*.12)),k:e.burn?.t>0?(e.burn.k||0):0};
    if(s.wandElement==='ice')e.slowT=Math.max(e.slowT||0,1200);
    if(s.wandElement==='earth'&&!e.isBoss)e.stun=Math.max(e.stun||0,250);
    if(s.wandElement==='lightning'&&!s.chain){const o=game.enemies.find(o=>o!==e&&!o.dead&&!o.hidden&&Math.hypot(o.wx-e.wx,o.y-e.y)<100);if(o){const v=Math.max(1,Math.round(dmg*.30));o.lastWeapon='wand';o.hit(v);floatTxt(o.wx,o.y-30,'-'+v,'#ffe884');addPart(o.wx,o.y,'#ffe884',5,2);}}
  }
  onMasteryHit(e, dmg);
  if (s.spectral && !e.dead) { const x = Math.round(6 + (game.spellPow || 0) * .3); e.hit(x); floatTxt(e.wx + 8, e.y - 20, '+' + x, '#c8a0ff'); }
  if (s.split && !s.child) for (const a of [-.35, .35]) { const ang = Math.atan2(s.vy, s.vx) + a, sp = Math.hypot(s.vx, s.vy); pushShot(e.wx, e.y, Math.cos(ang) * sp, Math.sin(ang) * sp, { ...ARROW }, s.dmg * .5, { child: true, hit: new Set([e]) }); }
  if (s.burst) { addPart(e.wx, e.y, '#ffcc88', 10, 4); for (const o of game.enemies) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 55) { const v = Math.round(dmg * .5); o.hit(v); floatTxt(o.wx, o.y - 30, '-' + v, '#ffcc88'); } }
  if (s.chain) { const o = game.enemies.filter(x => x !== e && !x.dead && !x.hidden && Math.hypot(x.wx - e.wx, x.y - e.y) < 150).sort((a, b) => Math.hypot(a.wx - e.wx, a.y - e.y) - Math.hypot(b.wx - e.wx, b.y - e.y))[0];
    if (o) { const v = Math.round(dmg * .6); o.hit(v); floatTxt(o.wx, o.y - 30, '-' + v, '#ffb060'); for (let i = 0; i <= 5; i++) addPart(e.wx + (o.wx - e.wx) * i / 5, e.y + (o.y - e.y) * i / 5, '#ffb060', 1, 1); } }
  if (s.soul && !s.soul.big && !s.aoe) shotPayload(s,e); // explosive shots release their soul once in orbBurst
  knock(e, Math.sign(e.wx - s.x) || s.dir, s.kb*(s.wandElement==='wind'?1.6:1));
  addPart(e.wx, e.y, s.col, 5, 5);
}

// special ammunition, on each enemy a round hits
export function ammoHit(s, e, dmg) {
  if (e.dead && s.ammo !== 'vampiric') return;
  const t = s.ammo;
  if (t === 'incendiary') e.burn = { t: 2500, d: Math.max(1, Math.round(dmg * .15)), k: 0 };
  else if (t === 'cryo') { e.slowT = 1500; if (!e.isBoss && Math.random() < .15) { e.frozen = Math.max(e.frozen || 0, 900); floatTxt(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); } }
  else if (t === 'venom') { const p = e.poison || { n: 0 }; e.poison = { t: 3000, n: Math.min(4, p.n + 1), d: Math.max(1, Math.round(dmg * .1)), k: 0 }; }
  else if (t === 'spectral') { const x = Math.round(4 + ((game.spellPow || 0) * .25)); e.hit(x); floatTxt(e.wx + 8, e.y - 20, '+' + x, '#c8a0ff'); }
  else if (t === 'vampiric') { const x = Math.round(dmg * (bloodMult() - 1)); if (x > 0 && !e.dead) { e.hit(x); floatTxt(e.wx + 8, e.y - 20, '+' + x, '#ff3a5a'); } const h = Math.max(1, Math.round(dmg * .04)); player.hp = Math.min(player.maxHp, player.hp + h); if (S.updateHP) S.updateHP(); }
}
function orbBurst(s, enemies, direct=null) {
  if(s.boom||s.burstDone)return;
  s.burstDone=true;
  if (s.soul) shotPayload(s,s.staffBolt?direct:null);
  if (s.cluster) for (const a of [-2.4, -1.57, -.7]) pushShot(s.x, s.y - 4, Math.cos(a) * 5, Math.sin(a) * 5, { ...ORB, r: 5, aoe: 48, grav: .25, col: '#ff8a3a' }, s.dmg * .5, {});
  if (s.napalm || s.field) { const x = s.x, y = s.y, R = (s.aoe || 60) * .8, col = s.napalm ? '#ff6a1a' : '#b48aff', d = Math.max(1, Math.round(s.dmg * .15)); let t = 0, k = 0;
    addFx({ update(dt) { t += dt; if ((k += dt) >= 400) { k = 0; for (const e of enemies) if (!e.dead && Math.abs(e.wx - x) < R && Math.abs(e.y - y) < 60) { e.hit(d); floatTxt(e.wx, e.y - 24, '-' + d, col); } }
        if (Math.random() < .5) addPart(x + (Math.random() - .5) * R * 2, y + 8, col, 1, 1); return t < 2000; },
      draw() { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .25 * (1 - t / 2000) + .08; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(worldToScreen(x), y + 10, R, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }); }
  addPart(s.x, s.y, s.col, s.kind === 'rocket' ? 26 : 14, s.kind === 'rocket' ? 9 : 6); addPart(s.x, s.y, '#ffffff', 6, 4); shake.t = Math.max(shake.t, s.kind === 'rocket' ? 10 : 4);
  if (s.kind === 'rocket') { addPart(s.x, s.y, '#5a5a5a', 14, 5); S.hitStop = Math.max(S.hitStop, 40); }
  s.boom = 14;
  for (const e of enemies) if (!e.dead && !e.hidden && (e===direct||enemyAreaHit(e,s.x,s.y,s.aoe))) strike(s,e);
}

// Staff bolts can be released beyond a nearby enemy. Sweep from the body
// to the visible muzzle once, then along the normal projectile path.
// Only staff bolts use this path; other weapon collision stays unchanged.
function staffContact(s,enemies,ax,ay,bx,by){
 const wall=s.soul?.spectral||s.spectral?Infinity:wallContact(platforms,ax,ay,bx,by);
 let direct=null,t=wall;
 for(const e of enemies){
  if(e.dead||e.hidden||s.hit.has(e))continue;
  const u=enemyContact(e,ax,ay,bx,by,s.r,s.r);
  if(u<=1&&u<t){t=u;direct=e;}
 }
 if(t>1)return false;
 s.x=ax+(bx-ax)*t;s.y=ay+(by-ay)*t;
 if(direct)s.hit.add(direct);
 if(s.aoe)orbBurst(s,enemies,direct);
 else if(direct)strike(s,direct);
 else addPart(s.x,s.y,s.col,4,3);
 s.life=0;return true;
}
function aimStaffGround(s,enemies){
 if(!s.staffGround)return;
 // A slight downward correction makes the same orb hit short ground foes.
 // Never turn backwards or aim at enemies above/below the current lane.
 let target=null,best=Infinity;
 for(const e of enemies){
  if(e.dead||e.hidden||e.type?.flying)continue;
  const dx=(e.wx-s.x)*s.dir,dy=e.y-s.y;
  if(dx<8||dx>s.spd*s.life||Math.abs(dy)>42)continue;
  if(wallContact(platforms,s.x,s.y,e.wx,e.y)<1&&!s.soul?.spectral&&!s.spectral)continue;
  if(dx<best){best=dx;target=e;}
 }
 if(target){const a=Math.max(-.12,Math.min(.36,Math.atan2(target.y-s.y,best)));s.vx=s.dir*Math.cos(a)*s.spd;s.vy=Math.sin(a)*s.spd;}
}

export function updateWeaponShots(dt, enemies) {
  syncAmmo();
  if (ammo.type) {
    if (ammo.reloadT > 0 && (ammo.reloadT -= dt) <= 0) { ammo.reloadT = 0; ammo.left = ammo.mag; addPart(player.x + player.dir * 12, player.y - 6, '#ffe9a0', 3, 1.5); }   // click
    else if (!ammo.reloadT && ammo.left < ammo.mag && (ammo.idleT += dt) > 2000) startReload();          // top up after a pause
  }
  for (const s of wshots) {
    if (s.accel) { const sp = Math.min(s.max, Math.hypot(s.vx, s.vy) + s.accel), a = Math.atan2(s.vy, s.vx); s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; if (Math.random() < .7) addPart(s.x - s.vx, s.y, '#8a8a8a', 1, 2); }
    if (s.boom) { s.boom--; continue; }
    if(s.staffBolt&&s.staffLaunch){const start=s.staffLaunch;delete s.staffLaunch;if(staffContact(s,enemies,start.x,start.y,s.x,s.y))continue;aimStaffGround(s,enemies);}
    if (s.homing) {                                       // wand sparks bend toward the nearest foe ahead
      let best = null, bd = 260;
      for (const e of enemies) { if (e.dead || e.hidden || Math.sign(e.wx - s.x) !== Math.sign(s.vx)) continue; const d = Math.hypot(e.wx - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } }
      if (best) { const want = Math.atan2(best.y - s.y, best.wx - s.x), cur = Math.atan2(s.vy, s.vx); let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da)); const a = cur + Math.max(-s.homing, Math.min(s.homing, da)); s.vx = Math.cos(a) * s.spd; s.vy = Math.sin(a) * s.spd; }
    }
    s.trail.push([s.x, s.y]); if (s.trail.length > (s.kind === 'orb' ? 8 : 5)) s.trail.shift();
    for (let k = 0; k < 2 && s.life > 0; k++) {          // two half-steps so fast bolts can't skip a thin foe
      if(s.staffBolt){const nx=s.x+s.vx/2,ny=s.y+s.vy/2;if(staffContact(s,enemies,s.x,s.y,nx,ny))break;s.x=nx;s.y=ny;s.vy+=s.grav/2;continue;}
      const px=s.x,py=s.y,nx=px+s.vx/2,ny=py+s.vy/2;
      const wall=s.soul?.spectral||s.spectral?Infinity:wallContact(platforms,px,py,nx,ny);
      const contacts=[];
      for(const e of enemies){if(e.dead||e.hidden||s.hit.has(e))continue;const t=enemyContact(e,px,py,nx,ny,s.r,s.r);if(t<=1&&t<wall)contacts.push({e,t});}
      contacts.sort((a,b)=>a.t-b.t);
      for(const {e,t} of contacts){if(e.dead||e.hidden||s.hit.has(e))continue;s.x=px+(nx-px)*t;s.y=py+(ny-py)*t;s.hit.add(e);
        if(s.aoe){orbBurst(s,enemies,e);s.life=0;break;}
        strike(s,e);if(--s.left<=0){s.life=0;break;}
      }
      if(s.life<=0)break;
      if(wall<=1){s.x=px+(nx-px)*wall;s.y=py+(ny-py)*wall;if(s.aoe)orbBurst(s,enemies);else addPart(s.x,s.y,s.kind==='bullet'?'#ffe9a0':'#bba890',4,3);s.life=0;break;}
      s.x=nx;s.y=ny;s.vy+=s.grav/2;
    }
    if (s.life > 0 && --s.life <= 0 && s.aoe) orbBurst(s, enemies);           // orbs pop at the end of their flight
  }
  for (let i = wshots.length - 1; i >= 0; i--) if (wshots[i].life <= 0 && !wshots[i].boom) wshots.splice(i, 1);
}

export function drawWeaponShots() {
  for (const s of wshots) {
    const sx = worldToScreen(s.x);
    ctx.save();
    if (s.boom) {                                         // staff burst
      const k = 1 - s.boom / 14;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = s.col; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(sx, s.y, 10 + k * s.aoe, 0, Math.PI * 2); ctx.stroke();ctx.restore();if(s.el&&s.elCol){const t=performance.now(),sc=s.soul?.mix?.element||1;ctx.save();for(let i=0;i<6;i++){const a=i*Math.PI/3,R=(10+k*s.aoe)*.7;elemBit(ctx,s.el,s.elCol,sx+Math.cos(a)*R,s.y+Math.sin(a)*R,k,i,t,0,1,sc);}ctx.restore();}continue;
    }
    const a = Math.atan2(s.vy, s.vx);
    if (s.kind === 'bullet') {
      ctx.globalCompositeOperation = 'lighter'; ctx.translate(sx, s.y); ctx.rotate(a);
      ctx.strokeStyle = s.momentumTracer||s.col; ctx.globalAlpha = s.momentumTracer ? .8 : .45; ctx.lineWidth = s.momentumTracer?3.5:2.5; ctx.beginPath(); ctx.moveTo(s.momentumTracer?-24:-16, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(1, 0); ctx.stroke();
    } else if (s.kind === 'rocket') {
      ctx.translate(sx, s.y); ctx.rotate(a);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffb040'; ctx.globalAlpha = .9;
      ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(-16 - Math.random() * 6, 0); ctx.lineTo(-8, 2.5); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#4a5a3a'; ctx.fillRect(-9, -2.6, 12, 5.2);
      ctx.fillStyle = '#c84a2a'; ctx.beginPath(); ctx.moveTo(3, -2.6); ctx.lineTo(7, 0); ctx.lineTo(3, 2.6); ctx.fill();
      ctx.fillStyle = '#3a4a2a'; ctx.beginPath(); ctx.moveTo(-9, -2.6); ctx.lineTo(-12, -5); ctx.lineTo(-7, -2.6); ctx.moveTo(-9, 2.6); ctx.lineTo(-12, 5); ctx.lineTo(-7, 2.6); ctx.fill();
    } else if (s.kind === 'arrow' || s.kind === 'bolt') {
      ctx.globalAlpha = .35; ctx.strokeStyle = s.col; ctx.lineWidth = 1;
      if(s.momentumTracer){ctx.strokeStyle=s.momentumTracer;ctx.lineWidth=2;}
      if (s.trail.length) { ctx.beginPath(); ctx.moveTo(worldToScreen(s.trail[0][0]), s.trail[0][1]); ctx.lineTo(sx, s.y); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.translate(sx, s.y); ctx.rotate(a);
      const L = s.kind === 'bolt' ? 14 : 18;
      ctx.strokeStyle = s.kind === 'bolt' ? '#5a4a3a' : '#8a6a3a'; ctx.lineWidth = s.kind === 'bolt' ? 2.4 : 1.6;
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = s.elCol ? s.elCol[1] : '#d8dde4'; ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-3, -2.4); ctx.lineTo(-3, 2.4); ctx.fill();       // head (element-tinted)
      ctx.fillStyle = s.kind === 'bolt' ? '#8a2a2a' : '#e8e0d0';                                                                   // fletching
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L - 4, -3); ctx.lineTo(-L + 4, 0); ctx.lineTo(-L - 4, 3); ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      s.trail.forEach(([tx, ty], i) => { ctx.globalAlpha = (i + 1) / s.trail.length * .4; ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(worldToScreen(tx), ty, s.r * (i + 1) / s.trail.length, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(sx, s.y, 0, sx, s.y, s.r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.35, s.col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, s.y, s.r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if(s.soul&&visible(s.x,s.y,cam,VW,VH))drawSoulShot(ctx,s,sx,s.y,a,performance.now());
    if (s.el && s.elCol) {                                        // the element streams off the shot
      const t=performance.now(),pts=[...s.trail,[s.x,s.y]],n=Math.min(4,pts.length),sc=s.soul?.mix?.element||1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const [tx, ty] = pts[pts.length - 1 - i * Math.max(1, Math.floor(pts.length / n))] || pts[0]; elemBit(ctx, s.el, s.elCol, worldToScreen(tx), ty, (t * .003 + i * .3) % 1, i,t,0,1,.9*sc); }
      if (s.kind === 'bullet' || s.kind === 'arrow' || s.kind === 'bolt') { ctx.globalAlpha = .5; glow(sx, s.y, s.elCol[0],6*sc,.5); }
      ctx.restore();
    }
  }
}

// rounds left: a thin bar over the knight's head while a gun is out (only when not full)
export function drawAmmo() {
  syncAmmo();
  if (!ammo.type || (ammo.left >= ammo.mag && !ammo.reloadT)) return;
  const x = worldToScreen(player.x) - 14, y = player.y - 44, k = ammo.reloadT ? 1 - ammo.reloadT / (ammo.reloadMax||S.ATK.trait.reload) : ammo.left / ammo.mag;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - 1, y - 1, 30, 4);
  ctx.fillStyle = ammo.reloadT ? '#8aa8c8' : ammo.left <= ammo.mag * .25 ? '#ff6a4a' : '#ffe9a0'; ctx.fillRect(x, y, 28 * k, 2);
  ctx.restore();
}

// how the four weapons look in the hand. pull = how far the string / charge is drawn (0..1)
export function drawRangedWeapon(c2, w, ang, hx, hy, pull, live) {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;       // along the aim, and across it
  c2.lineCap = 'round';
  if (w.type === 'bow') {
    const tip = 15, bend = 6, nock = 2 + pull * 11;
    c2.strokeStyle = w.blade; c2.lineWidth = 2.6;
    c2.beginPath(); c2.moveTo(hx + px * tip - c * 3, hy + py * tip - s * 3); c2.quadraticCurveTo(hx + c * bend, hy + s * bend, hx - px * tip - c * 3, hy - py * tip - s * 3); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 3.2; c2.beginPath(); c2.moveTo(hx - px * 2.5, hy - py * 2.5); c2.lineTo(hx + px * 2.5, hy + py * 2.5); c2.stroke();   // grip
    c2.strokeStyle = 'rgba(240,235,220,.85)'; c2.lineWidth = .8;
    c2.beginPath(); c2.moveTo(hx + px * tip - c * 3, hy + py * tip - s * 3); c2.lineTo(hx - c * nock, hy - s * nock); c2.lineTo(hx - px * tip - c * 3, hy - py * tip - s * 3); c2.stroke();
    if (pull > 0) { c2.strokeStyle = '#8a6a3a'; c2.lineWidth = 1.4; c2.beginPath(); c2.moveTo(hx - c * nock, hy - s * nock); c2.lineTo(hx + c * 8, hy + s * 8); c2.stroke(); }
  } else if (w.type === 'crossbow') {
    const cocked = pull > 0 || !live;
    c2.strokeStyle = w.guard; c2.lineWidth = 3.6;
    c2.beginPath(); c2.moveTo(hx - c * 9, hy - s * 9); c2.lineTo(hx + c * 13, hy + s * 13); c2.stroke();         // stock
    const fx = hx + c * 11, fy = hy + s * 11, lb = cocked ? 4 : 1;
    c2.strokeStyle = w.blade; c2.lineWidth = 2.4;                                                                 // the prod
    c2.beginPath(); c2.moveTo(fx + px * 10 - c * lb, fy + py * 10 - s * lb); c2.quadraticCurveTo(fx + c * 2, fy + s * 2, fx - px * 10 - c * lb, fy - py * 10 - s * lb); c2.stroke();
    const sx2 = cocked ? hx - c * 1 : fx - c * 1, sy2 = cocked ? hy - s * 1 : fy - s * 1;
    c2.strokeStyle = 'rgba(230,225,210,.85)'; c2.lineWidth = .8;
    c2.beginPath(); c2.moveTo(fx + px * 10 - c * lb, fy + py * 10 - s * lb); c2.lineTo(sx2, sy2); c2.lineTo(fx - px * 10 - c * lb, fy - py * 10 - s * lb); c2.stroke();
    if (cocked) { c2.strokeStyle = '#5a4a3a'; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(hx, hy); c2.lineTo(hx + c * 15, hy + s * 15); c2.stroke(); }
  } else if (w.type === 'staff') {
    const len = 40, tx = hx + c * len, ty = hy + s * len, tint = '#9b79ff';
    c2.strokeStyle = w.blade; c2.lineWidth = 3;
    c2.beginPath(); c2.moveTo(hx - c * 16, hy - s * 16); c2.lineTo(tx, ty); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 1.6;                                                                 // claws around the stone
    for (const k of [-1, 1]) { c2.beginPath(); c2.moveTo(tx - c * 4, ty - s * 4); c2.quadraticCurveTo(tx + px * k * 6, ty + py * k * 6, tx + c * 6 + px * k * 2, ty + s * 6 + py * k * 2); c2.stroke(); }
    const r = 3.4 + pull * 2.5, g = c2.createRadialGradient(tx + c * 3, ty + s * 3, 0, tx + c * 3, ty + s * 3, r * 2.6);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(tx + c * 3, ty + s * 3, r * 2.6, 0, Math.PI * 2); c2.fill(); c2.restore();
  } else if (GUNS.has(w.type)) {
    drawGun(c2, w, c, s, px, py, hx, hy, live);
  } else {                                                // wand
    const len = 16, tx = hx + c * len, ty = hy + s * len, tint = wandAttunement().col;
    c2.strokeStyle = w.blade; c2.lineWidth = 1.65; c2.beginPath(); c2.moveTo(hx - c * 3, hy - s * 3); c2.lineTo(tx, ty); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 2.2; c2.beginPath(); c2.moveTo(hx + c * 1, hy + s * 1); c2.lineTo(hx + c * 3, hy + s * 3); c2.stroke();
    const r = 1.65 + pull * 1.7 + (live ? 1.7 : 0), g = c2.createRadialGradient(tx, ty, 0, tx, ty, r * 2.5);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(tx, ty, r * 2.5, 0, Math.PI * 2); c2.fill(); c2.restore();
  }
}

// guns: drawn along the aim from the hand; the muzzle flashes on the shot
function drawGun(c2, w, c, s, px, py, hx, hy, live) {
  const P = (a, b) => [hx + c * a + px * b, hy + s * a + py * b];          // a along the barrel, b across (+ = below)
  const poly = (pts, fill) => { c2.fillStyle = fill; c2.beginPath(); pts.forEach(([a, b], i) => { const [x, y] = P(a, b); if (i) c2.lineTo(x, y); else c2.moveTo(x, y); }); c2.closePath(); c2.fill(); };
  const metal = w.blade, dark = w.guard;
  let muzzle = 12;
  if (w.type === 'glock') {
    poly([[-2, -2.2], [11, -2.2], [11, .8], [-2, .8]], metal); poly([[-1.5, .8], [2, .8], [1, 5.5], [-2.5, 5]], dark); muzzle = 11.5;
  } else if (w.type === 'revolver') {
    poly([[3, -1.6], [15, -1.6], [15, .4], [3, .4]], metal); poly([[-1, -2.6], [4, -2.6], [4, 1.8], [-1, 1.8]], shadeHex(metal)); poly([[-2, .8], [1.5, .8], [0, 6], [-3.5, 5.5]], dark); muzzle = 15;
  } else if (w.type === 'machinegun') {
    poly([[-10, -2.4], [16, -2.4], [16, 2], [-10, 2]], metal); poly([[16, -1.2], [25, -1.2], [25, .6], [16, .6]], shadeHex(metal));
    poly([[2, 2], [8, 2], [8, 8], [2, 8]], dark); poly([[-10, -1.4], [-16, -.6], [-16, 3.6], [-10, 2]], dark); poly([[-2, 2], [1, 2], [0, 6], [-3, 6]], dark); muzzle = 25;
  } else if (w.type === 'rifle') {
    poly([[-8, -2], [18, -2], [18, 1.6], [-8, 1.6]], metal); poly([[18, -1], [27, -1], [27, .4], [18, .4]], shadeHex(metal));
    poly([[3, 1.6], [7, 1.6], [9, 7], [5, 7.4]], dark); poly([[-8, -1.2], [-17, 0], [-17, 4.4], [-8, 1.6]], dark); poly([[-2, 1.6], [1, 1.6], [0, 5.5], [-3, 5.5]], dark);
    poly([[4, -2], [8, -2], [8, -3.4], [4, -3.4]], '#2a2a2a'); muzzle = 27;
  } else {                                                    // bazooka: a tube resting on the shoulder
    poly([[-18, -3.6], [24, -3.6], [24, 3.6], [-18, 3.6]], metal); poly([[22, -4.4], [27, -4.4], [27, 4.4], [22, 4.4]], dark);
    poly([[-20, -4.4], [-16, -4.4], [-16, 4.4], [-20, 4.4]], dark); poly([[0, 3.6], [3, 3.6], [2, 8], [-1, 8]], dark); poly([[4, -3.6], [8, -3.6], [8, -6], [4, -6]], '#2a2a2a'); muzzle = 27;
  }
  if (live) {                                                  // muzzle flash
    const [mx, my] = P(muzzle + 2, 0), r = w.type === 'bazooka' ? 9 : w.type === 'revolver' ? 6 : 4.5;
    const g = c2.createRadialGradient(mx, my, 0, mx, my, r * 1.6); g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#ffd060'); g.addColorStop(1, 'rgba(255,120,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(mx, my, r * 1.6, 0, Math.PI * 2); c2.fill(); c2.restore();
  }
}
const shadeHex = h => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.round(v * .7)); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join(''); };
