import {drawLegendaryVisual} from './legendaryVisuals.js';
import {emitPartyFx} from '../partyFx.js';
import {BASE_ACTIVE_IDS,FUSION_READY_IDS,createBaseSoulEffects} from './baseSoulRules.js';
import {aimSoulMissile,launchSoulMissile,soulEnemyAt} from './soulMissileRules.js';
import {createLegendaryEffect} from './legendaryActiveRules.js';
import {THORN_TIMING,createThornCast,stepThornCast} from './thornRules.js';
import {BLOOD_TIMING,createBloodCast,stepBloodCast} from './bloodRules.js';
import {createAshCast,stepAshCast,refreshAshBurn} from './ashRules.js';
import {enemyContact,wallContact} from '../loot/soulCombatChecks.js';
import {VOID_TIMING,createVoidCast,stepVoidCast} from './voidRules.js';
import {SUN_TIMING,createSunCast,stepSunCast} from './sunRules.js';
import {RIME_TIMING,createRimeCast,stepRimeCast} from './rimeRules.js';
import {STORM_TIMING,createStormCast,stepStormCast} from './stormRules.js';
import {ROT_TIMING,createRotCast,stepRotCast} from './rotRules.js';
import {surfaceAt,groundAt,pushOutSolids,platforms} from '../world/level.js';
import {GRAVE_TIMING,graveTargets,createGraveCast,stepGraveCast} from './graveRules.js';
// Skill effects: what each skill does when cast, how its visuals move, and when its damage lands.
import { bloodMult } from './attrs.js';
import { formMissiles } from './soulforms.js';
import { SOULS } from './souls.js';
import { GROUND, S, VH, VW, WORLD_W, cam, ctx, fxs, soulInv } from '../core/state.js';
import { addPart, flash, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';
import { updateHP } from '../ui/hud.js';

// targeting helpers
export const onScreen = e => !e.dead && Math.abs(e.wx - (cam.x + VW / 2)) < VW / 2 + 10 && Math.abs(e.y - (cam.y + VH / 2)) < VH / 2 + 10;
export const visible = g => g.enemies.filter(onScreen);
export const nearest = (g, px, py, n) => visible(g).sort((a, b) => Math.hypot(a.wx - px, a.y - py) - Math.hypot(b.wx - px, b.y - py)).slice(0, n);

// ── SKILL EFFECTS ─────────────────────────────────
// Each cast spawns effect objects with update(dt) → still alive? and draw(). Damage is dealt by the effect
// when it actually arrives (a bat bites, a bolt lands, the frost ring reaches a foe), not on the key press.
export const addFx = f => (fxs.push(f), f);
export function zap(e, d, col) { if (e.dead) return; e.hit(d); floatTxt(e.wx, e.y - 28, '-' + d, col); e.hitFlash = Math.max(e.hitFlash, 90); const ls = S.kit && S.kit.stats.spellLs; if (ls && !player.dead) { player.hp = Math.min(player.maxHp, player.hp + Math.round(d * ls / 100)); updateHP(); } }
export const enemyAt=(x,y,r,skip)=>soulEnemyAt(game.enemies,x,y,r,skip);

// Hold Up when casting to throw projectiles at a 40° upward angle (and later, to aim guns).
function aim(vx,vy){return aimSoulMissile(vx,vy,game.aimUp);}
// a flying missile with its own look; hits the first enemy it touches (or several if pierce)
export function missile(o0) {
  const list = formMissiles(o0);                    // the caster's class reshapes soul projectiles (soulforms.js)
  for (const o of list) launch(o);
  return list[0];
}
function launch(o){o.partyMissile=true;const impact=o.impact;if(impact)o.impact=function(m,...args){emitPartyFx('burst',m.wx,m.y,m.txt||m.col,Math.max(10,(m.r||5)*3),320);return impact.call(this,m,...args);};return launchSoulMissile(o,{player,targets:()=>game.enemies,enemyAt,zap,ground:()=>GROUND,worldWidth:()=>WORLD_W,addFx});}
export function burst(x, y, cols, n, spd) { for (let i = 0; i < n; i++) addPart(x, y, cols[i % cols.length], 1, spd); }

// little flapping bat (used by Bat Swarm)
export function drawBat(sx, y, t, s, dir, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(sx, y); ctx.scale(dir * s, s);
  const f = Math.sin(t * .045) * .9;
  ctx.fillStyle = '#2a0838';
  ctx.save(); ctx.rotate(f); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-7, -7, -12, 1); ctx.lineTo(-8, 0); ctx.lineTo(-6, 3); ctx.quadraticCurveTo(-3, 1, 0, 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.rotate(-f); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -7, 12, 1); ctx.lineTo(8, 0); ctx.lineTo(6, 3); ctx.quadraticCurveTo(3, 1, 0, 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#4a1460'; ctx.beginPath(); ctx.ellipse(0, 1, 3, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff3355'; ctx.fillRect(-1.8, -.4, 1.2, 1.2); ctx.fillRect(.6, -.4, 1.2, 1.2);
  ctx.restore();
}
// jagged lightning between two points, re-cut every couple of frames so it crackles
export function jagged(x0, y0, x1, y1, segs, amp) {
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let i = 1; i < segs; i++) { const t = i / segs, o = (Math.random() - .5) * amp * 2 * Math.sin(t * Math.PI); pts.push([x0 + dx * t + nx * o, y0 + dy * t + ny * o]); }
  pts.push([x1, y1]); return pts;
}
export function strokePts(pts, col, w, a) { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }

