import {interceptSharedHit,updateSharedReplica,emitSharedAttack} from '../sharedCombat.js';
import { encounterBalance, journeyBalance } from '../combat/difficulty.js';
// Enemy base class (telegraphed wind-up → strike → recover state machine) and shared attack helpers.
import { ptsHitRect, sweep } from '../combat/blade.js';
import { dizzy, startClash, swingsMeet } from '../combat/clash.js';
import { GROUND, MAP_H, S, VW, WORLD_W, ctx, enemyShots, shake } from '../core/state.js';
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
export const glowCache = new Map();
export function glow(x, y, col, r, alpha = 1) {
  r = Math.max(2, Math.round(r)); const key = col + r;
  let g = glowCache.get(key);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = r * 4; const c = g.getContext('2d');
    const gr = c.createRadialGradient(r * 2, r * 2, 0, r * 2, r * 2, r * 2); gr.addColorStop(0, col); gr.addColorStop(.35, col + '99'); gr.addColorStop(1, col + '00');
    c.fillStyle = gr; c.fillRect(0, 0, r * 4, r * 4); glowCache.set(key, g);
  }
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha; ctx.drawImage(g, x - r * 2, y - r * 2); ctx.globalAlpha = a;
}
// a glowing stroke without shadowBlur: wide faint pass, then the real line
export function glowStroke(col, w, path) {
  const a = ctx.globalAlpha; ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = a * .28; ctx.lineWidth = w * 3; ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => 1 - (1 - t) * (1 - t);

export function playerBox() {
  const c = player.crouching;
  return { x: player.x, y: player.y + (c ? 8 : 0), w: 18, h: c ? 20 : 34 };
}
export function boxHitsPlayer(b) { const p = playerBox(); return rectsOverlap(b.x, b.y, b.w, b.h, p.x, p.y, p.w, p.h); }

export const ELITE_MUTATIONS=[
 {id:'berserker',label:'Berserker',color:'#ff6542'},
 {id:'vampiric',label:'Vampiric',color:'#e74383'},
 {id:'elemental',label:'Elemental',color:'#69bfff'},
 {id:'armored',label:'Armored',color:'#e4c77a'},
 {id:'summoner',label:'Summoner',color:'#8ee482'},
 {id:'phantom',label:'Phantom',color:'#b69cff'}
];
export function eliteMutationAt(x,y,lv){return ELITE_MUTATIONS[Math.abs(Math.floor(x*13+y*7+lv*17))%ELITE_MUTATIONS.length];}
export function comboLimit(phase,elite=false){return elite?2:phase===3?4:phase===2?3:2;}
export class Enemy {
  constructor(type, wx, y, opts = {}) {
    this.type = type; this.wx = wx; this.y = y;
    this.vx = 0; this.vy = 0; this.dir = -1; this.onGround = false;
    this.dead = false; this.deathT = 0; this.stun = 0; this.hitFlash = 0; this.animT = 0; this.alertT = 0; this.frozen = 0;
    // region level scales toughness and reward; elites are bigger, tougher and always drop their soul
    const lv = opts.lvl || (opts.minion&&S.mode!=='survival'?S.regionLevel:5) || 5, mul = .55 + .09 * lv;
    const balance=S.mode==='survival'?{enemyHp:1,bossHp:1}:encounterBalance(lv,player.level);
    const j=journeyBalance(S.mode==='world'?S.journey:0),toughness=(type.isBoss||opts.boss)?balance.bossHp*j.bossHp:balance.enemyHp*j.hp;
    this.elite = !!opts.elite;
    this.mutation=this.elite?eliteMutationAt(wx,y,lv):null;
    if(this.mutation?.id==='elemental')this.type={...type,elem:type.elem||['fire','frost','lightning'][Math.abs(Math.floor(wx/37))%3]};
    this.comboCount=0;this.comboGoal=1;this.comboRest=0;this.adaptCD=0;this.breakCount=0;
    this.name = opts.name || null; this.dmgMul = this.elite ? 1.35 : 1; this.xpMul = mul * (this.elite ? 4 : 1)*j.xp;
    const hp = Math.max(1,Math.round((opts.hp || type.hp * mul) * (this.elite ? 3.2 : 1)*toughness));
    this.hp = hp; this.maxHp = hp;
    const sz = opts.size || (this.elite ? 1.2 : 1);
    this.size = sz; this.w = (type.w || 22) * sz; this.h = (type.h || 36) * sz;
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
  react(dt){
    if(this.adaptCD>0)this.adaptCD-=dt;
    if(this.comboRest>0)this.comboRest-=dt;
    if(this.breakDecay>0){this.breakDecay-=dt;if(this.breakDecay<=0)this.breakCount=0;}
    if(this.phase3&&!this.phase3Shown){this.phase3Shown=true;notif('☩ Desperation phase — '+(this.name||this.type.label||'Boss'));this.cool=Math.min(this.cool,450);}
    if(this.mutationId==='summoner'&&this.summonCD>0)this.summonCD-=dt;
  }
  adaptiveAttack(){
    if(!(this.isBoss||this.elite)||this.hidden||this.cool>0||this.adaptCD>0||this.comboRest>0)return false;
    const {dist,dy}=this.toPlayer();if(dist>410||Math.abs(dy)>130)return false;
    const healed=(player.potionSerial||0)!==(this.seenPotion||0);
    this.seenPotion=player.potionSerial||0;
    // Only react to a recent, actual potion use. No input-reading or instantaneous damage.
    const punish=healed&&player.clock-(player.lastHealthPotion??-1e9)<900&&dist<330;
    const ranged=dist>185&&(player.atk||this.rangePressure>1300);
    const guard=player.guarding&&dist<105&&this.guardPressure>850;
    const summoner=this.mutationId==='summoner'&&!(this.summonCD>0)&&game.enemies.filter(m=>m.mutationOwner===this&&!m.dead).length<2;
    if(!punish&&!ranged&&!guard&&!summoner)return false;
    this.adaptCD=this.isBoss?5200:7000;
    if(summoner){
      this.summonCD=12000;
      this.begin({name:'Call reinforcements',windup:900,active:120,recover:1100,dmg:0,noCombo:true,onStart:e=>{
        const x=Math.max(40,Math.min(WORLD_W-40,e.wx-e.dir*65));
        const m=new Enemy({...e.type,hp:Math.max(20,e.type.hp*.45)},x,e.y+e.h/2-(e.type.h||36)/2-2,{minion:true,lvl:S.regionLevel});
        m.mutationOwner=e;m.rise=0;m.alertT=30;game.enemies.push(m);
      }});return true;
    }
    this.begin({name:punish?'Healing pursuit':guard?'Guard pressure':'Range pressure',heavy:true,windup:guard?900:650,active:120,recover:950,dmg:0,noCombo:true,track:true,onStart:e=>{
      const a=Math.atan2(player.y-e.y,player.x-e.wx);
      for(let i=-1;i<=1;i++)shoot(e,a+i*.22,guard?4:5.5,{dmg:guard?14:12,r:5,col:'#ffb36a',life:120});
    }});return true;
  }
  hit(d) {
    if (this.dead || this.hidden) return;                          // submerged / blinked out: can't be hit
    if (this.mutationId==='armored' && this.state!=='recover' && this.broken<=0) d=Math.max(1,Math.round(d*.78));
    if (this.frozen > 0) d = Math.floor(d * 1.4);
    if (this.hexT > Date.now()) d = Math.round(d * 1.25);            // Bog Hex
    if (this.broken > 0) d = Math.floor(d * 1.5);
    if (this.type.frontGuard && this.state === 'chase' && Math.sign(player.x - this.wx) === this.dir) d = Math.ceil(d * .6);   // shield up while advancing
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
      player.gainXP(this.minion ? 2 : Math.round((this.type.xp || 8) * (this.xpMul || 1)));
      if (game.onEnemyDeath) game.onEnemyDeath(this);
    }
  }
  // ── helpers used by the AI scripts
  toPlayer() { const dx = player.x - this.wx, dy = player.y - this.y; return { dx, dy, dist: Math.abs(dx), d2: Math.hypot(dx, dy) }; }
  face() { const dx = player.x - this.wx; if (Math.abs(dx) > 4) this.dir = dx > 0 ? 1 : -1; }
  walk(speed) { this.vx = this.dir * speed * (this.slowT > 0 ? .55 : 1); }   // cryogenic rounds slow
  // stroll back and forth across the platform, turning at edges and walls
  patrol() {
    if (!this.patrolDir) this.patrolDir = Math.random() < .5 ? -1 : 1;
    const ahead = this.wx + this.patrolDir * (this.w / 2 + 6);
    // turn at ledges, map edges, and walls: if a step barely moved us for a few frames, something is in the way
    const blocked = this.patrolLastX !== undefined && Math.abs(this.wx - this.patrolLastX) < .05;
    this.patrolStuck = blocked ? (this.patrolStuck || 0) + 1 : 0;
    if (!groundAt(ahead, this.y + this.h / 2) || ahead < this.w || ahead > WORLD_W - this.w || this.patrolStuck > 6) { this.patrolDir *= -1; this.patrolStuck = 0; }
    this.patrolLastX = this.wx;
    this.dir = this.patrolDir; this.vx = this.patrolDir * this.type.speed * .55;
  }
  // flyers drift around where they spawned, bobbing, turning at walls or after a stretch
  idleDrift() {
    if (this.homeX === undefined) { this.homeX = this.wx; this.homeY = this.y; this.patrolDir = Math.random() < .5 ? -1 : 1; }
    const blocked = this.patrolLastX !== undefined && Math.abs(this.wx - this.patrolLastX) < .05;
    this.patrolStuck = blocked ? (this.patrolStuck || 0) + 1 : 0;
    if (Math.abs(this.wx - this.homeX) > 140 && Math.sign(this.wx - this.homeX) === this.patrolDir || this.patrolStuck > 6) { this.patrolDir *= -1; this.patrolStuck = 0; }
    this.patrolLastX = this.wx;
    this.dir = this.patrolDir; this.vx += this.patrolDir * this.type.speed * .06;
    this.vy += (this.homeY + Math.sin(this.animT * .03) * 14 - this.y) * .01;
  }
  begin(atk) {
    const slow = this.phase3?.82:this.phase2?.9:1;
    if(!this.chaining){
      this.comboCount=1;this.comboGoal=1;
      if((this.isBoss||this.mutationId==='berserker')&&!atk.noCombo&&this.comboRest<=0&&atk.box&&!atk.untilLand){
        this.comboGoal=comboLimit(this.combatPhase,!this.isBoss);
      }
    }
    const tempo=this.mutationId==='berserker'?.88:1;
    this.atk = { ...atk, windup: Math.max(320,atk.windup * slow * tempo), recover:Math.max(180,atk.recover), original:atk };
    if(this.mutationId==='phantom'&&!this.chaining&&this.onGround&&this.toPlayer().dist>100&&this.toPlayer().dist<240){
      // A short, visible advance rather than an invulnerable teleport.
      this.vx=this.dir*5;
    }
    this.state = 'windup'; this.stateT = 0; this.hitDone = false; this.sharedAttackSent=false; this.bladePrev = null; this.face();
    if (atk.onWindup) atk.onWindup(this);
  }
  get prog() {                                   // 0→1 progress through the current state
    const a = this.atk; if (!a) return 0;
    const dur = this.state === 'windup' ? a.windup : this.state === 'active' ? a.active : a.recover;
    return Math.min(1, this.stateT / dur);
  }
  strikeBox(reach, h, oy = 0, back = 6) { return { x: this.wx + this.dir * (reach - back) / 2, y: this.y + oy, w: reach + back, h }; }
  update(dt) {
    this.blade = null;
    if (this.dead) { this.deathT--; return; }
    if(updateSharedReplica(this,dt))return;
    // A canceled teleport/submerge must not leave a boss untargetable.
    if(this.isBoss&&this.hidden){
      this.hiddenT=(this.hiddenT||0)+dt;
      if(!this.atk||this.state==='chase'||this.broken>0||this.hiddenT>Math.max(3000,(this.atk?.active||0)+1000)){
        this.hidden=false;this.hiddenT=0;this.mound=0;
      }
    }else this.hiddenT=0;
    this.animT++;
    this.react(dt);
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.ring && (this.ring.life -= dt) <= 0) this.ring = null;
    if (this.rise > 0) { this.rise -= dt; return; }                      // summoned minions climb out of the ground
    if (this.slowT > 0) this.slowT -= dt;
    if (this.frozen > 0) { this.frozen -= dt; return; }
    if (this.cool > 0) this.cool -= dt;
    if (this.jumpCD > 0) this.jumpCD -= dt;
    const t = this.type;
    if (this.stun > 0) {
      this.stun -= dt;
      // light enemies lose their attack when hit; armored ones (knight, boss) keep swinging
      if (!t.armor && this.state !== 'chase') { this.state = 'chase'; this.atk = null; this.cool = Math.max(this.cool, 350); }
    }
    const { dist, dy } = this.toPlayer();
    this.rangePressure=dist>185&&dist<420?Math.min(2400,(this.rangePressure||0)+dt):0;
    this.guardPressure=player.guarding&&dist<105?Math.min(1800,(this.guardPressure||0)+dt):0;
    if (dist < 520 && Math.abs(dy) < 230) this.alertT = Math.min(this.alertT + 1, 30);     // same floor-ish: notices you
    const awake = this.alertT >= 30 && !player.dead;
    if (this.clashCD > 0) this.clashCD -= dt;
    if (this.broken > 0) { this.comboCount=0;this.comboGoal=1;this.broken -= dt; this.state = 'chase'; this.atk = null; this.vx *= .8; if (t.flying) this.vy = Math.min(this.vy + .3, 2); }
    else if (this.stun <= 0 || t.armor) {
      if (this.state === 'chase') {
        // Walkers only fight you on their own level. If you're above or below them they patrol their platform
        // instead of camping the edge over your head (casters and bosses still engage from anywhere).
        const sameLevel = Math.abs((player.y + player.h / 2) - (this.y + this.h / 2)) < 34;
        if (awake && (t.flying || t.ranged || this.isBoss || sameLevel)) {if(!this.adaptiveAttack())t.ai(this, dt);}
        else if (!t.flying && this.onGround) this.patrol();
        else if (t.flying && !awake) this.idleDrift();
        else this.vx *= .8;
      }
      else this.runAttack(dt);
    }
    // physics
    if (t.flying) {
      this.vx *= .9; this.vy *= .9;
    } else {
      this.vy += .5; this.vy = Math.min(this.vy, 13);
    }
    // walkers stop at ledges and wait for you instead of stepping off (a hit can still knock them off)
    if (this.knockT > 0) this.knockT -= dt;
    if (!t.flying && this.onGround && this.vx && !(this.knockT > 0)) {
      const ahead = this.wx + Math.sign(this.vx) * (this.w / 2 + 2) + this.vx;
      if (!groundAt(ahead, this.y + this.h / 2)) this.vx = 0;
    }
    this.wx += this.vx; this.y += this.vy;
    this.wx = Math.max(this.w / 2, Math.min(WORLD_W - this.w / 2, this.wx));
    if (!t.flying) {
      const res = resolveGroundCollision(this.wx, this.y, this.w, this.h, this.vy);
      const was = this.onGround;
      this.y = res.y; this.vy = res.vy; this.onGround = res.onGround;
      pushOutSolids(this, 'wx');
      if (this.y > MAP_H + 80) { this.dead = true; this.deathT = 0; this.fell = true; }   // walked off into a pit
      if (this.onGround && !was && this.atk && this.atk.onLand) this.atk.onLand(this);
      this.vx *= this.onGround ? .8 : .96;
    } else {
      this.y = Math.max(20, Math.min(GROUND - this.h / 2, this.y));   // flyers never sink below the lowest floor
      pushOutSolids(this, 'wx');
    }
    if (this.isBoss) { const pct = Math.ceil(this.hp / this.maxHp * 200) / 2; if (pct !== this.barPct) { this.barPct = pct; const f = document.getElementById('boss-hp-fill'); if (f) f.style.width = pct + '%'; } }
  }
  runAttack(dt) {
    const a = this.atk; this.stateT += dt;
    if (this.state === 'windup') {
      if (a.track) this.face();
      if (a.windupMove) a.windupMove(this, this.prog); else if (this.onGround || this.type.flying) this.vx *= .7;
      if (this.stateT >= a.windup) { this.state = 'active'; this.stateT = 0; if (a.onStart) a.onStart(this); }
      this.traceBlade();
    } else if (this.state === 'active') {
      if (a.move) a.move(this, this.prog, dt);
      this.traceBlade();
      if(a.box&&!this.sharedAttackSent){
        const b=a.box(this);if(b){this.sharedAttackSent=true;emitSharedAttack('melee',this,{x:b.x,y:b.y-b.h/2,w:b.w,h:b.h,dmg:Math.round(a.dmg*this.dmgMul),warn:0,active:Math.max(180,a.active),style:'nova'});}
      }
      if (a.box && !this.hitDone) {
        // sword swings hit only where the traced blade passes; other attacks (charges, slams, bites) use their body box
        let hit;
        if (a.swing && this.type.blade) {
          const pb = playerBox(); hit = this.blade && ptsHitRect(this.blade, pb.x, pb.y, pb.w, pb.h, 2);
          // point blank: hugging a big swinger, the weapon's arc can pass around you — the haft and hands still connect
          if (!hit && this.stateT > a.active * .25) hit = boxHitsPlayer({ x: this.wx + this.dir * (this.w / 2 + 8), y: this.y, w: 20 + this.w * .3, h: this.h * .8 });
        }
        else { const b = a.box(this); hit = b && boxHitsPlayer(b); }
        if (hit) {
          if (a.swing && swingsMeet(this)) { startClash(this); return; }
          this.hitDone = true; const h0 = player.hp; player.takeDmg(Math.round(a.dmg * this.dmgMul), this.wx); if (player.hp < h0 && this.type.elem) player.afflict(this.type.elem); if(player.hp<h0&&this.mutationId==='vampiric')this.hp=Math.min(this.maxHp,this.hp+Math.max(1,Math.round((h0-player.hp)*.6)));
        }
      }
      if (this.stateT >= a.active && !a.untilLand) { this.state = 'recover'; this.stateT = 0; if (a.onEnd) a.onEnd(this); }
    } else {
      this.vx *= .8; if (this.type.flying) this.vy *= .85;
      if (a.recoverMove) a.recoverMove(this, this.prog);
      const {dist,dy}=this.toPlayer();
      if(this.comboCount<this.comboGoal&&this.stateT>=Math.min(a.recover,350)&&dist<120&&Math.abs(dy)<90&&!this.hidden&&!a.noCombo&&!a.untilLand){
        const pool=(this.type.comboPool?.(this)||Object.values(this.type.attacks||{})).filter(x=>x.box&&!x.untilLand&&!x.noCombo&&x!==a.original&&x.active<=500&&x.windup>=250&&x.recover>=250&&!x.onLand);
        const next=pool[(this.comboCount-1)%Math.max(1,pool.length)]||a.original;
        this.comboCount++;this.chaining=true;this.begin(next);this.chaining=false;return;
      }
      if (this.stateT >= a.recover) {
        const chained=this.comboCount>1;
        this.state='chase';this.atk=null;this.comboCount=0;this.comboGoal=1;
        this.cool=chained?Math.max(1000,this.type.rest||700):(this.type.rest||700)*(this.phase3?.75:this.phase2?.85:1)*(.85+Math.random()*.3);
        if(chained)this.comboRest=this.cool;
      }
    }
  }
  // sample this step's blade sweep (sword-wielders only) — used for hits on the knight and for blade locks
  traceBlade() {
    const b = this.type.blade, a = this.atk;
    if (!b || !a || !a.swing) { this.bladePrev = null; return; }
    const k = this.size || 1;                                      // elites are drawn bigger: so is their blade
    const pose = { x: this.wx + this.dir * b.px * k, y: this.y + b.py * k, a: swingAngle(this, b.rest, b.raise, b.follow), ext: 0 };
    const late = this.state === 'windup' && a.windup - this.stateT < 130;
    if (this.state === 'active' || late) this.blade = sweep(this.bladePrev, pose, { dir: this.dir, arm: b.arm * k, r0: (b.r0 || 2) * k, r1: b.len * k, hook: (b.hook || 0) * k });
    this.bladePrev = pose;
  }
  draw() {
    const sx = worldToScreen(this.wx);
    if (sx < -90 || sx > VW + 90) return;
    if (this.dead && this.deathT <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.dead ? this.deathT / 50 : (this.type.alpha ? this.type.alpha(this) : 1);
    const windup = this.state === 'windup', shakeX = windup && this.atk && this.atk.shake ? (Math.random() - .5) * 2.5 : 0;
    const bob = this.type.flying ? Math.sin(this.animT * .11) * 1.5 : 0;
    let dy = 0; if (this.rise > 0) { dy = this.rise / 450 * this.h; ctx.beginPath(); ctx.rect(sx - 40, this.y - 80, 80, this.y + this.h / 2 - (this.y - 80)); ctx.clip(); }
    if (this.bossDef && this.bossDef.aura && !this.dead) glow(sx, this.y, this.bossDef.aura, this.h * .95, .38 + Math.sin(this.animT * .06) * .12);   // a boss's own light
    if (this.elite && !this.dead) {                                       // elite: golden aura and name
      glow(sx, this.y + this.h * .1, this.mutation?.color||'#ffaa22', this.h * .7, .35 + Math.sin(this.animT * .08) * .1);
      ctx.save(); ctx.font = 'bold 9px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.fillStyle = this.mutation?.color||'#ffcc55';
      ctx.fillText('★ '+(this.mutation?.label||'Elite')+' ' + (this.name || this.type.label || ''), sx, this.y - this.h / 2 - 14); ctx.restore();
    }
    ctx.translate(sx + shakeX + (this.hitFlash > 0 ? (Math.random() - .5) * 4 : 0), this.y + bob + dy); ctx.scale(this.dir * this.size, this.size);
    this.type.draw(ctx, this);
    if (this.hitFlash > 0 || (windup && Math.floor(this.stateT / 70) % 2 === 0 && this.atk.windup >= 300)) {
      // hit flash / wind-up blink: re-draw the same shapes additively (cheap; canvas `filter` stalls badly)
      ctx.globalCompositeOperation = 'lighter';
      this.type.draw(ctx, this); if (this.hitFlash > 0) this.type.draw(ctx, this);
      ctx.globalCompositeOperation = 'source-over';
    }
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
export function swingAngle(e, rest = .9, raise = -2.3, follow = 1.35) {
  if (S.clash && !S.clash.result && S.clash.e === e) return -.6 + Math.sin(e.animT * .9) * .05;
  const a = e.atk; if (!a || !a.swing) return rest + Math.sin(e.animT * .06) * .05;
  const p = e.prog;
  if (e.state === 'windup') return lerp(rest, raise, ease(p));
  if (e.state === 'active') return lerp(raise, follow, ease(p));
  return lerp(follow, rest, p);
}
export function slashFx(e, sx, r, col) {                // arc trail while a swing is active
  if (e.state !== 'active' || !e.atk.swing || (S.clash && S.clash.e === e)) return;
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
  const p = playerBox();
  if (Math.abs(player.x - e.wx) < radius && Math.abs((p.y + p.h / 2) - (e.y + e.h / 2)) < 20) { const h0 = player.hp; player.takeDmg(dmg, e.wx); if (player.hp < h0 && e.type?.elem) player.afflict(e.type.elem); }
}
export function drawRing(e, sx) {
  if (!e.ring) return; const g = e.ring;
  const k = 1 - g.life / 260; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = g.col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(sx, e.y + e.h / 2, 10 + k * g.max, 4 + k * 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}
export function shoot(e, ang, speed, opts) {
  const shot={ wx: e.wx + Math.cos(ang) * 14, y: e.y - 8 + Math.sin(ang) * 14, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 6, dmg: 12, col: '#bb55ff', life: 220, homing: 0, ...opts };
  enemyShots.push(shot);
  const {wx,y,vx,vy,r,dmg,col,life,grav,roll,elem}=shot;emitSharedAttack('shot',e,{x:wx,y,vx,vy,r,dmg,col,life,grav,roll,elem});
}
// ground enemies climb after the player: hop onto the platform above when close enough
export function climb(e) {
  const { dx, dy } = e.toPlayer();
  if (e.onGround && e.jumpCD <= 0 && dy < -45 && Math.abs(dx) < 140 && player.onGround) { e.vy = -10.8; e.vx = Math.sign(dx) * 2.4; e.jumpCD = 1400; return true; }
  return false;
}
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
