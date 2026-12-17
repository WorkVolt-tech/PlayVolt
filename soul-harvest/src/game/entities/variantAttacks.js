import {signatureAI} from '../combat/enemyAIRules.js';
// Signature attacks: every regional creature keeps its base creature's moves (so they stay readable) and adds one
import { ctx, enemyShots } from '../core/state.js';
import { addPart, worldToScreen } from '../core/util.js';
import { publishEnemyShot, glow } from './enemy.js';
import { player } from './player.js';
import { game } from '../game.js';

import {createRegionalAttacks} from '../combat/regionalEnemyAttacks.js';
const D = {
  spike: col => (o, sx) => { const k = Math.min(1, (18 - o.life) / 5 + .2); ctx.save(); ctx.fillStyle = col; for (const d of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(sx + d - 4, o.y + 12); ctx.lineTo(sx + d, o.y + 12 - (d ? 20 : 28) * k); ctx.lineTo(sx + d + 4, o.y + 12); ctx.fill(); } ctx.restore(); },
  needle: col => (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(Math.atan2(o.vy, o.vx)); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -2); ctx.lineTo(-6, 2); ctx.fill(); ctx.restore(); },
  saw: col => (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(o.rot || 0); ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? o.r : o.r * 1.35; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.fillStyle = '#3a2a10'; ctx.beginPath(); ctx.arc(0, 0, o.r * .35, 0, Math.PI * 2); ctx.fill(); ctx.restore(); },
  cloud: col => (o, sx) => { ctx.save(); ctx.globalAlpha = Math.min(.55, o.life / 60); ctx.fillStyle = col; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx + (i - 1) * o.r * .6, o.y + Math.sin(o.life * .1 + i) * 2, o.r * .7, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); },
  bubble: col => (o, sx) => { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = .25; ctx.fillStyle = col; ctx.fill(); ctx.restore(); },
  feather: col => (o, sx) => { ctx.save(); ctx.translate(sx, o.y); ctx.rotate(Math.atan2(o.vy, o.vx)); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 8, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); glow(sx, o.y, col, 6, .35); },
  pool: col => (o, sx) => { ctx.save(); ctx.globalAlpha = Math.min(.6, o.life / 30); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(sx, o.y + o.r * .6, o.r * 1.4, o.r * .45, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); },
  pillar: col => (o, sx) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, o.life / 8); ctx.fillStyle = col; ctx.fillRect(sx - o.r * .6, o.y - 120, o.r * 1.2, 120 + o.r); ctx.restore(); glow(sx, o.y, col, o.r * 1.4, .6); },
  rift: col => (o, sx) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, o.y, o.r * (1.2 - o.life / 30), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(sx, o.y, col, o.r, .6); },
  wave: col => (o, sx) => { const s = Math.sign(o.vx) || 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(sx - s * 10, o.y, 18, s > 0 ? -1 : Math.PI - 1, s > 0 ? 1 : Math.PI + 1); ctx.stroke(); ctx.restore(); },
};
export function regionalShotRenderer(visual){return visual&&typeof visual==='object'&&Object.hasOwn(D,visual.kind)&&typeof visual.col==='string'?D[visual.kind](visual.col.slice(0,40)):null;}
const markFx = col => (e, sx) => { if (e.state !== 'windup' || !e.marks) return; ctx.save(); ctx.globalAlpha = .4 + .5 * e.prog; ctx.strokeStyle = col; ctx.lineWidth = 2;
  for (const m of e.marks) { ctx.beginPath(); ctx.ellipse(worldToScreen(m.x), m.y, 14 + 8 * (1 - e.prog), 4, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); };
const aimLineFx = col => (e, sx) => { if (e.state !== 'windup' || !e.marks) return; const m = e.marks[0]; ctx.save(); ctx.globalAlpha = .2 + .5 * e.prog; ctx.strokeStyle = col; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(sx, e.y); ctx.lineTo(worldToScreen(m.x), m.y); ctx.stroke(); ctx.restore(); };

const regional=createRegionalAttacks({
 target:()=>player,addPart,
 emit:(e,o)=>{
  if(o.visual)o.draw=D[o.visual.kind](o.visual.col);
  if(o.landEffect)o.onLand=s=>regional.land(e,s);
  enemyShots.push(o);publishEnemyShot(e,o);
 },
 schedule:(ms,e,event)=>game.later(ms,()=>regional.execute(e,event))
});
const SIG=regional.signatures;
for(const {atk} of Object.values(SIG))if(atk.telegraph){
 const {kind,col}=atk.telegraph;atk.drawFx=(kind==='markFx'?markFx:aimLineFx)(col);
}
export const SIGNATURE_NAMES = { bramble_husk: 'Root Snare', crypt_ghoul: 'Pounce', rot_walker: 'Bile Lob', tinker_bones: 'Saw Toss', frost_skeleton: 'Ice Shards', void_husk: 'Void Grasp', briar_bat: 'Thorn Volley', plague_bat: 'Plague Cloud', brass_bat: 'Rivet Ring', frost_bat: 'Icicle Drop', void_bat: 'Blink Bite', forest_wisp: 'Spore Orbs', bog_wisp: 'Bubble Burst', spark_wisp: 'Spark Arc', rime_wraith: 'Ice Ring', seraph_wisp: 'Feather Fan', void_wraith: 'Dark Stream', brass_sentinel: 'Cog Launcher', frostbound_knight: 'Glacier Spikes', radiant_sentinel: 'Sun Pillars', abyssal_knight: 'Void Wave', bog_witch: 'Mire Snare', abyss_caller: 'Eye Beam', tesla_drone: 'Tesla Burst', frost_gargoyle: 'Hail', marble_gargoyle: 'Judgement' };

// add the signature to each variant: when it's ready to attack and the condition fits, it sometimes uses it
export function applySignatures(ET) {
  for (const [id, sig] of Object.entries(SIG)) {
    const t = ET[id]; if (!t) continue;
    const base = t.ai;
    sig.atk.sig = id; t.signature = sig.atk;
    t.ai = (e,dt) => signatureAI(e,dt,sig,base,()=>e.toPlayer());
  }
}
