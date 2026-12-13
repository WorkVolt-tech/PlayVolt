import {createClassCatalogue} from './classCatalogue.js';
import {createClassState,createClassRules,stepBleeds} from './classRules.js';
// Classes and skill trees (Diablo style). Pick one of three classes; each has three branches. A branch holds an
import { ASC_CAST, drawAscended, resetAscended, updateAscended } from './ascended.js';
import { ATTR_INFO, BASE_ATTR, SCALING, TOUGH, armorPen, bloodMult, critChance, critMult, totalAttr } from './attrs.js';
import { addFx, burst } from './skills.js';
import { WEAPON_LABEL, art, artLine, hasTarget, weaponType } from './weaponarts.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { FAMILY } from '../loot/items.js';
import { platforms } from '../world/level.js';

// active skill, two passives, an enhancement that changes its active, and a specialization unlocked by investing
// deeply in that branch. 1 skill point (SP) per level. Attributes stay separate — but every class skill scales
// with attributes (same 2%-per-point rule as weapons), and passives can add attribute points.
//
// Node tiers: a node needs `need` points already spent in its branch (tier 1: 0 · tier 2: 3 · enhancement: 6 ·
// specialization: 10). Enhancements also need their branch's active.


const pts = k => Math.max(0, totalAttr(k) - BASE_ATTR);
const ks = () => (S.kit && S.kit.stats) || {};

// ── the three classes ─────────────────────────────
export const {CLASSES,ASCEND_LEVEL,NODE,ART_MODE,SP_PER_LEVEL}=createClassCatalogue({dmgTxt:(id,r)=>dmgTxt(id,r),treeRank:id=>treeRank(id)});

// which weapons share the class's attributes (any class can use any weapon — these just get the most from your points)
const WNAME = { sword: 'Sword', greatsword: 'Greatsword', scythe: 'Scythe', daggers: 'Daggers', spear: 'Spear', axe: 'Axe', gauntlets: 'Gauntlets', whip: 'Whip', bow: 'Bow', crossbow: 'Crossbow',
  glock: 'Glock', revolver: 'Revolver', machinegun: 'Machine gun', rifle: 'Assault rifle', bazooka: 'Bazooka', staff: 'Staff', wand: 'Wand' };
export function classFit(cid) {
  const k = CLASSES[cid] && CLASSES[cid].keys; if (!k) return null;
  const best = [], good = [];
  for (const [t, s] of Object.entries(SCALING)) {
    const [p, q] = ATTRS_ORDER.filter(a => s[a]).sort((a, b) => s[b] - s[a]);
    if (k.includes(p) && k.includes(q)) best.push(WNAME[t]); else if (k.includes(p)) good.push(WNAME[t]);
  }
  return { keys: k, best, good };
}
const ATTRS_ORDER = ['str', 'dex', 'int', 'luk', 'vit'];
// how much each attribute currently adds to this class's damaging skills (+%, by its weight in them)
export function classSkillScale(cid) {
  const w = {}; for (const b of CLASSES[cid].branches) for (const n of b.nodes) if (n.scale) for (const k in n.scale) w[k] = Math.max(w[k] || 0, n.scale[k]);
  return Object.fromEntries(ATTRS_ORDER.map(k => [k, Math.round(pts(k) * 2 * (w[k] || 0))]));
}

// ── state (lives in world.prog: cls, tree {id: rank}, sp) ──
let prog = null;
export function bindTree(p) { prog = p; }
const treeRank = id => (prog && prog.tree && prog.tree[id]) || 0;
export const nodeRank = treeRank;
export const hasSpec = id => treeRank(id) > 0;
export const branchPts = bid => Object.entries((prog && prog.tree) || {}).reduce((n, [id, r]) => n + (NODE[id] && NODE[id].branch === bid ? r : 0), 0);

