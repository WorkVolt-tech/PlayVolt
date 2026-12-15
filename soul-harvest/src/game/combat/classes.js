import {drawClassBuffs} from './classBuffVisuals.js';
import {createSoulweaverActives} from './soulweaverActiveRules.js';
import {createDuskrunnerActives} from './duskrunnerActiveRules.js';
import {createGravewardenActives} from './gravewardenActiveRules.js';
import {createClassCatalogue,CLASS_UNLOCK_LEVEL,classLevelAllowed} from './classCatalogue.js';
import {LAB} from '../world/lab.js';
import { admin } from '../world/admin.js';
export {CLASS_UNLOCK_LEVEL};
import {createClassState,createClassRules,stepBleeds} from './classRules.js';
// Classes and skill trees (Diablo style). Pick one of three classes; each has three branches. A branch holds an
import { ASC_CAST, drawAscended, resetAscended, updateAscended } from './ascended.js';
import { ATTR_INFO, BASE_ATTR, SCALING, TOUGH, armorPen, bloodMult, critChance, critMult, totalAttr } from './attrs.js';
import { addFx, burst } from './skills.js';
import { WEAPON_LABEL, art, artLine, hasTarget, weaponType } from './weaponarts.js';
import { S, ctx, shake, WORLD_W } from '../core/state.js';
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
  if (!admin.on && !classLevelAllowed(player.level,!!CLASSES[n.cls].ascended,LAB&&!CLASSES[n.cls].ascended)) return 'Class level requirement not met';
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
  const c = CLASSES[cid]; if (!c) return 'Unknown class';
  if (admin.on) return '';                                                   // admin: every class, any level
  if (!c.ascended) return classLevelAllowed(player.level,false,LAB) ? '' : `Reach level ${CLASS_UNLOCK_LEVEL} to unlock classes`;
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
function ring(x, y, col, R, ms = 380, flat = .35) {
  addFx({ t: 0, visualKind:'class_ascended_ring',visualData:()=>({x,y,col,R,ms,flat,base:10}), update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(sx, y, 10 + k * R, (10 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
// Every damaging class skill is performed with the weapon you hold (weaponarts.js): the skill decides what happens
// to the foes it reaches, the weapon decides how it reaches them.
function gravewardenActives(){return createGravewardenActives({player,fx,treeRank,skillDmg,skillHit,art,hasTarget,later:(ms,fn)=>game.later(ms,fn),heal,bloodMult,impact:n=>{shake.t=Math.max(shake.t,n);},hitStop:n=>{S.hitStop=Math.max(S.hitStop,n);},flash,addPart,floatTxt});}
function duskrunnerActives(){return createDuskrunnerActives({player,fx,treeRank,skillDmg,skillHit,attrScale,stats:ks,art,hasTarget,later:(ms,fn)=>game.later(ms,fn),targets:()=>game.enemies,weaponType,platforms:()=>platforms,width:()=>WORLD_W,ghost:g=>player.ghosts.push(g),ring,addFx,glow,worldToScreen,flash,addPart,floatTxt});}
function soulweaverActives(){return createSoulweaverActives({player,fx,treeRank,skillDmg,skillHit,art,hasTarget,later:(ms,fn)=>game.later(ms,fn),targets:()=>game.enemies,addFx,ctx,worldToScreen,ring,flash,burst,addPart,floatTxt});}
const CAST = {
  slam(r,k){return gravewardenActives().slam(r,k);},
  bastion(r,k){return gravewardenActives().bastion(r,k);},
  rend(r,k){return gravewardenActives().rend(r,k);},
  deadeye(r,k){return duskrunnerActives().deadeye(r,k);},
  fan(r,k){return duskrunnerActives().fan(r,k);},
  shade(r,k){return duskrunnerActives().shade(r,k);},
  comet(r,k){return soulweaverActives().comet(r,k);},
  prison(r,k){return soulweaverActives().prison(r,k);},
  spirits(r,k){return soulweaverActives().spirits(r,k);},
};
// ── per-frame upkeep (timers, bleeding, spirits) and drawing ──
export function updateClass(dt){
 classRules.tickClass(dt);
 stepBleeds(game.enemies,dt,{text:floatTxt,particle:addPart});
 classRules.tickSpirits(dt);
}
export function drawClass(){drawAscended();drawClassBuffs(fx,player,{ctx,worldToScreen,glow});}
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
