import {combatTargets,damageSoldier,summonEnemyTarget} from '../combat/summons.js';
import {enemyWindupVisible} from '../combat/sharedBossRules.js';
import { overLevelXP } from '../combat/playerLevelRules.js';
import {createPixelCache,inView} from '../core/visualBudget.js';
import {eliteMutationAt,elementalEnemyType,vampiricRecovery,createAdaptiveAttacks} from '../combat/eliteEnemyRules.js';
import {reactEnemy,stepEnemyState,enemyWaveContact} from '../combat/enemyStateRules.js';
import {walkEnemy,patrolEnemy,driftEnemy,climbEnemy,moveEnemy} from '../combat/enemyMovementRules.js';
import {createEnemyShot} from '../combat/enemyProjectileRules.js';
import {beginEnemyAttack,enemyAttackProgress,advanceEnemyAttack,traceEnemyBlade,enemyStrikeContacts,enemySwingAngle} from '../combat/enemyAttackRules.js';
import {targetMetrics,faceTarget} from '../combat/enemyAIRules.js';
import {interceptSharedHit,updateSharedReplica,emitSharedAttack} from '../sharedCombat.js';
import { enemyStats, enemyIncomingDamage } from '../combat/enemyRules.js';
// Enemy base class (telegraphed wind-up → strike → recover state machine) and shared attack helpers.
import { ptsHitRect, sweep } from '../combat/blade.js';
import { dizzy, startClash, swingsMeet } from '../combat/clash.js';
import {paintingSprite,pixelSprite,poseTurn,enemyBox} from '../core/pixelSprite.js';
import { GROUND, MAP_H, S, VW, VH, cam, WORLD_W, ctx, enemyShots, shake } from '../core/state.js';
import { addPart, flash, notif, rectsOverlap, worldToScreen } from '../core/util.js';
import { player } from './player.js';
import { game } from '../game.js';
import { groundAt, pushOutSolids, resolveGroundCollision } from '../world/level.js';

