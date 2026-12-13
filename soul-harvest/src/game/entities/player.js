import {sharedDamageMultiplier} from '../sharedCombat.js';
// The knight: movement, jumping, dashing, crouching, melee timeline, damage, levelling; and the melee move sets.
import { damageTaken, poise } from '../combat/attrs.js';
import { bbox, sweep } from '../combat/blade.js';
import { dizzy } from '../combat/clash.js';
import { cheatDeath, wardAbsorb } from '../combat/classes.js';
import { creatureGuard } from '../combat/creatureSkills.js';
import { blinkTarget, defenseNow, guardBlock } from '../combat/defense.js';
import { chargeUpdate, fireRateBonus, reachBonus, unstoppable } from '../combat/mastery.js';
import { autoFire, canFire, fireShots, reloadPose } from '../combat/ranged.js';
import { formHaste } from '../combat/soulforms.js';
import { held, taps } from '../core/input.js';
import { GROUND, MAP_H, S, WORLD_W, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, notif, updateCam, worldToScreen } from '../core/util.js';
import { game } from '../game.js';
import { restAngle } from '../gear.js';
import { FAR_SHOULDER, HIT_ARM, HIT_FAR_ARM, LIFT, OFF_DAGGER, SHOULDER, drawHero, whipWorldPose } from '../hero.js';
import { dashCDMult, gearAttackSpeed, guardHit, onDodge, soulPhase } from '../loot/effects.js';
import { onFinisher } from '../loot/soulweapon.js';
import { levelUpBanner, showMsg, updateHP, updateMP, updatePotions, updateSkillCD, updateXP } from '../ui/hud.js';
import { platforms, pushOutSolids, resolveGroundCollision, solidUnder } from '../world/level.js';

