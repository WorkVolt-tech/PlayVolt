// Weapon mastery — an independent progression for each of the 17 weapon categories. Kills made with a weapon
import { createMomentum, registerRound, stepMomentum, clearMomentum } from './momentum.js';
import { bloodMult } from './attrs.js';
import { rallySummons } from './summons.js';
import { AMMO_KIND, ammo, fireShots, pushShot } from './ranged.js';
import { addFx } from './skills.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, notif, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { platforms } from '../world/level.js';

// category (the last hit came from it) give that category mastery XP. Levels 1–30:
//   every level   +1% damage with that weapon
//   5             family utility (melee: attack speed · guns: quick reload · bows: +1 pierce · magic: mana cost)
//   10            +15% critical damage
//   15            TECHNIQUE — hold Attack ~½ s and release (machine gun: Overdrive kicks in after 1.5 s of fire)
//   20            the weapon's special trait
//   25            mastery passive: +10% damage, +10% stagger, +5% crit chance
//   30            ULTIMATE — hold Attack ~1¼ s and release (machine gun: keep firing 3 s); 20 s cooldown
// Techniques and ultimates reuse the weapon's own hit detection (blade sweeps / shots), so attributes, crits,
// elements, marbles and weapon souls all apply to them.


export const MAX_MASTERY = 30;
export const mxpFor = L => Math.round(6 * Math.pow(L, 1.55));            // XP from level L to L+1
export const TIERS = [1, 5, 10, 15, 20, 25, 30];
const FAM = { sword: 'melee', greatsword: 'melee', scythe: 'melee', daggers: 'melee', spear: 'melee', axe: 'melee', gauntlets: 'melee', whip: 'melee',
  bow: 'bow', crossbow: 'bow', glock: 'gun', revolver: 'gun', machinegun: 'gun', rifle: 'gun', bazooka: 'gun', staff: 'magic', wand: 'magic' };
const L5 = { melee: ['Quick Hands', '+8% attack speed'], gun: ['Quick Reload', '+25% reload speed'], bow: ['Steady Draw', '+1 projectile pierce'], magic: ['Focused Mind', '−15% mana cost'] };

