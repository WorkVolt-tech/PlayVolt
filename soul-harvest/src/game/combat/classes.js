// Classes and skill trees (Diablo style). Pick one of three classes; each has three branches. A branch holds an
import { ATTR_INFO, BASE_ATTR, SCALING, TOUGH, armorPen, bloodMult, critChance, critMult, totalAttr } from './attrs.js';
import { addFx, burst, missile } from './skills.js';
import { S, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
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
const A = (id, name, icon, o) => ({ id, name, icon, kind: 'active', max: 5, need: 0, ...o });
const P = (id, name, o) => ({ id, name, kind: 'passive', max: 5, ...o });
const E = (id, name, o) => ({ id, name, kind: 'enhance', max: 3, need: 6, ...o });
const X = (id, name, o) => ({ id, name, kind: 'spec', max: 1, need: 10, ...o });

export const CLASSES = {
  gravewarden: {
    name: 'Gravewarden', icon: '⚒️', col: '#d85a3a', attrs: 'STR · VIT', keys: ['str', 'vit'], aff: { fam: 'melee', stats: { dmgPct: 10, stagger: 15 }, text: 'Melee weapons: +10% damage, +15% stagger' },
    blurb: 'A heavy front-liner who hits like a falling tomb and refuses to fall.',
    branches: [
      { id: 'ruin', name: 'Ruin', role: 'Devastating attacks', nodes: [
        A('slam', 'Sundering Slam', '💥', { mp: 18, cd: 4000, base: 45, per: 12, scale: { str: 1, vit: .5 }, desc: r => `Smash the ground: a shockwave hits foes on both sides for ${dmgTxt('slam', r)} and stuns them.` }),
        P('brutality', 'Brutality', { need: 0, stats: r => ({ dmgPct: 4 * r }), desc: r => `+${4 * r}% physical damage.` }),
        P('weight', 'Crushing Weight', { need: 3, stats: r => ({ attr: { str: 2 * r } }), desc: r => `+${2 * r} STR.` }),
        E('aftershock', 'Aftershock', { req: 'slam', desc: r => `Sundering Slam sends 2 more shockwaves at ${[40, 60, 80][r - 1] || 40}% damage.` }),
        X('oath', "Executioner's Oath", { specials: ['executioner'], desc: () => '+50% damage to foes below 30% health; every kill restores 5 MP.' }),
      ] },
      { id: 'bulwark', name: 'Bulwark', role: 'Defense', nodes: [
        A('bastion', 'Iron Bastion', '🛡️', { mp: 20, cd: 12000, base: 40, per: 15, scale: { vit: 1, str: .5 }, desc: r => `A ward absorbs the next ${dmgTxt('bastion', r)} damage for 6 s.` }),
        P('stoneskin', 'Stoneskin', { need: 0, stats: r => ({ def: 2 * r }), desc: r => `+${2 * r} DEF.` }),
        P('stalwart', 'Stalwart', { need: 3, stats: r => ({ attr: { vit: 2 * r }, poise: .04 * r }), desc: r => `+${2 * r} VIT and ${4 * r}% poise.` }),
        E('retribution', 'Retribution', { req: 'bastion', desc: r => `While Iron Bastion holds, attackers take ${[50, 75, 100][r - 1] || 50}% of the damage it absorbs.` }),
        X('unbreakable', 'Unbreakable', { desc: () => 'A killing blow leaves you at 1 HP and untouchable for 2 s instead. Once every 90 s.' }),
      ] },
      { id: 'hunger', name: 'Hunger', role: 'Life stealing · blood (VIT)', nodes: [
        A('rend', 'Blood Rend', '🩸', { mp: 14, cd: 3000, base: 34, per: 9, scale: { str: 1 }, blood: true, desc: r => `A rending slash in front of you for ${dmgTxt('rend', r)}; heals you for ${25 + 5 * r}% of the damage.` }),
        P('leech', 'Leech', { need: 0, stats: r => ({ ls: r }), desc: r => `+${r}% life steal.` }),
        P('carrion', 'Carrion Feast', { need: 3, stats: r => ({ killHeal: 2 * r }), desc: r => `Kills heal ${2 * r}% of your max HP.` }),
        E('veins', 'Open Veins', { req: 'rend', desc: r => `Blood Rend makes foes bleed for another ${[40, 60, 80][r - 1] || 40}% over 3 s.` }),
        X('tide', 'Sanguine Tide', { desc: () => 'Below 50% health your life steal is doubled and you deal +20% damage.' }),
      ] },
    ],
  },
  duskrunner: {
    name: 'Duskrunner', icon: '🗡️', col: '#8a6aff', attrs: 'DEX · LUK', keys: ['dex', 'luk'], aff: { fam: 'firearm', stats: { dmgPct: 10, reload: 15, crit: 3 }, text: 'Firearms & bows: +10% damage, +15% reload speed, +3% crit chance' },
    blurb: 'Quick, precise and hard to pin down — wins with crits, poison and footwork.',
    branches: [
      { id: 'deadeye', name: 'Deadeye', role: 'Precision', nodes: [
        A('deadeye', 'Deadeye', '🎯', { mp: 16, cd: 9000, desc: r => `Your next ${3 + Math.floor(r / 2)} attacks are critical hits (within 8 s). Crit damage +${5 * r}% while it lasts.` }),
        P('keen', 'Keen Eye', { need: 0, stats: r => ({ crit: 1.5 * r }), desc: r => `+${1.5 * r}% critical chance.` }),
        P('lethal', 'Lethal Precision', { need: 3, stats: r => ({ critDmg: 6 * r, attr: { luk: r } }), desc: r => `+${6 * r}% critical damage and +${r} LUK.` }),
        E('focus', "Hunter's Focus", { req: 'deadeye', desc: r => `Deadeye also gives +${[20, 35, 50][r - 1] || 20}% attack speed while it lasts.` }),
        X('killshot', 'Killshot', { desc: () => 'Critical hits have a 15% chance to deal double their damage again.' }),
      ] },
      { id: 'venom', name: 'Venom', role: 'Poison', nodes: [
        A('fan', 'Venom Fan', '🔪', { mp: 12, cd: 2500, base: 12, per: 3, scale: { dex: 1, luk: .5 }, desc: r => `Throw 5 poisoned knives in a fan, ${dmgTxt('fan', r)} each, poisoning what they hit.` }),
        P('envenom', 'Envenom', { need: 0, stats: r => ({ elem: { poison: 2 * r } }), desc: r => `Your hits add ${2 * r} poison damage and poison foes.` }),
        P('agility', 'Agility', { need: 3, stats: r => ({ attr: { dex: 2 * r } }), desc: r => `+${2 * r} DEX.` }),
        E('lingering', 'Lingering Toxin', { req: 'fan', desc: r => `Venom Fan knives pass through ${r} more foe${r > 1 ? 's' : ''}.` }),
        X('plague', 'Plaguebringer', { desc: () => 'Poisoned foes burst when they die, poisoning everything near them.' }),
      ] },
      { id: 'phantom', name: 'Phantom', role: 'Evasion', nodes: [
        A('shade', 'Shade Dash', '🌫️', { mp: 10, cd: 1800, base: 20, per: 5, scale: { dex: 1, luk: .5 }, desc: r => `Blink up to 170 px forward through foes, cutting each for ${dmgTxt('shade', r)}. Untouchable while you pass.` }),
        P('fleet', 'Fleetfoot', { need: 0, stats: r => ({ dashPct: 6 * r }), desc: r => `Dash recovers ${6 * r}% faster.` }),
        P('quick', 'Quickstep', { need: 3, stats: r => ({ speed: .03 * r }), desc: r => `+${3 * r}% move speed.` }),
        E('afterimage', 'Afterimage', { req: 'shade', desc: r => `Shade Dash leaves a shade that bursts for ${[50, 75, 100][r - 1] || 50}% damage.` }),
        X('edge', 'Phantom Edge', { desc: () => 'After any dodge, your next hit deals double damage and you stay untouchable for 1 s.' }),
      ] },
    ],
  },
  soulweaver: {
    name: 'Soulweaver', icon: '🔮', col: '#4ac8ff', attrs: 'INT · LUK', keys: ['int', 'luk'], aff: { fam: 'magic', stats: { dmgPct: 10, manaCost: 15, castSpeed: 10 }, text: 'Staff & wand: +10% damage, −15% mana cost, +10% cast speed' },
    blurb: 'Bends the souls of the dead into fire, ice and restless spirits.',
    branches: [
      { id: 'pyre', name: 'Pyre', role: 'Burst damage', nodes: [
        A('comet', 'Cinder Comet', '☄️', { mp: 24, cd: 4500, base: 50, per: 14, scale: { int: 1, luk: .5 }, spell: true, desc: r => `A comet falls on the nearest foe ahead and explodes for ${dmgTxt('comet', r)}.` }),
        P('kindling', 'Kindling', { need: 0, stats: r => ({ spellPct: 5 * r }), desc: r => `+${5 * r}% skill damage (class skills and soul skills).` }),
        P('ember', 'Ember Heart', { need: 3, stats: r => ({ attr: { int: 2 * r } }), desc: r => `+${2 * r} INT.` }),
        E('firestorm', 'Firestorm', { req: 'comet', desc: r => `Cinder Comet leaves burning ground for ${r + 1} s.` }),
        X('inferno', 'Inferno Heart', { desc: () => 'Every 4th skill you cast costs no mana and deals +50% damage.' }),
      ] },
      { id: 'rime', name: 'Rime', role: 'Control', nodes: [
        A('prison', 'Glacial Prison', '🧊', { mp: 20, cd: 7000, base: 22, per: 6, scale: { int: 1, luk: .5 }, spell: true, desc: r => `Freeze every foe within 170 px for ${(1.5 + .25 * r).toFixed(2).replace(/0$/, '')} s and deal ${dmgTxt('prison', r)}.` }),
        P('deepcold', 'Deep Cold', { need: 0, stats: r => ({ frozenPct: 5 * r }), desc: r => `Frozen foes take +${5 * r}% more damage.` }),
        P('clarity', 'Clarity', { need: 3, stats: r => ({ mp: 12 * r }), desc: r => `+${12 * r} max MP.` }),
        E('permafrost', 'Permafrost', { req: 'prison', desc: r => `When Glacial Prison's ice breaks, it shatters for ${[40, 60, 80][r - 1] || 40}% damage.` }),
        X('shatter', 'Shatter', { desc: () => 'Killing a frozen foe shatters it, hurting foes around it for 60% of its max HP (up to 200).' }),
      ] },
      { id: 'grave', name: 'Grave', role: 'Spirits & drain', nodes: [
        A('spirits', 'Wailing Spirits', '👻', { mp: 22, cd: 10000, base: 12, per: 3, scale: { int: 1, luk: .5 }, spell: true, desc: r => `${3 + (r >= 3) + (r >= 5)} spirits circle you for 8 s, striking foes they touch for ${dmgTxt('spirits', r)}.` }),
        P('siphon', 'Soul Siphon', { need: 0, stats: r => ({ spellLs: 2 * r }), desc: r => `Skills heal you for ${2 * r}% of the damage they deal.` }),
        P('wisdom', 'Grave Wisdom', { need: 3, stats: r => ({ attr: { luk: 2 * r } }), desc: r => `+${2 * r} LUK.` }),
        E('restless', 'Restless Dead', { req: 'spirits', desc: r => `Wailing Spirits last ${2 * r} s longer.` }),
        X('lich', 'Lich Pact', { stats: () => ({ spellPct: 25 }), desc: () => '+25% skill damage. With too little mana, skills cost 1.5× their mana in HP instead.' }),
      ] },
    ],
  },
};
export const NODE = {};
for (const [cid, c] of Object.entries(CLASSES)) for (const b of c.branches) for (const n of b.nodes) NODE[n.id] = { ...n, cls: cid, branch: b.id };

export const SP_PER_LEVEL = 1;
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
export const hasSpec = id => treeRank(id) > 0;
export const branchPts = bid => Object.entries((prog && prog.tree) || {}).reduce((n, [id, r]) => n + (NODE[id] && NODE[id].branch === bid ? r : 0), 0);

// ── damage: base × rank × attribute scaling (2% per point above base, primary 1.0 / secondary 0.5), then gear:
//   physical skills (Slam, Rend, Fan, Shade Dash…) also scale with your weapon's quality (its damage multiplier) and
//   +% physical damage; spells (Comet, Prison, Spirits) gain soul power from gear and +% skill damage.
// So a Gravewarden wants STR/VIT *and* a strong weapon; a Soulweaver wants INT/LUK *and* soul-power gear.
export function attrScale(scale) { let m = 1; for (const k in scale) m += pts(k) * .02 * scale[k]; return m; }
export function skillDmg(id, r = treeRank(id)) {
  const n = NODE[id]; if (!n || !n.base) return 0;
  let d = (n.base + n.per * (Math.max(1, r) - 1)) * attrScale(n.scale);
  if (n.spell) d = (d + ((ks().spell || 0) * .6)) * (1 + (ks().spellPct || 0) / 100);
  else d *= ((ks().dmgMult || 1)) * (1 + (ks().dmgPct || 0) / 100);
  if (n.blood) d *= bloodMult();                                          // blood skills: VIT adds too
  return Math.round(d);
}
function dmgTxt(id, r) { return String(skillDmg(id, r)); }
export const scaleText = (scale, blood) => [...Object.entries(scale || {}).map(([k, v]) => `${ATTR_INFO[k].name} ${v >= 1 ? 'A' : 'C'}`), ...(blood ? ['VIT (blood)'] : [])].join(' · ');

// one hit from a class skill: crits (DEX / LUK), armor (cut by STR) for physical skills, skill life steal
const fx = { ward: null, unbreakCD: 0, deadeye: null, edge: 0, casts: 0, spirits: null };
export const classFx = fx;
export function skillHit(e, dmg, id, col = '#ffd080', opts = {}) {
  if (!e || e.dead || e.hidden) return 0;
  const n = NODE[id] || {};
  let d = dmg * (opts.mult || 1);
  if (!n.spell) { const tough = e.isBoss ? TOUGH.boss : e.type.armor ? TOUGH.armored : 0; d *= 1 - Math.max(0, tough - armorPen()); }
  if (hasSpec('tide') && player.hp < player.maxHp * .5) d *= 1.2;
  if (e.frozen > 0 && ks().frozenPct) d *= 1 + ks().frozenPct / 100;
  const crit = Math.random() < critChance();
  if (crit) d = killshot(d * critMult());                                   // Killshot works on skills too
  d = Math.max(1, Math.round(d));
  e.hit(d); e.hitFlash = Math.max(e.hitFlash, 90);
  floatTxt(e.wx, e.y - 30, '-' + d, crit ? '#ffffff' : col); if (crit) floatTxt(e.wx, e.y - 44, 'CRIT!', '#fff0a0');
  if (ks().spellLs) heal(Math.round(d * ks().spellLs / 100));
  return d;
}
const heal = n => { if (n <= 0 || player.dead) return; player.hp = Math.min(player.maxHp, player.hp + n); if (S.updateHP) S.updateHP(); };

// ── passives → kit stats (called after item bonuses are merged) ──
export function applyTree(kit) {
  const st = kit.stats;
  for (const k of ['killHeal', 'critDmg', 'dashPct', 'spellPct', 'frozenPct', 'spellLs']) st[k] = st[k] || 0;
  if (!prog || !prog.cls) return kit;
  const aff = CLASSES[prog.cls].aff;                                      // the class's favoured weapon family
  if (aff && FAMILY[kit.gear.weapon.type] === aff.fam) for (const [k, v] of Object.entries(aff.stats)) st[k] = (st[k] || 0) + v;
  for (const [id, r] of Object.entries(prog.tree || {})) {
    const n = NODE[id]; if (!n || !r || n.cls !== prog.cls) continue;
    if (n.specials) st.specials = [...(st.specials || []), ...n.specials];
    if (!n.stats) continue;
    const s = n.stats(r);
    for (const [k, v] of Object.entries(s)) {
      if (k === 'attr') for (const a in v) st.attr[a] = (st.attr[a] || 0) + v[a];
      else if (k === 'elem') for (const t in v) st.elem[t] = (st.elem[t] || 0) + v[t];
      else st[k] = (st[k] || 0) + v;
    }
  }
  return kit;
}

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
export function chooseClass(cid) {
  if (!CLASSES[cid] || !prog) return false;
  prog.cls = cid; prog.tree = {}; prog.sp = player.level * SP_PER_LEVEL;   // 1 point per level, including level 1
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
  const e = ENTRY[id] || (ENTRY[id] = { id: 'c_' + id, cls: true, node: id, icon: n.icon, col: CLASSES[n.cls].col, mp: n.mp, cd: n.cd, use: (g, px, py, dir, k) => CAST[id](treeRank(id), k) });
  e.name = n.name; e.desc = n.desc(Math.max(1, treeRank(id))); e.rank = treeRank(id);
  return e;
}

// mana / HP cost of a cast, and Inferno Heart's free 4th cast. Returns { ok, mult } (mult = damage multiplier)
export const manaOf = sk => Math.max(1, Math.round(sk.mp * (1 - ((S.kit && S.kit.stats.manaCost) || 0) / 100)));   // mana cost reduction
export function castPlan(sk) {
  if (hasSpec('inferno') && (fx.casts + 1) % 4 === 0) return { ok: true, mult: 1.5, pay() { fx.casts++; floatTxt(player.x, player.y - 64, 'INFERNO HEART', '#ff8a3a'); } };
  if (player.mp >= manaOf(sk)) return { ok: true, mult: 1, pay() { player.mp -= manaOf(sk); fx.casts++; } };
  const hpCost = Math.round(manaOf(sk) * 1.5);
  if (hasSpec('lich') && player.hp > hpCost + 1) return { ok: true, mult: 1, pay() { player.hp -= hpCost; fx.casts++; if (S.updateHP) S.updateHP(); floatTxt(player.x, player.y - 64, 'LICH PACT', '#9affc8'); } };
  return { ok: false };
}

// ── hooks called from combat code ─────────────────
export function forcedCrit() {                                     // Deadeye
  const d = fx.deadeye; if (!d || d.n <= 0) return false;
  if (--d.n <= 0) fx.deadeye = null;
  return true;
}
export const classCritDmg = () => (fx.deadeye ? fx.deadeye.bonus : 0);
export const classAttackSpeed = () => (fx.deadeye ? fx.deadeye.as : 0);
export function classDamageMult(e) {
  let m = 1;
  if (hasSpec('tide') && player.hp < player.maxHp * .5) m *= 1.2;
  if (fx.edge > 0) { m *= 2; fx.edge = 0; }
  return m;
}
export const lsMult = () => (hasSpec('tide') && player.hp < player.maxHp * .5 ? 2 : 1);
export function killshot(d) { if (hasSpec('killshot') && Math.random() < .15) { floatTxt(player.x, player.y - 60, 'KILLSHOT', '#ff4a6a'); return d * 2; } return d; }
export function classOnKill(e) {
  if (!prog || !prog.cls) return;
  if (ks().killHeal) heal(Math.round(player.maxHp * ks().killHeal / 100));
  if (hasSpec('oath')) { player.mp = Math.min(player.maxMp, player.mp + 5); if (S.updateMP) S.updateMP(); }
  if (hasSpec('plague') && e && e.poison && e.poison.t > 0) {
    addPart(e.wx, e.y, '#7aff5a', 16, 5);
    for (const o of game.enemies) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 110) o.poison = { t: 3000, n: 3, d: Math.max(2, e.poison.d), k: 0 };
  }
  if (hasSpec('shatter') && e && e.frozen > 0) {
    const d = Math.min(200, Math.round(e.maxHp * .6)); addPart(e.wx, e.y, '#cfefff', 18, 6); shake.t = Math.max(shake.t, 4);
    for (const o of game.enemies) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 100) skillHit(o, d, 'prison', '#bfeaff');
  }
}
export function onClassDodge() { if (hasSpec('edge')) { fx.edge = 1500; player.iframes = Math.max(player.iframes, 1000); floatTxt(player.x, player.y - 60, 'PHANTOM EDGE', '#c8b0ff'); } }
// hits against the knight: the ward soaks first, then Unbreakable
export function wardAbsorb(d, fromX) {
  const w = fx.ward; if (!w || d <= 0) return d;
  const soak = Math.min(w.hp, d); w.hp -= soak; floatTxt(player.x, player.y - 50, 'WARD -' + soak, '#ffd27a');
  if (w.reflect && soak > 0) {
    const t = game.enemies.filter(e => !e.dead && !e.hidden).sort((a, b) => Math.abs(a.wx - (fromX ?? player.x)) - Math.abs(b.wx - (fromX ?? player.x)))[0];
    if (t && Math.abs(t.wx - player.x) < 260) skillHit(t, Math.round(soak * w.reflect), 'bastion', '#ffd27a');
  }
  if (w.hp <= 0) { fx.ward = null; addPart(player.x, player.y, '#ffd27a', 12, 4); }
  return d - soak;
}
export function cheatDeath() {
  if (!hasSpec('unbreakable') || fx.unbreakCD > 0) return false;
  fx.unbreakCD = 90000; player.hp = 1; player.iframes = 2000; flash('#ffffff', .4); floatTxt(player.x, player.y - 60, 'UNBREAKABLE', '#ffe8a0');
  return true;
}
export const dashPctMult = () => 1 - (ks().dashPct || 0) / 100;