// ── PLAYER ────────────────────────────────────────
export const PLAYER_BASE_HP = 120;
// Whip strikes need time for the cord to load and settle. Keep the crack
// itself fast, while making both ground swings and the air spin readable.
function whipTiming(def) {
  const air=def.whipStyle==='helicopter';
  const wind=Math.round(def.a0*(air?.72:1.25));
  const active=Math.round((def.a1-def.a0)*(air?.85:1.12));
  const recovery=Math.round(Math.max(0,def.dur-def.a1)*(air?.65:1.25));
  const a0=wind,a1=wind+active;
  return {...def,a0,a1,dur:a1+Math.max(air?60:85,recovery)};
}
const chainAt=d=>d.a1+(d.chainDelay ?? (d.whipStyle==='underhand'||d.whipStyle==='overhand'?85:25));
// Map re-timed multi-hit moves onto their original hit-reset boundaries.
function rehitTick(d,t) {
  const q=d.rehitSource;
  if(!q)return Math.floor(t/d.rehit);
  const mapped=t<=d.a0?t*q.a0/Math.max(1,d.a0):
    t<=d.a1?q.a0+(t-d.a0)*(q.a1-q.a0)/Math.max(1,d.a1-d.a0):
    q.a1+(t-d.a1);
  return Math.floor(mapped/q.interval+1e-9);
}
// XP to go from level L to L+1: grows gently so levels keep pace with the regions (rather than 1.4x per level)
export const xpFor = L => Math.round(30 + 12 * L + .7 * L * L);
export const player = {
  x: 200, y: GROUND - 40, w: 22, h: 36,
  vx: 0, vy: 0, dir: 1, onGround: false,
  hp: PLAYER_BASE_HP, maxHp: PLAYER_BASE_HP,
  atkCD: 0, dashCD: 0, dashing: false, dashDir: 1, dashT: 0,
  iframes: 0, wraith: false,
  atkBox: null, atkT: 0, combo: 0, comboT: 0,
  animT: 0, level: 1, xp: 0, xpNext: xpFor(1), souls: 0,
  dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0,

  takeDmg(d, fromX) {
    if (this.dead) return;
    if (fromX !== undefined) d = Math.max(1, Math.round(d * S.foeDmg * sharedDamageMultiplier()));   // enemies hit harder in higher-level regions
    if (this.dodgeT > 0) {                                   // dash = dodge: attacks during it (and just after) miss
      if (!this.dodged) {
        this.dodged = true; onDodge(); addPart(this.x, this.y, '#9fd4ff', 6, 3);
        if (this.stepT > 0) { this.dashCD = 0; this.mp = Math.min(this.maxMp, this.mp + 5); updateMP(); floatTxt(this.x, this.y - 40, 'PERFECT', '#bfffe0'); }   // sidestep
        else floatTxt(this.x, this.y - 40, 'DODGE', '#9fd4ff');
      }
      return;
    }
    if (fromX !== undefined && this.guarding) { const g = guardBlock(this, d, fromX); if (g === 0) { updateMP(); return; } if (g > 0) { d = g; this.iframes = Math.max(this.iframes, 300); fromX = undefined; } }   // Guard
    if (this.wraith || this.iframes > 0) return;
    if (soulPhase()) { this.iframes = 500; return; }                        // Wraith-infused marble
    if (creatureGuard(fromX)) { this.iframes = 500; return; }                // Brass Bulwark blocks; Radiant Aegis smites
    d = wardAbsorb(guardHit(damageTaken(d)), fromX);                           // armor DEF blocks a flat part, then VIT a percentage; Iron Bastion soaks the rest
    if (d <= 0) { this.iframes = 400; return; }
    if (this.hp - d <= 0 && cheatDeath()) return;                              // Unbreakable
    this.hp = Math.max(0, this.hp - d);
    this.iframes = 800;
    if (fromX !== undefined) {                                  // knocked back, swing interrupted
      this.hang = null; this.climb = null; this.grabCD = 400;
      const s = this.x === fromX ? -this.dir : Math.sign(this.x - fromX), po = poise();
      this.vx = s * 5.5 * (1 - po); this.vy = Math.min(this.vy, -3.5 * (1 - po)); if (po < .5) this.onGround = false;   // poise: knocked back less
      const armored = (this.atk && this.atk.def.id === 'tech') || (unstoppable() && this.atk && !this.atk.def.shot) || (S.ATK.trait.armor && this.atk && !this.atk.def.shot && this.atk.t < this.atk.def.a1 && d < this.maxHp * .35);   // greatsword: the swing keeps going
      const tank = armored || (po >= .3 && d < this.maxHp * .2);        // with enough poise a light hit doesn't break your swing
      if (!tank) { this.atk = null; this.atkBox = null; this.plunging = false; } else floatTxt(this.x, this.y - 52, 'POISE', '#c8d8e8');
      this.squash = .5 * (1 - po);
      S.hitStop = Math.max(S.hitStop, 60); shake.t = Math.max(shake.t, 6);
    }
    floatTxt(this.x, this.y - 38, '-' + d, '#ff4444');
    addPart(this.x, this.y, '#cc2222', 8); flash('#330000', .45, 5);
    updateHP();
    if (this.hp <= 0) { this.hp = 0; this.dead = true; showMsg('YOU DIED'); }
  },

  drinkPotion(kind) {
    if (this.dead || this.potionCD > 0) return;
    if (this.potions[kind] <= 0) { notif(kind === 'hp' ? 'No health potions' : 'No mana potions'); return; }
    if (kind === 'hp' && this.hp >= this.maxHp) { notif('Already at full HP'); return; }
    if (kind === 'mp' && this.mp >= this.maxMp) { notif('Mana already full'); return; }
    this.potions[kind]--; this.potionCD = 400;
    if(kind==='hp'){this.potionSerial=(this.potionSerial||0)+1;this.lastHealthPotion=this.clock;}
    if (kind === 'hp') { const a = Math.min(this.maxHp - this.hp, Math.max(1,Math.round(Math.max(40, Math.round(this.maxHp * .4))*(S.curses?.includes('heal')?.4:1)))); this.hp += a; floatTxt(this.x, this.y - 44, '+' + a + ' HP', '#55ff88'); addPart(this.x, this.y, '#ff5566', 14, 3); }
    else { const a = Math.min(this.maxMp - this.mp, Math.max(1,Math.round(Math.max(30, Math.round(this.maxMp * .5))*(S.curses?.includes('mana')?.4:1)))); this.mp += a; floatTxt(this.x, this.y - 44, '+' + a + ' MP', '#66aaff'); addPart(this.x, this.y, '#5588ff', 14, 3); }
    updateHP(); updateMP(); updatePotions();
  },

  gainXP(amount) {
    if(S.mode==='practice')return;
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext; this.level++; this.xpNext = xpFor(this.level);
      // World refreshStats already computes the new HP/MP caps from level.
      if(S.onLevel){S.onLevel();this.hp=Math.min(this.maxHp,this.hp+5);}
      else {this.maxHp+=15;this.maxMp+=6;this.hp=Math.min(this.maxHp,this.hp+20);}
      this.mp=this.maxMp;updateHP();updateMP();levelUpBanner();
    }
    updateXP();
    if (S.onXP) S.onXP();                                         // adventures check level requirements
  },

  // motion + combat state
  atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true,
  crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, clock: 0, lastDownTap: -1e9, dodgeT: 0, dodged: false, stunT: 0, chillT: 0, dot: null,
  ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null,

  update(dt) {
    if (this.dead) return;
    let whipFrame=null;
    this.animT++;
    if (this.dashCD > 0) this.dashCD -= dt;
    if (this.iframes > 0) this.iframes -= dt;
    if (this.dodgeT > 0) this.dodgeT -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.comboStep = 0; } }
    if (this.potionCD > 0) this.potionCD -= dt;
    if (this.castT > 0) this.castT -= dt;
    if (this.wraith && this.animT % 4 === 0) this.ghosts.push({ x: this.x, y: this.y, dir: this.dir, life: 10 });
    if (this.wraithT > 0) { this.wraithT -= dt; this.iframes = Math.max(this.iframes, 50); if (this.wraithT <= 0) this.wraith = false; }
    if (this.mp < this.maxMp) { this.mp = Math.min(this.maxMp, this.mp + dt * .006); updateMP(); }   // 6 MP / second
    if (this.coyote > 0) this.coyote -= dt;
    if (this.jumpBuf > 0) this.jumpBuf -= dt;
    if (this.buffer > 0) { this.buffer -= dt; if (this.buffer <= 0) this.queued = 0; }
    this.clock += dt;
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt / 380);
    if (this.shock) { this.shock.life -= dt; if (this.shock.life <= 0) this.shock = null; }
    for (let i = 0; i < game.skillCD.length; i++) if (game.skillCD[i] > 0) { game.skillCD[i] -= dt; updateSkillCD(i); }
    for (let i = game.timers.length - 1; i >= 0; i--) { const tm = game.timers[i]; tm.t -= dt; if (tm.t <= 0) { game.timers.splice(i, 1); tm.fn(); } }
    for (let i = this.ghosts.length - 1; i >= 0; i--) if (--this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    this.squash *= .78;

    if (this.stunT > 0) { this.stunT -= dt; clearTaps(); }
    if (this.chillT > 0) { this.chillT -= dt; if (Math.random() < .2) addPart(this.x + (Math.random() - .5) * 16, this.y, '#cfefff', 1, .6); }
    if (this.dot && (this.dot.t -= dt) > 0) { if ((!this.stonePose||this.stonePose.done) && (this.dot.k += dt) >= 600) { this.dot.k = 0; this.hp = Math.max(1, this.hp - this.dot.d); floatTxt(this.x, this.y - 40, '-' + this.dot.d, this.dot.col); updateHP(); } } else this.dot = null;
    const petrified=!!this.stonePose&&!this.stonePose.done;
    if(petrified){this.vx=0;this.atk=null;this.atkBox=null;this.buffer=0;this.queued=0;this.jumpBuf=0;this.guarding=false;this.coyote=0;clearTaps();}
    const ok = !(this.stunT > 0)&&!petrified;
    chargeUpdate(dt, !!held.attack, S.ATK.type==='staff' && (!!held.up || !!held.down || this.atk?.def.shot?.kind==='summon'), !ok||!!taps.dash||!!taps.jump);                                    // weapon mastery: hold Attack for techniques
    const left = ok && held.left, right = ok && held.right, down = ok && held.down, jumpHeld = ok && held.jump;
    if (taps.jump) this.jumpBuf = 130;
    // a press during a swing is held until the next hit can chain, so slow weapons don't drop the combo
    if (taps.attack) { const a = this.atk; if (a && this.buffer > 0) this.queued = 1; this.buffer = a && !this.plunging ? Math.max(240, chainAt(a.def) - a.t + 160) : 240; }
    const dashTap = taps.dash, downTap = taps.down, upTap = taps.up;
    clearTaps();

    // ledge grab (needs the ability): hang from an edge, Up / Jump to climb, Down to let go
    if (this.climb) {
      const c = this.climb; c.t += dt; const k = Math.min(1, c.t / 170), e = 1 - (1 - k) * (1 - k);
      this.x = c.x0 + (c.x1 - c.x0) * e; this.y = c.y0 + (c.y1 - c.y0) * (k < .6 ? e / .84 : 1);
      this.vx = 0; this.vy = 0; this.jumpBuf = 0;
      if (k >= 1) { this.y = c.y1; this.climb = null; this.onGround = true; this.squash = .35; }
      return;
    }
    if (this.hang) {
      const h = this.hang; h.x = h.side > 0 ? h.p.wx : h.p.wx + h.p.w; h.top = h.p.y;   // follows a moving ledge
      this.vx = 0; this.vy = 0; this.atk = null; this.atkBox = null; this.dir = h.side;
      this.x = h.x - h.side * (this.w / 2 + 1); this.y = h.top + this.h / 2 - 4;
      const toward = h.side > 0 ? right && !left : left && !right;
      h.held = toward ? (h.held || 0) + dt : 0;
      if (this.jumpBuf > 0 || upTap || h.auto || h.held >= 260) {   // pull yourself up (one-way ledges at once; others if you keep pushing in)
        this.hang = null; this.jumpBuf = 0;
        this.climb = { t: 0, x0: this.x, y0: this.y, x1: h.x + h.side * (this.w / 2 + 3), y1: h.top - this.h / 2 - .5 };
        addPart(h.x, h.top, '#a89880', 4, 2);
      } else if (downTap || (h.side > 0 ? left && !right : right && !left)) { this.hang = null; this.grabCD = 300; this.vy = 1; }
      else if (dashTap) { this.hang = null; this.grabCD = 300; }       // dash away from the wall below
      if (this.hang || this.climb) return;
    }

    // double-tap down (or down + jump) on a floating platform drops through it
    // Drops through only the one-way ledge underfoot; keep holding down after the drop to also pass the ones below.
    const standingOn = () => platforms.find(pl => pl.kind === 'plat' && Math.abs(this.y + this.h / 2 - pl.y) < 1.5 && this.x + this.w / 2 > pl.wx && this.x - this.w / 2 < pl.wx + pl.w);
    const feet = this.y + this.h / 2, solidFloor = platforms.some(q => q.kind === 'solid' && !q.off && this.x > q.wx + 4 && this.x < q.wx + q.w - 4 && Math.abs(feet - q.y) < 2);
    const onPlatform = this.onGround && !!standingOn() && !solidFloor;   // only real solid ground blocks the drop (solidUnder also counts the ledge itself)
    const dropThrough = () => {
      this.dropPlat = standingOn() || null; this.dropHold = true; this.onGround = false; this.coyote = 0; this.y += 3; this.vy = 2; this.crouching = false;
      this.atk = null; this.atkBox = null; addPart(this.x, this.y + 18, '#5a4a6a', 5, 2);
    };
    if (downTap) {
      if (onPlatform && this.clock - this.lastDownTap < 320 && !this.dashing) { dropThrough(); this.lastDownTap = -1e9; }
      else this.lastDownTap = this.clock;
    }

    // the defense button (combat/defense.js): Dash by default; Guard / Slide / Sidestep / Blink once found
    const dmove = defenseNow(), cdOf = base => Math.max(base * .4, (base + S.kit.stats.dashCD) * dashCDMult());
    this.guarding = dmove === 'guard' && ok && held.dash && !this.atk && !this.hang && !this.climb && !this.dead;
    if (this.guarding && !this.wasGuarding) { this.guardStart = this.clock; addPart(this.x + this.dir * 14, this.y - 4, '#c8d8e8', 4, 2); }
    this.wasGuarding = this.guarding;
    if (this.stepT > 0) this.stepT -= dt;
    if (dashTap && dmove !== 'guard' && this.dashCD <= 0 && !this.plunging && (this.onGround || this.airDash)) {
      const grounded = this.onGround;
      if (!grounded) this.airDash = false;
      if (left && !right) this.dir = -1; else if (right && !left) this.dir = 1;
      this.atk = null; this.atkBox = null; this.dodged = false; this.cling = 0;
      if (dmove === 'sidestep') {                            // hop back, keep facing
        this.vx = -this.dir * 5.2; this.vy = grounded ? -3.2 : Math.min(this.vy, -2); this.onGround = false; this.wallKick = 170;
        this.stepT = 300; this.dodgeT = 300; this.dashCD = cdOf(380);
        for (let i = 0; i < 3; i++) this.ghosts.push({ x: this.x + this.dir * i * 6, y: this.y, dir: this.dir, life: 10 - i * 2 });
        addPart(this.x, this.y + 14, '#bfffe0', 6, 2);
      } else if (dmove === 'blink') {                        // teleport ahead through enemies
        const tx = blinkTarget(this, 130);
        for (let i = 0; i < 5; i++) this.ghosts.push({ x: this.x + (tx - this.x) * i / 5, y: this.y, dir: this.dir, life: 14 - i });
        addPart(this.x, this.y, '#d8b8ff', 12, 3); this.x = tx; addPart(this.x, this.y, '#d8b8ff', 14, 4);
        this.vx = this.dir * 2; this.vy = Math.min(this.vy, 0); this.dodgeT = 260; this.dashCD = cdOf(950); flash('#1a0a2a', .14);
      } else if (dmove === 'slide' && grounded) {           // long, low, untouchable
        this.dashing = true; this.sliding = true; this.dashDir = this.dir; this.dashT = 280; this.dashCD = cdOf(700);
        this.dodgeT = 300; this.squash = .4;
        addPart(this.x, this.y + 16, '#8a7a6a', 10, 3);
      } else {                                               // dash (and Slide in the air: a short air dash)
        const short = dmove === 'slide';
        this.dashing = true; this.sliding = false; this.dashDir = this.dir; this.dashT = short ? 110 : 150; this.dashCD = cdOf(short ? 700 : 600);
        this.dodgeT = short ? 220 : 300;                     // whole dash + a short grace after it
        addPart(this.x, this.y + 14, '#556688', 8, 3); flash('#001122', .12);
      }
    }

    if (this.dashing) {
      this.dashT -= dt;
      if (this.sliding) {                                   // slide: hugs the ground, eases out
        this.vx = this.dashDir * (4.5 + 5 * Math.max(0, this.dashT) / 280); this.vy = Math.max(this.vy, 0); this.squash = Math.max(this.squash, .3);
        if (this.animT % 3 === 0) addPart(this.x - this.dashDir * 8, this.y + 18, '#8a7a6a', 1, 1.5);
      } else this.vx = this.dashDir * (6 + 7 * Math.max(0, this.dashT) / 150), this.vy = 0;
      if (this.animT % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, dir: this.dir, life: 12 });
      if (this.dashT <= 0) { this.dashing = false; this.sliding = false; this.vx = this.dashDir * 3.6; }
    } else if (this.plunging) {
      this.vx *= .8; this.vy = 14;
      this.atkBox = { wx: this.x, y: this.y + 14, w: 30, h: 36, dmg: Math.round(24 * S.kit.stats.dmgMult + S.kit.stats.dmg), kb: 5, stop: 40, shake: 4, plunge: true, hit: this.atk.hit };
      if (this.animT % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, dir: this.dir, life: 10 });
    } else {
      this.crouching = down && this.onGround && !this.dropPlat;
      if (this.crouching && this.jumpBuf > 0 && onPlatform) { this.jumpBuf = 0; dropThrough(); }
      const atk = this.atk;
      const locked = atk && atk.t < atk.def.a1 && !S.ATK.trait.jumpCancel;   // can't cancel the swing itself (daggers can)
      const rooted = atk && this.onGround;
      if (!atk && !(this.stepT > 0)) { if (left && !right) this.dir = -1; else if (right && !left) this.dir = 1; }   // a sidestep keeps you facing your foe

      // acceleration-based run with air control
      const maxSpd = 3.7 * (1 + S.kit.stats.speed + formHaste()) * (this.chillT > 0 ? .6 : 1) * (this.atk && S.ATK.trait.castSlow && this.atk.t < this.atk.def.a1 ? S.ATK.trait.castSlow : 1) * (this.mire > 0 && S.kit.ids.feet !== 'mire_treads' ? .55 : 1) * (this.gliding ? 1.25 : 1);   // bog water drags at you
      const target = this.crouching || this.guarding ? 0 : (right ? maxSpd : 0) - (left ? maxSpd : 0);
      if (this.cling) { this.vx = this.cling * .6; this.dir = -this.cling; }   // sliding down a wall, facing out (Mega Man X style)
      else if (rooted) this.vx *= .8;
      else if (this.wallKick > 0) this.wallKick -= dt;          // just kicked off a wall: keep the push for a moment
      else {
        const slick = this.ice > 0 && S.kit.ids.feet !== 'rime_boots';   // ice: slow to start, slow to stop
        const acc = this.onGround ? (slick ? .09 : target === 0 ? .6 : .75) : this.gliding ? .3 : .42;
        this.vx += Math.max(-acc, Math.min(acc, target - this.vx));
      }

      // jump: buffered, coyote time, double jump with a flip
      if (this.jumpBuf > 0 && !locked) {
        if (this.onGround || this.coyote > 0) {
          this.atk = null; this.atkBox = null;
          this.vy = -10.5; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.squash = -.7;
          addPart(this.x, this.y + 18, '#9966aa', 6, 3);
        } else if ((this.cling || this.wallT > 0) && S.abilities.has('walljump')) {
          // wall kick (Mega Man X style). Still holding toward the wall: a short kick up and out, and you swing
          // straight back onto it higher up — chain kicks to climb. Not holding toward it: a long kick across, to
          // reach the other wall of a shaft and bounce wall to wall.
          const wd = this.cling || this.wallDir, toward = wd > 0 ? right && !left : left && !right;
          this.atk = null; this.atkBox = null; this.cling = 0; this.wallT = 0; this.jumpBuf = 0; this.clingCD = toward ? 50 : 120;
          if (toward) { this.vy = -9.4; this.vx = -wd * 1.8; this.wallKick = 50; this.kickRise = 260; }
          else { this.vy = -9.6; this.vx = -wd * 5.4; this.wallKick = 130; this.kickRise = 180; }
          this.dir = -wd;
          this.airJumps = 1; this.airDash = true; this.squash = -.5;
          addPart(this.x + this.wallDir * 10, this.y + 4, '#c8b8a8', 8, 3);
        } else if (this.airJumps > 0) {
          this.atk = null; this.atkBox = null;
          this.airJumps--; this.vy = -9.5; this.jumpBuf = 0; this.flip = 1; this.squash = -.5;
          addPart(this.x, this.y + 16, '#bb88ff', 10, 4);
        }
      }

      // attack timeline: wind-up → active → recovery (chainable)
      if (this.atk) {
        const a = this.atk, d = a.def;
        const prevT = a.t;
        a.t += dt * (1 + gearAttackSpeed() + fireRateBonus() + (S.ATK.trait.mana ? (S.kit.stats.castSpeed || 0) / 100 : 0));
        if (d.rehit && rehitTick(d,a.t) !== rehitTick(d,prevT)) a.hit.clear();     // mastery spins hit again
        if (d.onCut && !a.cutDone && a.t >= d.a1) { a.cutDone = true; d.onCut(); }   // casting speed speeds staff / wand casts                          // attack speed from gear (and Frenzy)
        if (d.shot) {                                                  // ranged / magic: loose the shot at the release time
          const fires = d.fires || [d.a0]; a.fired = a.fired || 0;
          while (a.fired < fires.length && a.t >= fires[a.fired]) { a.fired++; a.lunged = true; fireShots(this, d); }
          this.atkBox = null;
        } else if (!a.lunged && a.t >= d.a0) {
          a.lunged = true;
          if (d.heavy) onFinisher(d);                                  // soul-infused weapon: the finisher releases the soul
          if (this.onGround) this.vx = this.dir * d.lunge;
          if (d.rise && !this.riseUsed) {                             // Rising Dragon: leap up with the fist
            this.vy = -d.rise; this.vx = this.dir * (d.drift || 0); this.onGround = false; this.riseUsed = true; this.flip = 0;
            addPart(this.x, this.y + 16, '#ffd27a', 10, 4); shake.t = Math.max(shake.t, 3);
          }
          addPart(this.x + this.dir * 30, this.y + d.oy, d.heavy ? '#ffaa44' : '#e8d8b0', d.heavy ? 10 : 5, d.heavy ? 6 : 4);
          if (d.heavy) shake.t = Math.max(shake.t, 3);
        }
        if (d.shot) { /* no blade to trace */ } else if (a.t >= d.a0 && prevT <= d.a1) {
          // trace every blade from where it was last step to where it is now — hits land only where steel passes
          const pts = [];
          for (const b of this.blades()) {
            const previous=a.prev[b.key]||b.at(d.a0);
            sweep(previous,b.pose,b.shape,pts);
            if(b.shape.chain)whipFrame={attack:a,previous,shape:b.shape,len:d.blade};
            a.prev[b.key]=b.pose;
          }
          const bb = bbox(pts);
          this.atkBox = bb ? { pts, wx: (bb.x0 + bb.x1) / 2, y: (bb.y0 + bb.y1) / 2, w: bb.x1 - bb.x0, h: bb.y1 - bb.y0,
                          dmg: d.dmg, kb: d.kb, stop: d.stop, shake: d.shake, heavy: d.heavy, pogo: d.pogo, pull: d.pull, stun: d.stun, launch: d.launch, exec: d.exec, hit: a.hit } : null;
        } else this.atkBox = null;
        if (a.t >= d.dur) { this.atk = null; }
        else if (this.buffer > 0 && a.t >= chainAt(d) && !d.fires) this.startAttack(down);
      }
      if (!this.atk && ok && held.attack && autoFire()) this.buffer = 1;          // machine gun: hold to keep firing
      if (this.buffer > 0 && !this.atk) this.startAttack(down);
    }

    // gravity: snappy fall, short hop when jump is released, brief hang while slashing in the air
    if (!this.dashing && !this.plunging) {
      let g = this.vy > 0 ? .6 : .5;
      if (this.kickRise > 0) this.kickRise -= dt;
      if (this.vy < 0 && !jumpHeld && !(this.kickRise > 0)) g = 1.15;   // short hop, except a wall kick always gets its full height
      if (this.atk && !this.onGround && this.atk.t < this.atk.def.a1) { g = .22; this.vy = Math.min(this.vy, 3); }
      this.vy = Math.min(this.vy + g, 12);
      // Soul Glide (ability): hold Jump while falling to float down slowly
      this.gliding = S.abilities.has('glide') && jumpHeld && this.vy > 1 && !this.onGround && !this.atk && !this.hang && !this.cling && !(this.wallT > 0);
      if (this.cling && this.vy > 0) {                           // slow slide down the wall; Down to slide faster
        this.vy = down ? Math.min(this.vy, 6) : Math.min(this.vy, 1.6);
        if (this.animT % 6 === 0) addPart(this.x + this.cling * 10, this.y + 12, '#8a7a6a', 1, 1);
      }
      if (this.gliding) { this.vy = 1; if (this.animT % 3 === 0) addPart(this.x - this.dir * 8, this.y + 6, Math.random() < .5 ? '#bfe8ff' : '#ffffff', 1, 1); }
    }
    const wasGround = this.onGround, fallV = this.vy;
    this.x += this.vx; this.y += this.vy;
    this.x = Math.max(this.w / 2, Math.min(WORLD_W - this.w / 2, this.x));
    if (!down) this.dropHold = false;
    if (this.dropPlat && this.y - this.h / 2 > this.dropPlat.y + this.dropPlat.h) this.dropPlat = null;   // fully below it
    const res = resolveGroundCollision(this.x, this.y, this.w, this.h, this.vy,
      (this.dropPlat || this.dropHold) ? pl => pl === this.dropPlat || this.dropHold : null);
    if (res.onGround) { this.dropPlat = null; this.dropHold = false; }
    this.y = res.y; this.vy = res.vy; this.onGround = res.onGround;
    const hit = pushOutSolids(this, 'x');
    if (hit.wall && this.dashing) { this.dashing = false; this.vx = 0; this.bonk = 4; }   // bonk: a Breaker Dash still shatters what it hit
    if (this.bonk > 0) this.bonk--;
    if (this.mire > 0) this.mire--;
    if (this.ice > 0) this.ice--;
    // wall slide (needs Wall Jump): pressing into a wall in mid-air slows the fall; jumping kicks off it
    // wall slide (needs Wall Jump): in mid-air, hold toward a wall you're touching to grab it and slide down slowly;
    // let go of the direction to drop off. Jump kicks off it (see the jump above).
    if (this.wallT > 0) this.wallT -= dt;
    if (this.clingCD > 0) this.clingCD -= dt;
    if (S.abilities.has('walljump') && !this.onGround && !this.hang && !this.climb && !this.dashing && !this.plunging && !this.atk && !(this.clingCD > 0)) {
      const side = right && !left ? 1 : left && !right ? -1 : 0;
      if (side && this.wallBeside(side)) { if (!this.cling) { if (this.vy > 0) this.vy = 0; addPart(this.x + side * 10, this.y, '#a89880', 3, 1.5); } this.cling = side; this.wallDir = side; this.wallT = 120; }
      else this.cling = 0;
    } else this.cling = 0;
    if (this.grabCD > 0) this.grabCD -= dt;
    if (S.abilities.has('ledge') && !this.onGround && this.vy > -1.5 && !this.dashing && !this.plunging && !(this.grabCD > 0) && (left !== right)) {
      const side = right ? 1 : -1, reach = this.x + side * this.w / 2, hands = this.y - this.h / 2;
      for (const p of platforms) {
        if (p.spirit || p.cracked || p.off || p.w < 16) continue;
        const ex = side > 0 ? p.wx : p.wx + p.w;                     // the edge nearest you
        if (Math.abs(reach - ex) > 7 || hands < p.y - 8 || hands > p.y + 16) continue;
        if (platforms.some(q => q !== p && q.kind === 'solid' && q.wx < ex + side * 4 + 12 && q.wx + q.w > ex + side * 4 - 12 && q.y < p.y && q.y + q.h > p.y - this.h)) continue;   // no room up there
        this.hang = { p, x: ex, top: p.y, side, auto: p.kind !== 'solid' }; this.airJumps = 1; this.airDash = true; this.wallT = 0;   // floating one-way ledges mantle you straight up — never leave you hanging
        addPart(ex, p.y, '#a89880', 3, 1.5); break;
      }
    }
    if (this.onGround && solidUnder(this.x, this.y + this.h / 2)) this.safe = { x: this.x, y: this.y };   // last firm footing
    if (this.y > MAP_H + 60) {                                    // fell into a pit: hurt, back to the last firm ground
      const s = this.safe || { x: 200, y: GROUND - 40 };
      this.x = s.x; this.y = s.y - 4; this.vx = 0; this.vy = 0; this.takeDmg(15); updateCam(true);
    }
    if (this.onGround) {
      this.coyote = 100; this.airJumps = 1; this.airDash = true; this.flip = 0; this.riseUsed = false;
      if (!wasGround) {
        this.squash = Math.min(1, fallV / 11);
        if (fallV > 6) addPart(this.x, this.y + 18, '#5a4a5a', 5, 3);
        if (this.plunging) this.plungeLand();
        if (this.atk && this.atk.def.id === 'air') { this.atk = null; this.atkBox = null; }
      }
    }

    // body language
    const targetLean = this.onGround && !this.atk ? Math.abs(this.vx) * .045 : (this.dashing ? .25 : 0);
    this.lean += (targetLean - this.lean) * .25;
    if (this.onGround) this.runPhase += Math.abs(this.vx) * .085;
    if (!this.onGround) this.crouching = false;
    this.crouchAmt += ((this.crouching ? 1 : 0) - this.crouchAmt) * .35;
    // Refresh after movement so the hitbox matches the rendered chain.
    if(whipFrame&&this.atkBox&&this.atkBox.hit===whipFrame.attack.hit){
      const a=whipFrame.attack,pose=whipWorldPose(this,a.def,Math.min(a.t,a.def.a1),whipFrame.len);
      const pts=sweep(whipFrame.previous,pose,whipFrame.shape,[]),bb=bbox(pts);
      a.prev.main=pose;
      if(bb)Object.assign(this.atkBox,{pts,wx:(bb.x0+bb.x1)/2,y:(bb.y0+bb.y1)/2,w:bb.x1-bb.x0,h:bb.y1-bb.y0});
    }
  },

  startAttack(down) {
    this.buffer = 0;
    if (!this.onGround && down && S.ATK.type!=='staff') {
      this.plunging = true; this.vx *= .3; this.flip = 0;
      this.atk = { def: S.ATK.plunge, t: 0, hit: new Set(), lunged: true, prev: {} };
      this.atkBox = null; addPart(this.x, this.y, '#ffcc66', 8, 4);
      return;
    }
    if (S.ATK.ranged && !canFire()) return;                  // gun empty: reloading
    let def;
    if (S.ATK.type==='staff' && down) def=S.ATK.crouch;
    else if (held.up && !down) def = S.ATK.up;                 // Up + Attack: rising slash / upward stab (anti-air)
    else if (!this.onGround) {
      def = S.ATK.air;
      // ranged weapons in the air shoot straight ahead; hold forward (left/right) while shooting to aim diagonally down
      if (S.ATK.type!=='staff' && S.ATK.ranged && def.shot && !(held.left || held.right)) def = def.level0 || (def.level0 = { ...def, aim: 0 });   // a level copy of the air shot, made once
    }
    else if (down) def = S.ATK.crouch;
    else if(S.ATK.type==='whip'){
      // Two alternating ground hits. Reuse the existing opener and finisher
      // stats, with distinct animation styles; never mutate the shared moves.
      const chain=S.ATK.combo,step=this.comboStep%2;
      const base=chain[step?chain.length-1:0];
      def={...base,whipStyle:step?'overhand':'underhand'};
      this.comboStep=(step+1)%2;this.combo=step+1;
    }
    else { const n = S.ATK.combo.length; def = S.ATK.combo[this.comboStep % n]; this.comboStep = (this.comboStep + 1) % n; this.combo = this.comboStep === 0 ? n : this.comboStep; }
    if(S.ATK.type==='whip' && def===S.ATK.air){
      // Enough active time for one readable full revolution; existing
      // landing cancellation and one-hit-per-target tracking still apply.
      const a0=Math.max(def.a0,95),a1=Math.max(def.a1,a0+240);
      def={...def,whipStyle:'helicopter',a0,a1,dur:Math.max(def.dur,a1+100)};
    }
    if(S.ATK.type==='whip' && !def.shot && def.id!=='plunge') def=whipTiming(def);
    this.comboT = def.dur + 380;
    this.atk = { def, t: 0, hit: new Set(), lunged: false, prev: {} };
    if (this.queued) { this.queued = 0; this.buffer = chainAt(def) + 160; }   // one extra fast press carries to the next hit
  },

  // elemental enemies leave something behind when they hit you
  afflict(el) {
    if (this.dead) return;
    const tick = Math.max(1, Math.round(this.maxHp * .012));
    if (el === 'ice') { this.chillT = 1500; floatTxt(this.x, this.y - 56, 'CHILLED', '#9fe0ff'); }
    else if (el === 'venom') { this.dot = { t: 3000, d: tick, k: 0, col: '#aaff66' }; floatTxt(this.x, this.y - 56, 'POISONED', '#aaff66'); }
    else if (el === 'fire') this.dot = { t: 2000, d: tick, k: 0, col: '#ffaa44' };
    else if (el === 'lightning') { this.stunT = Math.max(this.stunT, 250); floatTxt(this.x, this.y - 56, 'SHOCKED', '#ffee66'); }
    else if (el === 'void') { const m = Math.min(this.mp, 8); this.mp -= m; updateMP(); if (m) floatTxt(this.x, this.y - 56, '-' + m + ' MP', '#c080ff'); }
    else if (el === 'thorn') { this.chillT = Math.max(this.chillT || 0, 700); floatTxt(this.x, this.y - 56, 'SNARED', '#9aff7a'); }
  },

  plungeLand() {
    this.plunging = false; this.atk = null; this.atkBox = null;
    shake.t = Math.max(shake.t, 12); S.hitStop = Math.max(S.hitStop, 70); flash('#221100', .25);
    this.shock = { x: this.x, y: this.y + 18, life: 320 };
    for (let i = 0; i < 2; i++) { addPart(this.x - 20, this.y + 16, '#8a7a6a', 8, 5); addPart(this.x + 20, this.y + 16, '#ffaa44', 6, 5); }
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.wx - this.x;
      if (Math.abs(dx) < 95 && Math.abs(e.y - this.y) < 55) {
        const d = Math.round((34 + Math.floor(game.spellPow * .5)) * S.kit.stats.dmgMult + S.kit.stats.dmg);
        e.hit(d); floatTxt(e.wx, e.y - 32, '-' + d, '#ff8844'); knock(e, dx >= 0 ? 1 : -1, 9);
      }
    }
  },

  // blade angle along a move's timeline: wind-up pulls back, the strike eases out, then it holds
  moveAngle(d, t) {
    const s = Math.sign(d.to - d.from) || 1, start = d.from - s * .4;
    if (t < d.a0) { const k = t / d.a0; return d.from + (start - d.from) * (1 - (1 - k) * (1 - k)); }
    if (t <= d.a1) { const k = (t - d.a0) / (d.a1 - d.a0); return start + (d.to - start) * (1 - Math.pow(1 - k, 3)); }
    return d.to;
  },
  // stabs drive the hand forward
  moveExt(d, t) {
    if (!d.thrust) return 0;
    if (t < d.a0) return -3 * t / d.a0;
    if (t <= d.a1) {
      const k = (t - d.a0) / (d.a1 - d.a0);
      if (d.jabs) return d.thrust * Math.abs(Math.sin(Math.PI * k * d.jabs));   // repeated quick thrusts: in, back, in again
      return d.thrust * (1 - (1 - k) * (1 - k));
    }
    return Math.max(0, d.thrust * (1 - (t - d.a1) / 90));
  },
  offAngle() {                              // off-hand dagger, when it is the one striking (or both are)
    const a = this.atk; if (!a || !(a.def.off || a.def.both)) return null;
    return this.moveAngle(a.def, a.t) + (a.def.both ? .35 : 0);
  },
  mainExt() { const a = this.atk; return a && !a.def.off ? this.moveExt(a.def, a.t) : 0; },
  offExt() { const a = this.atk; return a && (a.def.off || a.def.both) ? this.moveExt(a.def, a.t) : 0; },
  // every blade that cuts in the current move, as poses for the sweep tracer (see combat/blade.js)
  blades() {
    const a = this.atk, d = a.def, out = [], dir = this.dir;
    const upY = (this.crouchAmt || 0) * 11.5 - LIFT;
    const w = S.kit.gear.weapon;
    if (!d.off) {
      const t = w.type, len = d.blade * (t === 'spear' && d.id !== 'tech' ? reachBonus() : 1);
      const r0 = t === 'scythe' ? len * .55 : t === 'spear' ? len * .45 : t === 'axe' ? len * .5 : t === 'whip' ? 4 : t === 'gauntlets' ? 0 : 3;
      const shape = { dir, arm: HIT_ARM, r0, r1: len + (t === 'axe' ? 5 : 2), hook: t === 'scythe' ? 24 : t === 'axe' ? 10 : 0 };
      // Trace the full flexible centerline, from the first link to the tip.
      const whip=t==='whip' && d.id!=='plunge';
      if(whip){shape.chain=true;shape.arm=0;}
      const at = time => {
        if(whip)return whipWorldPose(this,d,time,len);
        return {x:this.x+dir*SHOULDER.x,y:this.y+upY+SHOULDER.y,a:this.moveAngle(d,time),ext:this.moveExt(d,time)};
      };
      out.push({ key:'main',shape,at,pose:at(Math.min(a.t,d.a1)) });
    }
    if (d.off || d.both) {
      const shape = { dir, arm: HIT_FAR_ARM, r0: 2, r1: OFF_DAGGER + 1, hook: 0 };
      const at = t => ({ x: this.x + dir * FAR_SHOULDER.x, y: this.y + upY + FAR_SHOULDER.y, a: this.moveAngle(d, t) + (d.both ? .35 : 0), ext: this.moveExt(d, t) });
      out.push({ key: 'off', shape, at, pose: at(Math.min(a.t, d.a1)) });
    }
    return out;
  },

  // a solid wall right against your side (side = 1 right, -1 left), covering most of your body
  wallBeside(side) {
    const edge = this.x + side * this.w / 2, top = this.y - this.h / 2 + 6, bot = this.y + this.h / 2 - 6;
    return platforms.some(q => q.kind === 'solid' && !q.off && !q.spirit && Math.abs((side > 0 ? q.wx : q.wx + q.w) - edge) < 3 && q.y < bot && q.y + q.h > top);
  },
  // the top of the wall beside you is within a double jump + grab: go up for it rather than kicking away
  ledgeNear() {
    if (!S.abilities.has('ledge')) return false;
    const ex = this.x + this.wallDir * (this.w / 2 + 1), hands = this.y - this.h / 2;
    return platforms.some(p => p.kind === 'solid' && !p.spirit && ex >= p.wx - 2 && ex <= p.wx + p.w + 2 && p.y < hands && hands - p.y < 120);
  },

  swordAngle() {
    if (this.plunging) return 1.57;
    if (S.clash && !S.clash.result) return -.55 + Math.sin(this.animT * .9) * .04;     // blade raised, pressing into the lock
    if (this.hang) return -1.3;                                   // both hands up on the ledge
    const a = this.atk;
    const rp = !a && reloadPose(); if (rp !== null && rp !== false) return rp;            // gun reload animation
    if (a && a.def.shot) return a.def.aim;                        // ranged: point the weapon where the shot goes
    if (a) return a.def.off ? 1.15 : this.moveAngle(a.def, a.t);
    if (this.dashing) return 2.75;
    if (this.guarding) return -.25;                               // blade held across the body
    if (this.crouching) return .45 + Math.sin(this.animT * .05) * .04;
    if (!this.onGround) return this.vy < 0 ? -1.0 : .4;
    const moving = Math.abs(this.vx) > .8;
    return restAngle(S.kit.gear.weapon.type, moving, moving ? this.runPhase : this.animT * .05);
  },

  draw() {
    // dash / plunge afterimages
    for (const g of this.ghosts) {
      ctx.save(); ctx.globalAlpha = g.life / 12 * .35; ctx.translate(worldToScreen(g.x), g.y); ctx.scale(g.dir, 1);
      ctx.fillStyle = '#4a6acc';
      ctx.beginPath(); ctx.moveTo(-10, -16); ctx.quadraticCurveTo(-20, 4, -14, 20); ctx.lineTo(10, 20); ctx.quadraticCurveTo(14, 4, 10, -16); ctx.closePath(); ctx.fill();
      ctx.fillRect(-6, -26, 12, 12);
      ctx.restore();
    }
    // plunge shockwave
    if (this.shock) {
      const k = 1 - this.shock.life / 320, ssx = worldToScreen(this.shock.x);
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffbb55'; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(ssx, this.shock.y, 20 + k * 90, 6 + k * 14, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    const flicker = this.iframes > 0 && !this.dashing && Math.floor(this.iframes / 80) % 2 === 0 && !this.wraith && !this.stonePose;
    if (flicker) return;
    drawHero(ctx, worldToScreen(this.x), this.y, this, S.kit);
    if (this.guarding) {                                          // a pale ward in front; bright in the parry window
      const sx = worldToScreen(this.x) + this.dir * 16, fresh = this.clock - this.guardStart < 170;
      ctx.save(); ctx.globalAlpha = fresh ? .85 : .45; ctx.strokeStyle = fresh ? '#ffe8a0' : '#c8d8e8'; ctx.lineWidth = fresh ? 3 : 2;
      ctx.beginPath(); ctx.arc(sx - this.dir * 10, this.y - 2, 24, this.dir > 0 ? -1.1 : Math.PI - 1.1 + 0, this.dir > 0 ? 1.1 : Math.PI + 1.1); ctx.stroke(); ctx.restore();
    }
    if (this.stunT > 0) dizzy(worldToScreen(this.x), this.y - 40, this.animT);
  }
};

export function clearTaps() { for (const k in taps) delete taps[k]; }
export function knock(e, dir, kb) {
  const heavy = e.isBoss || e.type.armor;
  e.vx = dir * kb * (e.isBoss ? .25 : e.type.armor ? .4 : 1);
  e.knockT = 300;                                          // knocked: may be pushed off a ledge
  e.stun = heavy ? 80 : 160 + kb * 14;
  e.hitFlash = 110;
  if (!e.type.flying && !heavy && kb >= 8) e.vy = -4.5;
}
