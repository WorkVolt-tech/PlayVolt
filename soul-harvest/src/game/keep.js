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
      use(g, px, py, dir, k) { return SKILL_FX.bat(g, k); } },
    { id: 'bone',     name: 'Bone Spike',      icon: '🦴', col: '#ccaa77', mp: 8,  cd: 350,  xp: 5,  desc: '3 bone spikes fly forward',
      use(g, px, py, dir, k) { return SKILL_FX.bone(g, k); } },
    { id: 'ghost',    name: 'Wraith Form',     icon: '👻', col: '#aaccff', mp: 30, cd: 2600, xp: 10, desc: 'Untouchable for 2.5 seconds',
      use(g, px, py, dir, k) { return SKILL_FX.ghost(g, k); } },
    { id: 'blood',    name: 'Blood Nova',      icon: '🩸', col: '#cc0033', mp: 24, cd: 600,  xp: 15, desc: 'A ring of blood bolts all around you',
      use(g, px, py, dir, k) { return SKILL_FX.blood(g, k); } },
    { id: 'shadow',   name: 'Shadow Step',     icon: '🌑', col: '#334466', mp: 10, cd: 400,  xp: 6,  desc: 'Teleport behind the nearest enemy and strike',
      use(g, px, py, dir, k) { return SKILL_FX.shadow(g, k); } },
    { id: 'lightning',name: 'Chain Lightning', icon: '⚡', col: '#ffdd33', mp: 18, cd: 500,  xp: 12, desc: 'Arcs through the 5 nearest enemies',
      use(g, px, py, dir, k) { return SKILL_FX.lightning(g, k); } },
    { id: 'ice',      name: 'Frost Nova',      icon: '❄️', col: '#88ddff', mp: 16, cd: 600,  xp: 9,  desc: 'Freezes enemies on screen; frozen foes take 40% more damage',
      use(g, px, py, dir, k) { return SKILL_FX.ice(g, k); } },
    { id: 'skull',    name: 'Skull Barrage',   icon: '💀', col: '#aaaaaa', mp: 20, cd: 600,  xp: 14, desc: '5 skulls fired forward',
      use(g, px, py, dir, k) { return SKILL_FX.skull(g, k); } },
    { id: 'drain',    name: 'Life Drain',      icon: '💜', col: '#cc55cc', mp: 20, cd: 700,  xp: 11, desc: 'Drains enemies on screen and heals you for half the damage',
      use(g, px, py, dir, k) { return SKILL_FX.drain(g, k); } },
    { id: 'fire',     name: 'Hellfire',        icon: '🔥', col: '#ff6600', mp: 22, cd: 600,  xp: 13, desc: 'A burst of fire bolts forward',
      use(g, px, py, dir, k) { return SKILL_FX.fire(g, k); } },
  ];
  const SOUL = Object.fromEntries(SOULS.map(x => [x.id, x]));

  // ── SKILL EFFECTS ─────────────────────────────────
  // Each cast spawns effect objects with update(dt) → still alive? and draw(). Damage is dealt by the effect
  // when it actually arrives (a bat bites, a bolt lands, the frost ring reaches a foe), not on the key press.
  const fxs = [];
  const addFx = f => (fxs.push(f), f);
  function zap(e, d, col) { if (e.dead) return; e.hit(d); floatTxt(e.wx, e.y - 28, '-' + d, col); e.hitFlash = Math.max(e.hitFlash, 90); }
  const enemyAt = (x, y, r, skip) => game.enemies.find(e => !e.dead && !(skip && skip.has(e)) && Math.abs(e.wx - x) < e.w / 2 + r && Math.abs(e.y - y) < e.h / 2 + r);

  // a flying missile with its own look; hits the first enemy it touches (or several if pierce)
  function missile(o) {
    o.t = 0; o.hit = new Set(); o.trail = []; o.life = o.life || 1400;
    o.update = function (dt) {
      this.t += dt;
      if (this.delay > 0) { this.delay -= dt; if (this.delay > 0) return true; this.wx = player.x + player.dir * 14; this.y = player.y - 10; this.vx = Math.abs(this.vx) * player.dir; }
      if (this.homing) {
        const tg = game.enemies.filter(e => !e.dead && Math.sign(e.wx - this.wx) === Math.sign(this.vx)).sort((a, b) => Math.abs(a.wx - this.wx) - Math.abs(b.wx - this.wx))[0];
        if (tg) { const want = Math.atan2(tg.y - this.y, tg.wx - this.wx), cur = Math.atan2(this.vy, this.vx), sp = Math.hypot(this.vx, this.vy); let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const na = cur + Math.max(-this.homing, Math.min(this.homing, d)); this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp; }
      }
      this.vy += this.gravity || 0; this.wx += this.vx; this.y += this.vy;
      this.trail.push([this.wx, this.y]); if (this.trail.length > (this.trailN || 8)) this.trail.shift();
      if (this.onTick) this.onTick(this);
      const e = enemyAt(this.wx, this.y, this.r, this.hit);
      if (e) { this.hit.add(e); zap(e, this.dmg, this.txt || '#ffcc88'); if (this.impact) this.impact(this, e); if (!this.pierce) return false; }
      if (this.y > GROUND - 2) { if (this.impact) this.impact(this, null); return false; }
      this.life -= dt;
      return this.life > 0 && this.wx > 0 && this.wx < WORLD_W && this.y > -40;
    };
    return addFx(o);
  }
  function burst(x, y, cols, n, spd) { for (let i = 0; i < n; i++) addPart(x, y, cols[i % cols.length], 1, spd); }

  // little flapping bat (used by Bat Swarm)
  function drawBat(sx, y, t, s, dir, alpha = 1) {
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
  function jagged(x0, y0, x1, y1, segs, amp) {
    const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    for (let i = 1; i < segs; i++) { const t = i / segs, o = (Math.random() - .5) * amp * 2 * Math.sin(t * Math.PI); pts.push([x0 + dx * t + nx * o, y0 + dy * t + ny * o]); }
    pts.push([x1, y1]); return pts;
  }
  function strokePts(pts, col, w, a) { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }

  const SKILL_FX = {
    // 🦇 a swarm erupts from the cloak, each bat curves to its prey and bites
    bat(g, k) {
      const t = visible(g); if (!t.length) return false;
      const n = Math.min(12, Math.max(6, t.length * 2)), per = new Map();
      for (let i = 0; i < n; i++) { const e = t[i % t.length]; per.set(e, (per.get(e) || 0) + 1); }
      const dmgFor = e => Math.round((20 + g.spellPow) * k / per.get(e));
      burst(player.x, player.y - 6, ['#4a1460', '#2a0838', '#8844bb'], 18, 4);
      for (let i = 0; i < n; i++) {
        const e = t[i % t.length], sx0 = player.x + (Math.random() - .5) * 16, sy0 = player.y - 8 + (Math.random() - .5) * 10;
        const ctrl = [(sx0 + e.wx) / 2 + (Math.random() - .5) * 140, Math.min(sy0, e.y) - 60 - Math.random() * 70];
        addFx({ t: -i * 45, dur: 420 + Math.random() * 220, s0: [sx0, sy0], ctrl, e, bit: false, flee: 0, x: sx0, y: sy0, dir: 1, seed: Math.random() * 1000,
          update(dt) {
            this.t += dt; if (this.t < 0) return true;
            if (!this.bit) {
              const p = Math.min(1, this.t / this.dur), q = 1 - p, ex = this.e.wx, ey = this.e.y - 6;
              const nx = q * q * this.s0[0] + 2 * q * p * this.ctrl[0] + p * p * ex, ny = q * q * this.s0[1] + 2 * q * p * this.ctrl[1] + p * p * ey;
              this.dir = nx >= this.x ? 1 : -1; this.x = nx; this.y = ny;
              if (p >= 1) { this.bit = true; if (!this.e.dead) zap(this.e, dmgFor(this.e), '#cc77ff'); burst(this.x, this.y, ['#ff3355', '#8844bb', '#2a0838'], 6, 3.5); }
              return true;
            }
            this.flee += dt; this.x += this.dir * 2.2; this.y -= 2.6; return this.flee < 380;
          },
          draw() { if (this.t < 0) return; drawBat(worldToScreen(this.x), this.y, this.t + this.seed, 1.15, this.dir, this.bit ? 1 - this.flee / 380 : 1); },
        });
      }
    },
    // 🦴 three sharpened bones spin out, shattering into shards on impact
    bone(g, k) {
      for (let i = -1; i <= 1; i++) missile({ wx: player.x + player.dir * 22, y: player.y - 8 + i * 12, vx: player.dir * 9.5, vy: i * .5, r: 6, dmg: Math.round((32 + g.spellPow) * k), txt: '#e8dcc0', delay: (i + 1) * 60,
        impact(m) { burst(m.wx, m.y, ['#efe6d2', '#c8b890', '#ffffff'], 9, 4); },
        draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx), a = Math.atan2(this.vy, this.vx);
          ctx.save(); ctx.strokeStyle = 'rgba(232,220,192,.25)'; ctx.lineWidth = 3; ctx.beginPath(); this.trail.forEach((p, j) => (j ? ctx.lineTo(worldToScreen(p[0]), p[1]) : ctx.moveTo(worldToScreen(p[0]), p[1]))); ctx.stroke();
          ctx.translate(sx, this.y); ctx.rotate(a);
          ctx.fillStyle = '#efe6d2'; ctx.beginPath(); ctx.moveTo(-11, -2.2); ctx.lineTo(8, -2); ctx.lineTo(14, 0); ctx.lineTo(8, 2); ctx.lineTo(-11, 2.2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.arc(-12, -2.6, 2.8, 0, Math.PI * 2); ctx.arc(-12, 2.6, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(120,100,70,.5)'; ctx.fillRect(-9, .6, 16, 1.2); ctx.restore(); } });
    },
    // 👻 the knight dissolves into a wraith: blue wisps and after-images while untouchable
    ghost(g) {
      player.wraith = true; player.wraithT = 2500;
      addFx({ t: 0, update(dt) { this.t += dt; return this.t < 420; },
        draw() { const k = this.t / 420, sx = worldToScreen(player.x); ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#aaccff'; ctx.lineWidth = 3 * (1 - k) + 1;
          ctx.beginPath(); ctx.ellipse(sx, player.y, 10 + k * 46, 14 + k * 54, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
      addFx({ t: 0, update(dt) { this.t += dt; if (player.wraith && Math.random() < .5) addPart(player.x + (Math.random() - .5) * 18, player.y + 10, Math.random() < .5 ? '#aaccff' : '#ffffff', 1, 1.2); return player.wraith; }, draw() {} });
      burst(player.x, player.y, ['#aaccff', '#ffffff', '#5577cc'], 20, 4);
    },
    // 🩸 blood gathers into the knight, then bursts out as a ring of droplets and a shockwave
    blood(g, k) {
      addFx({ t: 0, update(dt) { this.t += dt; return this.t < 220; },
        draw() { const sx = worldToScreen(player.x), k2 = this.t / 220; ctx.save(); ctx.fillStyle = '#aa0022';
          for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + this.t * .004, r = 60 * (1 - k2) + 6; ctx.globalAlpha = .4 + k2 * .6; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * r, player.y + Math.sin(a) * r * .8, 2.4, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore(); } });
      g.later(220, () => {
        addFx({ t: 0, update(dt) { this.t += dt; return this.t < 380; },
          draw() { const k2 = this.t / 380, sx = worldToScreen(player.x); ctx.save(); ctx.globalAlpha = (1 - k2) * .8; ctx.strokeStyle = '#cc0033'; ctx.lineWidth = 6 * (1 - k2) + 1;
            ctx.beginPath(); ctx.ellipse(sx, player.y, 8 + k2 * 130, 6 + k2 * 100, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } });
        for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2;
          missile({ wx: player.x, y: player.y, vx: Math.cos(ang) * 8.5, vy: Math.sin(ang) * 8.5, r: 6, dmg: Math.round((38 + g.spellPow) * k), txt: '#ff4466', life: 700, gravity: .05,
            impact(m) { burst(m.wx, m.y, ['#cc0033', '#880018', '#ff6688'], 6, 3); },
            draw() { const sx = worldToScreen(this.wx), a2 = Math.atan2(this.vy, this.vx); ctx.save(); ctx.translate(sx, this.y); ctx.rotate(a2);
              ctx.fillStyle = '#9a0020'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.quadraticCurveTo(0, -5, -6, 0); ctx.quadraticCurveTo(0, 5, 8, 0); ctx.fill();
              ctx.fillStyle = '#ff5a70'; ctx.beginPath(); ctx.ellipse(1, -1.4, 2.4, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
        }
        flash('#440000', .4, 8);
      });
    },
    // 🌑 vanish in smoke, a shadow streak, reappear behind the target and cut it
    shadow(g, k) {
      const [t] = nearest(g, player.x, player.y, 1); if (!t) return false;
      const side = t.wx >= player.x ? 1 : -1, ox = player.x, oy = player.y;
      const nx = Math.max(20, Math.min(WORLD_W - 20, t.wx + side * (t.w / 2 + 22)));
      const smoke = (x, y) => addFx({ t: 0, x, y, puffs: Array.from({ length: 9 }, () => [(Math.random() - .5) * 26, (Math.random() - .5) * 30, 5 + Math.random() * 7]),
        update(dt) { this.t += dt; return this.t < 520; },
        draw() { const k2 = this.t / 520, sx = worldToScreen(this.x); ctx.save(); ctx.fillStyle = '#140a24';
          for (const [dx, dy, r] of this.puffs) { ctx.globalAlpha = .75 * (1 - k2); ctx.beginPath(); ctx.arc(sx + dx * (1 + k2), this.y + dy * (1 + k2) - k2 * 10, r * (1 + k2 * .8), 0, Math.PI * 2); ctx.fill(); }
          ctx.restore(); } });
      smoke(ox, oy);
      addFx({ t: 0, update(dt) { this.t += dt; return this.t < 260; },
        draw() { const k2 = this.t / 260; ctx.save(); ctx.globalAlpha = .7 * (1 - k2); ctx.strokeStyle = '#2a1a44'; ctx.lineWidth = 10 * (1 - k2) + 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(worldToScreen(ox), oy); ctx.lineTo(worldToScreen(nx), Math.min(oy, t.y)); ctx.stroke(); ctx.restore(); } });
      player.x = nx; player.y = Math.min(player.y, t.y); player.vy = 0; player.dir = -side; player.iframes = Math.max(player.iframes, 300);
      smoke(nx, player.y);
      const d = Math.round((26 + g.spellPow) * k); zap(t, d, '#aa99dd'); knock(t, -side, 6);
      addFx({ t: 0, x: t.wx, y: t.y - 6, dir: -side, update(dt) { this.t += dt; return this.t < 300; },
        draw() { const k2 = this.t / 300, sx = worldToScreen(this.x); ctx.save(); ctx.globalAlpha = 1 - k2; ctx.strokeStyle = '#d8ccff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(sx - this.dir * 18, this.y - 16); ctx.quadraticCurveTo(sx + this.dir * 4, this.y - 2, sx + this.dir * 16, this.y + 18); ctx.stroke(); ctx.restore(); } });
      flash('#000011', .3);
    },
    // ⚡ a crackling bolt leaps from the knight's hand to the nearest foe, then on to the next
    lightning(g, k) {
      const chain = nearest(g, player.x, player.y, 5); if (!chain.length) return false;
      let fx = player.x + player.dir * 10, fy = player.y - 14;
      chain.forEach((e, i) => {
        const from = [fx, fy]; fx = e.wx; fy = e.y - 6;
        const d = Math.max(8, Math.round(((38 + g.spellPow) - i * 6) * k));
        addFx({ t: -i * 70, from, e, pts: null, done: false,
          update(dt) { this.t += dt; if (this.t < 0) return true;
            if (!this.done) { this.done = true; zap(this.e, d, '#ffee55'); burst(this.e.wx, this.e.y - 6, ['#ffffff', '#ffee55', '#88ccff'], 8, 4); }
            if (!this.pts || Math.random() < .5) this.pts = jagged(this.from[0], this.from[1], this.e.wx, this.e.y - 6, 9, 14);
            return this.t < 260; },
          draw() { if (this.t < 0 || !this.pts) return; const k2 = this.t / 260, P = this.pts.map(p => [worldToScreen(p[0]), p[1]]);
            ctx.save(); ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
            strokePts(P, '#6688ff', 7, .25 * (1 - k2)); strokePts(P, '#ffee55', 3, .8 * (1 - k2)); strokePts(P, '#ffffff', 1.2, 1 - k2);
            const mid = P[Math.floor(P.length / 2)]; strokePts(jagged(mid[0], mid[1], mid[0] + (Math.random() - .5) * 40, mid[1] + 20 + Math.random() * 20, 4, 6), '#ffee55', 1.2, .7 * (1 - k2));
            ctx.restore(); } });
      });
      flash('#222244', .25);
    },
    // ❄️ a ring of frost sweeps out; enemies freeze inside ice as it reaches them
    ice(g, k) {
      const t = visible(g); if (!t.length) return false;
      const ox = player.x, oy = player.y, R = 480, dur = 520, done = new Set();
      addFx({ t: 0, shards: Array.from({ length: 22 }, (_, i) => i / 22 * Math.PI * 2),
        update(dt) { this.t += dt; const r = R * Math.min(1, this.t / dur);
          for (const e of t) if (!done.has(e) && Math.hypot(e.wx - ox, (e.y - oy) * 1.6) < r) { done.add(e); if (!e.dead) { e.frozen = 2500 + 1500 * (k - 1); zap(e, Math.round((14 + g.spellPow) * k), '#bfeaff'); burst(e.wx, e.y, ['#ffffff', '#bfeaff', '#88ddff'], 10, 3); } }
          if (Math.random() < .6) addPart(ox + (Math.random() - .5) * r * 2, oy - 60 + Math.random() * 40, '#e8f8ff', 1, .6);
          return this.t < dur + 200; },
        draw() { const k2 = Math.min(1, this.t / dur), r = R * k2, sx = worldToScreen(ox), fade = this.t > dur ? 1 - (this.t - dur) / 200 : 1;
          ctx.save(); ctx.globalAlpha = .12 * fade; ctx.fillStyle = '#bfeaff'; ctx.beginPath(); ctx.ellipse(sx, oy, r, r * .6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = .8 * fade; ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#ffffff';
          for (const a of this.shards) { const x = sx + Math.cos(a) * r, y = oy + Math.sin(a) * r * .6; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 2.5, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 2.5, y); ctx.closePath(); ctx.fill(); }
          ctx.restore(); } });
      flash('#002233', .3);
    },
    // 💀 grinning skulls with green ghost-fire tails, drifting toward the nearest foe
    skull(g, k) {
      for (let i = 0; i < 5; i++) missile({ wx: player.x, y: player.y - 10, vx: player.dir * (6.5 + Math.random() * 2), vy: (Math.random() - .5) * 3, r: 7, dmg: Math.round((24 + g.spellPow) * k), txt: '#bbffbb', delay: i * 110, homing: .06, trailN: 10, life: 1500,
        impact(m) { burst(m.wx, m.y, ['#88ff99', '#e8e4d8', '#33aa55'], 10, 4); },
        draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          this.trail.forEach((p, j) => { glow(worldToScreen(p[0]), p[1] + Math.sin(this.t * .02 + j) * 1.5, '#33cc66', 3 + j * .6, j / this.trail.length * .7); });
          ctx.globalCompositeOperation = 'source-over'; ctx.translate(sx, this.y); if (this.vx < 0) ctx.scale(-1, 1); ctx.rotate(Math.sin(this.t * .015) * .15);
          ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(0, -1, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-3.5, 3, 8, 4);
          ctx.fillStyle = '#1a1010'; ctx.beginPath(); ctx.arc(-.5, -1.5, 2, 0, Math.PI * 2); ctx.arc(3.6, -1.5, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-2, 4.2, 1, 2.2); ctx.fillRect(.5, 4.2, 1, 2.2); ctx.fillRect(3, 4.2, 1, 2.2);
          ctx.fillStyle = '#66ff88'; ctx.fillRect(-1, -2, 1.2, 1.2); ctx.fillRect(3.1, -2, 1.2, 1.2);
          ctx.restore(); } });
    },
    // 💜 crimson tendrils latch onto every foe on screen; life flows back along them as orbs
    drain(g, k) {
      const t = visible(g); if (!t.length) return false;
      let total = 0, pending = 0, shown = false;
      for (const e of t) {
        const before = e.hp, d = Math.round((22 + g.spellPow) * k); zap(e, d, '#dd77dd');
        const heal = Math.max(1, Math.round((before - e.hp) * .5)); total += heal; pending += 3;
        addFx({ t: 0, e, ex: e.wx, ey: e.y, update(dt) { this.t += dt; if (!this.e.dead) { this.ex = this.e.wx; this.ey = this.e.y; } return this.t < 650; },
          draw() { const k2 = this.t / 650, x0 = worldToScreen(this.ex), y0 = this.ey - 4, x1 = worldToScreen(player.x), y1 = player.y - 6, n = 16;
            ctx.save(); ctx.globalAlpha = (k2 < .2 ? k2 / .2 : 1 - (k2 - .2) / .8) * .8; ctx.strokeStyle = '#aa2266'; ctx.lineWidth = 2.2; ctx.beginPath();
            for (let i = 0; i <= n; i++) { const s = i / n, w = Math.sin(s * Math.PI * 3 + this.t * .02) * 7 * Math.sin(s * Math.PI); const x = x0 + (x1 - x0) * s, y = y0 + (y1 - y0) * s + w; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke(); ctx.restore(); } });
        for (let j = 0; j < 3; j++) addFx({ t: -j * 120 - 80, e, x: e.wx, y: e.y, amt: Math.floor(heal / 3) + (j < heal % 3 ? 1 : 0),
          update(dt) { this.t += dt; if (this.t < 0) { this.x = this.e.wx; this.y = this.e.y; return true; }
            const dx = player.x - this.x, dy = player.y - 6 - this.y, d2 = Math.hypot(dx, dy);
            if (d2 < 10) { player.hp = Math.min(player.maxHp, player.hp + this.amt); updateHP(); addPart(player.x, player.y, '#55ff99', 2, 2);
              if (--pending <= 0 && !shown) { shown = true; floatTxt(player.x, player.y - 48, '+' + total + ' HP', '#55ff99'); } return false; }
            const sp = Math.min(9, 3 + this.t * .02); this.x += dx / d2 * sp; this.y += dy / d2 * sp; return true; },
          draw() { if (this.t < 0) return; const sx = worldToScreen(this.x); glow(sx, this.y, '#ff3388', 6, .9); ctx.fillStyle = '#ffd0e8'; ctx.beginPath(); ctx.arc(sx, this.y, 2.2, 0, Math.PI * 2); ctx.fill(); } });
      }
      flash('#220022', .3);
    },
    // 🔥 a spray of roaring fireballs that arc down and explode
    fire(g, k) {
      for (let i = 0; i < 8; i++) missile({ wx: player.x, y: player.y, vx: player.dir * (5 + Math.random() * 6), vy: -3 + Math.random() * 5, r: 7, dmg: Math.round((30 + g.spellPow) * k), txt: '#ffaa44', delay: i * 70, gravity: .14, life: 1200, seed: Math.random() * 100,
        onTick(m) { if (Math.random() < .5) addPart(m.wx, m.y, Math.random() < .5 ? '#ff6600' : '#ffcc33', 1, 1.2); },
        impact(m) {
          addFx({ t: 0, x: m.wx, y: m.y, update(dt) { this.t += dt; return this.t < 320; },
            draw() { const k2 = this.t / 320, sx = worldToScreen(this.x); ctx.save(); ctx.globalCompositeOperation = 'lighter';
              glow(sx, this.y, '#ff6600', 10 + k2 * 22, 1 - k2); glow(sx, this.y, '#ffdd66', 6 + k2 * 10, (1 - k2) * .9); ctx.restore(); } });
          burst(m.wx, m.y, ['#ff6600', '#ffcc33', '#661100'], 12, 5); },
        draw() { if (this.delay > 0) return; const sx = worldToScreen(this.wx), fl = Math.sin(this.t * .05 + this.seed);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          this.trail.forEach((p, j) => glow(worldToScreen(p[0]), p[1], '#ff5500', 3 + j * .8, j / this.trail.length * .6));
          glow(sx, this.y, '#ff6600', 11 + fl * 1.5, .9); glow(sx, this.y, '#ffcc33', 6, 1);
          ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(sx, this.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } });
      flash('#440000', .35, 5);
    },
  };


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
        hitStop = Math.max(hitStop, 60); shake.t = Math.max(shake.t, 6);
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
      if (clash && !clash.result) return -.55 + Math.sin(this.animT * .9) * .04;     // blade raised, pressing into the lock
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
      if (this.stunT > 0) dizzy(worldToScreen(this.x), this.y - 40, this.animT);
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
    const heavy = e.isBoss || e.type.armor;
    e.vx = dir * kb * (e.isBoss ? .25 : e.type.armor ? .4 : 1);
    e.stun = heavy ? 80 : 160 + kb * 14;
    e.hitFlash = 110;
    if (!e.type.flying && !heavy && kb >= 8) e.vy = -4.5;
  }

  // ── ENEMY CLASS ───────────────────────────────────
  // Every attack is telegraphed: wind-up (pose + "!" warning) → active (a real hit area) → recover (a punish window).
  // Damage only lands if the player's body overlaps the hit area during the active frames, so attacks can be
  // dodged (dash), jumped, ducked (crouch) or out-spaced. Light enemies are interrupted by hits; armored ones are not.
  const enemyShots = [];
  // Canvas shadowBlur is very slow on iPhones (it blurs on the CPU every frame), so glows are pre-drawn once
  // into small sprites and stamped with drawImage.
  const glowCache = new Map();
  function glow(x, y, col, r, alpha = 1) {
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
  function glowStroke(col, w, path) {
    const a = ctx.globalAlpha; ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = a * .28; ctx.lineWidth = w * 3; ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - (1 - t) * (1 - t);

  function playerBox() {
    const c = player.crouching;
    return { x: player.x, y: player.y + (c ? 8 : 0), w: 18, h: c ? 20 : 34 };
  }
  function boxHitsPlayer(b) { const p = playerBox(); return rectsOverlap(b.x, b.y, b.w, b.h, p.x, p.y, p.w, p.h); }

  class Enemy {
    constructor(type, wx, y, opts = {}) {
      this.type = type; this.wx = wx; this.y = y;
      this.vx = 0; this.vy = 0; this.dir = -1; this.onGround = false;
      this.dead = false; this.deathT = 0; this.stun = 0; this.hitFlash = 0; this.animT = 0; this.alertT = 0; this.frozen = 0;
      this.hp = type.hp; this.maxHp = type.hp;
      this.w = type.w || 22; this.h = type.h || 36; this.isBoss = type.isBoss || false;
      this.state = 'chase'; this.stateT = 0; this.atk = null; this.hitDone = false; this.clashCD = 0; this.broken = 0;
      this.cool = 600 + Math.random() * 700;      // time before the first attack
      this.jumpCD = 0; this.casts = 0; this.minion = !!opts.minion; this.rise = opts.minion ? 450 : 0;
      this.hover = -60 - Math.random() * 40;       // flyers: preferred height above the player
      this.orbit = Math.random() * Math.PI * 2;
    }
    get phase2() { return this.isBoss && this.hp < this.maxHp * .5; }
    hit(d) {
      if (this.dead) return;
      if (this.frozen > 0) d = Math.floor(d * 1.4);
      if (this.broken > 0) d = Math.floor(d * 1.5);
      if (this.type.frontGuard && this.state === 'chase' && Math.sign(player.x - this.wx) === this.dir) d = Math.ceil(d * .6);   // shield up while advancing
      this.hp = Math.max(0, this.hp - d);
      addPart(this.wx, this.y, '#cc3333', 5, 3);
      if (this.hp <= 0) {
        this.hp = 0; this.dead = true; this.deathT = 50;
        addPart(this.wx, this.y, '#aa3333', 16, 5);
        if (!this.minion) game.dropLoot(this);
        if (this.isBoss) {
          document.getElementById('boss-bar').style.display = 'none';
          flash('#550000', .8, 14); notif('☩ BOSS SLAIN ☩');
        }
        player.gainXP(this.minion ? 2 : (this.type.xp || 8));
      }
    }
    // ── helpers used by the AI scripts
    toPlayer() { const dx = player.x - this.wx, dy = player.y - this.y; return { dx, dy, dist: Math.abs(dx), d2: Math.hypot(dx, dy) }; }
    face() { const dx = player.x - this.wx; if (Math.abs(dx) > 4) this.dir = dx > 0 ? 1 : -1; }
    walk(speed) { this.vx = this.dir * speed; }
    begin(atk) {
      const slow = this.phase2 ? .75 : 1;
      this.atk = { ...atk, windup: atk.windup * slow };
      this.state = 'windup'; this.stateT = 0; this.hitDone = false; this.face();
      if (atk.onWindup) atk.onWindup(this);
    }
    get prog() {                                   // 0→1 progress through the current state
      const a = this.atk; if (!a) return 0;
      const dur = this.state === 'windup' ? a.windup : this.state === 'active' ? a.active : a.recover;
      return Math.min(1, this.stateT / dur);
    }
    strikeBox(reach, h, oy = 0, back = 6) { return { x: this.wx + this.dir * (reach - back) / 2, y: this.y + oy, w: reach + back, h }; }
    update(dt) {
      if (this.dead) { this.deathT--; return; }
      this.animT++;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.ring && (this.ring.life -= dt) <= 0) this.ring = null;
      if (this.rise > 0) { this.rise -= dt; return; }                      // summoned minions climb out of the ground
      if (this.frozen > 0) { this.frozen -= dt; return; }
      if (this.cool > 0) this.cool -= dt;
      if (this.jumpCD > 0) this.jumpCD -= dt;
      const t = this.type;
      if (this.stun > 0) {
        this.stun -= dt;
        // light enemies lose their attack when hit; armored ones (knight, boss) keep swinging
        if (!t.armor && this.state !== 'chase') { this.state = 'chase'; this.atk = null; this.cool = Math.max(this.cool, 350); }
      }
      const { dist } = this.toPlayer();
      if (dist < 520) this.alertT = Math.min(this.alertT + 1, 30);
      const awake = this.alertT >= 30 && !player.dead;
      if (this.clashCD > 0) this.clashCD -= dt;
      if (this.broken > 0) { this.broken -= dt; this.state = 'chase'; this.atk = null; this.vx *= .8; if (t.flying) this.vy = Math.min(this.vy + .3, 2); }
      else if (this.stun <= 0 || t.armor) {
        if (this.state === 'chase') { if (awake) t.ai(this, dt); else this.vx *= .8; }
        else this.runAttack(dt);
      }
      // physics
      if (t.flying) {
        this.vx *= .9; this.vy *= .9;
      } else {
        this.vy += .5; this.vy = Math.min(this.vy, 13);
      }
      this.wx += this.vx; this.y += this.vy;
      this.wx = Math.max(this.w / 2, Math.min(WORLD_W - this.w / 2, this.wx));
      if (!t.flying) {
        const res = resolveGroundCollision(this.wx, this.y, this.w, this.h, this.vy);
        const was = this.onGround;
        this.y = res.y; this.vy = res.vy; this.onGround = res.onGround;
        if (this.y + this.h / 2 > GROUND + this.h) { this.y = GROUND - this.h / 2; this.vy = 0; this.onGround = true; }
        if (this.onGround && !was && this.atk && this.atk.onLand) this.atk.onLand(this);
        this.vx *= this.onGround ? .8 : .96;
      } else {
        this.y = Math.max(40, Math.min(GROUND - this.h / 2, this.y));
      }
      if (this.isBoss) { const pct = Math.ceil(this.hp / this.maxHp * 200) / 2; if (pct !== this.barPct) { this.barPct = pct; const f = document.getElementById('boss-hp-fill'); if (f) f.style.width = pct + '%'; } }
    }
    runAttack(dt) {
      const a = this.atk; this.stateT += dt;
      if (this.state === 'windup') {
        if (a.track) this.face();
        if (a.windupMove) a.windupMove(this, this.prog); else if (this.onGround || this.type.flying) this.vx *= .7;
        if (this.stateT >= a.windup) { this.state = 'active'; this.stateT = 0; if (a.onStart) a.onStart(this); }
      } else if (this.state === 'active') {
        if (a.move) a.move(this, this.prog, dt);
        if (a.box && !this.hitDone) {
          const b = a.box(this);
          if (b && boxHitsPlayer(b)) {
            if (a.swing && swingsMeet(this)) { startClash(this); return; }
            this.hitDone = true; player.takeDmg(a.dmg, this.wx);
          }
        }
        if (this.stateT >= a.active && !a.untilLand) { this.state = 'recover'; this.stateT = 0; if (a.onEnd) a.onEnd(this); }
      } else {
        this.vx *= .8; if (this.type.flying) this.vy *= .85;
        if (a.recoverMove) a.recoverMove(this, this.prog);
        if (this.stateT >= a.recover) { this.state = 'chase'; this.atk = null; this.cool = (this.type.rest || 700) * (this.phase2 ? .6 : 1) * (.7 + Math.random() * .6); }
      }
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
      ctx.translate(sx + shakeX + (this.hitFlash > 0 ? (Math.random() - .5) * 4 : 0), this.y + bob + dy); ctx.scale(this.dir, 1);
      this.type.draw(ctx, this);
      if (this.hitFlash > 0 || (windup && Math.floor(this.stateT / 70) % 2 === 0 && this.atk.windup >= 300)) {
        // hit flash / wind-up blink: re-draw the same shapes additively (cheap; canvas `filter` stalls badly)
        ctx.globalCompositeOperation = 'lighter';
        this.type.draw(ctx, this); if (this.hitFlash > 0) this.type.draw(ctx, this);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      if (windup && this.atk.windup >= 300 && !this.dead && !(clash && clash.e === this)) {          // "!" warning over the head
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

  // ── blade lock (sword clash) ──────────────────────
  // When the knight's swing meets an enemy's sword swing, time freezes into a clash: mash Attack to push.
  // Win → the enemy is BROKEN (stunned ~1.8 s, takes +50% damage). Lose → knocked back, dazed and hurt.
  const CLASH_PUSH = { skeleton: .17, blood_knight: .3, boss: .36 };     // how hard each enemy pushes back (bar / second)
  let clash = null;
  function dizzy(x, y, t) {
    ctx.save(); ctx.fillStyle = '#ffdd55'; ctx.font = '9px serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const a = t * .12 + i * 2.1; ctx.fillText('✦', x + Math.cos(a) * 10, y + Math.sin(a) * 3); }
    ctx.restore();
  }
  function tryClash(e) {
    if (clash || !player.atkBox || e.dead || e.clashCD > 0 || !e.atk || !e.atk.swing || !e.atk.box) return false;
    const lateWindup = e.state === 'windup' && e.atk.windup - e.stateT < 130;
    if (!(e.state === 'active' || lateWindup) || e.hitDone) return false;
    const b = e.atk.box(e), a = player.atkBox;
    if (!rectsOverlap(a.wx, a.y, a.w, a.h, b.x, b.y, b.w, b.h)) return false;
    return startClash(e);
  }
  // the enemy's blade is about to land while the knight is mid-swing and facing it → blades meet instead
  function swingsMeet(e) {
    const a = player.atk;
    return !clash && e.clashCD <= 0 && a && a.def.id !== 'plunge' && a.t >= a.def.a0 * .4 && a.t <= a.def.a1 + 40 && player.dir === -e.dir;
  }
  function startClash(e) {
    const kind = e.isBoss ? 'boss' : e.type.armor ? 'blood_knight' : 'skeleton';
    clash = { e, v: .5, t: 0, max: 3200, push: CLASH_PUSH[kind] * (e.phase2 ? 1.15 : 1), taps: 0, pop: 0,
              x: (player.x + e.wx) / 2, y: player.y - 28, side: Math.sign(e.wx - player.x) || 1, cx: (player.x + e.wx) / 2, name: e.isBoss ? 'CRIMSON WARDEN' : e.type.armor ? 'BLOOD KNIGHT' : 'SKELETON', result: null, endT: 0 };
    player.atk = null; player.atkBox = null; player.vx = 0;
    flash('#ffffff', .5, 6); hitStop = 0;
    return true;
  }
  function clashTap() {
    if (!clash || clash.result) return;
    clash.v = Math.min(1, clash.v + .065); clash.taps++; clash.pop = 1;
    for (let i = 0; i < 3; i++) addPart(clash.cx, clash.y, Math.random() < .5 ? '#ffd27a' : '#ffffff', 1, 3);
  }
  function updateClash(dt) {
    const c = clash; c.t += dt; c.pop = Math.max(0, c.pop - dt / 120);
    if (!c.result) {
      const side = c.side, shift = (c.v - .5) * 26;
      player.x += (c.x - side * 22 + side * shift - player.x) * .3;
      c.e.wx += (c.x + side * (c.e.w / 2 + 14) + side * shift - c.e.wx) * .3;
      player.animT++; c.e.animT++;
      c.cx = player.x + side * 26;                                   // where the blades actually meet
    }
    if (!c.result) {
      c.v -= c.push * dt / 1000 * (1 + c.t / 6000);                   // the enemy pushes harder the longer it lasts
      if (Math.random() < .25) addPart(c.cx + (Math.random() - .5) * 6, c.y, Math.random() < .5 ? '#ffaa33' : '#ffeeaa', 1, 2.5);
      if (c.v >= 1 || c.v <= 0 || c.t >= c.max) endClash(c.v >= .5);
    } else if ((c.endT -= dt) <= 0) clash = null;
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.life--; if (p.life <= 0) particles.splice(i, 1); else { p.wx += p.vx; p.y += p.vy; p.vy += .08; } }
    for (let i = floatTexts.length - 1; i >= 0; i--) { floatTexts[i].y += floatTexts[i].vy; floatTexts[i].life--; if (floatTexts[i].life <= 0) floatTexts.splice(i, 1); }
    if (flashAlpha > 0) flashAlpha -= .03;
  }
  function endClash(won) {
    const c = clash, e = c.e, side = Math.sign(e.wx - player.x) || 1;
    c.result = won ? 'win' : 'lose'; c.endT = 450;
    e.clashCD = 2500; e.state = 'chase'; e.atk = null; e.cool = Math.max(e.cool, 600);
    shake.t = Math.max(shake.t, 10); hitStop = 90;
    for (let i = 0; i < 4; i++) addPart(c.x, c.y, '#ffffff', 6, 9);
    if (won) {
      e.broken = e.isBoss ? 1400 : 1800; e.vx = side * (e.isBoss ? 4 : 7); e.hitFlash = 200;
      floatTxt(e.wx, e.y - e.h / 2 - 20, 'BROKEN!', '#ffdd55'); flash('#ffffff', .35);
      player.vx = -side * 2.5;
    } else {
      const dmg = Math.round(((e.isBoss ? 24 : e.type.armor ? 20 : 11)) * 1.2);
      player.iframes = 0; player.dodgeT = 0; player.takeDmg(dmg, e.wx); player.stunT = 650;
      floatTxt(player.x, player.y - 50, 'OVERPOWERED', '#ff5566');
    }
  }
  function drawClash() {
    const c = clash; if (!c) return;
    const sx = worldToScreen(c.cx), fade = c.result ? c.endT / 450 : 1;
    ctx.save();
    // vignette: the fighters stay fully visible in a clear circle, the rest of the screen dims
    const vg = ctx.createRadialGradient(sx, c.y + 10, 70, sx, c.y + 10, 330);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (.6 * fade) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
    if (!c.result) {
      // small, see-through spark exactly where the blades touch
      ctx.globalCompositeOperation = 'lighter';
      const r = 14 + c.pop * 8 + Math.random() * 3;
      const g = ctx.createRadialGradient(sx, c.y, 0, sx, c.y, r);
      g.addColorStop(0, 'rgba(255,245,210,.9)'); g.addColorStop(.4, 'rgba(255,170,60,.45)'); g.addColorStop(1, 'rgba(255,100,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, c.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,150,.75)'; ctx.lineWidth = 1;
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + c.t * .004, l = 8 + (k % 2) * 6 + c.pop * 6; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 4, c.y + Math.sin(a) * 4); ctx.lineTo(sx + Math.cos(a) * l, c.y + Math.sin(a) * l); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      // tug-of-war bar along the top, away from the action
      const bw = 300, bx = VW / 2 - bw / 2, by = 54;
      ctx.fillStyle = 'rgba(10,0,8,.85)'; ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
      const left = c.side > 0;                                           // your colour on your side of the screen
      ctx.fillStyle = '#7a1020'; ctx.fillRect(bx, by, bw, 14);
      ctx.fillStyle = '#e8c870'; if (left) ctx.fillRect(bx, by, bw * c.v, 14); else ctx.fillRect(bx + bw * (1 - c.v), by, bw * c.v, 14);
      ctx.fillStyle = '#fff'; ctx.fillRect(bx + bw * (left ? c.v : 1 - c.v) - 1.5, by - 3, 3, 20);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx, by + 16, bw * (1 - c.t / c.max), 2);
      ctx.font = 'bold 10px "Cinzel",serif'; ctx.textBaseline = 'middle';
      ctx.textAlign = left ? 'left' : 'right'; ctx.fillStyle = '#e8c870'; ctx.fillText('YOU', left ? bx : bx + bw, by - 12);
      ctx.textAlign = left ? 'right' : 'left'; ctx.fillStyle = '#ff6677'; ctx.fillText(c.name, left ? bx + bw : bx, by - 12);
      const key = window.matchMedia && matchMedia('(pointer:coarse)').matches ? 'B' : primaryLabel(binds, 'attack');
      ctx.textAlign = 'center'; ctx.font = 'bold ' + (16 + c.pop * 5) + 'px "Cinzel",serif'; ctx.fillStyle = Math.floor(c.t / 150) % 2 ? '#ffffff' : '#ffdd66';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText('CLASH!  MASH ' + key + '!', VW / 2, by + 40);
    }
    ctx.restore();
  }

  // ── shared attack pieces ──────────────────────────
  // weapon angle for a sword-like swing: rest → raised behind (wind-up) → swung through (active) → settle
  function swingAngle(e, rest = .9, raise = -2.3, follow = 1.35) {
    if (clash && !clash.result && clash.e === e) return -.6 + Math.sin(e.animT * .9) * .05;
    const a = e.atk; if (!a || !a.swing) return rest + Math.sin(e.animT * .06) * .05;
    const p = e.prog;
    if (e.state === 'windup') return lerp(rest, raise, ease(p));
    if (e.state === 'active') return lerp(raise, follow, ease(p));
    return lerp(follow, rest, p);
  }
  function slashFx(e, sx, r, col) {                // arc trail while a swing is active
    if (e.state !== 'active' || !e.atk.swing || (clash && clash.e === e)) return;
    const p = e.prog, a0 = -2.3, a1 = lerp(-2.3, 1.35, ease(p));
    ctx.save(); ctx.translate(sx, e.y - 10); ctx.scale(e.dir, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55 * (1 - p * .5); ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.arc(0, 0, r - 12, a1, a0, true); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function shockwave(e, radius, dmg, col) {        // ground slam: hits if the player is grounded and close
    addPart(e.wx - 20, e.y + e.h / 2, '#6a5a6a', 8, 5); addPart(e.wx + 20, e.y + e.h / 2, '#6a5a6a', 8, 5);
    shake.t = Math.max(shake.t, 8);
    e.ring = { r: 0, max: radius, col, life: 260 };
    const p = playerBox();
    if (Math.abs(player.x - e.wx) < radius && Math.abs((p.y + p.h / 2) - (e.y + e.h / 2)) < 20) player.takeDmg(dmg, e.wx);
  }
  function drawRing(e, sx) {
    if (!e.ring) return; const g = e.ring;
    const k = 1 - g.life / 260; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = g.col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx, e.y + e.h / 2, 10 + k * g.max, 4 + k * 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  function shoot(e, ang, speed, opts) {
    enemyShots.push({ wx: e.wx + Math.cos(ang) * 14, y: e.y - 8 + Math.sin(ang) * 14, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 6, dmg: 12, col: '#bb55ff', life: 220, homing: 0, ...opts });
  }
  // ground enemies climb after the player: hop onto the platform above when close enough
  function climb(e) {
    const { dx, dy } = e.toPlayer();
    if (e.onGround && e.jumpCD <= 0 && dy < -45 && Math.abs(dx) < 140 && player.onGround) { e.vy = -10.8; e.vx = Math.sign(dx) * 2.4; e.jumpCD = 1400; return true; }
    return false;
  }
  function legs(ctx, e, col, len = 15, hip = 13) {   // two-segment walking legs for bipeds
    const moving = Math.abs(e.vx) > .25 && e.onGround, ph = e.animT * .22;
    const s1 = moving ? Math.sin(ph) * 6 : -4, s2 = moving ? -Math.sin(ph) * 6 : 4;
    ctx.strokeStyle = col;
    for (const [fx, lift] of [[s2, moving ? Math.max(0, -Math.cos(ph)) * 3 : 0], [s1, moving ? Math.max(0, Math.cos(ph)) * 3 : 0]]) {
      ctx.beginPath(); ctx.moveTo(0, hip); ctx.lineTo(fx * .5 + 2, hip + len * .5 - lift * .4); ctx.lineTo(fx, hip + len - lift); ctx.stroke();
    }
  }

  // ── ENEMY TYPES ───────────────────────────────────
  const ET = {
    // Sword skeleton: walks up, raises its blade and slashes; sometimes lunges. Follows you up onto platforms.
    skeleton: {
      hp: 65, speed: 1.3, xp: 8, w: 20, h: 36, soul: SOULS[1], rest: 900,
      attacks: {
        slash: { swing: true, windup: 420, active: 140, recover: 480, dmg: 11, box: e => e.strikeBox(44, 34, -6) },
        lunge: { swing: true, windup: 520, active: 200, recover: 600, dmg: 13, box: e => e.strikeBox(48, 30, -4),
                 onStart: e => { e.vx = e.dir * 6.5; } },
      },
      ai(e) {
        const { dist } = e.toPlayer(); e.face();
        if (climb(e)) return;
        if (e.cool <= 0 && dist < 52) e.begin(ET.skeleton.attacks.slash);
        else if (e.cool <= 0 && dist > 75 && dist < 120 && Math.random() < .02) e.begin(ET.skeleton.attacks.lunge);
        else if (dist > 40) e.walk(e.type.speed);
        else e.vx *= .7;
      },
      draw(ctx, e) {
        ctx.strokeStyle = '#d4c4a0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        const lean = e.state === 'windup' ? -.12 * e.prog : e.state === 'active' ? .18 : 0;
        legs(ctx, e, '#d4c4a0');
        ctx.save(); ctx.rotate(lean);
        ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 13); ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-9, -8 + i * 5); ctx.lineTo(9, -8 + i * 5); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-8, 1); ctx.stroke();                       // shield arm
        ctx.fillStyle = '#d4c4a0'; ctx.beginPath(); ctx.ellipse(0, -22, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = e.state === 'windup' ? '#ff3333' : '#0a0005'; ctx.fillRect(-1, -25, 3, 4); ctx.fillRect(4, -25, 3, 4);
        const ang = swingAngle(e), hx = Math.cos(ang) * 11, hy = -12 + Math.sin(ang) * 11;
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(hx, hy); ctx.stroke();                      // sword arm
        ctx.strokeStyle = e.state === 'active' ? '#ffffff' : '#9aaabb'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 20, hy + Math.sin(ang) * 20); ctx.stroke();
        ctx.restore();
      },
      fx(e, sx) { slashFx(e, sx, 34, '#e8e0d0'); },
    },
    // Bat: circles above, then shakes and dives straight at you; climbs away after.
    bat: {
      hp: 38, speed: 2.2, xp: 6, w: 26, h: 22, soul: SOULS[0], flying: true, rest: 800,
      attacks: {
        dive: { windup: 380, active: 460, recover: 500, dmg: 8, shake: true,
                onStart: e => { const { dx, dy } = e.toPlayer(); const d = Math.hypot(dx, dy) || 1; e.dvx = dx / d * 7.5; e.dvy = dy / d * 7.5; },
                move: e => { e.vx = e.dvx; e.vy = e.dvy; },
                box: e => ({ x: e.wx, y: e.y, w: 22, h: 18 }),
                recoverMove: e => { e.vy = -2.5; } },
      },
      ai(e, dt) {
        const { dx, dy, d2 } = e.toPlayer();
        e.orbit += dt * .0025; e.face();
        const tx = player.x + Math.cos(e.orbit) * 90, ty = player.y + e.hover + Math.sin(e.orbit * 2) * 14;
        e.vx += Math.sign(tx - e.wx) * .35; e.vy += Math.sign(ty - e.y) * .3;
        e.vx = Math.max(-3, Math.min(3, e.vx)); e.vy = Math.max(-2.5, Math.min(2.5, e.vy));
        if (e.cool <= 0 && d2 < 170 && dy > 20) e.begin(ET.bat.attacks.dive);
      },
      draw(ctx, e) {
        const diving = e.state === 'active', fl = diving ? .9 : Math.sin(e.animT * .35) * .45;
        if (diving) ctx.rotate(Math.atan2(e.vy, Math.abs(e.vx)) * .6);
        ctx.fillStyle = '#2e0040';
        ctx.save(); ctx.rotate(fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -16, -30, 5); ctx.quadraticCurveTo(-18, 2, 0, 6); ctx.fill(); ctx.restore();
        ctx.save(); ctx.rotate(-fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(22, -16, 30, 5); ctx.quadraticCurveTo(18, 2, 0, 6); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#1e0028'; ctx.beginPath(); ctx.ellipse(0, 2, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = e.state === 'windup' || diving ? '#ff6666' : '#ff2222';
        ctx.beginPath(); ctx.arc(-3, -1, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(3, -1, 2.5, 0, Math.PI * 2); ctx.fill();
      },
    },
    // Ghost: drifts through walls and platforms, fades when idle, swells up and phases straight through you.
    ghost: {
      hp: 50, speed: 1.1, xp: 10, w: 22, h: 32, soul: SOULS[2], soul2: SOULS[4], flying: true, rest: 1100,
      alpha: e => e.state === 'chase' ? .45 + Math.sin(e.animT * .05) * .15 : 1,
      attacks: {
        phase: { windup: 560, active: 380, recover: 600, dmg: 14, heavy: true,
                 onStart: e => { const { dx, dy } = e.toPlayer(); const d = Math.hypot(dx, dy) || 1; e.dvx = dx / d * 8; e.dvy = dy / d * 8; },
                 move: e => { e.vx = e.dvx; e.vy = e.dvy; },
                 box: e => ({ x: e.wx, y: e.y, w: 22, h: 28 }) },
      },
      ai(e) {
        const { dx, dy, d2 } = e.toPlayer(); e.face();
        if (d2 > 110) { e.vx += Math.sign(dx) * .18; e.vy += Math.sign(dy - 10) * .12; }
        else { e.vx *= .9; e.vy += Math.sin(e.animT * .05) * .05; }
        e.vx = Math.max(-e.type.speed, Math.min(e.type.speed, e.vx)); e.vy = Math.max(-1, Math.min(1, e.vy));
        if (e.cool <= 0 && d2 < 150) e.begin(ET.ghost.attacks.phase);
      },
      draw(ctx, e) {
        const grow = e.state === 'windup' ? 1 + e.prog * .25 : 1, wv = Math.sin(e.animT * .09) * 3;
        ctx.scale(grow, grow);
        if (e.state === 'active') ctx.scale(1.25, .85);
        const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 18); gr.addColorStop(0, 'rgba(170,195,255,.9)'); gr.addColorStop(1, 'rgba(70,90,200,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-12, 8 + wv); ctx.quadraticCurveTo(-12, -18, 0, -20); ctx.quadraticCurveTo(12, -18, 12, 8 + wv); ctx.quadraticCurveTo(6, 4, 0, 8 + wv); ctx.quadraticCurveTo(-6, 4, -12, 8 + wv); ctx.fill();
        ctx.fillStyle = e.state === 'chase' ? '#001133' : '#ff3355';
        ctx.beginPath(); ctx.ellipse(-4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
      },
    },
    // Blood Knight: armored (keeps attacking when hit, shield blocks 40% from the front while advancing).
    // Big overhead cleave up close; from range it lowers its head and charges.
    blood_knight: {
      hp: 130, speed: .9, xp: 18, w: 26, h: 40, soul: SOULS[3], armor: true, frontGuard: true, rest: 1100,
      attacks: {
        cleave: { swing: true, heavy: true, windup: 700, active: 170, recover: 700, dmg: 22, box: e => e.strikeBox(64, 44, -8),
                  onEnd: e => { shake.t = Math.max(shake.t, 5); addPart(e.wx + e.dir * 44, e.y + 18, '#aa2233', 8, 4); } },
        charge: { heavy: true, windup: 600, active: 620, recover: 800, dmg: 18, shake: true,
                  move: e => { e.vx = e.dir * 7.2; if (e.animT % 3 === 0) addPart(e.wx - e.dir * 10, e.y + 18, '#5a3a3a', 2, 2); },
                  box: e => ({ x: e.wx + e.dir * 8, y: e.y, w: 30, h: 38 }) },
      },
      ai(e) {
        const { dist, dy } = e.toPlayer(); e.face();
        if (e.cool <= 0 && dist < 62) e.begin(ET.blood_knight.attacks.cleave);
        else if (e.cool <= 0 && dist > 130 && dist < 300 && Math.abs(dy) < 30) e.begin(ET.blood_knight.attacks.charge);
        else if (dist > 50) e.walk(e.type.speed);
      },
      draw(ctx, e) {
        const charging = e.atk && e.atk.move && e.state !== 'recover';
        if (charging) ctx.rotate(.18);
        ctx.lineCap = 'round'; ctx.lineWidth = 4.5; legs(ctx, e, '#1a0006', 16, 10);
        ctx.fillStyle = '#220008'; ctx.fillRect(-13, -22, 26, 34); ctx.fillStyle = '#3e000e'; ctx.fillRect(-10, -20, 20, 28);
        ctx.fillStyle = '#160006'; ctx.fillRect(-13, -22, 26, 12); ctx.fillStyle = '#2a000c'; ctx.fillRect(-10, -22, 20, 8);
        ctx.fillStyle = e.state === 'windup' ? '#ffdd44' : '#ff0022'; ctx.fillRect(-4, -18, 14, 3);
        ctx.fillStyle = '#4a0a14'; ctx.beginPath(); ctx.ellipse(-12, -2, 6, 11, 0, 0, Math.PI * 2); ctx.fill();   // shield
        ctx.strokeStyle = '#aa2233'; ctx.lineWidth = 1.2; ctx.stroke();
        const ang = charging ? .2 : swingAngle(e, 1.2, -2.5, 1.5), hx = 6 + Math.cos(ang) * 10, hy = -12 + Math.sin(ang) * 10;
        ctx.strokeStyle = '#2a000c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(hx, hy); ctx.stroke();
        const kp = () => { ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 34, hy + Math.sin(ang) * 34); };
        glowStroke('#ff0044', 4, kp);
        ctx.strokeStyle = e.state === 'active' && e.atk && e.atk.swing ? '#ffffff' : '#bb0033'; ctx.lineWidth = 4; ctx.beginPath(); kp(); ctx.stroke();
      },
      fx(e, sx) { slashFx(e, sx, 50, '#ff4455'); },
    },
    // Necromancer: keeps its distance and backs away, casts dark orbs that home in slowly (slash them or duck),
    // and every third cast raises a skeleton from the floor.
    necromancer: {
      hp: 85, speed: .9, xp: 14, w: 22, h: 38, soul: SOULS[7], soul2: SOULS[6], rest: 1300,
      attacks: {
        orb: { windup: 650, active: 60, recover: 500, dmg: 0, track: true,
               onStart: e => { const { dx, dy } = e.toPlayer(); const a = Math.atan2(dy - 12, dx); shoot(e, a, 3.4, { dmg: 13, homing: .035, col: '#bb55ff', r: 7 }); e.casts++; } },
        summon: { windup: 900, active: 60, recover: 700, dmg: 0, heavy: true,
                  onStart: e => { e.casts++; for (const s of [-1, 1]) { const m = new Enemy({ ...ET.skeleton, hp: 32 }, e.wx + s * 34, GROUND - 20, { minion: true }); m.alertT = 30; m.cool = 900; game.enemies.push(m); } addPart(e.wx, e.y + 18, '#9933cc', 16, 4); } },
      },
      ai(e) {
        const { dx, dist } = e.toPlayer(); e.face();
        const minions = game.enemies.filter(m => m.minion && !m.dead).length;
        if (dist < 140) { e.vx = -Math.sign(dx) * e.type.speed * 1.3; if (dist < 80 && e.onGround && e.jumpCD <= 0) { e.vy = -8; e.jumpCD = 1800; } }
        else if (dist > 300) e.walk(e.type.speed);
        else e.vx *= .8;
        if (e.cool <= 0 && dist < 420) e.begin(e.casts % 3 === 2 && minions < 2 ? ET.necromancer.attacks.summon : ET.necromancer.attacks.orb);
      },
      draw(ctx, e) {
        const casting = e.state === 'windup', glowR = casting ? 8 + e.prog * 14 : 8;
        ctx.lineCap = 'round'; ctx.lineWidth = 3; legs(ctx, e, '#0e0820', 13, 10);
        ctx.fillStyle = '#0e0820'; ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(10, -20); ctx.lineTo(12, 16); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1a1030'; ctx.fillRect(-7, -18, 14, 30);
        ctx.fillStyle = '#0e0820'; ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(0, -34); ctx.lineTo(10, -20); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ccaaff'; ctx.fillRect(-1, -26, 3, 2); ctx.fillRect(4, -26, 3, 2);
        const sy = casting ? -30 - e.prog * 6 : -22;
        ctx.strokeStyle = '#6633aa'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(14, sy); ctx.lineTo(14, 20); ctx.stroke();
        glow(14, sy, '#cc00ff', glowR / 1.6 + 3); ctx.fillStyle = '#cc66ff'; ctx.beginPath(); ctx.arc(14, sy, casting ? 4 + e.prog * 3 : 4, 0, Math.PI * 2); ctx.fill();
      },
      fx(e, sx) {
        if (e.state !== 'windup') return;                      // casting circle on the floor
        ctx.save(); ctx.globalAlpha = .6 * e.prog; ctx.strokeStyle = e.atk.heavy ? '#ff55aa' : '#aa55ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(sx, e.y + e.h / 2, 18 + e.prog * 10, 5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      },
    },
    // Gargoyle: hovers high above, shudders, then drops like a stone; the slam sends a shockwave along the floor
    // (jump over it). It takes a moment to lift off again — that's your opening.
    gargoyle: {
      hp: 105, speed: 1.6, xp: 15, w: 28, h: 34, soul: SOULS[9], soul2: SOULS[5], flying: true, rest: 1000,
      attacks: {
        slam: { windup: 520, active: 2000, recover: 900, dmg: 19, heavy: true, shake: true, untilLand: true,
                windupMove: e => { e.vx *= .85; e.vy = -.6; },
                move: e => { e.vy = Math.min(12, e.vy + 1.1); e.vx *= .9;
                  if (e.y + e.h / 2 >= GROUND - 1 || (e.vy > 0 && platforms.some(p => p.y < GROUND && e.wx > p.wx && e.wx < p.wx + p.w && Math.abs(e.y + e.h / 2 - p.y) < 8 && p.y > player.y - 10))) {
                    e.vy = 0; e.y = Math.min(e.y, GROUND - e.h / 2); shockwave(e, 90, 15, '#ffaa55'); e.state = 'recover'; e.stateT = 0; } },
                box: e => ({ x: e.wx, y: e.y + 4, w: 30, h: 34 }),
                recoverMove: (e, p) => { if (p > .5) e.vy = -1.8; } },
      },
      ai(e) {
        const { dx, dist } = e.toPlayer(); e.face();
        const ty = Math.min(player.y - 120, 150);
        e.vx += Math.sign(dx) * .2; e.vx = Math.max(-e.type.speed, Math.min(e.type.speed, e.vx));
        e.vy += Math.sign(ty - e.y) * .15; e.vy = Math.max(-2, Math.min(2, e.vy));
        if (e.cool <= 0 && dist < 26 && e.y < player.y - 50) e.begin(ET.gargoyle.attacks.slam);
      },
      draw(ctx, e) {
        const falling = e.state === 'active', wing = falling ? -.9 : e.state === 'windup' ? .6 : Math.sin(e.animT * .2) * .3;
        ctx.fillStyle = '#222230'; ctx.fillRect(-14, -18, 28, 36);
        ctx.fillStyle = '#1a1a28'; ctx.save(); ctx.rotate(-wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-28, -20, -32, 10); ctx.quadraticCurveTo(-16, 4, 0, 0); ctx.fill(); ctx.restore();
        ctx.save(); ctx.rotate(wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(28, -20, 32, 10); ctx.quadraticCurveTo(16, 4, 0, 0); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#3a3a48'; ctx.fillRect(-12, -18, 24, 12); ctx.fillStyle = e.state === 'chase' ? '#ff6600' : '#ffdd55'; ctx.fillRect(-1, -14, 3, 3); ctx.fillRect(5, -14, 3, 3);
        ctx.fillStyle = '#2a2a36'; ctx.fillRect(-12, 16, 6, 4); ctx.fillRect(6, 16, 6, 4);   // talons
      },
    },
  };
  for (const t of Object.values(ET)) if (t.fx) { const fx = t.fx; for (const a of Object.values(t.attacks)) a.drawFx = a.drawFx || fx; }

  // The Crimson Warden: scythe sweep, leaping slam with shockwave, fan of blood bolts.
  // Below half health it gets faster, fires more bolts and calls bats.
  const BOSS_TYPE = {
    hp: 900, speed: 1.2, xp: 80, w: 44, h: 60, isBoss: true, soul: SOULS[8], armor: true, rest: 900,
    attacks: {
      reap: { swing: true, heavy: true, windup: 650, active: 200, recover: 650, dmg: 24, box: e => e.strikeBox(92, 64, -6),
              onStart: e => { e.vx = e.dir * 4; } },
      leap: { heavy: true, windup: 550, active: 2000, recover: 800, dmg: 26, untilLand: true, shake: true,
              onStart: e => { const dx = player.x - e.wx; e.vy = -12; e.vx = Math.max(-9, Math.min(9, dx / 26)); },
              move: e => { e.vx *= .995; },
              box: e => (e.vy > 0 ? { x: e.wx, y: e.y + 10, w: 44, h: 50 } : null),
              onLand: e => { if (e.state === 'active') { shockwave(e, 130, 18, '#ff3355'); e.state = 'recover'; e.stateT = 0; } } },
      bolts: { heavy: true, windup: 700, active: 60, recover: 700, dmg: 0, track: true,
               onStart: e => { const n = e.phase2 ? 7 : 5, base = Math.atan2(player.y - e.y, player.x - e.wx);
                 for (let i = 0; i < n; i++) shoot(e, base + (i - (n - 1) / 2) * .2, 4.2, { dmg: 14, col: '#ff2244', r: 7 });
                 if (e.phase2 && game.enemies.filter(m => m.minion && !m.dead).length < 3) for (const s of [-1, 1]) { const b = new Enemy(ET.bat, e.wx + s * 60, e.y - 80, { minion: true }); b.rise = 0; b.alertT = 30; game.enemies.push(b); } } },
    },
    ai(e) {
      const { dist } = e.toPlayer(); e.face();
      const A = BOSS_TYPE.attacks;
      if (e.cool <= 0) {
        if (dist < 90) e.begin(A.reap);
        else if (dist < 340 && Math.random() < .5) e.begin(A.leap);
        else e.begin(A.bolts);
      } else if (dist > 70) e.walk(e.type.speed * (e.phase2 ? 1.4 : 1));
    },
    draw(ctx, e) {
      const p2 = .8 + Math.sin(e.animT * .08) * .2;
      ctx.lineCap = 'round'; ctx.lineWidth = 6; legs(ctx, e, '#1a0025', 18, 22);
      ctx.fillStyle = '#1a0025'; ctx.beginPath(); ctx.moveTo(-22, -30); ctx.quadraticCurveTo(-32, 0, -24, 30); ctx.lineTo(24, 30); ctx.quadraticCurveTo(32, 0, 22, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a0010'; ctx.fillRect(-18, -28, 36, 50); ctx.fillStyle = '#440018'; ctx.fillRect(-14, -26, 28, 44);
      ctx.fillStyle = '#cc9900'; ctx.fillRect(-18, -32, 36, 6); for (let i = 0; i < 5; i++) ctx.fillRect(-16 + i * 8, -40, 5, 12);
      ctx.fillStyle = '#8a6050'; ctx.fillRect(-12, -28, 24, 18);
      const eye = e.phase2 ? '#ffaa00' : '#ff0033'; glow(-6, -20, eye, 6 * p2, .8); glow(6, -20, eye, 6 * p2, .8); ctx.fillStyle = eye; ctx.fillRect(-9, -22, 6, 4); ctx.fillRect(3, -22, 6, 4);
      const ang = swingAngle(e, 1.45, -2.6, 1.6), hx = 14 + Math.cos(ang) * 14, hy = -14 + Math.sin(ang) * 14;
      ctx.strokeStyle = '#2a0010'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(hx, hy); ctx.stroke();
      const tx = hx + Math.cos(ang) * 56, ty = hy + Math.sin(ang) * 56;
      ctx.strokeStyle = '#5a3a2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 14, hy - Math.sin(ang) * 14); ctx.lineTo(tx, ty); ctx.stroke();
      const bl = ang - Math.PI / 2, blade = () => { ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(bl) * 22 + Math.cos(ang) * 8, ty + Math.sin(bl) * 22 + Math.sin(ang) * 8, tx + Math.cos(bl) * 30 - Math.cos(ang) * 14, ty + Math.sin(bl) * 30 - Math.sin(ang) * 14); };
      glowStroke('#ff0055', 4, blade);
      ctx.strokeStyle = e.state === 'active' && e.atk && e.atk.swing ? '#ffffff' : '#cc0044'; ctx.lineWidth = 4; ctx.beginPath(); blade(); ctx.stroke();
      glow(0, 0, '#ff0033', 25, .13 * p2);
    },
  };
  for (const a of Object.values(BOSS_TYPE.attacks)) a.drawFx = (e, sx) => slashFx(e, sx, 70, '#ff3355');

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
      player.mp -= sk.mp; updateMP(); player.castT = 320; player.castCol = sk.col;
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
      if (player.atkBox) for (const e of this.enemies) if (tryClash(e)) return;
      this.waveT += dt;
      this.spellPow = player.level * 5 + kit.stats.spell;
      for (const s of this.spawnQ) { s.delay -= dt; if (s.delay <= 0) { this.enemies.push(new Enemy(s.t, s.wx, GROUND - s.t.h / 2 - 2)); s.done = true; } }
      this.spawnQ = this.spawnQ.filter(s => !s.done);
      const alive = this.enemies.filter(e => !e.dead);
      if (alive.length === 0 && this.spawnQ.length === 0 && this.waveT > 2200) this.spawnWave();
      for (const e of this.enemies) e.update(dt);
      // keep enemies from stacking into one blob
      const live = this.enemies.filter(e => !e.dead && !e.type.flying);
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j], dx = b.wx - a.wx, min = (a.w + b.w) * .42;
        if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 20) { const push = (min - Math.abs(dx)) * .25 * (dx >= 0 ? 1 : -1); if (!a.isBoss) a.wx -= push; if (!b.isBoss) b.wx += push; }
      }
      // enemy projectiles: slow homing, can be slashed out of the air, ducked or dodged
      for (const o of enemyShots) {
        if (o.homing) { const want = Math.atan2(player.y - 12 - o.y, player.x - o.wx), cur = Math.atan2(o.vy, o.vx), sp = Math.hypot(o.vx, o.vy);
          let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          const na = cur + Math.max(-o.homing, Math.min(o.homing, d)); o.vx = Math.cos(na) * sp; o.vy = Math.sin(na) * sp; }
        o.wx += o.vx; o.y += o.vy; o.life--;
        if (o.y > GROUND + 4 || o.wx < 0 || o.wx > WORLD_W) o.life = 0;
        if (player.atkBox && rectsOverlap(player.atkBox.wx, player.atkBox.y, player.atkBox.w, player.atkBox.h, o.wx, o.y, o.r * 2, o.r * 2)) {
          o.life = 0; addPart(o.wx, o.y, o.col, 10, 4); floatTxt(o.wx, o.y - 12, 'CUT', '#ffe2a0'); continue; }
        const pb = playerBox();
        if (o.life > 0 && rectsOverlap(pb.x, pb.y, pb.w, pb.h, o.wx, o.y, o.r * 1.6, o.r * 1.6)) { o.life = 0; addPart(o.wx, o.y, o.col, 8, 3); player.takeDmg(o.dmg, o.wx - o.vx * 4); }
      }
      for (let i = enemyShots.length - 1; i >= 0; i--) if (enemyShots[i].life <= 0) enemyShots.splice(i, 1);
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

      // skill effects
      for (let i = fxs.length - 1; i >= 0; i--) if (!fxs[i].update(dt)) fxs.splice(i, 1);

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
          ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.globalAlpha = Math.min(1, p.life / 12);
          ctx.beginPath(); ctx.moveTo(sx, p.y);
          const mx = (sx + ex) * .5 + (Math.random() - .5) * 30, my = (p.y + p.ey) * .5 + (Math.random() - .5) * 30;
          ctx.quadraticCurveTo(mx, my, ex, p.ey); ctx.stroke(); ctx.globalAlpha *= .3; ctx.lineWidth = 6; ctx.stroke();
        } else if (p.isDrain) {
          const ex = worldToScreen(p.ex);
          ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.globalAlpha = p.life / 16;
          ctx.beginPath(); ctx.moveTo(sx, p.y); ctx.lineTo(ex, p.ey); ctx.stroke();
        } else {
          ctx.fillStyle = p.col; glow(sx, p.y, p.col.length === 7 ? p.col : '#ffffff', p.r * 1.3, .6);
          if (p.trail) for (let ti = 0; ti < p.trail.length; ti++) { ctx.globalAlpha = (ti / p.trail.length) * .4; ctx.beginPath(); ctx.arc(worldToScreen(p.trail[ti].wx), p.trail[ti].y, p.r * .5, 0, Math.PI * 2); ctx.fill(); }
          ctx.globalAlpha = 1;
          if (p.isskull) { ctx.font = (p.r * 2) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💀', sx, p.y); }
          else { ctx.beginPath(); ctx.arc(sx, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.restore();
      }

      for (const e of this.enemies) e.draw();
      for (const o of enemyShots) {
        const sx = worldToScreen(o.wx); if (sx < -20 || sx > VW + 20) continue;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(sx, o.y, o.col, o.r * 1.6, .8); ctx.fillStyle = o.col;
        ctx.globalAlpha = .35; ctx.beginPath(); ctx.arc(sx - o.vx * 2, o.y - o.vy * 2, o.r * .8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(sx, o.y, o.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, o.y, o.r * .4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      player.draw();
      for (const f of fxs) f.draw();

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
    if (clash && !clash.result) { if (action === 'attack' && !held.attack) clashTap(); held[action] = true; return; }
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
    // Tab would move keyboard focus to the Armory button and then out of the page into the browser's
    // address bar, cutting the game off from the keyboard. Swallow it while playing (it still works in the Armory).
    if (e.code === 'Tab' && !armoryOpen && !byCode.Tab) { e.preventDefault(); return; }
    const acts = byCode[e.code]; if (!acts) return;
    e.preventDefault();
    if (e.repeat) return;
    acts.forEach(press);
  });
  document.addEventListener('keyup', e => { const acts = byCode[e.code]; if (acts) acts.forEach(release); });
  // If the browser window loses keyboard focus (another app, a system pop-up such as Windows' Sticky Keys
  // prompt, the address bar…), key presses stop reaching the game. Pause and say so instead of silently
  // ignoring input; any click or key press on the page resumes.
  let focusLost = false;
  window.addEventListener('blur', () => { for (const k in held) held[k] = false; if (!player.dead) focusLost = true; });
  window.addEventListener('focus', () => { focusLost = false; });
  document.addEventListener('pointerdown', () => { if (focusLost) { focusLost = false; window.focus(); } });
  document.addEventListener('keydown', () => { focusLost = false; }, true);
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
      atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true, ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null, crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, lastDownTap: -1e9, dodgeT: 0, dodged: false, stunT: 0 });
    hitStop = 0;
    SOULS.forEach(s => soulInv[s.id] = 0);
    game.enemies = []; game.wave = 0; game.waveT = 2500; game.spawnQ = [];
    game.equip = [null, null, null, null, null]; game.skillCD = [0, 0, 0, 0, 0]; game.spellPow = 0;
    particles.length = 0; floatTexts.length = 0; soulOrbs.length = 0; projectiles.length = 0;
    gamePaused = false; game.timers = []; enemyShots.length = 0; clash = null; fxs.length = 0;
    document.getElementById('msg').style.display = 'none'; document.getElementById('boss-bar').style.display = 'none';
    document.getElementById('wave-display').textContent = 'WAVE 0';
    updateHP(); updateXP(); updateSouls(); updateSkillBar(); updateSoulPanel(); updateMP(); updatePotions();
  }

  // ── game loop (driven by the Phaser scene) ────────
  let last = 0;
  // Add ?fps to the page address to show frame rate and how long each frame takes to compute + draw.
  const showFps = /[?&]fps\b/.test(location.search);
  const perf = { frames: 0, acc: 0, fps: 0, work: 0, worst: 0, worstShown: 0, t0: 0 };
  const STEP = 1000 / 60;
  let acc = 0;
  function simulate(dt) {
    if (gamePaused || armoryOpen || focusLost) return;
    if (hitStop > 0) hitStop -= dt; else if (clash && !clash.result) updateClash(dt); else { if (clash) updateClash(dt); game.update(dt); }
    updateCam();
  }
  function step(ts) {
    const w0 = performance.now();
    if (showFps) { if (!perf.t0) perf.t0 = ts; perf.frames++; if (ts - perf.t0 >= 1000) { perf.fps = perf.frames; perf.worstShown = perf.worst; perf.frames = 0; perf.worst = 0; perf.t0 = ts; } }
    // Fixed timestep: the simulation always advances in 1/60 s steps, however fast the screen refreshes
    // (30, 60, 120, 144 Hz…), so movement, physics and combat timing are identical on every device.
    acc += Math.max(0, Math.min(ts - last, 100)); last = ts;
    let steps = 0;
    while (acc >= STEP && steps < 6) { simulate(STEP); acc -= STEP; steps++; }
    if (steps === 6) acc = 0;                       // fell far behind (tab was hidden): don't fast-forward
    game.draw();
    drawClash();
    if (focusLost && !armoryOpen) {
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, VW, VH);
      ctx.textAlign = 'center'; ctx.fillStyle = '#e8c870'; ctx.font = 'bold 20px "Cinzel",serif'; ctx.fillText('PAUSED', VW / 2, VH / 2 - 8);
      ctx.fillStyle = '#c8b0d8'; ctx.font = '12px "Cinzel",serif'; ctx.fillText('The game lost keyboard focus — click here to continue', VW / 2, VH / 2 + 16);
      ctx.restore();
    }
    if (showFps) {
      const work = performance.now() - w0; perf.work = perf.work * .9 + work * .1; perf.worst = Math.max(perf.worst, work);
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(VW - 178, VH - 34, 172, 28);
      ctx.fillStyle = perf.fps < 50 ? '#ff6666' : '#88ff99'; ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(perf.fps + ' fps  work ' + perf.work.toFixed(1) + 'ms', VW - 172, VH - 31);
      ctx.fillText('worst ' + perf.worstShown.toFixed(1) + 'ms  foes ' + game.enemies.filter(e => !e.dead).length, VW - 172, VH - 18);
      ctx.restore();
    }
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
  return { step, applyLoadout, setArmoryOpen, restart, press, release, setBinds, getSkills, setEquip, simulate, debug: { game, player, ET, Enemy, GROUND, SOULS, soulInv, soulOrbs, BOSS_TYPE, get clash() { return clash; } } };
}