export const SKILL_FX=Object.fromEntries([...BASE_ACTIVE_IDS,...FUSION_READY_IDS].map(id=>[id,(g,k)=>createBaseSoulEffects({player,visible,nearest,addFx,missile,aim,burst,zap,knock,updateHP,addPart,flash,floatTxt,drawBat,worldToScreen,jagged,strokePts,glow,ctx,game,GROUND,WORLD_W,bloodMult,platforms:()=>platforms})[id](g,k)]));


// Cumulative creature-soul collection thresholds; rank 1 unlocks the skill.
import {RANK_AT,soulEvolution,SOUL_MAX_RANK,soulSkillBonus,soulPassivePower,soulWeaponMultiplier,rankForCount} from './soulRankRules.js';
export {RANK_AT,soulEvolution,SOUL_MAX_RANK,soulSkillBonus,soulPassivePower,soulWeaponMultiplier,rankForCount} from './soulRankRules.js';
export const rankOf = id => rankForCount(soulInv[id]||0);
export const POTION_MAX = 5;
SOULS.forEach(s => soulInv[s.id] = 0);

// Reconciled legendary Grave: retain story power scaling; use the refined three-pulse mechanic.
SKILL_FX.legendary_soul_grave=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_grave',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_grave',
  draw(){drawLegendaryVisual('legendary_soul_grave',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};
// Reconciled legendary Rot: existing story venom scaling, one refined stationary cloud.
SKILL_FX.legendary_soul_rot=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_rot',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_rot',
  draw(){drawLegendaryVisual('legendary_soul_rot',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

// Reconciled legendary Storm: fixed, independently telegraphed lightning columns.
SKILL_FX.legendary_soul_storm=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_storm',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_storm',
  draw(){drawLegendaryVisual('legendary_soul_storm',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

// Reconciled legendary Rime: a telegraphed frost burst and delayed shatter.
SKILL_FX.legendary_soul_rime=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_rime',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_rime',
  draw(){drawLegendaryVisual('legendary_soul_rime',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

// Reconciled legendary Sun: two beams retain their cast origin and direction.
SKILL_FX.legendary_soul_sun=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_sun',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_sun',
  draw(){drawLegendaryVisual('legendary_soul_sun',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

// Reconciled legendary Void: the refined fixed singularity, with story boss pull immunity.
SKILL_FX.legendary_soul_void=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_void',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_void',
  draw(){drawLegendaryVisual('legendary_soul_void',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

// Cinder Rupture uses the staged five-bolt spread and existing story power coefficient.
SKILL_FX.legendary_soul_ash=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_ash',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_ash',
  draw(){drawLegendaryVisual('legendary_soul_ash',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
 flash('#440000',.35,5);
};

// Sable Flurry retains blood/VIT scaling but replaces radial missiles with four directional strikes.
SKILL_FX.legendary_soul_blood=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_blood',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_blood',
  draw(){drawLegendaryVisual('legendary_soul_blood',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

// Ancient Rootburst follows actual terrain and preserves the story thorn stun/launch hook.
SKILL_FX.legendary_soul_thorn=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_thorn',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,legendaryVisualId:'legendary_soul_thorn',
  draw(){drawLegendaryVisual('legendary_soul_thorn',state,this.finished,player,{ctx,worldToScreen,cam,VH,glow,jagged,strokePts});}
 });
};

for (const s of SOULS) s.use = (g, px, py, dir, k) => s.recipe ? castFusion(s,g,k) : s.legendary ? (SKILL_FX[s.id] ? SKILL_FX[s.id](g,k) : SKILL_FX[s.baseSkill](g,k*1.45)) : SKILL_FX[s.id](g, k);

function castFusion(s,g,k){if(FUSION_READY_IDS.includes(s.id))return SKILL_FX[s.id](g,k);const a=SKILL_FX[s.recipe[0]](g,k*.8);const b=SKILL_FX[s.recipe[1]](g,k*.8);return a!==false||b!==false;}