// name · basic · technique (15) · special (20) · ultimate (30)
export const MASTERY = {
  sword: { name: 'Sword', basic: 'Three-hit combo', t: ['Rising Slash', 'An upward slash that launches foes and hops you up'], s: ['Riposte', 'After a dodge, your next sword hit is a guaranteed crit'], u: ['Crimson Requiem', 'A storm of slashes all around you, then a crescent wave'] },
  greatsword: { name: 'Greatsword', basic: 'Heavy sweeps', t: ['Earthsplitter', 'An overhead slam that sends shockwaves both ways'], s: ['Juggernaut', 'No hit can interrupt your swings; +25% stagger'], u: ["Titan's Fall", 'A colossal slam with shockwaves three times as far'] },
  axe: { name: 'Axe', basic: 'Armor-biting chops', t: ['Whirlwind', 'Spin twice, hitting everything around you'], s: ['Rend', 'Axe hits make foes bleed'], u: ["Executioner's Arc", 'An enormous cleave; double damage to foes below half health'] },
  scythe: { name: 'Scythe', basic: 'Reaping combo', t: ["Reaper's Pull", 'A wide sweep that drags nearby foes to you'], s: ['Harvest', 'Kills with the scythe heal 3% of your max HP'], u: ["Death's Crescent", 'Two full spins with a giant blade'] },
  daggers: { name: 'Dual daggers', basic: 'Four-hit flurry', t: ['Shadow Rush', 'Dash through foes, cutting each one'], s: ['Assassin', 'Backstabs deal another +50%'], u: ['Thousand Cuts', 'Blink between up to 6 foes, striking each'] },
  spear: { name: 'Spear', basic: 'Long thrusts', t: ['Piercing Lunge', 'A charging thrust that passes through foes'], s: ['Long Reach', 'Thrusts reach 25% further'], u: ['Skewer Storm', 'Eight spears rain down ahead of you'] },
  gauntlets: { name: 'Gauntlets', basic: 'Five-punch combo', t: ['Dragon Uppercut', 'A rising uppercut that launches everything near you'], s: ['Combo Breaker', 'Every 10th punch releases a shockwave'], u: ['Hundred Fists', 'A blur of punches ending in a launcher'] },
  whip: { name: 'Whip', basic: 'Stunning lashes', t: ['Lash Spin', 'Three full rotations, repeatedly striking and stunning foes in reach'], s: ['Binding', 'Whip stuns last 50% longer'], u: ["Serpent's Coil", 'Lash up to 6 foes, drag them in and stun them'] },
  bow: { name: 'Bow', basic: 'Arrows and volleys', t: ['Charged Shot', 'An arrow that pierces everything for triple damage'], s: ['Split Arrows', 'Arrows split into two on hit'], u: ['Arrow Rain', 'A dozen arrows rain on the area ahead'] },
  crossbow: { name: 'Crossbow', basic: 'Piercing bolts', t: ['Bolt Volley', 'Three bolts at once'], s: ['Explosive Bolts', 'Bolts burst on impact'], u: ['Siege Bolt', 'A huge bolt that pierces everything and explodes'] },
  glock: { name: 'Glock', basic: 'Fast shooting', t: ['Double Tap', 'Two quick shots that always crit'], s: ['Hollow Point', 'Every 6th shot is a critical hit'], u: ['Bullet Ballet', 'Spin and fire 12 shots all around you'] },
  revolver: { name: 'Revolver', basic: 'Basic shooting', t: ['Fan the Hammer', 'Empty the cylinder in rapid fire'], s: ['Spectral Bullet', 'Every 3rd shot is spectral: through walls, plus soul damage'], u: ["Dead Man's Hand", 'Six automatic critical shots at the nearest foes'] },
  machinegun: { name: 'Machine gun', basic: 'Sustained fire', t: ['Overdrive', 'After 1.5 s of firing, +50% fire rate'], s: ['Belt-Fed', '+50% magazine capacity'], u: ['Lead Storm', 'Keep firing 3 s: 4 s of double damage without reloading'] },
  rifle: { name: 'Assault rifle', basic: 'Three-round bursts', t: ['Marksman Shot', 'One aimed shot: triple damage, pierces 5'], s: ['Steady Aim', 'The last round of each burst always crits'], u: ['Killzone', 'Five marksman shots, each at a different foe'] },
  bazooka: { name: 'Bazooka', basic: 'Rockets', t: ['Cluster Rocket', 'The rocket bursts into three bomblets'], s: ['Napalm', 'Explosions leave burning ground'], u: ['Doomsday', 'Five rockets fall from the sky ahead'] },
  staff: { name: 'Staff', basic: 'Soul bolts & soldiers', t: ['Soul Rally', 'Recall soldiers and strengthen their attacks for 4.5 seconds'], s: ['Soul Command', 'Staff mastery strengthens soldier damage'], u: ['Soul Legion', 'Recall and empower the army for 9 seconds'] },
  wand: { name: 'Wand', basic: 'Seeking sparks', t: ['Spark Storm', 'Six homing sparks at once'], s: ['Chain Spark', 'Sparks leap to a second foe'], u: ['Arcane Torrent', 'Two seconds of pouring sparks'] },
};

