// Original ranged mastery actions, used by browser and server.
import {AMMO_KIND} from './rangedMoves.js';
import {formFoesNear} from './offensiveEffectRules.js';
export function createRangedMasteryActions({player,moves,targets,ammo,fireShots,pushShot,later,rallySummons,random=Math.random,isCurrent=()=>true,roundsPerShot=()=>1}){
 const finisherDmg=()=>{const c=moves().combo;return c[c.length-1].dmg;};
 const foesNear=(r,n)=>formFoesNear(targets(),player.x,player.y,r,n);
// ranged helpers
const shotDef = (sh, mult, o = {}) => ({ id: 'tech', dur: 300, a0: 0, a1: 20, dmg: Math.round(finisherDmg() * mult), aim: o.aim ?? (player.atk ? player.atk.def.aim : 0) ?? 0, blade: moves().combo[0].blade, shot: sh, free: true, ...o });
const kindOf = t => AMMO_KIND[t];
function aimed(e, sh, dmgv, extra = {}) {
  const sx = player.x + player.dir * 14, sy = player.y - 10, dx = e.wx - sx, dy = e.y - sy, d = Math.hypot(dx, dy) || 1, sp = sh.spd || 20;
  pushShot(sx, sy, dx / d * sp, dy / d * sp, sh, dmgv, extra);
}
function rain(n, width, sh, dmgv, extra = {}) {
  const cx = player.x + player.dir * 180;
  for (let i = 0; i < n; i++) later(i * 70, () => { const x = cx + (random() - .5) * width; pushShot(x, player.y - 320, (random() - .5) * 1.5, sh.spd || 12, { ...sh, grav: .2, accel: 0 }, dmgv, extra); });
}

const TECH = {
  bow() { fireShots(player, shotDef({ ...kindOf('arrow'), pierce: 99, spd: 18, r: 6 }, 3)); },
  crossbow() { fireShots(player, shotDef({ ...kindOf('bolt'), n: 3, spread: .14 }, 1)); },
  glock() { fireShots(player, shotDef(kindOf('bullet'), 1.2, { crit: true })); later(90, () => fireShots(player, shotDef(kindOf('bullet'), 1.2, { crit: true }))); },
  revolver() { const n = Math.max(1, Math.ceil(ammo.left / roundsPerShot())); for (let i = 0; i < n; i++) later(i * 75, () => fireShots(player, shotDef({ ...kindOf('bullet'), jitter: .06, spd: 25 }, 1, { free: false }))); },
  machinegun() {},
  rifle() { fireShots(player, shotDef({ ...kindOf('bullet'), spd: 30, pierce: 5 }, 3)); },
  bazooka() { fireShots(player, shotDef({ ...kindOf('rocket'), cluster: true }, 1.1)); },
  staff() { rallySummons(player); },
  wand() { fireShots(player, shotDef({ ...kindOf('spark'), n: 6, spread: .22, homing: .14 }, .9)); },
};
const ULT = {
  bow() { rain(12, 360, { ...kindOf('arrow'), spd: 12 }, finisherDmg() * 1.6); },
  crossbow() { fireShots(player, shotDef({ ...kindOf('bolt'), pierce: 99, r: 9, aoe: 90, spd: 19 }, 4)); },
  glock() { for (let i = 0; i < 12; i++) later(i * 50, () => { const a = i / 12 * Math.PI * 2; pushShot(player.x, player.y - 10, Math.cos(a) * 20, Math.sin(a) * 20, kindOf('bullet'), finisherDmg() * 1.5, { crit: true }); }); },
  revolver() { const ts = foesNear(600, 6); for (let i = 0; i < 6; i++) later(i * 120, () => { const e = ts[i % Math.max(1, ts.length)]; if (e && isCurrent(e) && !e.dead) aimed(e, { ...kindOf('bullet'), spd: 28 }, finisherDmg() * 2, { crit: true, spectral: true }); }); },
  machinegun() {},
  rifle() { const ts = foesNear(640, 5); ts.forEach((e, i) => later(i * 150, () => { if (isCurrent(e) && !e.dead) aimed(e, { ...kindOf('bullet'), spd: 30, pierce: 5 }, finisherDmg() * 3, {}); })); },
  bazooka() { rain(5, 300, { ...kindOf('rocket'), spd: 10 }, finisherDmg() * 1.5); },
  staff() { rallySummons(player,true); },
  wand() { for (let i = 0; i < 30; i++) later(i * 66, () => fireShots(player, shotDef({ ...kindOf('spark'), homing: .14 }, .8, { aim: player.atk && player.atk.def.shot ? player.atk.def.aim : 0 }))); },
};


 function run(kind,type){if(type!==moves().type||!Object.hasOwn(TECH,type))throw Error('invalid ranged mastery action');(kind==='technique'?TECH:ULT)[type]();}
 return {technique:t=>run('technique',t),ultimate:t=>run('ultimate',t)};
}
