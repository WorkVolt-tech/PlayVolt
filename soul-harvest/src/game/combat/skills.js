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
 addFx({...effect,
  draw(){
   ctx.save();
   const sx=worldToScreen(player.x);
   if(!this.finished){ctx.globalAlpha=.24;ctx.strokeStyle='#b5b2df';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(sx,player.y,GRAVE_TIMING.range,GRAVE_TIMING.height,0,0,Math.PI*2);ctx.stroke();}
   for(const c of state.contacts){const age=state.elapsed-c.t;if(age>=300)continue;ctx.globalAlpha=(1-age/300)*.8;ctx.strokeStyle='#dd77dd';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(worldToScreen(c.x),c.y-4);ctx.quadraticCurveTo((worldToScreen(c.x)+sx)/2,player.y-30,sx,player.y-6);ctx.stroke();}
   ctx.restore();
  }
 });
};
// Reconciled legendary Rot: existing story venom scaling, one refined stationary cloud.
SKILL_FX.legendary_soul_rot=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_rot',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   const x=worldToScreen(state.x),y=state.y,r=state.radius;
   const warning=state.elapsed<ROT_TIMING.windup;
   const fade=this.finished===null?1:Math.max(0,1-(state.elapsed-this.finished)/300);
   ctx.save();ctx.globalAlpha=fade*(warning?.35:.25);ctx.fillStyle='#5aaa1a';ctx.strokeStyle='#b4db56';ctx.lineWidth=2;
   ctx.beginPath();ctx.ellipse(x,y-4,r,Math.max(7,r*.13),0,0,Math.PI*2);ctx.fill();ctx.stroke();
   if(!warning){
    for(let i=0;i<7;i++){const a=i*Math.PI*2/7+state.elapsed*.001,px=x+Math.cos(a)*r*.72,py=y-12-Math.abs(Math.sin(a))*28;
     glow(px,py,'#7acc2a',12+r*.14,.35*fade);}
    const age=state.pulseAt===null?Infinity:state.elapsed-state.pulseAt;
    if(age<300){ctx.globalAlpha=fade*(1-age/300)*.7;ctx.strokeStyle='#d8ff88';ctx.beginPath();ctx.ellipse(x,y-5,r*(.6+.4*age/300),10+age/25,0,0,Math.PI*2);ctx.stroke();}
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Storm: fixed, independently telegraphed lightning columns.
SKILL_FX.legendary_soul_storm=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_storm',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const c of state.columns){
    if(state.elapsed>=c.end)continue;
    const x=worldToScreen(c.x),top=cam.y-20,bottom=cam.y+VH+20;
    if(state.elapsed<c.start){
     ctx.globalAlpha=.14+.12*Math.sin(state.elapsed*.025)**2;
     ctx.fillStyle='#6edbff';ctx.fillRect(x-STORM_TIMING.radius,top,STORM_TIMING.radius*2,bottom-top);
     ctx.strokeStyle='#b9eaff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
    }else if(c.spent){
     const fade=Math.max(0,1-(state.elapsed-c.pulseAt)/STORM_TIMING.window);
     const pts=jagged(x,top,x,bottom,14,14);
     strokePts(pts,'#6688ff',12,.28*fade);strokePts(pts,'#6edbff',5,.85*fade);strokePts(pts,'#ffffff',2,fade);
    }
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Rime: a telegraphed frost burst and delayed shatter.
SKILL_FX.legendary_soul_rime=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_rime',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   const x=worldToScreen(state.x),y=state.y;
   ctx.save();
   for(const p of state.phases){
    if(state.elapsed>=p.end)continue;
    const warning=state.elapsed<p.start;
    const age=p.pulseAt===null?0:state.elapsed-p.pulseAt;
    const fade=warning?1:Math.max(0,1-age/RIME_TIMING.window);
    ctx.globalAlpha=warning?.16:.32*fade;ctx.fillStyle='#88ddff';ctx.strokeStyle='#b6e9ff';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(x,y-3,p.radius,Math.max(8,p.radius*.2),0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(!warning&&p.spent){
     ctx.globalAlpha=fade;ctx.fillStyle='#d8f4ff';
     for(let i=0;i<9;i++){
      const xx=x+(i-4)*p.radius/4,h=(p.kind==='frost'?28:42)*(1+.2*Math.sin(i*3));
      const lift=p.kind==='shatter'?age*.12:0;
      ctx.beginPath();ctx.moveTo(xx-4,y-lift);ctx.lineTo(xx+2,y-h-lift);ctx.lineTo(xx+7,y-lift);ctx.closePath();ctx.fill();
     }
    }
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Sun: two beams retain their cast origin and direction.
SKILL_FX.legendary_soul_sun=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_sun',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   const x0=worldToScreen(state.x0),x1=worldToScreen(state.x1);
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const p of state.phases){
    if(state.elapsed>=p.end)continue;
    const warning=state.elapsed<p.start;
    const fade=warning?1:Math.max(0,1-(state.elapsed-p.pulseAt)/SUN_TIMING.window);
    if(!warning&&!p.spent)continue;
    ctx.globalAlpha=warning?.12:.3*fade;ctx.fillStyle='#ffe08a';
    ctx.beginPath();ctx.moveTo(x0,state.y0-p.height);ctx.lineTo(x1,state.y1-p.height);ctx.lineTo(x1,state.y1+p.height);ctx.lineTo(x0,state.y0+p.height);ctx.closePath();ctx.fill();
    ctx.globalAlpha=warning?.55:fade;ctx.strokeStyle=warning?'#ffe0a0':'#fff0b0';ctx.lineWidth=warning?1:Math.max(2,p.height*.7*fade);
    ctx.beginPath();ctx.moveTo(x0,state.y0);ctx.lineTo(x1,state.y1);ctx.stroke();
    if(!warning){ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.stroke();}
   }
   ctx.restore();
  }
 });
};

