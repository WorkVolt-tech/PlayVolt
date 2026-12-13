import {MELEE_MASTERY_TYPES,createMeleeMasteryActions} from './meleeMasteryActions.js';
import {createMasteryWave,advanceMasteryWave} from './offensiveEffectRules.js';
// Weapon mastery — an independent progression for each of the 17 weapon categories. Kills made with a weapon
import {createMomentum} from './momentum.js';
import {MASTERY,unlocks,levelOfXP,applyMasteryLevel,createMasteryState,createMasteryRules,TECH_HOLD,ULT_HOLD} from './masteryRules.js';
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


export {MAX_MASTERY,mxpFor,TIERS,MASTERY,unlocks} from './masteryRules.js';

// ── progress (world.prog.mastery: { type: xp total }) ──
let prog = null;
export function bindMastery(p) { prog = p; if (!prog.mastery) prog.mastery = {}; }
export function levelOf(type,xp=(prog&&prog.mastery[type])||0){return levelOfXP(xp);}
const lvl = type => levelOf(type).L;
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
export function applyMastery(kit){return !prog?kit:applyMasteryLevel(kit,lvl(kit.gear.weapon.type));}

// ── hold-to-charge techniques ─────────────────────
const fx = createMasteryState();
export const masteryFx = fx;
export const momentum=createMomentum();
const type = () => S.ATK && S.ATK.type;
const finisherDmg = () => { const c = S.ATK.combo; return c[c.length - 1].dmg; };
const foesNear = (r, n = 99) => game.enemies.filter(e => !e.dead && !e.hidden && Math.hypot(e.wx - player.x, e.y - player.y) < r).sort((a, b) => Math.hypot(a.wx - player.x, a.y - player.y) - Math.hypot(b.wx - player.x, b.y - player.y)).slice(0, n);

// called every frame from the player update with whether Attack is held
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
function wave(dir,dist,dmgv,col,h=18){
 const w=createMasteryWave(player,dir,dist,dmgv);
 addFx({update(dt){return advanceMasteryWave(w,dt,game.enemies,(e,d)=>hurt(e,d,col));},
 draw(){const x=worldToScreen(w.x0+dir*w.t*.55),y=w.y;ctx.save();ctx.fillStyle=col;ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(x-10,y+10);ctx.lineTo(x,y-h-Math.random()*6);ctx.lineTo(x+10,y+10);ctx.fill();ctx.restore();}});
}
function hurt(e, d, col) { if (e.dead) return; d = Math.max(1, Math.round(d)); e.lastWeapon = type(); e.hit(d); floatTxt(e.wx, e.y - 34, '-' + d, col); e.hitFlash = Math.max(e.hitFlash || 0, 90); }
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

const meleeActions=createMeleeMasteryActions({player,moves:()=>S.ATK,targets:()=>game.enemies,platforms:()=>platforms,wave,hitEnemy:(e,d)=>e.hit(d),
 schedule:(ms,event)=>game.later(ms,()=>meleeActions.execute(event)),targetRef:e=>e,resolveTarget:e=>e,
 bolt:(x,y,vx,vy,d)=>pushShot(x,y,vx,vy,{...kindOf('bolt'),grav:.3,r:7},d,{}),
 ghost:g=>player.ghosts.push(g),addPart,impact:n=>{shake.t=Math.max(shake.t,n);},flash,text:floatTxt});
// ── specials (level 20) and other hooks ──
// All stateful mastery calculations are shared; existing technique effects remain in this adapter.
export const {recordMachineRound,chargeUpdate,onMasteryDodge,masteryCrit,backstabBonus,stunBonus,reachBonus,unstoppable,onMasteryHit,onMasteryKill,shotMarks,fireRateBonus,cancelCharge,resetMasteryFx}=createMasteryRules({
  fx,momentum,type,lvl,fighter:()=>player,magazine:()=>ammo,announce,
  message:(msg,col)=>floatTxt(player.x,player.y-60,msg,col),
  technique:t=>MELEE_MASTERY_TYPES.includes(t)?meleeActions.technique(t):TECH[t](),ultimate:t=>MELEE_MASTERY_TYPES.includes(t)?meleeActions.ultimate(t):ULT[t](),wave,bloodMult:()=>bloodMult(),updateHP:()=>S.updateHP?.()
});
