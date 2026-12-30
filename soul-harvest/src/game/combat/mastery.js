import {drawMasteryCharge} from './masteryChargeVisuals.js';
import {createRangedMasteryActions} from './rangedMasteryActions.js';
import {MELEE_MASTERY_TYPES,createMeleeMasteryActions} from './meleeMasteryActions.js';
import {createMasteryWave,advanceMasteryWave} from './offensiveEffectRules.js';
// Weapon mastery — an independent progression for each of the 17 weapon categories. Kills made with a weapon
import {createMomentum} from './momentum.js';
import {twinStats} from './twinPistols.js';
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
export function drawCharge(){drawMasteryCharge(player,type(),lvl(type()),fx,momentum,{ctx,worldToScreen});}
// ── melee helpers: a custom move on the knight, using the normal blade sweep ──
function wave(dir,dist,dmgv,col,h=18){
 const w=createMasteryWave(player,dir,dist,dmgv);
 addFx({partyMasteryWave:()=>({x:w.x0+dir*w.t*.55,y:w.y,dir,col,height:h}),update(dt){return advanceMasteryWave(w,dt,game.enemies,(e,d)=>hurt(e,d,col));},
 draw(){const x=worldToScreen(w.x0+dir*w.t*.55),y=w.y;ctx.save();ctx.fillStyle=col;ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(x-10,y+10);ctx.lineTo(x,y-h-Math.random()*6);ctx.lineTo(x+10,y+10);ctx.fill();ctx.restore();}});
}
function hurt(e, d, col) { if (e.dead) return; d = Math.max(1, Math.round(d)); e.lastWeapon = type(); e.hit(d); floatTxt(e.wx, e.y - 34, '-' + d, col); e.hitFlash = Math.max(e.hitFlash || 0, 90); }
let rangedActions;
function rangedMastery(){return rangedActions??=createRangedMasteryActions({player,roundsPerShot:()=>twinStats(S.ATK.type,S.kit?.stats)?2:1,moves:()=>S.ATK,targets:()=>game.enemies,ammo,fireShots,pushShot,later:(ms,fn)=>game.later(ms,fn),rallySummons});}
let meleeActions;
function meleeMastery(){return meleeActions??=createMeleeMasteryActions({player,moves:()=>S.ATK,targets:()=>game.enemies,platforms:()=>platforms,wave,hitEnemy:(e,d)=>e.hit(d),
 schedule:(ms,event)=>game.later(ms,()=>meleeMastery().execute(event)),targetRef:e=>e,resolveTarget:e=>e,
 bolt:(x,y,vx,vy,d)=>pushShot(x,y,vx,vy,{...AMMO_KIND.bolt,grav:.3,r:7},d,{}),
 ghost:g=>player.ghosts.push(g),addPart,impact:n=>{shake.t=Math.max(shake.t,n);},flash,text:floatTxt});}
// ── specials (level 20) and other hooks ──
// All stateful mastery calculations are shared; existing technique effects remain in this adapter.
export const {recordMachineRound,chargeUpdate,onMasteryDodge,masteryCrit,backstabBonus,stunBonus,reachBonus,unstoppable,onMasteryHit,onMasteryKill,shotMarks,fireRateBonus,cancelCharge,resetMasteryFx}=createMasteryRules({
  fx,momentum,type,lvl,fighter:()=>player,magazine:()=>ammo,announce,
  message:(msg,col)=>floatTxt(player.x,player.y-60,msg,col),
  technique:t=>MELEE_MASTERY_TYPES.includes(t)?meleeMastery().technique(t):rangedMastery().technique(t),ultimate:t=>MELEE_MASTERY_TYPES.includes(t)?meleeMastery().ultimate(t):rangedMastery().ultimate(t),wave,bloodMult:()=>bloodMult(),updateHP:()=>S.updateHP?.()
});