// Reconciled legendary Void: the refined fixed singularity, with story boss pull immunity.
SKILL_FX.legendary_soul_void=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_void',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   const sx=worldToScreen(state.x),y=state.y;
   const progress=Math.min(1,state.elapsed/VOID_TIMING.duration);
   const fade=state.spent?Math.max(0,1-(state.elapsed-state.collapseAt)/VOID_TIMING.window):1;
   ctx.save();ctx.translate(sx,y);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.18*fade;
   ctx.strokeStyle='#c0a0ff';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.pullRadius,VOID_TIMING.height,0,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha=.5*fade;ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.collapseRadius,VOID_TIMING.height,0,0,Math.PI*2);ctx.stroke();
   if(!state.spent){
    ctx.rotate(state.elapsed*.005*(1+progress));glow(0,0,'#8a2aff',22+progress*20,.7);
    for(let i=0;i<4;i++){ctx.globalAlpha=(.4+progress*.4)*fade;ctx.strokeStyle='#d0a0ff';ctx.lineWidth=1.5+i*.4;ctx.beginPath();ctx.arc(0,0,(18+i*9)*(1-progress*.3),i*Math.PI/2,i*Math.PI/2+4.2);ctx.stroke();}
    ctx.globalAlpha=.9;ctx.fillStyle='#180826';ctx.beginPath();ctx.arc(0,0,9+progress*6,0,Math.PI*2);ctx.fill();
   }else{
    ctx.globalAlpha=.8*fade;ctx.strokeStyle='#e0b0ff';ctx.lineWidth=4*fade+1;
    ctx.beginPath();ctx.ellipse(0,0,VOID_TIMING.collapseRadius*(1-fade*.7),VOID_TIMING.height*(1-fade*.7),0,0,Math.PI*2);ctx.stroke();
    glow(0,0,'#c0a0ff',45*fade,.8*fade);
   }
   ctx.restore();
  }
 });
};

// Cinder Rupture uses the staged five-bolt spread and existing story power coefficient.
SKILL_FX.legendary_soul_ash=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_ash',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(const p of state.bolts){
    if(!p.launched||p.spent)continue;
    p.trail.forEach((point,i)=>glow(worldToScreen(point[0]),point[1],'#ff5500',3+i*.8,i/p.trail.length*.6));
    const x=worldToScreen(p.x);glow(x,p.y,'#ff6600',12,.9);glow(x,p.y,'#ffdd66',6,1);
    ctx.fillStyle='#fff6d0';ctx.beginPath();ctx.arc(x,p.y,2.6,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
  }
 });
 flash('#440000',.35,5);
};

