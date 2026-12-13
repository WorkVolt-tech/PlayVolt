// Shared class-tree stats, casting resources, defensive and class combat rules.
import {BASE_ATTR,TOUGH} from './attributeRules.js';
const noop=()=>{};
export function createClassState(){return { ward: null, unbreakCD: 0, deadeye: null, edge: 0, casts: 0, spirits: null };}
export function stepBleeds(targets,dt,{text=noop,particle=noop,hitEnemy=(e,d)=>e.hit(d)}={}){
  for (const e of targets) {
    const b = e.bleed; if (!b || e.dead) continue;
    const span=Math.min(dt,Math.max(0,b.t));b.t-=span;b.k=(b.k||0)+span;
    // Preserve the finite bleed budget and pay the last remainder on expiry.
    while(b.left>0&&!e.dead&&e.bleed===b&&(b.k+1e-7>=500||b.t<=1e-7)){
      b.k=Math.max(0,b.k-500);
      const pulses=Math.max(1,Math.ceil((b.t+b.k-1e-7)/500)+1);
      const v=b.t<=1e-7?b.left:Math.min(b.left,Math.max(1,Math.round(b.left/pulses)));
      b.left-=v;hitEnemy(e,v,b,'bleed');text(e.wx,e.y-24,'-'+v,'#cc2244');particle(e.wx,e.y,'#aa1133',2,2);
    }
    if(b.t<=1e-7&&e.bleed===b)e.bleed=null;
  }
}
export function createClassRules({
 catalogue,fx=createClassState(),progress=()=>null,fighter,stats=()=>({}),totalAttr=()=>BASE_ATTR,
 family=()=>null,targets=()=>[],bloodMult=()=>1,armorPen=()=>0,critChance=()=>.05,critMult=()=>1.6,
 updateHP=noop,updateMP=noop,text=noop,particle=noop,flashFx=noop,ring=noop,impact=noop,random=Math.random,
 updateAscended=noop,canSpiritStrike=()=>false,spiritStrike=noop,hitEnemy=(e,d)=>e.hit(d),setStatus=(e,k,s)=>{e[k]=s;}
}){
 const {CLASSES,NODE}=catalogue;
 const treeRank=id=>progress()?.tree?.[id]||0;
 const hasSpec=id=>treeRank(id)>0;
 const pts=k=>Math.max(0,totalAttr(k)-BASE_ATTR),ks=()=>stats()||{};
function attrScale(scale) { let m = 1; for (const k in scale) m += pts(k) * .02 * scale[k]; return m; }
function skillDmg(id, r = treeRank(id)) {
  const n = NODE[id]; if (!n || !n.base) return 0;
  let d = (n.base + n.per * (Math.max(1, r) - 1)) * attrScale(n.scale);
  if (n.spell) d = (d + ((ks().spell || 0) * .6)) * (1 + (ks().spellPct || 0) / 100);
  else d *= ((ks().dmgMult || 1)) * (1 + (ks().dmgPct || 0) / 100);
  if (n.blood) d *= bloodMult();                                          // blood skills: VIT adds too
  return Math.round(d);
}
const VOID_SKILLS = new Set(['singularity', 'beam']);
function skillHit(e, dmg, id, col = '#ffd080', opts = {}) {
  if (!e || e.dead || e.hidden) return 0;
  const n = NODE[id] || {};
  let d = dmg * (opts.mult || 1);
  if (!n.spell) { const tough = e.isBoss ? TOUGH.boss : e.type.armor ? TOUGH.armored : 0; d *= 1 - Math.max(0, tough - armorPen()); }
  if (hasSpec('tide') && fighter().hp < fighter().maxHp * .5) d *= 1.2;
  if (e.frozen > 0 && ks().frozenPct) d *= 1 + ks().frozenPct / 100;
  const crit = random() < critChance();
  if (crit) d = killshot(d * critMult());                                   // Killshot works on skills too
  d = Math.max(1, Math.round(d));
  e.lastSkill = id; hitEnemy(e,d); e.hitFlash = Math.max(e.hitFlash, 90);
  text(e.wx, e.y - 30, '-' + d, crit ? '#ffffff' : col); if (crit) text(e.wx, e.y - 44, 'CRIT!', '#fff0a0');
  if (ks().spellLs) heal(Math.round(d * ks().spellLs / 100));
  return d;
}
const heal = n => { if (n <= 0 || fighter().dead) return; fighter().hp = Math.min(fighter().maxHp, fighter().hp + n); updateHP(); };

function applyTree(kit) {
  const st = kit.stats;
  for (const k of ['killHeal', 'critDmg', 'dashPct', 'spellPct', 'frozenPct', 'spellLs']) st[k] = st[k] || 0;
  if (!progress()?.cls) return kit;
  const C = CLASSES[progress()?.cls], aff = C.aff;                               // the class's favoured weapon family ('any' = every weapon)
  if (aff && (aff.fam === 'any' || family(kit.gear.weapon.type) === aff.fam)) for (const [k, v] of Object.entries(aff.stats)) st[k] = (st[k] || 0) + v;
  if (C.innate) for (const [k, v] of Object.entries(C.innate.stats)) {     // ascended classes: always-on bonus
    if (k === 'attr') for (const a in v) st.attr[a] = (st.attr[a] || 0) + v[a]; else st[k] = (st[k] || 0) + v;
  }
  for (const [id, r] of Object.entries(progress()?.tree || {})) {
    const n = NODE[id]; if (!n || !r || n.cls !== progress()?.cls) continue;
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

const manaOf = sk => Math.max(1, Math.round(sk.mp * (1 - (ks().manaCost || 0) / 100)));   // mana cost reduction
function castPlan(sk) {
  const asc = !sk.cls && hasSpec('ascendant') ? { cost: .5, mult: 1.4 } : { cost: 1, mult: 1 };       // Ascendant: soul skills
  const obl = hasSpec('oblivion') && (fx.casts + 1) % 5 === 0 ? 3 : 1;                                  // Oblivion: every 5th
  if (asc.cost !== 1 || obl !== 1) {
    const mp = Math.max(1, Math.round(manaOf(sk) * asc.cost));
    if (fighter().mp >= mp) return { ok: true, mult: asc.mult * obl, pay() { fighter().mp -= mp; fx.casts++; if (obl > 1) text(fighter().x, fighter().y - 64, 'OBLIVION', '#c080ff'); } };
  }
  if (hasSpec('inferno') && (fx.casts + 1) % 4 === 0) return { ok: true, mult: 1.5, pay() { fx.casts++; text(fighter().x, fighter().y - 64, 'INFERNO HEART', '#ff8a3a'); } };
  if (fighter().mp >= manaOf(sk)) return { ok: true, mult: 1, pay() { fighter().mp -= manaOf(sk); fx.casts++; } };
  const hpCost = Math.round(manaOf(sk) * 1.5);
  if (hasSpec('lich') && fighter().hp > hpCost + 1) return { ok: true, mult: 1, pay() { fighter().hp -= hpCost; fx.casts++; updateHP(); text(fighter().x, fighter().y - 64, 'LICH PACT', '#9affc8'); } };
  return { ok: false };
}

// ── hooks called from combat code ─────────────────
function forcedCrit() {                                     // Deadeye
  const d = fx.deadeye; if (!d || d.n <= 0) return false;
  if (--d.n <= 0) fx.deadeye = null;
  return true;
}
const classCritDmg = () => (fx.deadeye ? fx.deadeye.bonus : 0);
const classAttackSpeed = () => (fx.deadeye ? fx.deadeye.as : 0);
function classDamageMult(e) {
  let m = 1;
  if (hasSpec('tide') && fighter().hp < fighter().maxHp * .5) m *= 1.2;
  if (fx.edge > 0) { m *= 2; fx.edge = 0; }
  if (fx.harvest && fx.harvest.n) m *= 1 + fx.harvest.n / 100;                                          // Harvester stacks
  if (hasSpec('sovereign')) m *= 1 + Math.min(.5, (1 - fighter().hp / fighter().maxHp) / 2);                 // Sovereign
  if (fx.transfuse > 0) m *= 1.4;                                                                       // Transfusion
  return m;
}
const lsMult = () => (hasSpec('sovereign') || (hasSpec('tide') && fighter().hp < fighter().maxHp * .5) ? 2 : 1);
function killshot(d) { if (hasSpec('killshot') && random() < .15) { text(fighter().x, fighter().y - 60, 'KILLSHOT', '#ff4a6a'); return d * 2; } return d; }
function classOnKill(e) {
  if (!progress()?.cls) return;
  if (ks().killHeal) heal(Math.round(fighter().maxHp * ks().killHeal / 100));
  if (hasSpec('harvester')) { fx.harvest = { n: Math.min(50, ((fx.harvest && fx.harvest.n) || 0) + 1), t: 20000 }; heal(Math.round(fighter().maxHp * .02)); }
  if (hasSpec('eventhorizon') && e && VOID_SKILLS.has(e.lastSkill)) {                                  // a small rift where it died
    const d = Math.min(300, Math.round(e.maxHp * .4)); ring(e.wx, e.y, '#a06aff', 90, 380, .6); particle(e.wx, e.y, '#c080ff', 16, 5);
    for (const o of targets()) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 90) { if (!o.isBoss) o.vx += Math.sign(e.wx - o.wx) * 4; skillHit(o, d, 'singularity', '#c080ff'); }
  }
  if (hasSpec('oath')) { fighter().mp = Math.min(fighter().maxMp, fighter().mp + 5); updateMP(); }
  if (hasSpec('plague') && e && e.poison && e.poison.t > 0) {
    particle(e.wx, e.y, '#7aff5a', 16, 5);
    for (const o of targets()) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 110) setStatus(o,'poison',{ t: 3000, n: 3, d: Math.max(2, e.poison.d), k: 0 });
  }
  if (hasSpec('shatter') && e && e.frozen > 0) {
    const d = Math.min(200, Math.round(e.maxHp * .6)); particle(e.wx, e.y, '#cfefff', 18, 6); impact(4);
    for (const o of targets()) if (o !== e && !o.dead && Math.hypot(o.wx - e.wx, o.y - e.y) < 100) skillHit(o, d, 'prison', '#bfeaff');
  }
}
function onClassDodge() { if (hasSpec('edge')) { fx.edge = 1500; fighter().iframes = Math.max(fighter().iframes, 1000); text(fighter().x, fighter().y - 60, 'PHANTOM EDGE', '#c8b0ff'); } }
// hits against the knight: the ward soaks first, then Unbreakable
function wardAbsorb(d, fromX) {
  const w = fx.ward; if (!w || d <= 0) return d;
  const soak = Math.min(w.hp, d); w.hp -= soak; text(fighter().x, fighter().y - 50, 'WARD -' + soak, '#ffd27a');
  if (w.reflect && soak > 0) {
    const t = targets().filter(e => !e.dead && !e.hidden).sort((a, b) => Math.abs(a.wx - (fromX ?? fighter().x)) - Math.abs(b.wx - (fromX ?? fighter().x)))[0];
    if (t && Math.abs(t.wx - fighter().x) < 260) skillHit(t, Math.round(soak * w.reflect), 'bastion', '#ffd27a');
  }
  if (w.hp <= 0) { fx.ward = null; particle(fighter().x, fighter().y, '#ffd27a', 12, 4); }
  return d - soak;
}
function cheatDeath() {
  if (hasSpec('undying') && !(fx.undyingCD > 0)) { fx.undyingCD = 120000; fighter().hp = fighter().maxHp; fighter().iframes = 2000; flashFx('#e8d0ff', .5); text(fighter().x, fighter().y - 60, 'UNDYING', '#e8d0ff'); updateHP(); return true; }
  if (hasSpec('deathless') && !(fx.deathlessCD > 0)) { fx.deathlessCD = 60000; fighter().hp = 1; fighter().iframes = 4000; flashFx('#ff3a4a', .4); text(fighter().x, fighter().y - 60, 'DEATHLESS', '#ff5a6a'); updateHP(); return true; }
  if (!hasSpec('unbreakable') || fx.unbreakCD > 0) return false;
  fx.unbreakCD = 90000; fighter().hp = 1; fighter().iframes = 2000; flashFx('#ffffff', .4); text(fighter().x, fighter().y - 60, 'UNBREAKABLE', '#ffe8a0');
  return true;
}
const dashPctMult = () => 1 - (ks().dashPct || 0) / 100;


function tickClass(dt){
  if (fx.unbreakCD > 0) fx.unbreakCD -= dt;
  if (fx.undyingCD > 0) fx.undyingCD -= dt;
  if (fx.deathlessCD > 0) fx.deathlessCD -= dt;
  if (fx.transfuse > 0) fx.transfuse -= dt;
  if (fx.harvest && (fx.harvest.t -= dt) <= 0) fx.harvest = null;
  updateAscended(dt);
  if (fx.edge > 0) fx.edge -= dt;
  if (fx.ward && (fx.ward.t -= dt) <= 0) fx.ward = null;
  if (fx.deadeye && (fx.deadeye.t -= dt) <= 0) fx.deadeye = null;
}
function tickSpirits(dt){
  const sp = fx.spirits;
  if (sp) {
    sp.t += dt; if (sp.t+1e-7 >= sp.life) { fx.spirits = null; return; }
    if ((sp.volley -= dt) <= 1e-7) { sp.volley += 1500; if (canSpiritStrike()) spiritStrike(sp.d * 1.1,(e,d)=>skillHit(e,d,'spirits','#bfe0ff')); }   // the spirits strike with your weapon's art
    const live=targets().filter(e=>!e.dead&&!e.hidden);
    for(const e of sp.last.keys())if(!live.includes(e))sp.last.delete(e);
    for (let i = 0; i < sp.n; i++) {
      const a = sp.t * .004 + i * Math.PI * 2 / sp.n, x = fighter().x + Math.cos(a) * 52, y = fighter().y - 6 + Math.sin(a) * 30;
      for (const e of live) { if (Math.abs(e.wx - x) < e.w / 2 + 8 && Math.abs(e.y - y) < e.h / 2 + 8 && (sp.last.get(e) || 0) <= sp.t) { sp.last.set(e, sp.t + 500); skillHit(e, sp.d * .6, 'spirits', '#bfe0ff'); } }
    }
  }
}
return {fx,attrScale,skillDmg,skillHit,applyTree,manaOf,castPlan,forcedCrit,classCritDmg,classAttackSpeed,classDamageMult,lsMult,killshot,classOnKill,onClassDodge,wardAbsorb,cheatDeath,dashPctMult,tickClass,tickSpirits};
}