// ── damage: base × rank × attribute scaling (2% per point above base, primary 1.0 / secondary 0.5), then gear:
//   physical skills (Slam, Rend, Fan, Shade Dash…) also scale with your weapon's quality (its damage multiplier) and
//   +% physical damage; spells (Comet, Prison, Spirits) gain soul power from gear and +% skill damage.
// So a Gravewarden wants STR/VIT *and* a strong weapon; a Soulweaver wants INT/LUK *and* soul-power gear.
function dmgTxt(id, r) { return String(skillDmg(id, r)); }
export const scaleText = (scale, blood) => [...Object.entries(scale || {}).map(([k, v]) => `${ATTR_INFO[k].name} ${v >= 1 ? 'A' : 'C'}`), ...(blood ? ['VIT (blood)'] : [])].join(' · ');

// one hit from a class skill: crits (DEX / LUK), armor (cut by STR) for physical skills, skill life steal
const fx=createClassState();
const heal=n=>{if(n<=0||player.dead)return;player.hp=Math.min(player.maxHp,player.hp+n);if(S.updateHP)S.updateHP();};
export const classFx = fx;
// ── passives → kit stats (called after item bonuses are merged) ──
// ── tree actions ──────────────────────────────────
export function canLearn(id) {
  const n = NODE[id]; if (!n || !prog || prog.cls !== n.cls) return 'Not your class';
  const r = treeRank(id);
  if (r >= n.max) return 'Max rank';
  if (prog.sp <= 0) return 'No skill points';
  if (branchPts(n.branch) < n.need) return `Spend ${n.need} points in ${CLASSES[n.cls].branches.find(b => b.id === n.branch).name} first`;
  if (n.req && !treeRank(n.req)) return `Learn ${NODE[n.req].name} first`;
  return '';
}
export function learn(id) {
  const why = canLearn(id); if (why) return why;
  prog.tree[id] = treeRank(id) + 1; prog.sp--;
  return '';
}
// ascended classes: reach level 50 with no class (an ascended player may switch between the three ascended ones)
export function ascendWhy(cid, current = prog && prog.cls) {
  const c = CLASSES[cid]; if (!c || !c.ascended) return '';
  if ((current && !CLASSES[current].ascended) || (prog && prog.flags && prog.flags.hadClass)) return 'Only for those who reached level 50 without a class';
  if (player.level < ASCEND_LEVEL) return `Reach level ${ASCEND_LEVEL} without choosing a class`;
  return '';
}
export function chooseClass(cid) {
  if (!CLASSES[cid] || !prog || ascendWhy(cid)) return false;
  prog.cls = cid; prog.tree = {}; prog.sp = player.level * SP_PER_LEVEL;   // 1 point per level, including level 1
  if (!CLASSES[cid].ascended && prog.flags) prog.flags.hadClass = true;   // a regular class closes the ascended path for good
  return true;
}
export function spentPts() { return Object.values((prog && prog.tree) || {}).reduce((a, b) => a + b, 0); }

// learned actives as skill-slot entries (same shape as soul skills)
export function classSkills() {
  if (!prog || !prog.cls) return [];
  const out = [];
  for (const b of CLASSES[prog.cls].branches) for (const n of b.nodes) if (n.kind === 'active' && treeRank(n.id)) out.push(skillEntry(n.id));
  return out;
}
const ENTRY = {};
export function skillEntry(id) {
  const n = NODE[id];
  const e = ENTRY[id] || (ENTRY[id] = { id: 'c_' + id, cls: true, node: id, icon: n.icon, col: CLASSES[n.cls].col, mp: n.mp, cd: n.cd, use: (g, px, py, dir, k) => (CAST[id] || ASC_CAST[id])(treeRank(id), k) });
  e.name = n.name; e.desc = n.desc(Math.max(1, treeRank(id))) + (ART_MODE[id] ? `\n⚔ With your ${WEAPON_LABEL[weaponType()]}: ${artLine(ART_MODE[id])}` : ''); e.rank = treeRank(id);
  return e;
}