// Sable Flurry retains blood/VIT scaling but replaces radial missiles with four directional strikes.
SKILL_FX.legendary_soul_blood=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_blood',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let i=0;i<state.phases.length;i++){
    const p=state.phases[i];if(state.elapsed>=p.end)continue;
    if(!p.spent){
     if(state.elapsed>=p.start||p.start-state.elapsed>220)continue;
     const x=worldToScreen(player.x),y=player.y;
     ctx.globalAlpha=.13;ctx.fillStyle='#cc0033';
     ctx.fillRect(Math.min(x,x+state.dir*BLOOD_TIMING.reach),y-BLOOD_TIMING.height,BLOOD_TIMING.reach,BLOOD_TIMING.height*2);
     continue;
    }
    const age=state.elapsed-p.pulseAt,fade=Math.max(0,1-age/BLOOD_TIMING.window),x=worldToScreen(p.x),y=p.y;
    ctx.globalAlpha=fade*.8;ctx.strokeStyle='#e75b79';ctx.lineWidth=6*fade+1;ctx.beginPath();
    ctx.moveTo(x+state.dir*12,y+(i%2?45:-45));
    ctx.quadraticCurveTo(x+state.dir*BLOOD_TIMING.reach,y,x+state.dir*24,y+(i%2?-45:45));ctx.stroke();
    ctx.strokeStyle='#ffd0da';ctx.lineWidth=2;ctx.stroke();
   }
   ctx.restore();
  }
 });
};

// Ancient Rootburst follows actual terrain and preserves the story thorn stun/launch hook.
SKILL_FX.legendary_soul_thorn=(g,k)=>{
 const effect=createLegendaryEffect('legendary_soul_thorn',g,k,{player,visible,zap,addPart,burst,flash,updateHP,floatTxt,surfaceAt,groundAt,pushOutSolids,platforms,worldWidth:WORLD_W,ground:GROUND,bloodMult});
 if(!effect)return false;
 const {state}=effect;
 addFx({...effect,
  draw(){
   ctx.save();
   for(const p of state.phases){
    if(!p.valid||state.elapsed>=p.end)continue;
    const x=worldToScreen(p.x),y=p.y;
    if(state.elapsed<p.start){
     ctx.globalAlpha=.22;ctx.fillStyle='#9eda72';ctx.fillRect(x-THORN_TIMING.radius,y-4,THORN_TIMING.radius*2,5);
     continue;
    }
    if(!p.spent)continue;
    const age=state.elapsed-p.pulseAt,kk=Math.min(1,age/25)*Math.max(0,1-age/THORN_TIMING.window);
    ctx.globalAlpha=Math.min(1,kk*1.6);ctx.fillStyle='#3a6a1a';ctx.strokeStyle='#9eda72';ctx.lineWidth=1.5;
    for(const o of [-16,-8,0,8,16]){
     const height=(o===0?60:45-Math.abs(o))*kk;
     ctx.beginPath();ctx.moveTo(x+o-5,y);ctx.quadraticCurveTo(x+o+8,y-height*.6,x+o*.45,y-height);ctx.lineTo(x+o+5,y);ctx.closePath();ctx.fill();ctx.stroke();
    }
   }
   ctx.restore();
  }
 });
};

for (const s of SOULS) s.use = (g, px, py, dir, k) => s.recipe ? castFusion(s,g,k) : s.legendary ? (SKILL_FX[s.id] ? SKILL_FX[s.id](g,k) : SKILL_FX[s.baseSkill](g,k*1.45)) : SKILL_FX[s.id](g, k);

function castFusion(s,g,k){if(FUSION_READY_IDS.includes(s.id))return SKILL_FX[s.id](g,k);const a=SKILL_FX[s.recipe[0]](g,k*.8);const b=SKILL_FX[s.recipe[1]](g,k*.8);return a!==false||b!==false;}