// ── ENEMY CLASS ───────────────────────────────────
// Every attack is telegraphed: wind-up (pose + "!" warning) → active (a real hit area) → recover (a punish window).
// Damage only lands if the player's body overlaps the hit area during the active frames, so attacks can be
// dodged (dash), jumped, ducked (crouch) or out-spaced. Light enemies are interrupted by hits; armored ones are not.
// Canvas shadowBlur is very slow on iPhones (it blurs on the CPU every frame), so glows are pre-drawn once
// into small sprites and stamped with drawImage.
export const glowCache = createPixelCache();
export function glow(x, y, col, r, alpha = 1) {
  if(!Number.isFinite(r)||r<=0)return;
  r=Math.max(2,Math.min(512,Math.round(r)));const bucket=Math.max(2,Math.min(128,Math.round(r/2)*2));const soft=paintingSprite(),key=(soft?'s:':'')+col+':'+bucket;   // sprites are painted in ordinary memory: keep a matching copy
  let g = glowCache.get(key);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = bucket * 4; const c = g.getContext('2d',{willReadFrequently:soft});
    const gr = c.createRadialGradient(bucket * 2,bucket * 2,0,bucket * 2,bucket * 2,bucket * 2); gr.addColorStop(0, col); gr.addColorStop(.35, col + '99'); gr.addColorStop(1, col + '00');
    c.fillStyle = gr; c.fillRect(0,0,bucket*4,bucket*4);glowCache.set(key,g,g.width*g.height);
  }
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha; ctx.drawImage(g,x-r*2,y-r*2,r*4,r*4); ctx.globalAlpha = a;
}
// a glowing stroke without shadowBlur: wide faint pass, then the real line
export function glowStroke(col, w, path) {
  const a = ctx.globalAlpha; ctx.save(); if (ctx.clay) { ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; } ctx.strokeStyle = col; ctx.globalAlpha = a * .28; ctx.lineWidth = w * (ctx.clay ? 2.2 : 3); ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => 1 - (1 - t) * (1 - t);

export function playerBox() {
  const c = player.crouching;
  return { x: player.x, y: player.y + (c ? 8 : 0), w: 18, h: c ? 20 : 34 };
}
export function boxHitsPlayer(b) { const p = playerBox(); return rectsOverlap(b.x, b.y, b.w, b.h, p.x, p.y, p.w, p.h); }

export {ELITE_MUTATIONS,eliteMutationAt} from '../combat/eliteEnemyRules.js';
export {comboLimit} from '../combat/enemyAttackRules.js';
const adaptiveRules=createAdaptiveAttacks({
 target:()=>player,width:()=>WORLD_W,shoot,
 reinforcementCount:e=>game.enemies.filter(m=>m.mutationOwner===e&&!m.dead).length,
 spawnReinforcement:(e,x,y,hp)=>{
  const m=new Enemy({...e.type,hp},x,y,{minion:true,lvl:S.regionLevel});
  m.mutationOwner=e;m.rise=0;m.alertT=30;game.enemies.push(m);
 }
});
export const sharedAdaptiveAttacks=()=>adaptiveRules.byId;
export class Enemy {
  constructor(type, wx, y, opts = {}) {
    this.type = type; this.wx = wx; this.y = y;
    this.vx = 0; this.vy = 0; this.dir = -1; this.onGround = false;
    this.dead = false; this.deathT = 0; this.stun = 0; this.hitFlash = 0; this.animT = 0; this.alertT = 0; this.frozen = 0;
    // region level scales toughness and reward; elites are bigger, tougher and always drop their soul
    const lv=opts.lvl||(opts.minion&&S.mode!=='survival'?S.regionLevel:5)||5;
    this.lvl=lv;                                                    // for over-level XP falloff
    this.elite=!!opts.elite;
    this.mutation=this.elite?eliteMutationAt(wx,y,lv):null;
    this.type=elementalEnemyType(type,this.mutation,wx);
    this.comboCount=0;this.comboGoal=1;this.comboRest=0;this.adaptCD=0;this.breakCount=0;
    this.name=opts.name||null;
    const stats=enemyStats(type,{level:lv,playerLevel:player.level,journey:S.mode==='world'?S.journey:0,survival:S.mode==='survival',elite:this.elite,boss:!!opts.boss,hp:opts.hp,size:opts.size});
    Object.assign(this,stats,{maxHp:stats.hp});
    this.isBoss = type.isBoss || !!opts.boss; this.bossDef = opts.boss || null;
    this.state = 'chase'; this.stateT = 0; this.atk = null; this.hitDone = false; this.clashCD = 0; this.broken = 0;
    this.cool = 600 + Math.random() * 700;      // time before the first attack
    this.jumpCD = 0; this.casts = 0; this.minion = !!opts.minion; this.rise = opts.minion ? 450 : 0;
    this.hover = -60 - Math.random() * 40;       // flyers: preferred height above the player
    this.orbit = Math.random() * Math.PI * 2;
  }
  get phase2() { return this.isBoss && this.hp < this.maxHp * .5; }
  get phase3() { return this.isBoss && this.hp <= this.maxHp * .25; }
  get combatPhase(){return this.phase3?3:this.phase2?2:1;}
  get mutationId(){return this.mutation?.id;}
  react(dt){reactEnemy(this,dt,e=>notif('☩ Desperation phase — '+(e.name||e.type.label||'Boss')));}
  adaptiveAttack(){return adaptiveRules.choose(this,player);}
  hit(d) {
    if(this.dead||this.hidden)return;
    d=enemyIncomingDamage(this,d,player.x,Date.now());
    if(interceptSharedHit(this,d))return;
    this.hp = Math.max(0, this.hp - d);
    addPart(this.wx, this.y, '#cc3333', 5, 3);
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.deathT = 50;
      if(S.mode==='practice'){addPart(this.wx,this.y,'#aa3333',16,5);return;}
      if(this.bossDef&&game.onBossDefeat)game.onBossDefeat(this);
      addPart(this.wx, this.y, '#aa3333', 16, 5);
      if (!this.minion) game.dropLoot(this);
      if (this.isBoss) {
        document.getElementById('boss-bar').style.display = 'none';
        flash('#550000', .8, 14); notif('☩ ' + (this.name || 'BOSS') + ' SLAIN ☩');
      }
      player.gainXP(overLevelXP(this.minion ? 2 : Math.round((this.type.xp || 8) * (this.xpMul || 1)), this.lvl, player.level));
      if (game.onEnemyDeath) game.onEnemyDeath(this);
    }
  }
  // ── helpers used by the AI scripts
  combatTarget(){return summonEnemyTarget(this,player);}
  toPlayer() { return targetMetrics(this,this.combatTarget()); }
  face() { faceTarget(this,this.combatTarget()); }
  walk(speed) { walkEnemy(this,speed); }   // cryogenic rounds slow
  // stroll back and forth across the platform, turning at edges and walls
  patrol() { patrolEnemy(this,{groundAt,width:WORLD_W}); }
  // flyers drift around where they spawned, bobbing, turning at walls or after a stretch
  idleDrift() { driftEnemy(this); }
  begin(atk) { beginEnemyAttack(this,atk); }
  get prog() { return enemyAttackProgress(this); }
  strikeBox(reach, h, oy = 0, back = 6) { return { x: this.wx + this.dir * (reach - back) / 2, y: this.y + oy, w: reach + back, h }; }
  update(dt) {
    this.blade = null;
    if (this.dead) { this.deathT--; return; }
    const replica=updateSharedReplica(this,dt);
    if(!replica&&this.sharedSpawnDelay>0){this.sharedSpawnDelay=Math.max(0,this.sharedSpawnDelay-dt);this.hidden=this.sharedSpawnDelay>0;return;}
    if(!replica)stepEnemyState(this,dt,{target:this.combatTarget(),terrain:{groundAt,resolveGroundCollision,pushOutSolids,width:WORLD_W,height:MAP_H,ground:GROUND},ai:(e,dt)=>e.type.ai(e,dt)});
    if (this.isBoss) { const pct = Math.ceil(this.hp / this.maxHp * 200) / 2; if (pct !== this.barPct) { this.barPct = pct; const f = document.getElementById('boss-hp-fill'); if (f) f.style.width = pct + '%'; } }
  }
  runAttack(dt) {
    advanceEnemyAttack(this,dt,{onActive:(e,a)=>{
      if(a.box&&!e.sharedAttackSent){
        const b=a.box(e);if(b){e.sharedAttackSent=true;emitSharedAttack('melee',e,{x:b.x,y:b.y-b.h/2,w:b.w,h:b.h,dmg:Math.round(a.dmg*e.dmgMul),warn:0,active:Math.max(180,a.active),style:'nova'});}
      }
      e.attackContacts??=Object.create(null);
      for(const s of combatTargets()){const key='summon:'+s.combatId;if(!e.attackContacts[key]&&enemyStrikeContacts(e,a,s)){e.attackContacts[key]=true;damageSoldier(s,Math.round(a.dmg*e.dmgMul));}}
      if(!e.hitDone&&enemyStrikeContacts(e,a,playerBox())){
        if(a.swing&&swingsMeet(e)){startClash(e);return true;}
        e.hitDone=true;const h0=player.hp;
        player.takeDmg(Math.round(a.dmg*e.dmgMul),e.wx);
        if(player.hp<h0&&e.type.elem)player.afflict(e.type.elem);
        vampiricRecovery(e,h0,player.hp);
      }
      return false;
    }});
  }
  // sample this step's blade sweep (sword-wielders only) — used for hits on the knight and for blade locks
  traceBlade() { traceEnemyBlade(this,swingAngle); }
  draw() {
    if(this.sharedSpawnDelay>0)return;
    const sx = worldToScreen(this.wx);
    if (!inView(this.wx,this.y,cam,VW,VH,Math.max(160,this.w||0,this.h||0))) return;
    if (this.dead && this.deathT <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.dead ? this.deathT / 50 : (this.type.alpha ? this.type.alpha(this) : 1);
    const windup = enemyWindupVisible(this), shakeX = windup && this.atk && this.atk.shake ? (Math.random() - .5) * 2.5 : 0;
    const bob = this.type.flying ? Math.sin(this.animT * .11) * 1.5 : 0;
    let dy = 0; if (this.rise > 0) { dy = this.rise / 450 * this.h; ctx.beginPath(); ctx.rect(sx - 40, this.y - 80, 80, this.y + this.h / 2 - (this.y - 80)); ctx.clip(); }
    if (this.bossDef && this.bossDef.aura && !this.dead) glow(sx, this.y, this.bossDef.aura, this.h * .95, .38 + Math.sin(this.animT * .06) * .12);   // a boss's own light
    if (this.elite && !this.dead) {                                       // elite: golden aura and name
      glow(sx, this.y + this.h * .1, this.mutation?.color||'#ffaa22', this.h * .7, .35 + Math.sin(this.animT * .08) * .1);
      ctx.save(); ctx.font = 'bold 9px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = this.mutation?.color||'#ffcc55';
      ctx.fillText('★ '+(this.mutation?.label||'Elite')+' ' + (this.name || this.type.label || ''), sx, this.y - this.h / 2 - 14); ctx.restore();
    }
    // hit flash / wind-up blink are mixed into the sprite itself, so its outline and pixels stay crisp
    const blink = windup && Math.floor(this.stateT / 70) % 2 === 0 && this.atk.windup >= 300;
    const owner = this instanceof Enemy ? this : this.spriteOwner || null;   // co-op views are rebuilt every frame
    const step = Math.floor((this.animT + (owner ? poseTurn(owner) : 0)) / ((this.isBoss || this.type.isBoss ? 2 : 3) + (S.visualTier || 0)));
    pixelSprite(ctx, sx + shakeX + (this.hitFlash > 0 ? (Math.random() - .5) * 4 : 0), this.y + bob + dy, enemyBox(this),
      c => { c.scale(this.dir * this.size, this.size); this.type.draw(c, this); }, {
        flash: this.hitFlash > 0 ? .8 : blink ? .34 : 0, owner, pose: step,
        // stepped at 20 poses a second, bosses 30 (fewer on slow devices); a new state, turn or flash shows at once
        key: (this.state === 'active' ? step : '') + '|' + this.state + '|' + this.dir + '|' + (this.hitFlash > 0) + blink + (this.dead ? 'x' : '') + (this.atk?.name || '') + (this.phase2 ? 2 : 1) + (this.form || 0) + '|' + this.size,
      });
    ctx.restore();
    if (windup && this.atk.windup >= 300 && !this.dead && !(S.clash && S.clash.e === this)) {          // "!" warning over the head
      const k = Math.min(1, this.stateT / 120);
      ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = this.atk.heavy ? '#ff3344' : '#ffcc44'; ctx.font = 'bold ' + (this.atk.heavy ? 20 : 16) + 'px "Cinzel",serif';
      ctx.textAlign = 'center'; const ty = this.y - this.h / 2 - 16 - (1 - k) * 6; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeText('!', sx, ty); ctx.fillText('!', sx, ty); ctx.restore();
    }
    if (this.atk && this.atk.drawFx) this.atk.drawFx(this, sx);
    if (this.ring) drawRing(this, sx);
    if (this.frozen > 0 && !this.dead) {                            // encased in ice
      const w = this.w / 2 + 5, h = this.h / 2 + 5, y = this.y, a = Math.min(1, this.frozen / 300);
      ctx.save(); ctx.globalAlpha = .5 * a; ctx.fillStyle = '#bfeaff';
      ctx.beginPath(); ctx.moveTo(sx - w, y + h); ctx.lineTo(sx - w - 3, y - h * .3); ctx.lineTo(sx - w * .4, y - h - 4); ctx.lineTo(sx + w * .5, y - h - 1); ctx.lineTo(sx + w + 3, y - h * .2); ctx.lineTo(sx + w, y + h); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .9 * a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - w * .5, y - h * .6); ctx.lineTo(sx - w * .1, y + h * .3); ctx.moveTo(sx + w * .3, y - h * .8); ctx.lineTo(sx + w * .55, y - h * .1); ctx.stroke();
      ctx.restore();
    }
    if (this.broken > 0 && !this.dead) dizzy(sx, this.y - this.h / 2 - 10, this.animT);
    if (!this.dead && this.hp < this.maxHp && !this.isBoss && !this.minion) {
      const bw = 40, bx = sx - bw / 2, by = this.y - this.h / 2 - 10;
      ctx.fillStyle = '#180008'; ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#cc2244'; ctx.fillRect(bx, by, bw * (this.hp / this.maxHp), 5);
    }
  }
}

