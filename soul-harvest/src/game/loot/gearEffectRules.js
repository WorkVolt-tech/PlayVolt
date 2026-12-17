// Original gear, elemental and marble-soul rules with per-fighter state.
// The authoritative environment supplies eligible targets, clock, RNG and effect adapters.
import {GUARDIAN_SOULS,guardianMarbleId,guardianActivationChance} from './guardianSouls.js';
export function createGearEffectState(){return {guardianCooldown:0, resonance:0,resolve:0,veil:0,recovery:0,hits: 0, shadow: 0, hunger: { n: 0, t: 0 }, frenzy: 0, guard: 0, regenT: 0, echoes: [] };}
// Target DOT is advanced once per target per simulation tick, NOT once per attacker.
export function stepTargetEffects(targets,dt,{text=()=>{},particle=()=>{},hitEnemy=(e,d)=>e.hit(d)}={}){
  for (const e of targets) {
    if (e.dead) continue;
    for (const [key, col] of [['burn', '#ff7a2a'], ['poison', '#8acc4a']]) {
      const s = e[key]; if (!s) continue;
      // Advance only the remaining lifetime and retain fractional-frame remainder.
      const span=Math.min(dt,Math.max(0,s.t));s.t-=span;s.k=(s.k||0)+span;
      while(s.k+1e-7>=500&&!e.dead&&e[key]===s){
        s.k=Math.max(0,s.k-500);const d=s.d*(s.n||1);hitEnemy(e,d,s,key);text(e.wx,e.y-28,'-'+d,col);particle(e.wx,e.y,col,2,1.5);
      }
      if(s.t<=1e-7&&e[key]===s)e[key]=null;
    }
  }
}
const noop=()=>{};
export function createGearEffectRules({
 fx=createGearEffectState(),fighter,stats=()=>({}),attributes=()=>({}),targets=()=>[],
 soul=()=>null,element=()=>({col:'#fff'}),form=()=>({col:'#fff',dark:'#fff'}),formOf=()=>null,
 weaponType=()=>null,classDamageMult=()=>1,classAttackSpeed=()=>0,classOnKill=noop,
 dashPctMult=()=>1,lsMult=()=>1,onClassDodge=noop,onMasteryDodge=noop,onMasteryKill=noop,
 bloodMult=()=>1,shards=noop,echoRing=noop,later=noop,scheduleEchoRing=(x,y,d,r)=>later(300,()=>echoRing(x,y,d,r)),arc=noop,reduceSkillCooldowns=noop,
 hitEnemy=(e,d)=>e.hit(d),setStatus=(e,k,s)=>{e[k]=s;},
 updateHP=noop,updateMP=noop,impact=noop,particle=noop,text=noop,random=Math.random,now=Date.now
}){
const ks = ()=>stats()||{};
const has = id => (ks().specials || []).includes(id);
const UNDEAD = new Set(['Skeleton', 'Ghost', 'Necromancer', 'Bone Colossus', 'Grave Keeper', 'Frost Wraith']);


const heal = n => { if (n <= 0 || fighter().dead) return; fighter().hp = Math.min(fighter().maxHp, fighter().hp + n); updateHP(); };
const intMul = () => 1 + Math.max(0, (attributes()?.int || 5) + ((ks().attr && ks().attr.int) || 0) - 5) * .02;   // INT feeds elements

// damage multiplier from gear before the hit lands
function gearDamageMult(e) {
  let m = (1 + (ks().dmgPct || 0) / 100) * classDamageMult(e);
  if (e.frozen > 0 && ks().frozenPct) m *= 1 + ks().frozenPct / 100;
  if (has('executioner') && e.hp < e.maxHp * .3) m *= 1.5;
  if (fx.shadow > 0) m *= 1.6;
  if (fx.hunger.t > 0) m *= 1 + fx.hunger.n * .08;
  return m;
}
const gearCrit = () => (ks().crit || 0) / 100;
const gearAttackSpeed = () => (ks().as || 0) / 100 + (fx.frenzy > 0 ? .25 : 0) + classAttackSpeed();

// after a melee hit lands
function onWeaponHit(e, dmg, crit) {
  const st = ks();
  if(has('soul_resonance')&&fx.resonance<=0&&dmg>0){fx.resonance=1500;fighter().mp=Math.min(fighter().maxMp,fighter().mp+Math.max(1,Math.round(fighter().maxMp*.03)));updateMP();}
  if (fx.shadow > 0) fx.shadow = 0;                                  // shadow strike is spent
  if (st.ls) heal(Math.max(1, Math.round(dmg * st.ls * lsMult() / 100)));
  for (const [t, v] of Object.entries(st.elem || {})) {
    if (!v || e.dead) continue;
    let d = Math.round(v * intMul()); if (t === 'holy' && UNDEAD.has(e.type.label)) d = Math.round(d * 1.6);
    hitEnemy(e,d); text(e.wx + 10, e.y - 20, '+' + d, element(t).col);
    if (t === 'fire') setStatus(e,'burn',{ t: 2000, d: Math.max(1, Math.round(v * .5)), k: 0 });
    if (t === 'ice' && random() < .08 * ecMul() && !e.isBoss) { e.frozen = 1500; text(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); }
    if (t === 'poison') { const p = e.poison || { n: 0 }; setStatus(e,'poison',{ t: 3000, n: Math.min(3, p.n + 1), d: Math.max(1, Math.round(v * .4)), k: 0 }); }
    if (t === 'dark') heal(Math.max(1, Math.round(d * .3)));
    if (t === 'lightning') {
      const o = targets().filter(x => x !== e && !x.dead && !x.hidden && Math.abs(x.wx - e.wx) < 150 && Math.abs(x.y - e.y) < 90).sort((a, b) => Math.abs(a.wx - e.wx) - Math.abs(b.wx - e.wx))[0];
      if (o) { hitEnemy(o,d); text(o.wx, o.y - 30, '-' + d, '#ffee66'); arc(e, o); }
    }
  }
  if (has('blood_harvest') && ++fx.hits % 5 === 0) bloodWave(e, dmg);
  if (crit && has('thunderstrike') && !e.dead) { const d = Math.round(dmg * .8); hitEnemy(e,d); text(e.wx, e.y - 60, 'THUNDER -' + d, '#ffee66'); arc({ wx: e.wx, y: e.y - 200 }, e); impact(5); }
  if (crit && has('frenzy')) fx.frenzy = 3000;
  if (has('echo_blade')) fx.echoes.push({ e, d: Math.max(1, Math.round(dmg * .35)), t: 150 });
  soulProcs(e, dmg);
}

// ── soul-infused marbles: procs. Damage is a share of the hit that triggered it, so it grows with weapon & attributes ──
const SOUL_CAP = 5;                                   // stacking the same soul tops out at 5 power (e.g. one Radiant + one Clear)
const sfx = () => { const o = {};
  for (const [k, v] of Object.entries(ks().soulFx || {})) { const s = soul(k);
    if (s && s.parents) { const [a, b] = s.parents; if (a === b) o[a] = (o[a] || 0) + v; else { o[a] = (o[a] || 0) + v * .65; o[b] = (o[b] || 0) + v * .65; } }   // creature souls combine their two parents
    else o[k] = (o[k] || 0) + v; }
  for (const k in o) o[k] = Math.min(SOUL_CAP, o[k]); return o; };
const ecMul = () => 1 + (ks().ec || 0) / 100;                     // elemental effect chance
const roll = (p, base, per) => p && random() * 100 < (base + per * p) * ecMul();
const near = (e, r, n) => targets().filter(x => x !== e && !x.dead && !x.hidden && Math.hypot(x.wx - e.wx, x.y - e.y) < r).sort((a, b) => Math.hypot(a.wx - e.wx, a.y - e.y) - Math.hypot(b.wx - e.wx, b.y - e.y)).slice(0, n);
const procHit = (x, d, col, label) => { if (x.dead) return;
  const f = formOf();                                    // the class flavours marble procs too (soulforms.js)
  if (f === 'heavy') { d *= 1.15; if (!x.isBoss) x.vx += (Math.sign(x.wx - fighter().x) || 1) * 2.5; particle(x.wx, x.y + 12, form('heavy').dark, 5, 3); }
  else if (f === 'swift') { d *= .8; shards(x.wx, x.y, d * .4, 1, x); }
  else if (f === 'spectral') { d *= .85; const wx = x.wx, y = x.y, e2 = d * .3; scheduleEchoRing(wx,y,e2,40); }
  d = Math.max(1, Math.round(d)); x.lastWeapon = weaponType(); hitEnemy(x,d);
  text(x.wx, x.y - 36, (label ? label + ' ' : '') + '-' + d, f ? form(f).col : col); x.hitFlash = Math.max(x.hitFlash || 0, 90); };
function guardianProc(e,dmg,s){
 if(e.dead||e.hidden||fighter().dead||dmg<=0||(fx.guardianCooldown||0)>0)return;
 const ids=Object.keys(GUARDIAN_SOULS).filter(id=>s[guardianMarbleId(id)]>0);
 if(!ids.length)return;
 const id=ids[Math.min(ids.length-1,Math.floor(random()*ids.length))],g=GUARDIAN_SOULS[id];
 const luk=(Number(attributes()?.luk)||5)+(Number(ks().attr?.luk)||0);
 if(random()>=guardianActivationChance(ks().guardianRates?.[guardianMarbleId(id)],luk))return;
 fx.guardianCooldown=5000;
 const victims=[e,...near(e,130,3)],hit=(o,scale)=>{if(targets().includes(o)&&!o.hidden&&!fighter().dead)procHit(o,dmg*scale,g.col,g.name);};
 if(id==='archivist'){for(const o of victims)hit(o,.45);later(360,()=>{for(const o of victims)hit(o,.55);});}
 else if(id==='mirrorknight'){hit(e,.5);later(240,()=>hit(e,.5));fighter().iframes=Math.max(fighter().iframes||0,500);}
 else if(id==='sovereign'){for(const o of victims){if(!o.isBoss)o.vx+=(Math.sign(e.wx-o.wx)||0)*5;hit(o,.4);}later(300,()=>{for(const o of victims)hit(o,.6);});}
 else if(id==='clockwork'){let from={wx:e.wx, y:e.y-120};for(const o of [e,...near(e,220,3)]){arc(from,o);hit(o,.9);from=o;}}
 else if(id==='frostwraith'){for(const o of victims){hit(o,.4);if(!o.isBoss&&!o.dead&&!(o.iceCD>now())){o.frozen=Math.max(o.frozen||0,1500);o.iceCD=now()+3000;}}later(350,()=>{for(const o of victims)hit(o,.6);});}
 particle(e.wx,e.y,g.col,14,4);
}
function soulProcs(e, dmg) {
  const s = sfx();
  guardianProc(e,dmg,s);
  if (roll(s.bat, 4, 2)) { for (const x of [e, ...near(e, 120, 2)]) { procHit(x, dmg * (.25 + .1 * s.bat), '#b88aff', '🦇'); particle(x.wx, x.y - 6, '#4a1460', 6, 4); } }
  if (roll(s.bone, 5, 2) && !e.dead) { procHit(e, dmg * (.5 + .15 * s.bone), '#e8d8b0', '🦴'); particle(e.wx, e.y + 12, '#e8e4d8', 10, 6); e.stun = Math.max(e.stun || 0, 300); }
  if (roll(s.shadow, 5, 2) && !e.dead) fx.echoes.push({ e, d: Math.max(1, Math.round(dmg * (.4 + .15 * s.shadow))), t: 120 });
  if (roll(s.lightning, 5, 2)) { let from = e; for (const x of near(e, 170, 1 + s.lightning)) { procHit(x, dmg * (.3 + .1 * s.lightning), '#ffee66', '⚡'); arc(from, x); from = x; } }
  if (s.ice && !e.dead && !e.isBoss && !(e.iceCD > now()) && roll(s.ice, 3, 2)) { e.frozen = Math.max(e.frozen || 0, 800 + 100 * s.ice); e.iceCD = now() + 3000; text(e.wx, e.y - 52, 'FROZEN', '#9fe0ff'); }   // a foe can't be re-frozen for 3 s
  if (roll(s.skull, 4, 2)) { const t = near(e, 300, 1)[0] || e; procHit(t, dmg * (.45 + .15 * s.skull), '#bbffbb', '💀'); particle(t.wx, t.y, '#88ff99', 8, 4); }
  if (roll(s.drain, 3, 1)) { const h = Math.round(fighter().maxHp * (2 + s.drain) / 100); heal(h); text(fighter().x, fighter().y - 48, '+' + h + ' HP', '#55ff99'); }
  if (roll(s.fire, 5, 2) && !e.dead) { particle(e.wx, e.y, '#ff6600', 14, 6); for (const x of [e, ...near(e, 80, 4)]) procHit(x, dmg * (.35 + .12 * s.fire), '#ffaa44', '🔥'); }
  if (roll(s.venom, 5, 2)) for (const x of [e, ...near(e, 110, 1 + s.venom)]) { setStatus(x,'poison',{ t: 3000, n: 3, d: Math.max(2, Math.round(dmg * (.08 + .03 * s.venom))), k: 0 }); particle(x.wx, x.y, '#7acc2a', 4, 2); }
  if (roll(s.thorn, 4, 2) && !e.dead && !e.isBoss) { e.stun = Math.max(e.stun || 0, 700 + 120 * s.thorn); procHit(e, dmg * (.25 + .08 * s.thorn), '#9aff7a', '🌿'); particle(e.wx, e.y + e.h / 2, '#3a6a1a', 8, 4); }
  if (roll(s.gear, 5, 2)) { const t = near(e, 220, 1)[0]; if (t) { procHit(t, dmg * (.4 + .12 * s.gear), '#ffd27a', '⚙️'); particle(t.wx, t.y, '#d8a040', 6, 4); } }
  if (roll(s.holy, 4, 2) && !e.dead) { const und = UNDEAD.has(e.type.label) || /Wraith|Ghoul|Husk|Wisp|Walker|Bones/.test(e.type.label || ''); procHit(e, dmg * (.45 + .12 * s.holy) * (und ? 1.6 : 1), '#fff0b0', '✨'); particle(e.wx, e.y - 30, '#ffe08a', 10, 5); }
  if (roll(s.void, 4, 2)) { for (const x of [e, ...near(e, 100, 4)]) { if (!x.isBoss) x.vx += Math.sign(e.wx - x.wx) * 4; procHit(x, dmg * (.25 + .08 * s.void), '#d0a0ff'); } particle(e.wx, e.y, '#8a2aff', 12, 5); }
}
// Ghost marble: chance to phase through a hit entirely
function soulPhase() { const g = sfx().ghost; if (roll(g, 4, 2)) { text(fighter().x, fighter().y - 46, 'PHASED', '#cfe4ff'); particle(fighter().x, fighter().y, '#aaccff', 8, 3); return true; } return false; }
function soulOnKill(e) {
  const b = sfx().blood; if (!b || !e) return;
  for (const x of near(e, 160, 2 + b)) { procHit(x, Math.max(6, Math.round(e.maxHp * .12 * bloodMult())), '#ff3355', '🩸'); particle(x.wx, x.y, '#cc0033', 6, 4); }
  particle(e.wx, e.y, '#cc0033', 12, 5);
}
function onKill(e) {
  classOnKill(e); soulOnKill(e); onMasteryKill(e);
  if (has('soul_feast')) heal(Math.round(fighter().maxHp * .04));
  if (has('devourers_hunger')) { fx.hunger.n = Math.min(5, fx.hunger.t > 0 ? fx.hunger.n + 1 : 1); fx.hunger.t = 6000; }
}
function onDodge() {
  onClassDodge(); onMasteryDodge();
  if(has('phantom_veil')&&fx.veil<=0){fx.veil=8000;fighter().iframes=Math.max(fighter().iframes||0,700);}
  if(has('astral_recovery')&&fx.recovery<=0){fx.recovery=6000;reduceSkillCooldowns(.8);}
  if (has('shadow_strike')) fx.shadow = 1500;
  if (has('frost_step')) for (const e of targets()) if (!e.dead && !e.isBoss && Math.abs(e.wx - fighter().x) < 100 && Math.abs(e.y - fighter().y) < 70) { e.frozen = 1200; particle(e.wx, e.y, '#cfefff', 8, 3); }
}
// incoming damage: Guardian halves one hit every 8 s
function guardHit(d) { if(has('immortal_resolve')&&fx.resolve<=0&&d>0&&fighter().hp-d<fighter().maxHp*.25){fx.resolve=45000;d=Math.max(1,Math.round(d*.35));text(fighter().x,fighter().y-56,'RESOLVE','#ff7694');} if (has('guardian') && fx.guard <= 0) { fx.guard = 8000; text(fighter().x, fighter().y - 56, 'GUARDED', '#c8d8e8'); return Math.max(1, Math.round(d / 2)); } return d; }
const dashCDMult = () => (has('fleet_foot') ? .65 : 1) * dashPctMult();

function bloodWave(src, dmg) {
  const r = 120, d = Math.round(dmg * 1.2 * bloodMult());
  for (const e of targets()) if (!e.dead && !e.hidden && Math.abs(e.wx - fighter().x) < r && Math.abs(e.y - fighter().y) < 80) { hitEnemy(e,d); text(e.wx, e.y - 40, '-' + d, '#ff2a4a'); }
  particle(fighter().x, fighter().y, '#cc1a2a', 26, 7); text(fighter().x, fighter().y - 64, 'BLOOD HARVEST', '#ff4a5a'); impact(6);
}

function tickGearEffects(dt){
  for (const k of ['shadow', 'frenzy', 'guard','resonance','resolve','veil','recovery','guardianCooldown']) if (fx[k] > 0) fx[k] -= dt;
  if (fx.hunger.t > 0) fx.hunger.t -= dt;
  for (let i = fx.echoes.length - 1; i >= 0; i--) { const x = fx.echoes[i]; if ((x.t -= dt) <= 0) { if (!x.e.dead) { hitEnemy(x.e,x.d); text(x.e.wx - 8, x.e.y - 24, '-' + x.d, '#bfe6ff'); particle(x.e.wx, x.e.y, '#bfe6ff', 4, 3); } fx.echoes.splice(i, 1); } }
}
function tickRecovery(dt){
  if (has('second_wind') && !fighter().dead && fighter().hp < fighter().maxHp * .3 && (fx.regenT += dt) >= 1000) { fx.regenT = 0; heal(Math.max(1, Math.round(fighter().maxHp * .02))); }
}
return {effects:fx,gearDamageMult,gearCrit,gearAttackSpeed,onWeaponHit,soulPhase,onKill,onDodge,guardHit,dashCDMult,tickGearEffects,tickRecovery};
}