// ── progress (world.prog.mastery: { type: xp total }) ──
let prog = null;
export function bindMastery(p) { prog = p; if (!prog.mastery) prog.mastery = {}; }
export function levelOf(type, xp = (prog && prog.mastery[type]) || 0) {
  let L = 1, need = mxpFor(1);
  while (L < MAX_MASTERY && xp >= need) { xp -= need; L++; need = mxpFor(L); }
  return { L, into: xp, need: L < MAX_MASTERY ? need : 0 };
}
const lvl = type => levelOf(type).L;
export function unlocks(type) {
  const m = MASTERY[type], f = L5[FAM[type]];
  return [[1, m.basic, ''], [5, f[0], f[1]], [10, 'Honed', '+15% critical damage'], [15, m.t[0], m.t[1] + (type==='machinegun'?' (sustained live fire)':' (hold Attack, release)')], [20, m.s[0], m.s[1]],
    [25, 'Mastery', '+10% damage, +10% stagger, +5% crit chance'], [30, m.u[0], m.u[1] + (type==='machinegun'?' (sustained live fire · 20 s cooldown)':' (hold Attack longer, release · 20 s cooldown)')]];
}
export function gainMastery(type, xp) {
  if(S.mode==='practice')return;
  if (!prog || !MASTERY[type] || xp <= 0) return;
  const before = lvl(type); prog.mastery[type] = (prog.mastery[type] || 0) + xp;
  const after = lvl(type);
  if (after > before) {
    const u = unlocks(type).find(x => x[0] === after);
    notif(`⚔ ${MASTERY[type].name} mastery ${after}${u ? ' — ' + u[1] : ''}`);
    if (S.reapplyKit) S.reapplyKit();
  }
}
export const masterySpec = type => lvl(type) >= 20;

// ── passive bonuses for the weapon in hand (merged into the kit) ──
export function applyMastery(kit) {
  const st = kit.stats, t = kit.gear.weapon.type; if (!prog || !MASTERY[t]) return kit;
  const L = lvl(t); st.mastery = { type: t, L };
  st.dmgPct = (st.dmgPct || 0) + (L - 1);
  if (L >= 5) { const f = FAM[t]; if (f === 'melee') st.as = (st.as || 0) + 8; else if (f === 'gun') st.reload = (st.reload || 0) + 25; else if (f === 'bow') st.pierce = (st.pierce || 0) + 1; else st.manaCost = (st.manaCost || 0) + 15; }
  if (L >= 10) st.critDmg = (st.critDmg || 0) + 15;
  if (L >= 20) { if (t === 'greatsword') st.stagger = (st.stagger || 0) + 25; if (t === 'machinegun') st.mag = (st.mag || 0) + 50; }
  if (L >= 25) { st.dmgPct += 10; st.stagger = (st.stagger || 0) + 10; st.crit = (st.crit || 0) + 5; }
  return kit;
}

// ── hold-to-charge techniques ─────────────────────
const fx = { staffCommandHold: false, hold: 0, techCD: 0, ultCD: 0, riposte: 0, punches: 0, shots: 0, storm: 0, overdrive: false };
export const masteryFx = fx;
export const momentum=createMomentum();
export function recordMachineRound(){if(type()==='machinegun')registerRound(momentum);}
const TECH_HOLD = 450, ULT_HOLD = 1250;
const type = () => S.ATK && S.ATK.type;
const finisherDmg = () => { const c = S.ATK.combo; return c[c.length - 1].dmg; };
const foesNear = (r, n = 99) => game.enemies.filter(e => !e.dead && !e.hidden && Math.hypot(e.wx - player.x, e.y - player.y) < r).sort((a, b) => Math.hypot(a.wx - player.x, a.y - player.y) - Math.hypot(b.wx - player.x, b.y - player.y)).slice(0, n);

