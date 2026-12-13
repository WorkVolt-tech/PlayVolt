import {createVoidlordActives} from './voidlordActiveRules.js';
import {platforms} from '../world/level.js';
import {createBloodsovereignActives} from './bloodsovereignActiveRules.js';
import {createSoulreaverActives} from './soulreaverActiveRules.js';
// The nine actives of the ascended classes (Soulreaver, Bloodsovereign, Voidlord) — see CLASSES in classes.js.
import { classFx, nodeRank, skillDmg, skillHit } from './classes.js';
import { addFx, drawBat } from './skills.js';
import { art } from './weaponarts.js';
import { S, ctx, shake, WORLD_W } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { updateSouls } from '../ui/hud.js';

// Same rules as every class skill: damage from skillDmg (attributes, ranks, gear), hits through skillHit (crits,
// armor, life steal, Killshot…); Soul Reap and Crimson Tide are also performed with your weapon's art.


const heal = n => { if (n <= 0 || player.dead) return 0; const before = player.hp; player.hp = Math.min(player.maxHp, player.hp + n); if (S.updateHP) S.updateHP(); return n - (player.hp - before); };   // returns overheal
function ring(x, y, col, R, ms = 380, flat = .35) {
  addFx({ t: 0, update(dt) { this.t += dt; return this.t < ms; },
    draw() { const k = this.t / ms, sx = worldToScreen(x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(sx, y, 8 + k * R, (8 + k * R) * flat, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
}
const asc = { thralls: null, eternal: null };
export function resetAscended() { asc.thralls = null; asc.eternal = null; }

function soulreaverActives(){return createSoulreaverActives({player,asc,treeRank:nodeRank,skillDmg,skillHit,art,later:(ms,fn)=>game.later(ms,fn),addFx,targets:()=>game.enemies,heal,grantSoul:()=>{player.souls=(player.souls||0)+1;updateSouls();},ctx,worldToScreen,glow,impact:n=>{shake.t=Math.max(shake.t,n);},flash,addPart,floatTxt});}
function bloodsovereignActives(){return createBloodsovereignActives({player,fx:classFx,asc,treeRank:nodeRank,skillDmg,skillHit,art,addFx,targets:()=>game.enemies,heal,ctx,worldToScreen,addPart,floatTxt});}
function voidlordActives(){return createVoidlordActives({player,treeRank:nodeRank,skillDmg,skillHit,targets:()=>game.enemies,addFx,heal,platforms:()=>platforms,width:()=>WORLD_W,ctx,worldToScreen,glow,ring,impact:n=>{shake.t=Math.max(shake.t,n);},flash,addPart,floatTxt,updateMP:()=>S.updateMP?.()});}
export const ASC_CAST = {
  reap(r,k){return soulreaverActives().handlers.reap(r,k);},
  eternal(r,k){return soulreaverActives().handlers.eternal(r,k);},
  storm(r,k){return soulreaverActives().handlers.storm(r,k);},

  crimson(r,k){return bloodsovereignActives().handlers.crimson(r,k);},
  transfuse(r,k){return bloodsovereignActives().handlers.transfuse(r,k);},
  thralls(r,k){return bloodsovereignActives().handlers.thralls(r,k);},

  singularity(r,k){return voidlordActives().singularity(r,k);},
  timestop(r,k){return voidlordActives().timestop(r,k);},
  beam(r,k){return voidlordActives().beam(r,k);},
};

export function updateAscended(dt) {
  soulreaverActives().tick(dt);
  bloodsovereignActives().tick(dt);
}
export function drawAscended() {
  const eg = asc.eternal;
  if (eg) { const sx = worldToScreen(player.x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + Math.sin(eg.t * .02) * .2; ctx.strokeStyle = '#e8d0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, player.y, 34, 40, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(sx, player.y, '#e8d0ff', 40, .2); }
  const th = asc.thralls;
  if (th) for (let i = 0; i < th.n; i++) { const x = player.x + Math.cos(th.ang + i * 6.28 / th.n) * 40, y = player.y - 20 + Math.sin(th.ang * 1.3 + i) * 12; drawBat(worldToScreen(x), y, th.ang * 8 + i, 1, Math.cos(th.ang + i) > 0 ? -1 : 1); glow(worldToScreen(x), y, '#ff2a3a', 7, .4); }
}
