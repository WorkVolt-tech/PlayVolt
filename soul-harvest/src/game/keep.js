// Soul Harvest — The Crimson Keep. Ported from the single-file HTML build; Phaser drives step().
import { drawHero } from './hero.js';
import { resolveLoadout } from './gear.js';
import { loadBinds, codeMap, primaryLabel } from './controls.js';

export function startKeep({ canvas, loadout, onArmoryKey }) {
  const ctx = canvas.getContext('2d');
  let kit = resolveLoadout(loadout);
  let armoryOpen = false;
  const VW = canvas.width, VH = canvas.height;
  const WORLD_W = 2400;
  const GROUND = 350;

  // ── camera ────────────────────────────────────────
  const cam = { x: 0 };
  function worldToScreen(wx) { return wx - cam.x; }
  function updateCam() {
    const target = player.x - VW / 2;
    cam.x = Math.max(0, Math.min(WORLD_W - VW, target));
  }

  // ── utils ──────────────────────────────────────────
  let flashAlpha = 0, flashColor = '#fff';
  let particles = [], floatTexts = [], soulOrbs = [], projectiles = [];
  let shake = { x: 0, y: 0, t: 0 };

  function flash(c, a, sh = 0) { flashColor = c; flashAlpha = a; if (sh > 0) shake.t = sh; }
  function addPart(wx, y, col, n = 6, spd = 3) {
    for (let i = 0; i < n; i++)
      particles.push({ wx, y, vx: (Math.random() - .5) * spd, vy: (Math.random() - .5) * spd - 1.5, col, life: 28 + Math.random() * 18, size: 1.5 + Math.random() * 2.5 });
  }
  function floatTxt(wx, y, t, col) { floatTexts.push({ wx, y, t, col, life: 55, vy: -1.1 }); }
  let notifTimer = null;
  function notif(msg) {
    const e = document.getElementById('notif'); e.textContent = msg; e.style.opacity = 1;
    clearTimeout(notifTimer); notifTimer = setTimeout(() => e.style.opacity = 0, 2600);
  }
  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax - aw / 2 < bx + bw / 2 && ax + aw / 2 > bx - bw / 2 &&
           ay - ah / 2 < by + bh / 2 && ay + ah / 2 > by - bh / 2;
  }

  // ── soul definitions ──────────────────────────────
  // ── skills (learned from souls) ─────────────────
  // mp: mana per cast · cd: minimum gap between casts (ms) · dmg scales with spell power and the skill's rank.
  // use(g, px, py, dir, k) returns false when there was nothing to affect (no mana is spent then); k = rank damage multiplier.
  const onScreen = e => !e.dead && Math.abs(e.wx - (cam.x + VW / 2)) < VW / 2 + 10;
  const visible = g => g.enemies.filter(onScreen);
  const nearest = (g, px, py, n) => visible(g).sort((a, b) => Math.hypot(a.wx - px, a.y - py) - Math.hypot(b.wx - px, b.y - py)).slice(0, n);
  const SOULS = [
    { id: 'bat',      name: 'Bat Swarm',       icon: '🦇', col: '#8844bb', mp: 16, cd: 500,  xp: 8,  desc: 'Bats strike every enemy on screen',
      use(g, px, py, dir, k) { const t = visible(g); if (!t.length) return false; t.forEach(e => { const d = Math.round((20 + g.spellPow) * k); e.hit(d); floatTxt(e.wx, e.y - 26, '-' + d, '#bb66ff'); projectiles.push({ wx: px, y: py - 10, ex: e.wx, ey: e.y, vx: 0, vy: 0, dmg: 0, col: '#bb66ff', r: 2, life: 14, trail: [], isLightning: true }); addPart(e.wx, e.y, '#8844bb', 8, 4); }); flash('#220044', .3); addPart(px, py, '#8844bb', 16, 5); } },
    { id: 'bone',     name: 'Bone Spike',      icon: '🦴', col: '#ccaa77', mp: 8,  cd: 350,  xp: 5,  desc: '3 bone spikes fly forward',
      use(g, px, py, dir, k) { for (let i = -1; i <= 1; i++) projectiles.push({ wx: px + dir * 30, y: py + i * 14, vx: dir * 9, vy: i * .4, dmg: Math.round((32 + g.spellPow) * k), col: '#ddbb88', r: 6, life: 80, trail: [] }); addPart(px, py, '#ccaa77', 10, 4); } },
    { id: 'ghost',    name: 'Wraith Form',     icon: '👻', col: '#aaccff', mp: 30, cd: 2600, xp: 10, desc: 'Untouchable for 2.5 seconds',
      use(g, px, py) { g.player.wraith = true; g.player.wraithT = 2500; flash('#002244', .4); addPart(px, py, '#aaccff', 20, 4); } },
    { id: 'blood',    name: 'Blood Nova',      icon: '🩸', col: '#cc0033', mp: 24, cd: 600,  xp: 15, desc: 'A ring of blood bolts all around you',
      use(g, px, py, dir, k) { for (let a = 0; a < 12; a++) { const ang = (a / 12) * Math.PI * 2; projectiles.push({ wx: px, y: py, vx: Math.cos(ang) * 9, vy: Math.sin(ang) * 9, dmg: Math.round((38 + g.spellPow) * k), col: '#cc0033', r: 7, life: 45, trail: [] }); } flash('#440000', .5, 8); addPart(px, py, '#cc0033', 20, 6); } },
    { id: 'shadow',   name: 'Shadow Step',     icon: '🌑', col: '#334466', mp: 10, cd: 400,  xp: 6,  desc: 'Teleport behind the nearest enemy and strike',
      use(g, px, py, dir, k) { const [t] = nearest(g, px, py, 1); if (!t) return false; const side = t.wx >= px ? 1 : -1; const nx = Math.max(20, Math.min(WORLD_W - 20, t.wx + side * (t.w / 2 + 22)));
        addPart(px, py, '#334466', 14, 4); g.player.x = nx; g.player.y = Math.min(g.player.y, t.y); g.player.vy = 0; g.player.dir = -side; g.player.iframes = Math.max(g.player.iframes, 300);
        const d = Math.round((26 + g.spellPow) * k); t.hit(d); knock(t, -side, 6); floatTxt(t.wx, t.y - 28, '-' + d, '#8899cc'); addPart(nx, g.player.y, '#334466', 14, 4); flash('#001122', .3); } },
    { id: 'lightning',name: 'Chain Lightning', icon: '⚡', col: '#ffdd33', mp: 18, cd: 500,  xp: 12, desc: 'Arcs through the 5 nearest enemies',
      use(g, px, py, dir, k) { const chain = nearest(g, px, py, 5); if (!chain.length) return false; let fx = px, fy = py - 8;
        chain.forEach((e, i) => { const d = Math.max(8, Math.round(((38 + g.spellPow) - i * 6) * k)); e.hit(d); floatTxt(e.wx, e.y - 26, '-' + d, '#ffee55'); addPart(e.wx, e.y, '#ffdd33', 8, 4); projectiles.push({ wx: fx, y: fy, ex: e.wx, ey: e.y, vx: 0, vy: 0, dmg: 0, col: '#ffee55', r: 2, life: 14, trail: [], isLightning: true }); fx = e.wx; fy = e.y; }); flash('#332200', .35); } },
    { id: 'ice',      name: 'Frost Nova',      icon: '❄️', col: '#88ddff', mp: 16, cd: 600,  xp: 9,  desc: 'Freezes enemies on screen; frozen foes take 40% more damage',
      use(g, px, py, dir, k) { const t = visible(g); if (!t.length) return false; t.forEach(e => { e.frozen = 2500 + 300 * (k - 1) / .2; e.hit(Math.round((14 + g.spellPow) * k)); addPart(e.wx, e.y, '#aaddff', 10, 3); }); flash('#002233', .3); addPart(px, py, '#88ddff', 16, 5); } },
    { id: 'skull',    name: 'Skull Barrage',   icon: '💀', col: '#aaaaaa', mp: 20, cd: 600,  xp: 14, desc: '5 skulls fired forward',
      use(g, px, py, dir, k) { for (let i = 0; i < 5; i++) g.later(i * 110, () => projectiles.push({ wx: player.x + player.dir * 12, y: player.y - 10, vx: player.dir * (8 + Math.random() * 4), vy: (Math.random() - .5) * 4, dmg: Math.round((24 + g.spellPow) * k), col: '#cccccc', r: 8, life: 60, isskull: true, trail: [] })); addPart(px, py, '#aaaaaa', 12, 4); } },
    { id: 'drain',    name: 'Life Drain',      icon: '💜', col: '#cc55cc', mp: 20, cd: 700,  xp: 11, desc: 'Drains enemies on screen and heals you for half the damage',
      use(g, px, py, dir, k) { const t = visible(g); if (!t.length) return false; let dealt = 0;
        t.forEach(e => { const before = e.hp, d = Math.round((22 + g.spellPow) * k); e.hit(d); dealt += before - e.hp; floatTxt(e.wx, e.y - 26, '-' + d, '#dd77dd'); projectiles.push({ wx: e.wx, y: e.y, ex: px, ey: py, vx: 0, vy: 0, dmg: 0, col: '#ee88ee', r: 5, life: 22, trail: [], isDrain: true }); });
        const heal = Math.max(1, Math.round(dealt * .5)), real = Math.min(heal, g.player.maxHp - g.player.hp); g.player.hp += real; updateHP();
        floatTxt(px, py - 48, real > 0 ? '+' + real + ' HP' : 'HP full', '#55ff99'); addPart(px, py, '#55ff99', 14, 4); flash('#220022', .3); } },
    { id: 'fire',     name: 'Hellfire',        icon: '🔥', col: '#ff6600', mp: 22, cd: 600,  xp: 13, desc: 'A burst of fire bolts forward',
      use(g, px, py, dir, k) { for (let i = 0; i < 8; i++) g.later(i * 70, () => projectiles.push({ wx: player.x + player.dir * 10, y: player.y, vx: player.dir * (5 + Math.random() * 6), vy: -3 + Math.random() * 6, dmg: Math.round((30 + g.spellPow) * k), col: '#ff5500', r: 8, life: 44, fire: true, trail: [] })); flash('#440000', .4, 5); addPart(px, py, '#ff6600', 18, 5); } },
  ];
  const SOUL = Object.fromEntries(SOULS.map(x => [x.id, x]));
  // souls needed for each rank (rank 1 = learned); each rank adds 20% damage
  const RANK_AT = [1, 3, 6, 10, 15];
  const rankOf = id => { let r = 0; for (const n of RANK_AT) if (soulInv[id] >= n) r++; return r; };
  const POTION_MAX = 5;
  const soulInv = {};
  SOULS.forEach(s => soulInv[s.id] = 0);

  // ── platforms (world coords) ──────────────────────
  const platforms = [
    { wx: 0,    y: GROUND, w: WORLD_W, h: 40 },
    { wx: 80,   y: 278, w: 120, h: 14 },
    { wx: 260,  y: 230, w: 100, h: 14 },
    { wx: 80,   y: 182, w: 80,  h: 14 },
    { wx: 220,  y: 160, w: 90,  h: 14 },
    { wx: 430,  y: 278, w: 120, h: 14 },
    { wx: 600,  y: 230, w: 100, h: 14 },
    { wx: 760,  y: 278, w: 120, h: 14 },
    { wx: 530,  y: 160, w: 80,  h: 14 },
    { wx: 680,  y: 190, w: 90,  h: 14 },
    { wx: 950,  y: 278, w: 120, h: 14 },
    { wx: 1100, y: 230, w: 100, h: 14 },
    { wx: 1260, y: 278, w: 120, h: 14 },
    { wx: 1000, y: 178, w: 80,  h: 14 },
    { wx: 1150, y: 160, w: 90,  h: 14 },
    { wx: 1450, y: 278, w: 120, h: 14 },
    { wx: 1600, y: 230, w: 100, h: 14 },
    { wx: 1760, y: 278, w: 120, h: 14 },
    { wx: 1500, y: 178, w: 80,  h: 14 },
    { wx: 1650, y: 160, w: 90,  h: 14 },
    { wx: 1950, y: 278, w: 120, h: 14 },
    { wx: 2100, y: 230, w: 100, h: 14 },
    { wx: 2000, y: 178, w: 80,  h: 14 },
    { wx: 2150, y: 155, w: 90,  h: 14 },
  ];

  // ── background stars ──────────────────────────────
  const stars = Array.from({ length: 200 }, () => ({
    wx: Math.random() * WORLD_W, y: Math.random() * 220,
    sz: Math.random() < .8 ? 1 : 2, sp: .5 + Math.random() * 2, off: Math.random() * Math.PI * 2
  }));

  // ── drawing helpers ───────────────────────────────
  function drawTorch(sx, y) {
    ctx.fillStyle = '#3a2008'; ctx.fillRect(sx - 2, y, 4, 12);
    const fl = .7 + Math.sin(Date.now() * .003 + sx) * .3;
    ctx.save(); ctx.globalAlpha = fl * .5;
    const fg = ctx.createRadialGradient(sx, y, 0, sx, y, 13);
    fg.addColorStop(0, 'rgba(255,160,30,1)'); fg.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(sx, y, 13, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = `rgba(255,200,80,${fl})`; ctx.beginPath(); ctx.moveTo(sx - 3, y); ctx.quadraticCurveTo(sx, y - 9, sx + 3, y); ctx.fill();
  }

  function drawBg() {
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#060008'); g.addColorStop(.6, '#0e0014'); g.addColorStop(1, '#040006');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#0a000f';
    for (let i = 0; i < Math.ceil(WORLD_W / 200) + 2; i++) {
      const sx = worldToScreen(i * 200);
      if (sx < -30 || sx > VW + 30) continue;
      ctx.fillRect(sx - 14, 0, 28, VH * .7); ctx.fillRect(sx - 18, 0, 36, 28); ctx.fillRect(sx - 16, 28, 32, 7);
    }
    const moonX = VW * .8;
    const mg = ctx.createRadialGradient(moonX, 55, 4, moonX, 55, 52);
    mg.addColorStop(0, 'rgba(225,215,195,.9)'); mg.addColorStop(.7, 'rgba(180,160,130,.25)'); mg.addColorStop(1, 'transparent');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(moonX, 55, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(225,215,195,.82)'; ctx.beginPath(); ctx.arc(moonX, 55, 36, 0, Math.PI * 2); ctx.fill();
    const now = Date.now();
    for (const s of stars) {
      const sx = worldToScreen(s.wx);
      if (sx < -4 || sx > VW + 4) continue;
      const tw = .4 + Math.sin(now * .001 * s.sp + s.off) * .6;
      ctx.globalAlpha = tw * .7; ctx.fillStyle = '#fff'; ctx.fillRect(sx, s.y, s.sz, s.sz);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlatform(p) {
    const sx = worldToScreen(p.wx);
    if (sx + p.w < 0 || sx > VW) return;
    ctx.fillStyle = '#180820'; ctx.fillRect(sx, p.y, p.w, p.h);
    ctx.fillStyle = '#2c1040'; ctx.fillRect(sx, p.y, p.w, 3);
    ctx.strokeStyle = '#0e0418'; ctx.lineWidth = 1;
    for (let i = 0; i < p.w; i += 28) { ctx.beginPath(); ctx.moveTo(sx + i, p.y); ctx.lineTo(sx + i, p.y + p.h); ctx.stroke(); }
    if (p.h === 14) { drawTorch(sx + 16, p.y - 14); drawTorch(sx + p.w - 16, p.y - 14); }
  }

  // ── collision ─────────────────────────────────────
  function resolveGroundCollision(wx, y, w, h, vy, skip = null) {
    let newY = y, newVY = vy, onGround = false;
    for (const p of platforms) {
      if (skip && p.y < GROUND && skip(p)) continue;
      const el = wx - w / 2, er = wx + w / 2, eb = y + h / 2;
      const pl = p.wx, pr = p.wx + p.w, pt = p.y;
      if (er > pl && el < pr && vy >= 0 && eb >= pt && eb - vy <= pt + 4) {
        newY = pt - h / 2; newVY = 0; onGround = true; break;
      }
    }
    return { y: newY, vy: newVY, onGround };
  }

  // ── PLAYER ────────────────────────────────────────
  const PLAYER_BASE_HP = 120;
  const player = {
    x: 200, y: GROUND - 40, w: 22, h: 36,
    vx: 0, vy: 0, dir: 1, onGround: false,
    hp: PLAYER_BASE_HP + kit.stats.hp, maxHp: PLAYER_BASE_HP + kit.stats.hp,
    atkCD: 0, dashCD: 0, dashing: false, dashDir: 1, dashT: 0,
    iframes: 0, wraith: false,
    atkBox: null, atkT: 0, combo: 0, comboT: 0,
    animT: 0, level: 1, xp: 0, xpNext: 30, souls: 0,
    dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0,

    takeDmg(d) {
      if (this.dead) return;
      if (this.dodgeT > 0) {                                   // dash = dodge: attacks during it (and just after) miss
        if (!this.dodged) { this.dodged = true; floatTxt(this.x, this.y - 40, 'DODGE', '#9fd4ff'); addPart(this.x, this.y, '#9fd4ff', 6, 3); }
        return;
      }
      if (this.wraith || this.iframes > 0) return;
      this.hp = Math.max(0, this.hp - d);
      this.iframes = 700;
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
    crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, clock: 0, lastDownTap: -1e9, dodgeT: 0, dodged: false,
    ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null,

    update(dt) {
      if (this.dead) return;
      this.animT++;
      if (this.dashCD > 0) this.dashCD -= dt;
      if (this.iframes > 0) this.iframes -= dt;
      if (this.dodgeT > 0) this.dodgeT -= dt;
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.comboStep = 0; } }
      if (this.potionCD > 0) this.potionCD -= dt;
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

      const left = held.left, right = held.right, down = held.down, jumpHeld = held.jump;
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
        this.dashing = true; this.dashDir = this.dir; this.dashT = 150; this.dashCD = Math.max(250, 600 + kit.stats.dashCD);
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
        this.atkBox = { wx: this.x, y: this.y + 14, w: 30, h: 36, dmg: Math.round(24 * kit.stats.dmgMult + kit.stats.dmg), kb: 5, stop: 40, shake: 4, plunge: true, hit: this.atk.hit };
        if (this.animT % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, dir: this.dir, life: 10 });
      } else {
        this.crouching = down && this.onGround && !this.dropPlat;
        if (this.crouching && this.jumpBuf > 0 && onPlatform) { this.jumpBuf = 0; dropThrough(); }
        const atk = this.atk;
        const locked = atk && atk.t < atk.def.a1;          // can't cancel during the swing itself
        const rooted = atk && this.onGround;
        if (!atk) { if (left && !right) this.dir = -1; else if (right && !left) this.dir = 1; }

        // acceleration-based run with air control
        const maxSpd = 3.7 * (1 + kit.stats.speed);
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
        this.atk = { def: ATK.plunge, t: 0, hit: new Set(), lunged: true };
        this.atkBox = null; addPart(this.x, this.y, '#ffcc66', 8, 4);
        return;
      }
      let def;
      if (!this.onGround) def = ATK.air;
      else if (down) def = ATK.crouch;
      else { def = ATK.combo[this.comboStep]; this.comboStep = (this.comboStep + 1) % 3; this.combo = this.comboStep === 0 ? 3 : this.comboStep; }
      this.comboT = def.dur + 380;
      this.atk = { def, t: 0, hit: new Set(), lunged: false };
    },

    plungeLand() {
      this.plunging = false; this.atk = null; this.atkBox = null;
      shake.t = Math.max(shake.t, 12); hitStop = Math.max(hitStop, 70); flash('#221100', .25);
      this.shock = { x: this.x, y: this.y + 18, life: 320 };
      for (let i = 0; i < 2; i++) { addPart(this.x - 20, this.y + 16, '#8a7a6a', 8, 5); addPart(this.x + 20, this.y + 16, '#ffaa44', 6, 5); }
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.wx - this.x;
        if (Math.abs(dx) < 95 && Math.abs(e.y - this.y) < 55) {
          const d = Math.round((34 + Math.floor(game.spellPow * .5)) * kit.stats.dmgMult + kit.stats.dmg);
          e.hit(d); floatTxt(e.wx, e.y - 32, '-' + d, '#ff8844'); knock(e, dx >= 0 ? 1 : -1, 9);
        }
      }
    },

    swordAngle() {
      if (this.plunging) return 1.57;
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
      const pole = kit.gear.weapon.type === 'scythe';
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
      drawHero(ctx, worldToScreen(this.x), this.y, this, kit);
    }
  };

  // ── melee move set ────────────────────────────────
  // angles are in the player's facing space: 0 = forward, -π/2 = up, π/2 = down
  const BASE_ATK = {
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
  const WEAPON_FEEL = {
    sword:   { dur: 1,    reach: 1,    dmg: 1,   blade: 1,    kb: 1,    h: 1,   stop: 1 },
    scythe:  { dur: 1.22, reach: 1.35, dmg: 1.3, blade: 1.25, kb: 1.35, h: 1.1, stop: 1.2 },
    daggers: { dur: .68,  reach: .72,  dmg: .62, blade: .62,  kb: .6,   h: .9,  stop: .7 },
  };
  function buildMoves(w, st) {
    const f = WEAPON_FEEL[w.type] || WEAPON_FEEL.sword;
    const m = d => ({ ...d, dur: d.dur * f.dur, a0: d.a0 * f.dur, a1: d.a1 * f.dur, reach: d.reach * f.reach, h: d.h * f.h,
      dmg: Math.max(1, Math.round(d.dmg * f.dmg * st.dmgMult + st.dmg)), kb: d.kb * f.kb, blade: Math.round(d.blade * f.blade), stop: d.stop * f.stop });
    return { combo: BASE_ATK.combo.map(m), crouch: m(BASE_ATK.crouch), air: m(BASE_ATK.air), plunge: { ...BASE_ATK.plunge, blade: Math.round(BASE_ATK.plunge.blade * f.blade) } };
  }
  let ATK = buildMoves(kit.gear.weapon, kit.stats);

  let hitStop = 0;
  function clearTaps() { for (const k in taps) delete taps[k]; }
  function knock(e, dir, kb) {
    const boss = e.isBoss;
    e.vx = dir * kb * (boss ? .25 : 1);
    e.stun = boss ? 80 : 160 + kb * 14;
    e.hitFlash = 110;
    if (!e.type.flying && !boss && kb >= 8) e.vy = -4.5;
  }

  // ── ENEMY CLASS ───────────────────────────────────
  class Enemy {
    constructor(type, wx, y) {
      this.type = type; this.wx = wx; this.y = y;
      this.vx = 0; this.vy = 0; this.dir = -1; this.onGround = false;
      this.dead = false; this.deathT = 0; this.stun = 0; this.hitFlash = 0; this.atkCD = 0; this.animT = 0; this.alertT = 0; this.frozen = 0;
      this.hp = type.hp; this.maxHp = type.hp;
      this.w = type.w || 22; this.h = type.h || 36; this.isBoss = type.isBoss || false;
    }
    hit(d) {
      if (this.dead) return;
      if (this.frozen > 0) d = Math.floor(d * 1.4);
      this.hp = Math.max(0, this.hp - d);
      addPart(this.wx, this.y, '#cc3333', 5, 3);
      if (this.hp <= 0) {
        this.hp = 0; this.dead = true; this.deathT = 50;
        addPart(this.wx, this.y, '#aa3333', 16, 5);
        game.dropLoot(this);
        if (this.isBoss) {
          document.getElementById('boss-bar').style.display = 'none';
          flash('#550000', .8, 14); notif('☩ BOSS SLAIN ☩');
        }
        player.gainXP(this.type.xp || 8);
      }
    }
    canReachPlayer() {
      return Math.abs(player.x - this.wx) < 72 && Math.abs(player.y - this.y) < 50;
    }
    update(dt) {
      if (this.dead) { this.deathT--; return; }
      this.animT++;
      if (this.atkCD > 0) this.atkCD -= dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.frozen > 0) { this.frozen -= dt; return; }
      const stunned = this.stun > 0;
      if (stunned) this.stun -= dt;
      const dx = player.x - this.wx, dist = Math.abs(dx);
      this.dir = dx > 0 ? 1 : -1;
      if (dist < 500) this.alertT = Math.min(this.alertT + 1, 30);
      if (!stunned && this.alertT >= 30) {
        if (dist > 68) this.vx = this.dir * this.type.speed;
        else {
          this.vx *= .7;
          if (this.atkCD <= 0 && this.canReachPlayer()) { this.atkCD = this.type.atkRate; player.takeDmg(this.type.dmg); }
        }
      }
      if (this.type.flying && stunned) { this.vy *= .85; }
      else if (this.type.flying) {
        const dy = player.y - this.y; this.vy = dy * .03;
        this.vx *= .88; if (this.alertT >= 30) this.vx = this.dir * this.type.speed;
      } else {
        this.vy += .5; this.vy = Math.min(this.vy, 13);
      }
      this.wx += this.vx; this.y += this.vy;
      this.wx = Math.max(this.w / 2, Math.min(WORLD_W - this.w / 2, this.wx));
      if (!this.type.flying) {
        const res = resolveGroundCollision(this.wx, this.y, this.w, this.h, this.vy);
        this.y = res.y; this.vy = res.vy; this.onGround = res.onGround;
        if (this.y + this.h / 2 > GROUND + this.h) { this.y = GROUND - this.h / 2; this.vy = 0; this.onGround = true; }
      }
      this.vx *= this.type.flying ? .9 : .82;
      if (this.isBoss) { const f = document.getElementById('boss-hp-fill'); if (f) f.style.width = (this.hp / this.maxHp * 100) + '%'; }
    }
    draw() {
      const sx = worldToScreen(this.wx);
      if (sx < -80 || sx > VW + 80) return;
      if (this.dead && this.deathT <= 0) return;
      ctx.save();
      ctx.globalAlpha = this.dead ? this.deathT / 50 : 1;
      if (this.frozen > 0) { ctx.fillStyle = 'rgba(100,200,255,.18)'; ctx.fillRect(sx - this.w / 2, this.y - this.h / 2, this.w, this.h); }
      const bob = Math.sin(this.animT * .11) * 1.5;
      ctx.translate(sx + (this.hitFlash > 0 ? (Math.random() - .5) * 4 : 0), this.y + bob); ctx.scale(this.dir, 1);
      this.type.draw(ctx, this);
      if (this.hitFlash > 0) {
        // cheap hit flash: re-draw the same shapes additively (canvas `filter` stalls badly with several enemies)
        ctx.globalCompositeOperation = 'lighter';
        this.type.draw(ctx, this); this.type.draw(ctx, this);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      if (!this.dead && this.hp < this.maxHp && !this.isBoss) {
        const bw = 40, bx = sx - bw / 2, by = this.y - this.h / 2 - 10;
        ctx.fillStyle = '#180008'; ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = '#cc2244'; ctx.fillRect(bx, by, bw * (this.hp / this.maxHp), 5);
      }
    }
  }

  // ── ENEMY TYPES ───────────────────────────────────
  const ET = {
    skeleton: {
      hp: 65, speed: 1.3, dmg: 11, atkRate: 1400, xp: 8, w: 20, h: 36, soul: SOULS[1],
      draw(ctx, e) {
        ctx.strokeStyle = '#d4c4a0'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 13); ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, -8 + i * 5); ctx.lineTo(11, -8 + i * 5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -8 + i * 5); ctx.lineTo(-11, -8 + i * 5); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(-7, 28); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(7, 28); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-12, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(13, -2); ctx.stroke();
        ctx.fillStyle = '#d4c4a0'; ctx.beginPath(); ctx.ellipse(0, -22, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0a0005'; ctx.fillRect(-5, -25, 3, 4); ctx.fillRect(2, -25, 3, 4);
        ctx.strokeStyle = '#8a9aaa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13, -4); ctx.lineTo(23, 16); ctx.stroke();
        ctx.fillStyle = '#8a9aaa'; ctx.fillRect(8, -4, 9, 2);
      }
    },
    bat: {
      hp: 38, speed: 2.2, dmg: 8, atkRate: 900, xp: 6, w: 26, h: 22, soul: SOULS[0], flying: true,
      draw(ctx, e) {
        const fl = Math.sin(e.animT * .35) * .45;
        ctx.fillStyle = '#2e0040';
        ctx.save(); ctx.rotate(fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -16, -30, 5); ctx.quadraticCurveTo(-18, 2, 0, 6); ctx.fill(); ctx.restore();
        ctx.save(); ctx.rotate(-fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(22, -16, 30, 5); ctx.quadraticCurveTo(18, 2, 0, 6); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#1e0028'; ctx.beginPath(); ctx.ellipse(0, 2, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff2222'; ctx.beginPath(); ctx.arc(-3, -1, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(3, -1, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    },
    ghost: {
      hp: 50, speed: 1.4, dmg: 14, atkRate: 1600, xp: 10, w: 22, h: 32, soul: SOULS[2], soul2: SOULS[4], flying: true,
      draw(ctx, e) {
        const wv = Math.sin(e.animT * .09) * 3;
        const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 18); gr.addColorStop(0, 'rgba(170,195,255,.9)'); gr.addColorStop(1, 'rgba(70,90,200,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-12, 8 + wv); ctx.quadraticCurveTo(-12, -18, 0, -20); ctx.quadraticCurveTo(12, -18, 12, 8 + wv); ctx.quadraticCurveTo(6, 4, 0, 8 + wv); ctx.quadraticCurveTo(-6, 4, -12, 8 + wv); ctx.fill();
        ctx.fillStyle = '#001133'; ctx.beginPath(); ctx.ellipse(-4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
      }
    },
    blood_knight: {
      hp: 130, speed: 1.1, dmg: 22, atkRate: 1900, xp: 18, w: 26, h: 40, soul: SOULS[3],
      draw(ctx, e) {
        ctx.fillStyle = '#220008'; ctx.fillRect(-13, -22, 26, 42); ctx.fillStyle = '#3e000e'; ctx.fillRect(-10, -20, 20, 36);
        ctx.fillStyle = '#880020'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-8 + i * 8, 20 + Math.sin(e.animT * .05 + i) * 3, 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#160006'; ctx.fillRect(-13, -22, 26, 12); ctx.fillStyle = '#2a000c'; ctx.fillRect(-10, -22, 20, 8); ctx.fillStyle = '#ff0022'; ctx.fillRect(-8, -18, 16, 3);
        ctx.strokeStyle = '#bb0033'; ctx.lineWidth = 4; ctx.shadowColor = '#ff0044'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(14, -24); ctx.lineTo(14, 32); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#7a0020'; ctx.fillRect(10, -6, 8, 3);
      }
    },
    necromancer: {
      hp: 85, speed: .9, dmg: 17, atkRate: 2300, xp: 14, w: 22, h: 38, soul: SOULS[7], soul2: SOULS[6],
      draw(ctx, e) {
        ctx.fillStyle = '#0e0820'; ctx.fillRect(-10, -20, 20, 38); ctx.fillStyle = '#1a1030'; ctx.fillRect(-7, -18, 14, 32);
        ctx.fillStyle = '#0e0820'; ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(0, -34); ctx.lineTo(10, -20); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#9900bb'; ctx.beginPath(); ctx.arc(0, -8, 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = '#cc00ff'; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#ccaaff'; ctx.fillRect(-4, -26, 3, 2); ctx.fillRect(1, -26, 3, 2);
        ctx.strokeStyle = '#6633aa'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(14, -22); ctx.lineTo(14, 20); ctx.stroke();
        ctx.strokeStyle = '#9955cc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(14, -22, 7, 0, Math.PI * 2); ctx.stroke();
      }
    },
    gargoyle: {
      hp: 105, speed: 1.6, dmg: 19, atkRate: 1200, xp: 15, w: 28, h: 34, soul: SOULS[9], soul2: SOULS[5],
      draw(ctx, e) {
        ctx.fillStyle = '#222230'; ctx.fillRect(-14, -18, 28, 36);
        const wing = Math.sin(e.animT * .2) * .3;
        ctx.fillStyle = '#1a1a28'; ctx.save(); ctx.rotate(-wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-28, -20, -32, 10); ctx.quadraticCurveTo(-16, 4, 0, 0); ctx.fill(); ctx.restore();
        ctx.save(); ctx.rotate(wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(28, -20, 32, 10); ctx.quadraticCurveTo(16, 4, 0, 0); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#3a3a48'; ctx.fillRect(-12, -18, 24, 12); ctx.fillStyle = '#ff6600'; ctx.fillRect(-5, -14, 3, 3); ctx.fillRect(2, -14, 3, 3);
      }
    },
  };

  const BOSS_TYPE = {
    hp: 900, speed: 1.2, dmg: 26, atkRate: 1600, xp: 80, w: 44, h: 60, isBoss: true, soul: SOULS[8],
    draw(ctx, e) {
      const p2 = .8 + Math.sin(e.animT * .08) * .2;
      ctx.fillStyle = '#1a0025'; ctx.beginPath(); ctx.moveTo(-22, -30); ctx.quadraticCurveTo(-32, 0, -24, 40); ctx.lineTo(24, 40); ctx.quadraticCurveTo(32, 0, 22, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a0010'; ctx.fillRect(-18, -28, 36, 55); ctx.fillStyle = '#440018'; ctx.fillRect(-14, -26, 28, 48);
      ctx.fillStyle = '#cc9900'; ctx.fillRect(-18, -32, 36, 6); for (let i = 0; i < 5; i++) ctx.fillRect(-16 + i * 8, -40, 5, 12);
      ctx.fillStyle = '#8a6050'; ctx.fillRect(-12, -28, 24, 18);
      ctx.fillStyle = '#ff0033'; ctx.shadowColor = '#ff0033'; ctx.shadowBlur = 10 * p2; ctx.fillRect(-9, -22, 6, 4); ctx.fillRect(3, -22, 6, 4); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#cc0044'; ctx.lineWidth = 5; ctx.shadowColor = '#ff0055'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(22, -30); ctx.lineTo(22, 50); ctx.stroke();
      ctx.strokeStyle = '#aa0033'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(22, -30, 22, -Math.PI, -.1); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.globalAlpha = .13 * p2; const ag = ctx.createRadialGradient(0, 0, 10, 0, 0, 50); ag.addColorStop(0, '#ff0033'); ag.addColorStop(1, 'transparent'); ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
  };

  // ── GAME ──────────────────────────────────────────
  const game = {
    enemies: [], wave: 0, waveT: 2500, spawnQ: [],
    equip: [null, null, null, null, null],
    skillCD: [0, 0, 0, 0, 0],
    spellPow: 0,
    player,
    timers: [],
    later(ms, fn) { this.timers.push({ t: ms, fn }); },

    useSkill(i) {
      const sk = this.equip[i]; if (!sk || player.dead) return;
      if (this.skillCD[i] > 0) return;
      if (player.mp < sk.mp) { notif('Not enough mana — ' + sk.mp + ' MP'); return; }
      const k = 1 + .2 * (rankOf(sk.id) - 1);
      if (sk.use(this, player.x, player.y, player.dir, k) === false) { notif('No enemies in sight'); return; }
      player.mp -= sk.mp; updateMP();
      this.skillCD[i] = sk.cd;
      floatTxt(player.x, player.y - 55, sk.icon + ' ' + sk.name, sk.col);
      const el = document.getElementById('sl' + i); el.classList.add('active'); setTimeout(() => el.classList.remove('active'), 280);
    },

    // Loot is a chance, not a given: an enemy's own soul ~40%, a second soul type for some, potions sometimes.
    dropLoot(e) {
      const at = (dx, item) => soulOrbs.push({ wx: e.wx + dx, y: e.y - 18, vy: -2.5 - Math.random() * 1.5, life: 600, pulse: 0, ...item });
      if (e.isBoss) {
        at(0, { soul: SOULS[8] });
        const unknown = SOULS.filter(x => !soulInv[x.id] && x.id !== 'drain');
        at(24, { soul: (unknown.length ? unknown : SOULS)[Math.floor(Math.random() * (unknown.length || SOULS.length))] });
        at(-20, { potion: 'hp' }); at(-36, { potion: 'hp' }); at(38, { potion: 'mp' }); at(52, { potion: 'mp' });
        return;
      }
      let dx = 0;
      if (Math.random() < .4) { at(dx, { soul: e.type.soul2 && Math.random() < .35 ? e.type.soul2 : e.type.soul }); dx += 18; }
      if (Math.random() < .1) { at(dx, { potion: 'hp' }); dx += 18; }
      if (Math.random() < .13) at(dx, { potion: 'mp' });
    },

    collectSoul(soul) {
      const before = rankOf(soul.id);
      player.souls += 1; updateSouls();
      soulInv[soul.id]++; updateSoulPanel();
      player.gainXP(soul.xp || 5);
      const after = rankOf(soul.id);
      if (before === 0) {
        const slot = this.equip.findIndex(x => x === null);
        if (slot >= 0) { this.equip[slot] = soul; notif('✦ New skill: ' + soul.icon + ' ' + soul.name + ' — slot ' + (slot + 1)); }
        else notif('✦ New skill: ' + soul.icon + ' ' + soul.name + ' — swap it in from the Armory');
        updateSkillBar();
      } else if (after > before) { notif('✦ ' + soul.icon + ' ' + soul.name + ' reached rank ' + after + ' (+' + (after - 1) * 20 + '% dmg)'); updateSkillBar(); }
      else notif(soul.icon + ' ' + soul.name + ' soul +1');
    },

    collectPotion(kind) {
      if (player.potions[kind] < POTION_MAX) { player.potions[kind]++; notif(kind === 'hp' ? '🧪 Health potion' : '🧪 Mana potion'); updatePotions(); return true; }
      // bag full: drink it on the spot if it helps, otherwise leave it on the floor
      if (kind === 'hp' && player.hp < player.maxHp) { const a = Math.min(player.maxHp - player.hp, Math.round(player.maxHp * .4)); player.hp += a; floatTxt(player.x, player.y - 44, '+' + a + ' HP', '#55ff88'); updateHP(); return true; }
      if (kind === 'mp' && player.mp < player.maxMp) { const a = Math.min(player.maxMp - player.mp, Math.round(player.maxMp * .5)); player.mp += a; floatTxt(player.x, player.y - 44, '+' + a + ' MP', '#66aaff'); updateMP(); return true; }
      return false;
    },

    spawnWave() {
      this.wave++;
      document.getElementById('wave-display').textContent = 'WAVE ' + this.wave;
      const types = [ET.skeleton, ET.bat, ET.ghost, ET.blood_knight, ET.necromancer, ET.gargoyle];
      const count = 2 + this.wave;
      for (let i = 0; i < count; i++) {
        const t = types[Math.floor(Math.random() * Math.min(types.length, 1 + Math.floor(this.wave / 2)))];
        const sx = Math.random() > .5 ? player.x + VW / 2 + 80 : player.x - VW / 2 - 80;
        const clampedX = Math.max(t.w / 2, Math.min(WORLD_W - t.w / 2, sx));
        this.spawnQ.push({ t, wx: clampedX, delay: i * 450 });
      }
      if (this.wave % 5 === 0) {
        const bx = player.x + VW * .5;
        this.spawnQ.push({ t: BOSS_TYPE, wx: Math.min(WORLD_W - 60, bx), delay: (count + 1) * 450 });
        setTimeout(() => {
          document.getElementById('boss-bar').style.display = 'block';
          document.getElementById('boss-name').textContent = '☩ THE CRIMSON WARDEN ☩';
          flash('#330000', .6, 10); notif('☩ A POWERFUL ENEMY APPROACHES ☩');
        }, (count + 1) * 450 + 600);
      }
      this.waveT = 0;
    },

    update(dt) {
      if (player.dead) return;
      player.update(dt);
      this.waveT += dt;
      this.spellPow = player.level * 5 + kit.stats.spell;
      for (const s of this.spawnQ) { s.delay -= dt; if (s.delay <= 0) { this.enemies.push(new Enemy(s.t, s.wx, GROUND - s.t.h / 2 - 2)); s.done = true; } }
      this.spawnQ = this.spawnQ.filter(s => !s.done);
      const alive = this.enemies.filter(e => !e.dead);
      if (alive.length === 0 && this.spawnQ.length === 0 && this.waveT > 2200) this.spawnWave();
      for (const e of this.enemies) e.update(dt);
      this.enemies = this.enemies.filter(e => !e.dead || e.deathT > 0);

      // melee hits — hit-stop, knockback, sparks
      if (player.atkBox) {
        const ab = player.atkBox;
        let landed = false;
        const firstContact = ab.hit.size === 0;
        for (const e of this.enemies) {
          if (e.dead || ab.hit.has(e)) continue;
          if (rectsOverlap(ab.wx, ab.y, ab.w, ab.h, e.wx, e.y, e.w, e.h)) {
            e.hit(ab.dmg); floatTxt(e.wx, e.y - 32, '-' + ab.dmg, ab.heavy ? '#ff8844' : '#ffcc44'); ab.hit.add(e);
            knock(e, player.dir, ab.kb); landed = true;
            addPart(e.wx - player.dir * 6, e.y, '#ffffff', 5, 7); addPart(e.wx, e.y, ab.heavy ? '#ff8833' : '#ffcc66', ab.heavy ? 10 : 5, 6);
          }
        }
        if (landed) {
          if (firstContact) hitStop = Math.max(hitStop, ab.stop);   // one freeze per swing, not one per enemy
          shake.t = Math.max(shake.t, ab.shake);
          if (ab.heavy) flash('#331100', .18);
          if (ab.pogo) player.vy = Math.min(player.vy, -4);
          if (ab.plunge) { player.plunging = false; player.atk = null; player.atkBox = null; player.vy = -8; player.airJumps = 1; player.airDash = true; shake.t = Math.max(shake.t, 6); }
        }
      }

      // projectiles
      for (const p of projectiles) {
        if (!p.isLightning && !p.isDrain) { p.wx += p.vx; p.y += p.vy; if (p.fire) p.vy += .12; }
        p.life--;
        if (p.trail) { p.trail.push({ wx: p.wx, y: p.y }); if (p.trail.length > 6) p.trail.shift(); }
        if (!p.isLightning && !p.isDrain) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.abs(e.wx - p.wx) < e.w / 2 + p.r && Math.abs(e.y - p.y) < e.h / 2 + p.r) {
              e.hit(p.dmg); floatTxt(e.wx, e.y - 30, '-' + p.dmg, '#cc88ff'); p.life = 0;
            }
          }
        }
        if (p.y > VH + 20) p.life = 0;
      }

      // soul orbs
      for (const o of soulOrbs) {
        o.vy += .15; o.y += o.vy; o.life--; o.pulse += .1;
        if (o.y > GROUND - 12) { o.vy *= -.45; o.y = GROUND - 12; }
        if (Math.abs(player.x - o.wx) < 34 && Math.abs(player.y - o.y) < 40) {
          if (o.soul) { this.collectSoul(o.soul); o.life = 0; addPart(o.wx, o.y, o.soul.col, 12, 4); }
          else if (this.collectPotion(o.potion)) { o.life = 0; addPart(o.wx, o.y, o.potion === 'hp' ? '#ff5566' : '#5588ff', 10, 3); }
        }
      }

      // cleanup
      for (let i = particles.length - 1; i >= 0; i--) { particles[i].life--; if (particles[i].life <= 0) particles.splice(i, 1); else { particles[i].wx += particles[i].vx; particles[i].y += particles[i].vy; particles[i].vy += .08; } }
      for (let i = floatTexts.length - 1; i >= 0; i--) { floatTexts[i].y += floatTexts[i].vy; floatTexts[i].life--; if (floatTexts[i].life <= 0) floatTexts.splice(i, 1); }
      for (let i = soulOrbs.length - 1; i >= 0; i--) if (soulOrbs[i].life <= 0) soulOrbs.splice(i, 1);
      for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].life <= 0) projectiles.splice(i, 1);
      if (flashAlpha > 0) flashAlpha -= .03;
      if (shake.t > 0) { shake.t--; shake.x = (Math.random() - .5) * shake.t * .35; shake.y = (Math.random() - .5) * shake.t * .35; }
    },

    draw() {
      ctx.save();
      if (shake.t > 0) ctx.translate(shake.x, shake.y);
      drawBg();
      for (const p of platforms) drawPlatform(p);

      // soul orbs
      for (const o of soulOrbs) {
        const sx = worldToScreen(o.wx); if (sx < -20 || sx > VW + 20) continue;
        if (o.life < 120 && Math.floor(o.life / 8) % 2) continue;                       // blink before vanishing
        const pu = Math.sin(o.pulse) * 4, col = o.soul ? o.soul.col : o.potion === 'hp' ? '#ff3355' : '#3377ff';
        const gr = ctx.createRadialGradient(sx, o.y, 0, sx, o.y, 16 + pu); gr.addColorStop(0, col); gr.addColorStop(1, 'transparent');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, o.y, 16 + pu, 0, Math.PI * 2); ctx.fill();
        if (o.soul) { ctx.font = '15px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.soul.icon, sx, o.y); }
        else {                                                                            // little round-bottom flask
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, o.y + 2, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(sx - 2, o.y - 6, 4, 5);
          ctx.fillStyle = '#d8c8a8'; ctx.fillRect(sx - 2.5, o.y - 8, 5, 2.5);
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(sx - 3, o.y, 1.6, 3);
        }
      }

      // projectiles
      for (const p of projectiles) {
        const sx = worldToScreen(p.wx); if (sx < -20 || sx > VW + 20) continue;
        ctx.save();
        if (p.isLightning) {
          const ex = worldToScreen(p.ex);
          ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.shadowColor = p.col; ctx.shadowBlur = 8; ctx.globalAlpha = Math.min(1, p.life / 12);
          ctx.beginPath(); ctx.moveTo(sx, p.y);
          const mx = (sx + ex) * .5 + (Math.random() - .5) * 30, my = (p.y + p.ey) * .5 + (Math.random() - .5) * 30;
          ctx.quadraticCurveTo(mx, my, ex, p.ey); ctx.stroke();
        } else if (p.isDrain) {
          const ex = worldToScreen(p.ex);
          ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.shadowColor = p.col; ctx.shadowBlur = 6; ctx.globalAlpha = p.life / 16;
          ctx.beginPath(); ctx.moveTo(sx, p.y); ctx.lineTo(ex, p.ey); ctx.stroke();
        } else {
          ctx.shadowColor = p.col; ctx.shadowBlur = 10; ctx.fillStyle = p.col;
          if (p.trail) for (let ti = 0; ti < p.trail.length; ti++) { ctx.globalAlpha = (ti / p.trail.length) * .4; ctx.beginPath(); ctx.arc(worldToScreen(p.trail[ti].wx), p.trail[ti].y, p.r * .5, 0, Math.PI * 2); ctx.fill(); }
          ctx.globalAlpha = 1;
          if (p.isskull) { ctx.font = (p.r * 2) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💀', sx, p.y); }
          else { ctx.beginPath(); ctx.arc(sx, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.restore();
      }

      for (const e of this.enemies) e.draw();
      player.draw();

      // particles
      for (const p of particles) { const sx = worldToScreen(p.wx); if (sx < -10 || sx > VW + 10) continue; ctx.save(); ctx.globalAlpha = p.life / 30; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(sx, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      // float texts
      for (const f of floatTexts) { const sx = worldToScreen(f.wx); if (sx < -60 || sx > VW + 60) continue; ctx.save(); ctx.globalAlpha = Math.min(1, f.life / 40); ctx.fillStyle = f.col; ctx.font = 'bold 13px "Cinzel",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.t, sx, f.y); ctx.restore(); }

      if (flashAlpha > 0) { ctx.save(); ctx.globalAlpha = flashAlpha; ctx.fillStyle = flashColor; ctx.fillRect(-20, -20, VW + 40, VH + 40); ctx.restore(); }
      ctx.restore();

      // combo text (screen space)
      if (player.combo > 1 && player.comboT > 0) { ctx.save(); ctx.font = 'bold 10px "Cinzel",serif'; ctx.fillStyle = '#ffcc44'; ctx.textAlign = 'left'; ctx.fillText(player.combo === 3 ? '⚡ HEAVY!' : 'COMBO x' + player.combo, worldToScreen(player.x) - 18, player.y - 52); ctx.restore(); }

      drawMinimap();
    }
  };

  // ── minimap ───────────────────────────────────────
  function drawMinimap() {
    const mw = 120, mh = 16, mx = 8, my = VH - 24;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#3a1a3a'; ctx.lineWidth = 1; ctx.strokeRect(mx, my, mw, mh);
    const px = mx + Math.floor((player.x / WORLD_W) * mw);
    ctx.fillStyle = '#ffcc44'; ctx.fillRect(px - 2, my + 4, 4, 8);
    for (const e of game.enemies) { if (e.dead) continue; const ex = mx + Math.floor((e.wx / WORLD_W) * mw); ctx.fillStyle = e.isBoss ? '#ff0033' : '#cc3333'; ctx.fillRect(ex - 1, my + 5, 2, 6); }
    const cvx = mx + Math.floor((cam.x / WORLD_W) * mw);
    const cvw = Math.floor((VW / WORLD_W) * mw);
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.strokeRect(cvx, my, cvw, mh);
  }

  let gamePaused = false;

  // ── HUD helpers ───────────────────────────────────
  function updateHP() { document.getElementById('hp-fill').style.width = (Math.max(0, player.hp) / player.maxHp * 100) + '%'; document.getElementById('hp-txt').textContent = Math.max(0, Math.round(player.hp)) + '/' + player.maxHp; }
  function updateXP() { document.getElementById('xp-fill').style.width = (player.xp / player.xpNext * 100) + '%'; document.getElementById('level-display').textContent = player.level; }
  function updateSouls() { document.getElementById('souls-display').textContent = player.souls; }
  function showMsg(t) { const e = document.getElementById('msg'); e.innerHTML = t.replace('\n', '<br>'); e.style.display = 'block'; }
  function levelUpBanner() { const b = document.getElementById('lvlup'); b.style.opacity = 1; setTimeout(() => b.style.opacity = 0, 2200); notif('✦ LEVEL ' + player.level + ' — Max HP +15, Spell Power +5 ✦'); }
  function updateSkillBar() {
    for (let i = 0; i < 5; i++) {
      const sk = game.equip[i], el = document.getElementById('sl' + i); if (!el) continue;
      const key = primaryLabel(binds, 'skill' + (i + 1)), r = sk ? rankOf(sk.id) : 0;
      el.innerHTML = sk ? `<span class="sk-name">${sk.name}</span><span>${sk.icon}</span><span class="sk-key">${key}</span><span class="sk-cost">${sk.mp} MP</span><span class="sk-rank">${'◆'.repeat(r)}</span><div class="cd-ov"></div>` : `<span class="sk-name">empty</span><span>—</span><span class="sk-key">${key}</span><span class="sk-cost"></span><div class="cd-ov"></div>`;
      el.classList.toggle('has', !!sk); el.style.boxShadow = sk ? `0 0 8px ${sk.col}55` : '';
    }
  }
  function updateMP() {
    const f = document.getElementById('mp-fill'), t = document.getElementById('mp-txt'); if (!f) return;
    f.style.width = (player.mp / player.maxMp * 100) + '%'; t.textContent = Math.floor(player.mp) + '/' + player.maxMp;
    for (let i = 0; i < 5; i++) { const sk = game.equip[i], el = document.getElementById('sl' + i); if (el) el.classList.toggle('nomp', !!sk && player.mp < sk.mp); }
  }
  function updatePotions() {
    for (const k of ['hp', 'mp']) {
      const el = document.getElementById('pot-' + k); if (!el) continue;
      el.querySelector('.pot-n').textContent = player.potions[k];
      el.querySelector('.pot-key').textContent = primaryLabel(binds, k + 'Potion');
      el.classList.toggle('empty', player.potions[k] <= 0);
    }
  }
  function updateSkillCD(i) {
    const el = document.getElementById('sl' + i), ov = el && el.querySelector('.cd-ov'), rem = game.skillCD[i];
    if (!ov) return;
    if (rem > 0) { el.classList.add('cd'); ov.textContent = (rem / 1000).toFixed(1) + 's'; }
    else { el.classList.remove('cd'); ov.textContent = ''; }
  }
  function updateSoulPanel() {
    const cont = document.getElementById('soul-entries'); cont.innerHTML = '';
    SOULS.filter(s => soulInv[s.id] > 0).forEach(s => {
      const r = rankOf(s.id), n = soulInv[s.id], lo = RANK_AT[r - 1], hi = RANK_AT[r];
      const pct = hi ? (n - lo) / (hi - lo) * 100 : 100;
      const div = document.createElement('div'); div.className = 'soul-entry';
      div.title = hi ? (hi - n) + ' more for rank ' + (r + 1) : 'max rank';
      div.innerHTML = `<span class="se-icon">${s.icon}</span><span class="se-rank">R${r}</span><div class="se-bar"><div class="se-fill" style="width:${pct}%;background:${s.col}"></div></div><span class="se-count">${hi ? n + '/' + hi : 'MAX'}</span>`;
      cont.appendChild(div);
    });
  }

  // ── input (rebindable actions; keyboard and touch both call press/release) ──
  const held = {}, taps = {};
  let binds = loadBinds(), byCode = codeMap(binds);
  function press(action) {
    if (action === 'armory') { if (onArmoryKey) onArmoryKey(); return; }
    if (armoryOpen) return;
    if (!held[action]) taps[action] = true;
    held[action] = true;
    if (action === 'restart' && player.dead) restart();
    if (gamePaused || player.dead) return;
    if (action.startsWith('skill')) game.useSkill(Number(action.slice(5)) - 1);
    if (action === 'hpPotion') player.drinkPotion('hp');
    if (action === 'mpPotion') player.drinkPotion('mp');
  }
  function release(action) { held[action] = false; }
  document.addEventListener('keydown', e => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape' && armoryOpen) { if (onArmoryKey) onArmoryKey(); e.preventDefault(); return; }
    const acts = byCode[e.code]; if (!acts) return;
    e.preventDefault();
    if (e.repeat) return;
    acts.forEach(press);
  });
  document.addEventListener('keyup', e => { const acts = byCode[e.code]; if (acts) acts.forEach(release); });
  window.addEventListener('blur', () => { for (const k in held) held[k] = false; });
  function setBinds(b) { binds = b; byCode = codeMap(b); for (const k in held) held[k] = false; updateSkillBar(); updatePotions(); }

  // Skills panel in the Armory
  function getSkills() {
    return {
      equip: game.equip.map(x => (x ? x.id : null)),
      list: SOULS.map(x => ({ id: x.id, name: x.name, icon: x.icon, col: x.col, desc: x.desc, mp: x.mp, count: soulInv[x.id], rank: rankOf(x.id),
        next: RANK_AT[rankOf(x.id)] || null, from: dropSources(x.id) })),
    };
  }
  function setEquip(slot, id) {
    const cur = game.equip.findIndex(x => x && x.id === id);
    if (id && cur >= 0) game.equip[cur] = game.equip[slot];          // swap if it was already equipped
    game.equip[slot] = id ? SOUL[id] : null;
    game.skillCD = [0, 0, 0, 0, 0];
    updateSkillBar(); updateMP();
  }
  function dropSources(id) {
    const names = { skeleton: 'Skeletons', bat: 'Bats', ghost: 'Ghosts', blood_knight: 'Blood Knights', necromancer: 'Necromancers', gargoyle: 'Gargoyles' };
    const out = Object.entries(ET).filter(([, t]) => (t.soul && t.soul.id === id) || (t.soul2 && t.soul2.id === id)).map(([k]) => names[k] || k);
    if (id === 'drain') out.push('the Crimson Warden (boss)');
    return out.join(', ') || 'the boss';
  }

  // ── restart ───────────────────────────────────────
  function restart() {
    Object.assign(player, { x: 200, y: GROUND - 40, vx: 0, vy: 0, dir: 1, onGround: false, hp: PLAYER_BASE_HP + kit.stats.hp, maxHp: PLAYER_BASE_HP + kit.stats.hp, atkCD: 0, dashCD: 0, dashing: false, iframes: 0, wraith: false, atkBox: null, atkT: 0, combo: 0, comboT: 0, animT: 0, level: 1, xp: 0, xpNext: 30, souls: 0, dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0,
      atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true, ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null, crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, lastDownTap: -1e9, dodgeT: 0, dodged: false });
    hitStop = 0;
    SOULS.forEach(s => soulInv[s.id] = 0);
    game.enemies = []; game.wave = 0; game.waveT = 2500; game.spawnQ = [];
    game.equip = [null, null, null, null, null]; game.skillCD = [0, 0, 0, 0, 0]; game.spellPow = 0;
    particles.length = 0; floatTexts.length = 0; soulOrbs.length = 0; projectiles.length = 0;
    gamePaused = false; game.timers = [];
    document.getElementById('msg').style.display = 'none'; document.getElementById('boss-bar').style.display = 'none';
    document.getElementById('wave-display').textContent = 'WAVE 0';
    updateHP(); updateXP(); updateSouls(); updateSkillBar(); updateSoulPanel(); updateMP(); updatePotions();
  }

  // ── game loop (driven by the Phaser scene) ────────
  let last = 0;
  function step(ts) {
    const dt = Math.min(ts - last, 50); last = ts;
    if (!gamePaused && !armoryOpen) { if (hitStop > 0) hitStop -= dt; else game.update(dt); }
    updateCam();
    game.draw();
  }

  function applyLoadout(l) {
    const prevHp = kit.stats.hp;
    kit = resolveLoadout(l);
    ATK = buildMoves(kit.gear.weapon, kit.stats);
    player.atk = null; player.atkBox = null; player.comboStep = 0;
    player.maxHp = Math.max(1, player.maxHp + kit.stats.hp - prevHp);
    player.hp = Math.max(player.dead ? 0 : 1, Math.min(player.hp, player.maxHp));
    updateHP();
  }
  function setArmoryOpen(v) {
    armoryOpen = !!v;
    for (const k in held) held[k] = false;
    clearTaps();
  }

  restart();
  return { step, applyLoadout, setArmoryOpen, restart, press, release, setBinds, getSkills, setEquip, debug: { game, player, ET, Enemy, GROUND, SOULS, soulInv, soulOrbs, BOSS_TYPE } };
}