// called every frame from the player update with whether Attack is held
export function chargeUpdate(dt, held, staffCommand=false, blocked=false) {
  if (fx.techCD > 0) fx.techCD -= dt;
  if (fx.ultCD > 0 && (fx.ultCD -= dt) <= 0 && lvl(type()) >= 30) floatTxt(player.x, player.y - 60, 'ULTIMATE READY', '#ffd27a');
  if (fx.riposte > 0) fx.riposte -= dt;
  if(type()!=='machinegun')momentum.cooldown=Math.max(0,momentum.cooldown-dt);
  const t = type(); if (!t || player.dead) { cancelCharge(); return; }
  if(fx.chargeType!==t){cancelCharge();fx.chargeType=t;}
  if(blocked||player.hang||player.climb||player.dashing||player.plunging){cancelCharge();fx.chargeType=t;return;}
  if(t==='staff'){
    if(held&&staffCommand)fx.staffCommandHold=true;
    if(fx.staffCommandHold){fx.hold=0;if(!held)fx.staffCommandHold=false;return;}
  }else fx.staffCommandHold=false;
  const L = lvl(t);
  if (t === 'machinegun') {                                         // the machine gun charges by firing
    const was=momentum.overdrive;
    const activated=stepMomentum(momentum,dt,{level:L,held,reloading:ammo.type===t&&ammo.reloadT>0,reloadGrace:ammo.reloadT>0?Math.max(0,650-((ammo.reloadMax||0)-ammo.reloadT)):0});
    fx.hold=momentum.charge;fx.overdrive=momentum.overdrive;fx.storm=momentum.storm;
    if(!was&&fx.overdrive)announce(MASTERY.machinegun.t[0]);
    if(activated){ammo.reloadT=0;ammo.idleT=0;announce(MASTERY.machinegun.u[0]);}

    return;
  }
  if (held) { fx.hold += dt; return; }
  const h = fx.hold; fx.hold = 0;
  if (h >= ULT_HOLD && L >= 30 && fx.ultCD <= 0) { fx.ultCD = 20000; announce(MASTERY[t].u[0]); ULT[t](); }
  else if (h >= TECH_HOLD && L >= 15 && fx.techCD <= 0) { fx.techCD = 2500; announce(MASTERY[t].t[0]); TECH[t](); }
  else if(h>=TECH_HOLD&&L>=15)floatTxt(player.x,player.y-60,'TECHNIQUE COOLING DOWN','#c89a90');
}
function announce(name) { floatTxt(player.x, player.y - 64, name.toUpperCase(), '#ffd27a'); }
// charging glow around the knight
export function drawCharge() {
  const t=type();if(t==='machinegun'){drawMomentum();return;}if(!t||fx.hold<80)return;
  const L=lvl(t);if(L<15)return;
  const canUlt=L>=30&&fx.ultCD<=0,ult=canUlt&&fx.hold>=ULT_HOLD;
  const ready=fx.hold>=TECH_HOLD&&fx.techCD<=0;
  const cooling=fx.techCD>0&&!ult;
  const max=canUlt?ULT_HOLD:TECH_HOLD,k=Math.min(1,fx.hold/max);
  const col=ult?'#ffd27a':cooling?'#b45a62':ready?'#9fd4ff':'#6a8aff';
  const w=44,h=5,x=Math.round(worldToScreen(player.x)-w/2),y=Math.round(player.y+player.h/2+5);
  ctx.save();
  ctx.fillStyle='#100b19';ctx.fillRect(x-1,y-1,w+2,h+2);
  ctx.fillStyle='#33283d';ctx.fillRect(x,y,w,h);
  ctx.fillStyle=col;ctx.fillRect(x,y,w*k,h);
  if(canUlt){const mark=Math.round(x+w*TECH_HOLD/ULT_HOLD);ctx.fillStyle='#f0e4d0';ctx.fillRect(mark,y,1,h);}
  ctx.strokeStyle=ult?'#ffd27a':ready?'#9fd4ff':'#8c8099';ctx.lineWidth=1;ctx.strokeRect(x-.5,y-.5,w+1,h+1);
  ctx.restore();
}

