// The knight: movement, jumping, dashing, crouching, melee timeline, damage, levelling; and the melee move sets.
import { dizzy } from '../combat/clash.js';
import { held, taps } from '../core/input.js';
import { GROUND, S, VH, WORLD_W, ctx, shake } from '../core/state.js';
import { addPart, flash, floatTxt, notif, worldToScreen } from '../core/util.js';
import { game } from '../game.js';
import { drawHero } from '../hero.js';
import { levelUpBanner, showMsg, updateHP, updateMP, updatePotions, updateSkillCD, updateXP } from '../ui/hud.js';
import { platforms, resolveGroundCollision } from '../world/level.js';

// ── PLAYER ────────────────────────────────────────
export const PLAYER_BASE_HP = 120;
export const player = {
  x: 200, y: GROUND - 40, w: 22, h: 36,
  vx: 0, vy: 0, dir: 1, onGround: false,
  hp: PLAYER_BASE_HP, maxHp: PLAYER_BASE_HP,
  atkCD: 0, dashCD: 0, dashing: false, dashDir: 1, dashT: 0,
  iframes: 0, wraith: false,
  atkBox: null, atkT: 0, combo: 0, comboT: 0,
  animT: 0, level: 1, xp: 0, xpNext: 30, souls: 0,
  dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0,

  takeDmg(d, fromX) {
    if (this.dead) return;
    if (this.dodgeT > 0) {                                   // dash = dodge: attacks during it (and just after) miss
      if (!this.dodged) { this.dodged = true; floatTxt(this.x, this.y - 40, 'DODGE', '#9fd4ff'); addPart(this.x, this.y, '#9fd4ff', 6, 3); }
      return;
    }
    if (this.wraith || this.iframes > 0) return;
    this.hp = Math.max(0, this.hp - d);
    this.iframes = 800;
    if (fromX !== undefined) {                                  // knocked back, swing interrupted
      const s = this.x === fromX ? -this.dir : Math.sign(this.x - fromX);
      this.vx = s * 5.5; this.vy = Math.min(this.vy, -3.5); this.onGround = false;
      this.atk = null; this.atkBox = null; this.plunging = false; this.squash = .5;
      S.hitStop = Math.max(S.hitStop, 60); shake.t = Math.max(shake.t, 6);
    }
    floatTxt(this.x, this.y - 38, '-' + d, '#ff4444');
    addPart(this.x, this.y, '#cc2222', 8); flash('#330000', .45, 5);
    updateHP();
    if (this.hp <= 0) { this.hp = 0; this.dead = true; showMsg('YOU DIED\nPress R to restart'); }
  },

  drinkPotion(kind) {
    if (this.dead || this.potionCD > 0) return;
    if (this.potions[kind] <= 0) { notif(kind === 'hp' ? 'No health potions' : 'No mana potions'); return; }
    if (kind === 'hp' && this.hp >= this.maxHp) { notif('Already at full HP'); return; }
    if (kind === 'mp' && this.mp >= this.maxMp) { notif('Mana already full'); return; }
    this.potions[kind]--; this.potionCD = 400;
    if (kind === 'hp') { const a = Math.min(this.maxHp - this.hp, Math.max(40, Math.round(this.maxHp * .4))); this.hp += a; floatTxt(this.x, this.y - 44, '+' + a + ' HP', '#55ff88'); addPart(this.x, this.y, '#ff5566', 14, 3); }
    else { const a = Math.min(this.maxMp - this.mp, Math.max(30, Math.round(this.maxMp * .5))); this.mp += a; floatTxt(this.x, this.y - 44, '+' + a + ' MP', '#66aaff'); addPart(this.x, this.y, '#5588ff', 14, 3); }
    updateHP(); updateMP(); updatePotions();
  },

  gainXP(amount) {
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext; this.level++; this.xpNext = Math.floor(this.xpNext * 1.4);
      this.maxHp += 15; this.hp = Math.min(this.maxHp, this.hp + 20); this.maxMp += 6; this.mp = this.maxMp; updateMP(); levelUpBanner();
    }
    updateXP();
  },

  // motion + combat state
  atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true,
  crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, clock: 0, lastDownTap: -1e9, dodgeT: 0, dodged: false, stunT: 0,
  ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null,

  update(dt) {
    if (this.dead) return;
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
    if (this.buffer > 0) this.buffer -= dt;
    this.clock += dt;
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt / 380);
    if (this.shock) { this.shock.life -= dt; if (this.shock.life <= 0) this.shock = null; }
    for (let i = 0; i < 5; i++) if (game.skillCD[i] > 0) { game.skillCD[i] -= dt; updateSkillCD(i); }
    for (let i = game.timers.length - 1; i >= 0; i--) { const tm = game.timers[i]; tm.t -= dt; if (tm.t <= 0) { game.timers.splice(i, 1); tm.fn(); } }
    for (let i = this.ghosts.length - 1; i >= 0; i--) if (--this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    this.squash *= .78;

    if (this.stunT > 0) { this.stunT -= dt; clearTaps(); }
    const ok = !(this.stunT > 0);
    const left = ok && held.left, right = ok && held.right, down = ok && held.down, jumpHeld = ok && held.jump;
    if (taps.jump) this.jumpBuf = 130;
    if (taps.attack) this.buffer = 240;
    const dashTap = taps.dash, downTap = taps.down;
    clearTaps();

    // double-tap down (or down + jump) on a floating platform drops through it
    const onPlatform = this.onGround && this.y + this.h / 2 < GROUND - 1;
    // Drops through only the platform underfoot; keep holding down after the drop to also pass the ones below.
    const standingOn = () => platforms.find(pl => pl.y < GROUND && Math.abs(this.y + this.h / 2 - pl.y) < 1.5 && this.x + this.w / 2 > pl.wx && this.x - this.w / 2 < pl.wx + pl.w);
    const dropThrough = () => {
      this.dropPlat = standingOn() || null; this.dropHold = true; this.onGround = false; this.coyote = 0; this.y += 3; this.vy = 2; this.crouching = false;
      this.atk = null; this.atkBox = null; addPart(this.x, this.y + 18, '#5a4a6a', 5, 2);
    };
    if (downTap) {
      if (onPlatform && this.clock - this.lastDownTap < 320 && !this.dashing) { dropThrough(); this.lastDownTap = -1e9; }
      else this.lastDownTap = this.clock;
    }

    // dash — cancels any attack (Dead Cells style), one air dash per jump
    if (dashTap && this.dashCD <= 0 && !this.plunging && (this.onGround || this.airDash)) {
      if (!this.onGround) this.airDash = false;
      if (left && !right) this.dir = -1; else if (right && !left) this.dir = 1;
      this.atk = null; this.atkBox = null;
      this.dashing = true; this.dashDir = this.dir; this.dashT = 150; this.dashCD = Math.max(250, 600 + S.kit.stats.dashCD);
      this.dodgeT = 300; this.dodged = false;               // whole dash + a short grace after it
      addPart(this.x, this.y + 14, '#556688', 8, 3); flash('#001122', .12);
    }

    if (this.dashing) {
      this.dashT -= dt;
      this.vx = this.dashDir * (6 + 7 * Math.max(0, this.dashT) / 150); this.vy = 0;
      if (this.animT % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, dir: this.dir, life: 12 });
      if (this.dashT <= 0) { this.dashing = false; this.vx = this.dashDir * 3.6; }
    } else if (this.plunging) {
      this.vx *= .8; this.vy = 14;
      this.atkBox = { wx: this.x, y: this.y + 14, w: 30, h: 36, dmg: Math.round(24 * S.kit.stats.dmgMult + S.kit.stats.dmg), kb: 5, stop: 40, shake: 4, plunge: true, hit: this.atk.hit };
      if (this.animT % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, dir: this.dir, life: 10 });
    } else {
      this.crouching = down && this.onGround && !this.dropPlat;
      if (this.crouching && this.jumpBuf > 0 && onPlatform) { this.jumpBuf = 0; dropThrough(); }
      const atk = this.atk;
      const locked = atk && atk.t < atk.def.a1;          // can't cancel during the swing itself
      const rooted = atk && this.onGround;
      if (!atk) { if (left && !right) this.dir = -1; else if (right && !left) this.dir = 1; }

      // acceleration-based run with air control
      const maxSpd = 3.7 * (1 + S.kit.stats.speed);
      const target = this.crouching ? 0 : (right ? maxSpd : 0) - (left ? maxSpd : 0);
      if (rooted) this.vx *= .8;
      else {
        const acc = this.onGround ? (target === 0 ? .6 : .75) : .42;
        this.vx += Math.max(-acc, Math.min(acc, target - this.vx));
      }

      // jump: buffered, coyote time, double jump with a flip
      if (this.jumpBuf > 0 && !locked) {
        if (this.onGround || this.coyote > 0) {
          this.atk = null; this.atkBox = null;
          this.vy = -10.5; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.squash = -.7;
          addPart(this.x, this.y + 18, '#9966aa', 6, 3);
        } else if (this.airJumps > 0) {
          this.atk = null; this.atkBox = null;
          this.airJumps--; this.vy = -9.5; this.jumpBuf = 0; this.flip = 1; this.squash = -.5;
          addPart(this.x, this.y + 16, '#bb88ff', 10, 4);
        }
      }

      // attack timeline: wind-up → active → recovery (chainable)
      if (this.atk) {
        const a = this.atk, d = a.def;
        a.t += dt;
        if (!a.lunged && a.t >= d.a0) {
          a.lunged = true;
          if (this.onGround) this.vx = this.dir * d.lunge;
          addPart(this.x + this.dir * 30, this.y + d.oy, d.heavy ? '#ffaa44' : '#e8d8b0', d.heavy ? 10 : 5, d.heavy ? 6 : 4);
          if (d.heavy) shake.t = Math.max(shake.t, 3);
        }
        if (a.t >= d.a0 && a.t <= d.a1) {
          const back = d.id === 'air' ? .3 : .5;
          this.atkBox = { wx: this.x + this.dir * d.reach * back, y: this.y + d.oy, w: d.reach * (d.id === 'air' ? 1.4 : 1) + 10, h: d.h,
                          dmg: d.dmg, kb: d.kb, stop: d.stop, shake: d.shake, heavy: d.heavy, pogo: d.pogo, hit: a.hit };
        } else this.atkBox = null;
        if (a.t >= d.dur) { this.atk = null; this.atkBox = null; }
        else if (this.buffer > 0 && a.t >= d.a1 + 25) this.startAttack(down);
      }
      if (this.buffer > 0 && !this.atk) this.startAttack(down);
    }

    // gravity: snappy fall, short hop when jump is released, brief hang while slashing in the air
    if (!this.dashing && !this.plunging) {
      let g = this.vy > 0 ? .6 : .5;
      if (this.vy < 0 && !jumpHeld) g = 1.15;
      if (this.atk && !this.onGround && this.atk.t < this.atk.def.a1) { g = .22; this.vy = Math.min(this.vy, 3); }
      this.vy = Math.min(this.vy + g, 12);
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
    if (this.y + this.h / 2 > GROUND + this.h) { this.y = GROUND - this.h / 2; this.vy = 0; this.onGround = true; }
    if (this.y > VH + 80) { this.y = GROUND - 40; this.vy = 0; this.takeDmg(15); }
    if (this.onGround) {
      this.coyote = 100; this.airJumps = 1; this.airDash = true; this.flip = 0;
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
  },

  startAttack(down) {
    this.buffer = 0;
    if (!this.onGround && down) {
      this.plunging = true; this.vx *= .3; this.flip = 0;
      this.atk = { def: S.ATK.plunge, t: 0, hit: new Set(), lunged: true };
      this.atkBox = null; addPart(this.x, this.y, '#ffcc66', 8, 4);
      return;
    }
    let def;
    if (!this.onGround) def = S.ATK.air;
    else if (down) def = S.ATK.crouch;
    else { def = S.ATK.combo[this.comboStep]; this.comboStep = (this.comboStep + 1) % 3; this.combo = this.comboStep === 0 ? 3 : this.comboStep; }
    this.comboT = def.dur + 380;
    this.atk = { def, t: 0, hit: new Set(), lunged: false };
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

  swordAngle() {
    if (this.plunging) return 1.57;
    if (S.clash && !S.clash.result) return -.55 + Math.sin(this.animT * .9) * .04;     // blade raised, pressing into the lock
    const a = this.atk;
    if (a) {
      const d = a.def, s = Math.sign(d.to - d.from), start = d.from - s * .4;
      if (a.t < d.a0) { const k = a.t / d.a0; return d.from + (start - d.from) * (1 - (1 - k) * (1 - k)); }
      if (a.t <= d.a1) { const k = (a.t - d.a0) / (d.a1 - d.a0); return start + (d.to - start) * (1 - Math.pow(1 - k, 3)); }
      return d.to;
    }
    if (this.dashing) return 2.75;
    if (this.crouching) return .45 + Math.sin(this.animT * .05) * .04;
    if (!this.onGround) return this.vy < 0 ? -1.0 : .4;
    const pole = S.kit.gear.weapon.type === 'scythe';
    if (Math.abs(this.vx) > .8) return (pole ? 2.75 : 2.35) + Math.sin(this.runPhase) * .15;
    return (pole ? -1.25 : 1.25) + Math.sin(this.animT * .05) * .05;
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
    const flicker = this.iframes > 0 && !this.dashing && Math.floor(this.iframes / 80) % 2 === 0 && !this.wraith;
    if (flicker) return;
    drawHero(ctx, worldToScreen(this.x), this.y, this, S.kit);
    if (this.stunT > 0) dizzy(worldToScreen(this.x), this.y - 40, this.animT);
  }
};

// ── melee move set ────────────────────────────────
// angles are in the player's facing space: 0 = forward, -π/2 = up, π/2 = down
export const BASE_ATK = {
  combo: [
    { id: 's1', dur: 290, a0: 70,  a1: 145, dmg: 20, reach: 58, h: 42, oy: -4, lunge: 4.5, from: -2.0, to: 1.15, kb: 4,  stop: 50, shake: 2, blade: 34 },
    { id: 's2', dur: 300, a0: 70,  a1: 150, dmg: 24, reach: 58, h: 50, oy: -8, lunge: 4.5, from: 1.3,  to: -2.2, kb: 5,  stop: 55, shake: 3, blade: 34 },
    { id: 's3', dur: 470, a0: 175, a1: 265, dmg: 44, reach: 76, h: 58, oy: -6, lunge: 8.5, from: -3.0, to: 1.6,  kb: 11, stop: 95, shake: 9, blade: 42, heavy: true },
  ],
  crouch: { id: 'crouch', dur: 270, a0: 60, a1: 145, dmg: 18, reach: 60, h: 26, oy: 9, lunge: 1.5, from: -.6, to: 1.25, kb: 4, stop: 45, shake: 2, blade: 34 },
  air:    { id: 'air', dur: 330, a0: 50, a1: 190, dmg: 22, reach: 58, h: 66, oy: 0, lunge: 0, from: -2.7, to: 2.5, kb: 4, stop: 45, shake: 2, blade: 36, pogo: true },
  plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 36, from: 1.57, to: 1.57 },
};