// ── the nine actives ──────────────────────────────
const solidAt = (x, y, w, h) => platforms.some(q => q.kind === 'solid' && !q.off && !q.spirit && x + w / 2 > q.wx && x - w / 2 < q.wx + q.w && y + h / 2 > q.y && y - h / 2 < q.y + q.h);
const foes = () => game.enemies.filter(e => !e.dead && !e.hidden);
function ring(x, y, col, R, ms = 380, flat = .35) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(sx, y, 10 + k * R, (10 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
const CAST = {
  slam(r, k) {
    const d = skillDmg('slam', r) * k, wave = (mult, delay) => game.later(delay, () => {
      ring(player.x, player.y + 18, '#ffaa55', 150); shake.t = Math.max(shake.t, 8); addPart(player.x, player.y + 16, '#8a7a6a', 14, 6);
      for (const e of foes()) if (Math.abs(e.wx - player.x) < 155 && Math.abs(e.y - player.y) < 70) { skillHit(e, d * mult, 'slam', '#ff9a55'); knock(e, Math.sign(e.wx - player.x) || player.dir, 6); e.stun = Math.max(e.stun, 600); }
    });
    wave(1, 0);
    const a = treeRank('aftershock'); if (a) { const m = [.4, .6, .8][a - 1]; wave(m, 320); wave(m, 640); }
    S.hitStop = Math.max(S.hitStop, 60); flash('#331100', .2);
  },
  bastion(r, k) {
    fx.ward = { hp: Math.round(skillDmg('bastion', r) * k), max: Math.round(skillDmg('bastion', r) * k), t: 6000, reflect: treeRank('retribution') ? [.5, .75, 1][treeRank('retribution') - 1] : 0 };
    floatTxt(player.x, player.y - 60, 'WARD ' + fx.ward.hp, '#ffd27a'); addPart(player.x, player.y, '#ffd27a', 12, 3);
  },
  rend(r, k) {
    const d = skillDmg('rend', r) * k; let total = 0;
    for (const e of foes()) { const dx = (e.wx - player.x) * player.dir; if (dx > -10 && dx < 110 && Math.abs(e.y - player.y) < 60) {
      const got = skillHit(e, d, 'rend', '#ff3355'); total += got; knock(e, player.dir, 5);
      const v = treeRank('veins'); if (v && !e.dead) e.bleed = { left: Math.round(got * [.4, .6, .8][v - 1] * bloodMult()), t: 3000, k: 0 };
    } }
    addFx({ t: 0, x: player.x, y: player.y, dir: player.dir, update(dt) { this.t += dt; return this.t < 260; },
      draw() { const kk = this.t / 260, sx = worldToScreen(this.x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - kk; ctx.strokeStyle = '#ff2244'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(sx, this.y - 4, 60, this.dir > 0 ? -1.2 : Math.PI - 1.2 + .4, this.dir > 0 ? 1.0 : Math.PI + 1.2); ctx.stroke(); ctx.restore(); } });
    if (total) { const h = Math.round(total * (25 + 5 * r) / 100); heal(h); floatTxt(player.x, player.y - 52, '+' + h + ' HP', '#55ff99'); }
    else return false;
  },
  deadeye(r) {
    fx.deadeye = { n: 3 + Math.floor(r / 2), t: 8000, bonus: .05 * r, as: treeRank('focus') ? [.2, .35, .5][treeRank('focus') - 1] : 0 };
    floatTxt(player.x, player.y - 60, 'DEADEYE ×' + fx.deadeye.n, '#ffe08a'); flash('#221a00', .15);
  },
  fan(r, k) {
    const d = Math.round(skillDmg('fan', r) * k), through = treeRank('lingering');
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * .12, sp = 10;
      missile({ wx: player.x + player.dir * 12, y: player.y - 10, vx: player.dir * Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, dmg: 0, life: 700, left: through + 1, pierce: true,
        impact(m, e) { if (!e) return; skillHit(e, d, 'fan', '#9aff6a'); e.poison = { t: 3000, n: Math.min(3, ((e.poison && e.poison.n) || 0) + 1), d: Math.max(2, Math.round(d * .35)), k: 0 }; if (--m.left <= 0) m.life = 0; },
        draw() { const sx = worldToScreen(this.wx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(Math.atan2(this.vy, this.vx));
          ctx.fillStyle = '#d8dde4'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-2, -2); ctx.lineTo(-2, 2); ctx.fill(); ctx.fillStyle = '#3a6a2a'; ctx.fillRect(-7, -1, 5, 2); ctx.restore(); glow(sx, this.y, '#7aff5a', 5, .35); } });
    }
  },
  shade(r, k) {
    const d = skillDmg('shade', r) * k, x0 = player.x; let x = player.x;
    for (let s = 0; s < 170; s += 6) { const nx = x + player.dir * 6; if (solidAt(nx, player.y, player.w, player.h - 4)) break; x = nx; }
    const lo = Math.min(x0, x), hi = Math.max(x0, x);
    for (const e of foes()) if (e.wx > lo - 10 && e.wx < hi + 10 && Math.abs(e.y - player.y) < 50) skillHit(e, d, 'shade', '#c8b0ff');
    for (let i = 0; i < 5; i++) player.ghosts.push({ x: x0 + (x - x0) * i / 5, y: player.y, dir: player.dir, life: 12 });
    player.x = x; player.iframes = Math.max(player.iframes, 400); player.vx = player.dir * 3;
    const a = treeRank('afterimage');
    if (a) addFx({ t: 0, update(dt) { this.t += dt; if (this.t >= 500 && !this.done) { this.done = true; ring(x0, player.y, '#c8b0ff', 80, 300, .6);
      for (const e of foes()) if (Math.hypot(e.wx - x0, e.y - player.y) < 80) skillHit(e, d * [.5, .75, 1][a - 1], 'shade', '#c8b0ff'); } return this.t < 520; },
      draw() { if (this.done) return; glow(worldToScreen(x0), player.y - 6, '#8a6aff', 16, .5); } });
  },
  comet(r, k) {
    const d = skillDmg('comet', r) * k;
    const t = foes().filter(e => (e.wx - player.x) * player.dir > -20 && Math.abs(e.wx - player.x) < 520).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const tx = t ? t.wx : player.x + player.dir * 220, ty = t ? t.y : player.y;
    addFx({ t: 0, update(dt) { this.t += dt;
        if (this.t >= 420 && !this.done) { this.done = true; ring(tx, ty + 10, '#ff8a3a', 110, 420, .5); shake.t = Math.max(shake.t, 9); burst(tx, ty, ['#ff6600', '#ffcc33', '#661100'], 24, 7);
          for (const e of foes()) if (Math.hypot(e.wx - tx, e.y - ty) < 115) { skillHit(e, d, 'comet', '#ffaa44'); knock(e, Math.sign(e.wx - tx) || 1, 7); }
          const f = treeRank('firestorm'); if (f) addFx({ t: 0, tick: 0, update(dt2) { this.t += dt2; if ((this.tick += dt2) >= 500) { this.tick = 0; for (const e of foes()) if (Math.abs(e.wx - tx) < 90 && Math.abs(e.y - ty) < 50) skillHit(e, d * .15, 'comet', '#ff8a3a'); }
              if (Math.random() < .5) addPart(tx + (Math.random() - .5) * 170, ty + 14, Math.random() < .5 ? '#ff6600' : '#ffcc33', 1, 1.5); return this.t < (f + 1) * 1000; },
            draw() { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35; ctx.fillStyle = '#ff5a1a'; ctx.beginPath(); ctx.ellipse(worldToScreen(tx), ty + 16, 90, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
        }
        return this.t < 440; },
      draw() { if (this.done) return; const kk = this.t / 420, x = worldToScreen(tx - 180 * (1 - kk)), y = ty - 360 * (1 - kk);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i < 6; i++) glow(x - i * 9, y - i * 18, '#ff6600', 10 - i, .5 - i * .08); glow(x, y, '#ff8a3a', 16, 1); glow(x, y, '#fff0c0', 7, 1); ctx.restore(); } });
  },
  prison(r, k) {
    const d = skillDmg('prison', r) * k, ms = (1.5 + .25 * r) * 1000, hit = foes().filter(e => Math.hypot(e.wx - player.x, e.y - player.y) < 170);
    ring(player.x, player.y, '#bfeaff', 170, 420, .6); flash('#002233', .25);
    for (const e of hit) { skillHit(e, d, 'prison', '#bfeaff'); if (!e.isBoss) e.frozen = Math.max(e.frozen, ms); }
    const p = treeRank('permafrost');
    if (p) game.later(ms, () => { for (const e of hit) if (!e.dead) { skillHit(e, d * [.4, .6, .8][p - 1], 'prison', '#e8f8ff'); addPart(e.wx, e.y, '#e8f8ff', 10, 4); } });
    if (!hit.length) return false;
  },
  spirits(r, k) {
    const d = skillDmg('spirits', r) * k, n = 3 + (r >= 3) + (r >= 5), life = 8000 + 2000 * treeRank('restless');
    fx.spirits = { n, d, t: 0, life, last: new Map() };
    floatTxt(player.x, player.y - 60, 'WAILING SPIRITS', '#bfe0ff');
  },
};

// ── per-frame upkeep (timers, bleeding, spirits) and drawing ──
export function updateClass(dt) {
  if (fx.unbreakCD > 0) fx.unbreakCD -= dt;
  if (fx.edge > 0) fx.edge -= dt;
  if (fx.ward && (fx.ward.t -= dt) <= 0) fx.ward = null;
  if (fx.deadeye && (fx.deadeye.t -= dt) <= 0) fx.deadeye = null;
  for (const e of game.enemies) {
    const b = e.bleed; if (!b || e.dead) continue;
    b.t -= dt; if ((b.k += dt) >= 500 && b.left > 0) { b.k = 0; const v = Math.max(1, Math.round(b.left / Math.max(1, Math.ceil(b.t / 500) + 1))); b.left -= v; e.hit(v); floatTxt(e.wx, e.y - 24, '-' + v, '#cc2244'); addPart(e.wx, e.y, '#aa1133', 2, 2); }
    if (b.t <= 0) e.bleed = null;
  }
  const sp = fx.spirits;
  if (sp) {
    sp.t += dt; if (sp.t >= sp.life) { fx.spirits = null; return; }
    for (let i = 0; i < sp.n; i++) {
      const a = sp.t * .004 + i * Math.PI * 2 / sp.n, x = player.x + Math.cos(a) * 52, y = player.y - 6 + Math.sin(a) * 30;
      for (const e of foes()) { if (Math.abs(e.wx - x) < e.w / 2 + 8 && Math.abs(e.y - y) < e.h / 2 + 8 && (sp.last.get(e) || 0) <= sp.t) { sp.last.set(e, sp.t + 500); skillHit(e, sp.d, 'spirits', '#bfe0ff'); } }
    }
  }
}
export function drawClass() {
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
export function resetClassFx() { fx.ward = null; fx.deadeye = null; fx.edge = 0; fx.spirits = null; }