function drawMomentum(){
 const L=lvl('machinegun');if(L<15||player.dead)return;
 const s=momentum,w=72,h=6,x=Math.round(worldToScreen(player.x)-w/2),y=Math.round(player.y+player.h/2+15);
 const cap=L>=30?3000:1500,storm=s.storm>0,k=storm?s.storm/4000:s.charge/cap,col=storm?'#ffad52':s.overdrive?'#ffcf65':'#80b9fa';
 ctx.save();ctx.fillStyle='#100b19';ctx.fillRect(x-1,y-1,w+2,h+2);ctx.fillStyle='#33283d';ctx.fillRect(x,y,w,h);ctx.fillStyle=col;ctx.fillRect(x,y,w*Math.min(1,k),h);
 if(L>=30&&!storm){ctx.fillStyle='#fff1cc';ctx.fillRect(x+w/2,y,1,h);}
 ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(storm?'LEAD STORM '+(s.storm/1000).toFixed(1)+'s':s.overdrive?'OVERDRIVE':'MOMENTUM',x+w/2,y-3);
 if(L>=30&&s.cooldown>0&&!storm){ctx.fillStyle='#d3b8a0';ctx.fillText('Storm '+Math.ceil(s.cooldown/1000)+'s',x+w/2,y+15);}ctx.restore();
}
// ── melee helpers: a custom move on the knight, using the normal blade sweep ──
function move(o) {
  const d = { id: 'tech', oy:0, dur: 420, a0: 120, a1: 260, dmg: finisherDmg(), lunge: 3, from: -1.5, to: 1.2, kb: 6, stop: 70, shake: 5, blade: S.ATK.combo[0].blade, heavy: true, ...o };
  player.atk = { def: d, t: 0, hit: new Set(), lunged: false, prev: {} }; player.atkBox = null; player.buffer = 0; player.queued=0;
  player.iframes = Math.max(player.iframes, 250);                       // a technique starts with a moment of safety
}
function wave(dir, dist, dmgv, col, h = 18) {       // ground shockwave travelling one way
  const x0 = player.x, y = player.y + 10, hit = new Set(); let t = 0;
  addFx({ update(dt) { t += dt; const x = x0 + dir * t * .55;
      for (const e of game.enemies) if (!e.dead && !hit.has(e) && Math.abs(e.wx - x) < 22 && Math.abs(e.y - y) < 50) { hit.add(e); hurt(e, dmgv, col); e.vy = Math.min(e.vy || 0, -4); }
      return t * .55 < dist; },
    draw() { const x = worldToScreen(x0 + dir * t * .55); ctx.save(); ctx.fillStyle = col; ctx.globalAlpha = .8; ctx.beginPath(); ctx.moveTo(x - 10, y + 10); ctx.lineTo(x, y - h - Math.random() * 6); ctx.lineTo(x + 10, y + 10); ctx.fill(); ctx.restore(); } });
}
function hurt(e, d, col) { if (e.dead) return; d = Math.max(1, Math.round(d)); e.lastWeapon = type(); e.hit(d); floatTxt(e.wx, e.y - 34, '-' + d, col); e.hitFlash = Math.max(e.hitFlash || 0, 90); }
function dash(dist, dmgv, col) {
  const x0 = player.x; let x = x0; const dir = player.dir;
  for (let s = 0; s < dist; s += 6) { const nx = x + dir * 6; if (platforms.some(q => q.kind === 'solid' && !q.off && !q.spirit && nx > q.wx && nx < q.wx + q.w && player.y > q.y && player.y - 10 < q.y + q.h)) break; x = nx; }
  const lo = Math.min(x0, x), hi = Math.max(x0, x);
  for (const e of game.enemies) if (!e.dead && e.wx > lo - 12 && e.wx < hi + 12 && Math.abs(e.y - player.y) < 50) hurt(e, dmgv, col);
  for (let i = 0; i < 5; i++) player.ghosts.push({ x: x0 + (x - x0) * i / 5, y: player.y, dir, life: 12 });
  player.x = x; player.iframes = Math.max(player.iframes, 350);
}
// ranged helpers
const shotDef = (sh, mult, o = {}) => ({ id: 'tech', dur: 300, a0: 0, a1: 20, dmg: Math.round(finisherDmg() * mult), aim: o.aim ?? (player.atk ? player.atk.def.aim : 0) ?? 0, blade: S.ATK.combo[0].blade, shot: sh, free: true, ...o });
const kindOf = t => AMMO_KIND[t];
function aimed(e, sh, dmgv, extra = {}) {
  const sx = player.x + player.dir * 14, sy = player.y - 10, dx = e.wx - sx, dy = e.y - sy, d = Math.hypot(dx, dy) || 1, sp = sh.spd || 20;
  pushShot(sx, sy, dx / d * sp, dy / d * sp, sh, dmgv, extra);
}
function rain(n, width, sh, dmgv, extra = {}) {
  const cx = player.x + player.dir * 180;
  for (let i = 0; i < n; i++) game.later(i * 70, () => { const x = cx + (Math.random() - .5) * width; pushShot(x, player.y - 320, (Math.random() - .5) * 1.5, sh.spd || 12, { ...sh, grav: .2, accel: 0 }, dmgv, extra); });
}