// Each weapon type re-times and re-scales the same move set.
export const WEAPON_FEEL = {
  sword:   { dur: 1,    reach: 1,    dmg: 1,   blade: 1,    kb: 1,    h: 1,   stop: 1 },
  scythe:  { dur: 1.22, reach: 1.35, dmg: 1.3, blade: 1.25, kb: 1.35, h: 1.1, stop: 1.2 },
  daggers: { dur: .68,  reach: .72,  dmg: .62, blade: .62,  kb: .6,   h: .9,  stop: .7 },
};
export function buildMoves(w, st) {
  const f = WEAPON_FEEL[w.type] || WEAPON_FEEL.sword;
  const m = d => ({ ...d, dur: d.dur * f.dur, a0: d.a0 * f.dur, a1: d.a1 * f.dur, reach: d.reach * f.reach, h: d.h * f.h,
    dmg: Math.max(1, Math.round(d.dmg * f.dmg * st.dmgMult + st.dmg)), kb: d.kb * f.kb, blade: Math.round(d.blade * f.blade), stop: d.stop * f.stop });
  return { combo: BASE_ATK.combo.map(m), crouch: m(BASE_ATK.crouch), air: m(BASE_ATK.air), plunge: { ...BASE_ATK.plunge, blade: Math.round(BASE_ATK.plunge.blade * f.blade) } };
}

export function clearTaps() { for (const k in taps) delete taps[k]; }
export function knock(e, dir, kb) {
  const heavy = e.isBoss || e.type.armor;
  e.vx = dir * kb * (e.isBoss ? .25 : e.type.armor ? .4 : 1);
  e.stun = heavy ? 80 : 160 + kb * 14;
  e.hitFlash = 110;
  if (!e.type.flying && !heavy && kb >= 8) e.vy = -4.5;
}