// ── shared attack pieces ──────────────────────────
// weapon angle for a sword-like swing: rest → raised behind (wind-up) → swung through (active) → settle
export function swingAngle(e,rest=.9,raise=-2.3,follow=1.35){
  if(S.clash&&!S.clash.result&&S.clash.e===e)return -.6+Math.sin(e.animT*.9)*.05;
  return enemySwingAngle(e,rest,raise,follow);
}
export function slashFx(e, sx, r, col) {                // arc trail while a swing is active
  if (e.dead || e.state !== 'active' || !e.atk?.swing || (S.clash && S.clash.e === e)) return;
  const p = e.prog, a0 = -2.3, a1 = lerp(-2.3, 1.35, ease(p));
  ctx.save(); ctx.translate(sx, e.y - 10); ctx.scale(e.dir, 1);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55 * (1 - p * .5); ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.arc(0, 0, r - 12, a1, a0, true); ctx.closePath(); ctx.fill(); ctx.restore();
}
export function shockwave(e, radius, dmg, col) {        // ground slam: hits if the player is grounded and close
  addPart(e.wx - 20, e.y + e.h / 2, '#6a5a6a', 8, 5); addPart(e.wx + 20, e.y + e.h / 2, '#6a5a6a', 8, 5);
  shake.t = Math.max(shake.t, 8);
  e.ring = { r: 0, max: radius, col, life: 260 };
  emitSharedAttack('wave',e,{x:e.wx,y:e.y+e.h/2-20,w:radius*2,h:20,dmg,warn:0,active:180,style:'nova'});
  for(const s of combatTargets())if(enemyWaveContact(e,radius,s))damageSoldier(s,dmg);
  if (enemyWaveContact(e,radius,player)) { const h0 = player.hp; player.takeDmg(dmg, e.wx); if (player.hp < h0 && e.type?.elem) player.afflict(e.type.elem); }
}
export function drawRing(e, sx) {
  if (!e.ring) return; const g = e.ring;
  const k = 1 - g.life / 260; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = g.col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(sx, e.y + e.h / 2, 10 + k * g.max, 4 + k * 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}
export function shoot(e, ang, speed, opts) {
  const shot=createEnemyShot(e,ang,speed,opts);
  enemyShots.push(shot);
  publishEnemyShot(e,shot);
}
export function publishEnemyShot(e,shot){
 const {wx,y,vx,vy,r,dmg,col,life,grav,roll,elem,visual,spin,rot}=shot;emitSharedAttack('shot',e,{x:wx,y,vx,vy,r,dmg,col,life,grav,roll,elem,visual,spin,rot});
}
// ground enemies climb after the player: hop onto the platform above when close enough
export function climb(e) { return climbEnemy(e,player); }
export function legs(ctx, e, col, len = 15, hip = 13) {   // two-segment walking legs for bipeds
  const moving = Math.abs(e.vx) > .25 && e.onGround, ph = e.animT * .22;
  const s1 = moving ? Math.sin(ph) * 6 : -4, s2 = moving ? -Math.sin(ph) * 6 : 4;
  ctx.strokeStyle = col;
  const floor = e.h / (2 * e.size), lean = e.type.hurtLean || 0;
  for (const [fx, lift] of [[s2, moving ? Math.max(0, -Math.cos(ph)) * 3 : 0], [s1, moving ? Math.max(0, Math.cos(ph)) * 3 : 0]]) {
    const foot = floor - (fx * Math.sin(lean) + ctx.lineWidth / 2) / Math.cos(lean) - lift;
    const knee = hip + (foot - hip) * .5 + (len - (floor - hip)) * .12;
    ctx.beginPath(); ctx.moveTo(0, hip); ctx.lineTo(fx * .5 + 2, knee); ctx.lineTo(fx, foot); ctx.stroke();
  }
}