const TECH = {
  sword() { move({ from: 1.3, to: -2.8, dmg: finisherDmg() * 1.6, launch: true }); player.vy = Math.min(player.vy, -6); },
  greatsword() { move({ dur: 620, a0: 260, a1: 360, from: -2.9, to: 1.6, dmg: finisherDmg() * 1.5, onCut: () => { wave(1, 220, finisherDmg() * .9, '#e8d8b0'); wave(-1, 220, finisherDmg() * .9, '#e8d8b0'); shake.t = Math.max(shake.t, 10); } }); },
  axe() { move({ dur: 760, a0: 80, a1: 700, from: -1.57, to: 10.99, dmg: finisherDmg() * .9, rehit: 230, lunge: 0 }); },
  scythe() { for (const e of foesNear(160)) if (!e.isBoss) e.vx += Math.sign(player.x - e.wx) * 7; move({ dur: 520, a0: 140, a1: 360, from: 2.9, to: -1.2, blade: S.ATK.combo[0].blade * 1.3, dmg: finisherDmg() * 1.3 }); },
  daggers() { dash(190, finisherDmg() * 1.4, '#cc88ff'); move({ dur: 260, a0: 40, a1: 140, from: -1.8, to: 1.3, both: true, dmg: finisherDmg() * .8, lunge: 0 }); },
  spear() { dash(170, finisherDmg() * 1.5, '#e8e0c8'); move({ dur: 360, a0: 60, a1: 200, from: .05, to: 0, thrust: 30, dmg: finisherDmg() * 1.3, lunge: 0 }); },
  gauntlets() { move({ dur: 420, a0: 120, a1: 220, from: 1.3, to: -1.7, thrust: 8, dmg: finisherDmg() * 1.8, launch: true }); for (const e of foesNear(85)) { hurt(e, finisherDmg() * 1.5, '#ffd27a'); if (!e.isBoss && !e.type.armor) e.vy = -8; } player.vy = Math.min(player.vy, -5); },
  whip() { move({ dur: 1420, a0: 110, a1: 1310, from: -Math.PI/2, to: -Math.PI/2+Math.PI*6, whipStyle:'spin', blade: 105, dmg: finisherDmg() * .85, rehit: 400, stun: 1300, kb: 1, stop: 22, shake: 4, lunge: 0 }); },
  bow() { fireShots(player, shotDef({ ...kindOf('arrow'), pierce: 99, spd: 18, r: 6 }, 3)); },
  crossbow() { fireShots(player, shotDef({ ...kindOf('bolt'), n: 3, spread: .14 }, 1)); },
  glock() { fireShots(player, shotDef(kindOf('bullet'), 1.2, { crit: true })); game.later(90, () => fireShots(player, shotDef(kindOf('bullet'), 1.2, { crit: true }))); },
  revolver() { const n = Math.max(1, ammo.left); for (let i = 0; i < n; i++) game.later(i * 75, () => fireShots(player, shotDef({ ...kindOf('bullet'), jitter: .06, spd: 25 }, 1, { free: false }))); },
  machinegun() {},
  rifle() { fireShots(player, shotDef({ ...kindOf('bullet'), spd: 30, pierce: 5 }, 3)); },
  bazooka() { fireShots(player, shotDef({ ...kindOf('rocket'), cluster: true }, 1.1)); },
  staff() { rallySummons(player); },
  wand() { fireShots(player, shotDef({ ...kindOf('spark'), n: 6, spread: .22, homing: .14 }, .9)); },
};
const ULT = {
  sword() { move({ dur: 1000, a0: 60, a1: 900, from: -1.57, to: 11, dmg: finisherDmg() * 1.1, rehit: 140, lunge: 0, onCut: () => { wave(player.dir, 320, finisherDmg() * 2, '#ff6a7a', 30); } }); flash('#330000', .3); },
  greatsword() { move({ dur: 900, a0: 520, a1: 640, from: -3, to: 1.65, dmg: finisherDmg() * 3, onCut: () => { wave(1, 520, finisherDmg() * 2, '#ffd27a', 30); wave(-1, 520, finisherDmg() * 2, '#ffd27a', 30); shake.t = Math.max(shake.t, 16); flash('#332200', .35); } }); },
  axe() { move({ dur: 760, a0: 300, a1: 420, from: -2.9, to: 1.7, blade: S.ATK.combo[0].blade * 1.7, dmg: finisherDmg() * 4, exec: true }); },
  scythe() { move({ dur: 1100, a0: 100, a1: 1000, from: -1.57, to: 11, blade: S.ATK.combo[0].blade * 1.9, dmg: finisherDmg() * 1.6, rehit: 300, lunge: 0 }); },
  daggers() { const ts = foesNear(320, 6); ts.forEach((e, i) => game.later(i * 110, () => { if (e.dead) return; player.ghosts.push({ x: player.x, y: player.y, dir: player.dir, life: 12 }); player.x = e.wx - player.dir * 20; player.iframes = Math.max(player.iframes, 300); hurt(e, finisherDmg() * 2.5, '#cc88ff'); addPart(e.wx, e.y, '#cc88ff', 8, 5); })); },
  spear() { const ts = foesNear(420, 8); for (let i = 0; i < 8; i++) game.later(i * 80, () => { const e = ts[i % Math.max(1, ts.length)]; const x = e ? e.wx : player.x + player.dir * (60 + i * 40); pushShot(x, player.y - 300, 0, 16, { ...kindOf('bolt'), grav: .3, r: 7 }, finisherDmg() * 2, {}); }); },
  gauntlets() { move({ dur: 1300, a0: 60, a1: 1150, from: .2, to: .0, thrust: 12, dmg: finisherDmg() * .55, rehit: 75, lunge: 0, both: true, onCut: () => { for (const e of foesNear(90)) { if (!e.isBoss) e.vy = -10; hurt(e, finisherDmg() * 3, '#ffd27a'); } } }); },
  whip() { for (const e of foesNear(280, 6)) { if (!e.isBoss) e.vx += Math.sign(player.x - e.wx) * 9; e.stun = Math.max(e.stun || 0, 2200); hurt(e, finisherDmg() * 2.2, '#c89aff'); addPart(e.wx, e.y, '#c89aff', 8, 4); } shake.t = Math.max(shake.t, 6); },
  bow() { rain(12, 360, { ...kindOf('arrow'), spd: 12 }, finisherDmg() * 1.6); },
  crossbow() { fireShots(player, shotDef({ ...kindOf('bolt'), pierce: 99, r: 9, aoe: 90, spd: 19 }, 4)); },
  glock() { for (let i = 0; i < 12; i++) game.later(i * 50, () => { const a = i / 12 * Math.PI * 2; pushShot(player.x, player.y - 10, Math.cos(a) * 20, Math.sin(a) * 20, kindOf('bullet'), finisherDmg() * 1.5, { crit: true }); }); },
  revolver() { const ts = foesNear(600, 6); for (let i = 0; i < 6; i++) game.later(i * 120, () => { const e = ts[i % Math.max(1, ts.length)]; if (e && !e.dead) aimed(e, { ...kindOf('bullet'), spd: 28 }, finisherDmg() * 2, { crit: true, spectral: true }); }); },
  machinegun() {},
  rifle() { const ts = foesNear(640, 5); ts.forEach((e, i) => game.later(i * 150, () => { if (!e.dead) aimed(e, { ...kindOf('bullet'), spd: 30, pierce: 5 }, finisherDmg() * 3, {}); })); },
  bazooka() { rain(5, 300, { ...kindOf('rocket'), spd: 10 }, finisherDmg() * 1.5); },
  staff() { rallySummons(player,true); },
  wand() { for (let i = 0; i < 30; i++) game.later(i * 66, () => fireShots(player, shotDef({ ...kindOf('spark'), homing: .14 }, .8, { aim: player.atk && player.atk.def.shot ? player.atk.def.aim : 0 }))); },
};