// mana / HP cost of a cast, and Inferno Heart's free 4th cast. Returns { ok, mult } (mult = damage multiplier)
// ── the nine actives ──────────────────────────────
const solidAt = (x, y, w, h) => platforms.some(q => q.kind === 'solid' && !q.off && !q.spirit && x + w / 2 > q.wx && x - w / 2 < q.wx + q.w && y + h / 2 > q.y && y - h / 2 < q.y + q.h);
const foes = () => game.enemies.filter(e => !e.dead && !e.hidden);
function ring(x, y, col, R, ms = 380, flat = .35) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(sx, y, 10 + k * R, (10 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
// Every damaging class skill is performed with the weapon you hold (weaponarts.js): the skill decides what happens
// to the foes it reaches, the weapon decides how it reaches them.
const run = (id, col) => (e, dmg) => skillHit(e, dmg, id, col);
const CAST = {
  slam(r, k) {
    const d = skillDmg('slam', r) * k, wave = (mult, delay) => game.later(delay, () => {
      shake.t = Math.max(shake.t, 8); addPart(player.x, player.y + 16, '#8a7a6a', 10, 5);
      art({ mode: 'area', R: 155, D: d * mult, col: '#ff9a55', label: delay === 0, onHit: e => { if (!e.dead) e.stun = Math.max(e.stun || 0, 600); } }, run('slam', '#ff9a55'));
    });
    wave(1, 0);
    const a = treeRank('aftershock'); if (a) { const m = [.4, .6, .8][a - 1]; wave(m, 380); wave(m, 760); }
    S.hitStop = Math.max(S.hitStop, 60); flash('#331100', .2);
  },
  bastion(r, k) {
    fx.ward = { hp: Math.round(skillDmg('bastion', r) * k), max: Math.round(skillDmg('bastion', r) * k), t: 6000, reflect: treeRank('retribution') ? [.5, .75, 1][treeRank('retribution') - 1] : 0 };
    floatTxt(player.x, player.y - 60, 'WARD ' + fx.ward.hp, '#ffd27a'); addPart(player.x, player.y, '#ffd27a', 12, 3);
    art({ mode: 'area', R: 120, D: fx.ward.hp * .25, col: '#ffd27a', label: false }, run('bastion', '#ffd27a'));   // the ward goes up with a shove in your weapon's style
  },
  rend(r, k) {
    if (!hasTarget('strike')) return false;
    const d = skillDmg('rend', r) * k, v = treeRank('veins'), pct = (25 + 5 * r) / 100; let healed = 0;
    art({ mode: 'strike', D: d, col: '#ff3355', onHit(e, got) { if (!got) return; const h = Math.round(got * pct); healed += h; heal(h); addPart(player.x, player.y - 10, '#55ff99', 2, 2);
      if (v && !e.dead) e.bleed = { left: Math.round(got * [.4, .6, .8][v - 1] * bloodMult()), t: 3000, k: 0 }; } }, run('rend', '#ff3355'));
    game.later(700, () => { if (healed) floatTxt(player.x, player.y - 52, '+' + healed + ' HP', '#55ff99'); });
  },
  deadeye(r) {
    fx.deadeye = { n: 3 + Math.floor(r / 2), t: 8000, bonus: .05 * r, as: treeRank('focus') ? [.2, .35, .5][treeRank('focus') - 1] : 0 };
    floatTxt(player.x, player.y - 60, 'DEADEYE ×' + fx.deadeye.n, '#ffe08a'); flash('#221a00', .15);
    if (hasTarget('strike')) art({ mode: 'strike', D: markDmg(r), col: '#ffe08a', label: false, still: true }, run('deadeye', '#ffe08a'));   // a marking blow with your weapon
  },
  fan(r, k) {
    if (!hasTarget('strike')) return false;
    const d = skillDmg('fan', r) * k, through = treeRank('lingering');
    const dosed = new Set();   // one poison stack per foe per cast, however many hits the weapon lands
    art({ mode: 'strike', D: d * 2.2 * (1 + .15 * through), col: '#9aff6a', onHit(e) { if (e.dead || dosed.has(e)) return; dosed.add(e); e.poison = { t: 3000, n: Math.min(3, ((e.poison && e.poison.n) || 0) + 1), d: Math.max(2, Math.round(d * .35)), k: 0 }; addPart(e.wx, e.y, '#7acc2a', 3, 2); } }, run('fan', '#9aff6a'));
  },
  shade(r, k) {
    const d = skillDmg('shade', r) * k, x0 = player.x; let x = player.x;
    for (let s = 0; s < 170; s += 6) { const nx = x + player.dir * 6; if (solidAt(nx, player.y, player.w, player.h - 4)) break; x = nx; }
    const lo = Math.min(x0, x), hi = Math.max(x0, x);
    for (const e of foes()) if (e.wx > lo - 10 && e.wx < hi + 10 && Math.abs(e.y - player.y) < 50) { e.lastWeapon = weaponType(); skillHit(e, d * .6, 'shade', '#c8b0ff'); }
    for (let i = 0; i < 5; i++) player.ghosts.push({ x: x0 + (x - x0) * i / 5, y: player.y, dir: player.dir, life: 12 });
    player.x = x; player.iframes = Math.max(player.iframes, 400); player.vx = player.dir * 3;
    game.later(90, () => { if (hasTarget('strike')) art({ mode: 'strike', D: d * .5, col: '#c8b0ff' }, run('shade', '#c8b0ff')); });   // you come out of the dash with your weapon's strike
    const a = treeRank('afterimage');
    if (a) addFx({ t: 0, update(dt) { this.t += dt; if (this.t >= 500 && !this.done) { this.done = true; ring(x0, player.y, '#c8b0ff', 80, 300, .6);
      for (const e of foes()) if (Math.hypot(e.wx - x0, e.y - player.y) < 80) skillHit(e, d * [.5, .75, 1][a - 1], 'shade', '#c8b0ff'); } return this.t < 520; },
      draw() { if (this.done) return; glow(worldToScreen(x0), player.y - 6, '#8a6aff', 16, .5); } });
  },
  comet(r, k) {
    if (!hasTarget('strike')) return false;
    const d = skillDmg('comet', r) * k, splashed = new Set(), f = treeRank('firestorm'); let burned = false;
    art({ mode: 'strike', D: d, col: '#ffaa44', onHit(e) {
      burst(e.wx, e.y, ['#ff6600', '#ffcc33', '#661100'], 10, 5);
      for (const o of foes()) if (o !== e && !splashed.has(o) && Math.hypot(o.wx - e.wx, o.y - e.y) < 60) { splashed.add(o); skillHit(o, d * .4, 'comet', '#ff8a3a'); }   // the fire spills onto foes beside it
      if (!e.dead) e.burn = { t: 2000, d: Math.max(1, Math.round(d * .06)), k: 0 };
      if (f && !burned) { burned = true; firestorm(e.wx, e.y, d, f); } } }, run('comet', '#ffaa44'));
  },
  prison(r, k) {
    if (!hasTarget('area', 170)) return false;
    const d = skillDmg('prison', r) * k, ms = (1.5 + .25 * r) * 1000, hit = new Set(), p = treeRank('permafrost');
    flash('#002233', .25); ring(player.x, player.y, '#bfeaff', 170, 420, .6);
    art({ mode: 'area', R: 170, D: d, col: '#bfeaff', onHit(e) { if (!e.dead && !e.isBoss) e.frozen = Math.max(e.frozen || 0, ms); hit.add(e); } }, run('prison', '#bfeaff'));
    if (p) game.later(ms + 300, () => { for (const e of hit) if (!e.dead) { skillHit(e, d * [.4, .6, .8][p - 1], 'prison', '#e8f8ff'); addPart(e.wx, e.y, '#e8f8ff', 10, 4); } });
  },
  spirits(r, k) {
    const d = skillDmg('spirits', r) * k, n = 3 + (r >= 3) + (r >= 5), life = 8000 + 2000 * treeRank('restless');
    fx.spirits = { n, d, t: 0, life, last: new Map(), volley: 1500 };
    floatTxt(player.x, player.y - 60, 'WAILING SPIRITS', '#bfe0ff');
  },
};
function firestorm(tx, ty, d, f) {
  addFx({ t: 0, tick: 0, update(dt2) { this.t += dt2; if ((this.tick += dt2) >= 500) { this.tick = 0; for (const e of foes()) if (Math.abs(e.wx - tx) < 90 && Math.abs(e.y - ty) < 50) skillHit(e, d * .15, 'comet', '#ff8a3a'); }
      if (Math.random() < .5) addPart(tx + (Math.random() - .5) * 170, ty + 14, Math.random() < .5 ? '#ff6600' : '#ffcc33', 1, 1.5); return this.t < (f + 1) * 1000; },
    draw() { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35; ctx.fillStyle = '#ff5a1a'; ctx.beginPath(); ctx.ellipse(worldToScreen(tx), ty + 16, 90, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
}
// Deadeye's marking blow: DEX/LUK and the weapon's quality
const markDmg = r => Math.round((16 + 4 * r) * attrScale({ dex: 1, luk: .5 }) * (ks().dmgMult || 1) * (1 + (ks().dmgPct || 0) / 100));

// ── per-frame upkeep (timers, bleeding, spirits) and drawing ──
export function updateClass(dt){
 classRules.tickClass(dt);
 stepBleeds(game.enemies,dt,{text:floatTxt,particle:addPart});
 classRules.tickSpirits(dt);
}
export function drawClass() {
  drawAscended();
  const w = fx.ward;
  if (w) {
    const sx = worldToScreen(player.x), k = w.hp / w.max;
    ctx.save(); ctx.globalAlpha = .25 + .35 * k; ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; const x = sx + Math.cos(a) * 26, y = player.y - 4 + Math.sin(a) * 30; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    ctx.globalAlpha *= .3; ctx.fillStyle = '#ffd27a'; ctx.fill(); ctx.restore();
  }
  if (fx.deadeye) { const sx = worldToScreen(player.x); ctx.save(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.2; ctx.globalAlpha = .7;
    for (let i = 0; i < fx.deadeye.n; i++) { ctx.beginPath(); ctx.arc(sx - (fx.deadeye.n - 1) * 5 + i * 10, player.y - 50, 3, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); }
  const sp = fx.spirits;
  if (sp) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sp.n; i++) {
      const a = sp.t * .004 + i * Math.PI * 2 / sp.n, x = worldToScreen(player.x + Math.cos(a) * 52), y = player.y - 6 + Math.sin(a) * 30;
      glow(x, y, '#7ab8ff', 10, .55); glow(x, y, '#e8f4ff', 4, .9);
      ctx.fillStyle = 'rgba(200,230,255,.5)'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.quadraticCurveTo(x - Math.cos(a + 1.57) * 12, y + 8, x + 4, y); ctx.fill();
    }
    ctx.restore();
  }
}
export function resetClassFx() { fx.ward = null; fx.deadeye = null; fx.edge = 0; fx.spirits = null; fx.harvest = null; fx.transfuse = 0; resetAscended(); }

// The existing story class casts retain their own effect bodies; shared rules own all common class calculations.
const classRules=createClassRules({
 catalogue:{CLASSES,NODE},fx,progress:()=>prog,fighter:()=>player,stats:()=>ks(),totalAttr:k=>totalAttr(k),
 family:t=>FAMILY[t],targets:()=>game.enemies,bloodMult:()=>bloodMult(),armorPen:()=>armorPen(),
 critChance:()=>critChance(),critMult:()=>critMult(),updateHP:()=>S.updateHP?.(),updateMP:()=>S.updateMP?.(),
 text:(...args)=>floatTxt(...args),particle:(...args)=>addPart(...args),flashFx:(...args)=>flash(...args),ring,
 impact:n=>{shake.t=Math.max(shake.t,n);},updateAscended:dt=>updateAscended(dt),
 canSpiritStrike:()=>hasTarget('strike'),spiritStrike:(D,hit)=>art({mode:'strike',D,col:'#bfe0ff',label:false,still:true},hit)
});
export const {attrScale,skillDmg,skillHit,applyTree,manaOf,castPlan,forcedCrit,classCritDmg,classAttackSpeed,classDamageMult,lsMult,killshot,classOnKill,onClassDodge,wardAbsorb,cheatDeath,dashPctMult}=classRules;