// ── specials (level 20) and other hooks ──
const mHas = t => type() === t && masterySpec(t);
export function onMasteryDodge() { if (mHas('sword')) fx.riposte = 1500; }
export function masteryCrit() { if (fx.riposte > 0 && type() === 'sword') { fx.riposte = 0; return true; } return false; }
export const backstabBonus = () => (mHas('daggers') ? 1.5 : 1);
export const stunBonus = () => (mHas('whip') ? 1.5 : 1);
export const reachBonus = () => (mHas('spear') ? 1.25 : 1);
export const unstoppable = () => mHas('greatsword');
export function onMasteryHit(e, dmg) {                         // weapon hit landed
  const t = type(); e.lastWeapon = t;
  if (mHas('axe') && !e.dead) e.bleed = { left: Math.round(dmg * .4 * bloodMult()), t: 3000, k: 0 };
  if (mHas('gauntlets') && ++fx.punches % 10 === 0) { wave(1, 150, dmg * 1.2, '#ffd27a'); wave(-1, 150, dmg * 1.2, '#ffd27a'); }
}
export function onMasteryKill(e) { if (e && e.lastWeapon === 'scythe' && mHas('scythe')) { const h = Math.round(player.maxHp * .03); player.hp = Math.min(player.maxHp, player.hp + h); if (S.updateHP) S.updateHP(); } }
// per-shot marks for ranged specials
export function shotMarks(d) {
  const t = type(), out = {};
  if (mHas('glock') && ++fx.shots % 6 === 0) out.crit = true;
  if (mHas('revolver') && ++fx.shots % 3 === 0) out.spectral = true;
  if (mHas('rifle') && d.fires && player.atk && player.atk.fired === d.fires.length) out.crit = true;
  if (mHas('bow')) out.split = true;
  if (mHas('crossbow')) out.burst = true;
  if (mHas('bazooka')) out.napalm = true;
  // Staff mastery now empowers soul soldiers, not orb fields.
  if (mHas('wand')) out.chain = true;
  if (t === 'machinegun' && fx.storm > 0) { out.dmgMul = 2; out.free = true; }
  return out;
}
export const fireRateBonus = () => (type() === 'machinegun' && (fx.overdrive || fx.storm > 0) ? .5 : 0);
export function cancelCharge(){fx.hold=0;fx.staffCommandHold=false;fx.overdrive=false;fx.storm=0;clearMomentum(momentum);}
export function resetMasteryFx() { cancelCharge(); fx.storm = 0; fx.overdrive = false; }
