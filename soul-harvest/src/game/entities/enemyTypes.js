// Enemy and boss definitions: stats, behaviour (ai) and attacks, and how each one is drawn.
import { SOUL, SOULS } from '../combat/souls.js';
import { GROUND, ctx, shake } from '../core/state.js';
import { addPart } from '../core/util.js';
import { Enemy, climb, glow, glowStroke, legs, shockwave, shoot, slashFx, swingAngle } from './enemy.js';
import { player } from './player.js';
import { applySignatures } from './variantAttacks.js';
import { applyBodies } from './variantBodies.js';
import { game } from '../game.js';
import { platforms } from '../world/level.js';

// ── ENEMY TYPES ───────────────────────────────────
// colours come from the type's palette (pal) so regional variants can reuse a body: pc(e, key, default)
const pc = (e, k, d) => (e.type.pal && e.type.pal[k]) || d;
export const ET = {
  // Sword skeleton: walks up, raises its blade and slashes; sometimes lunges. Follows you up onto platforms.
  skeleton: {
    hp: 65, speed: 1.3, xp: 8, w: 20, h: 62, soul: SOULS[1], rest: 900,
    blade: { px: 0, py: -12, arm: 11, len: 24, rest: .9, raise: -2.3, follow: 1.35 },   // matches draw()
    attacks: {
      slash: { swing: true, windup: 420, active: 140, recover: 480, dmg: 11, box: e => e.strikeBox(44, 34, -6), onStart: e => { e.vx = e.dir * 3; } },
      lunge: { swing: true, windup: 520, active: 200, recover: 600, dmg: 13, box: e => e.strikeBox(48, 30, -4),
               onStart: e => { e.vx = e.dir * 6.5; } },
    },
    ai(e) {
      const { dist } = e.toPlayer(); e.face();
      if (climb(e)) return;
      if (e.cool <= 0 && dist < 46) e.begin(ET.skeleton.attacks.slash);
      else if (e.cool <= 0 && dist > 75 && dist < 120 && Math.random() < .02) e.begin(ET.skeleton.attacks.lunge);
      else if (dist > 40) e.walk(e.type.speed);
      else e.vx *= .7;
    },
    draw(ctx, e) {
      const bone = pc(e, 'bone', '#d4c4a0'); ctx.strokeStyle = bone; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      const lean = e.state === 'windup' ? -.12 * e.prog : e.state === 'active' ? .18 : 0;
      legs(ctx, e, bone);
      ctx.save(); ctx.rotate(lean);
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 13); ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-9, -8 + i * 5); ctx.lineTo(9, -8 + i * 5); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-8, 1); ctx.stroke();                       // shield arm
      ctx.fillStyle = bone; ctx.beginPath(); ctx.ellipse(0, -22, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.state === 'windup' ? '#ff3333' : pc(e, 'eye', '#0a0005'); ctx.fillRect(-1, -25, 3, 4); ctx.fillRect(4, -25, 3, 4);
      const B = ET.skeleton.blade, ang = swingAngle(e, B.rest, B.raise, B.follow), hx = Math.cos(ang) * B.arm, hy = B.py + Math.sin(ang) * B.arm;
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(hx, hy); ctx.stroke();                      // sword arm
      ctx.strokeStyle = e.state === 'active' ? '#ffffff' : pc(e, 'blade', '#9aaabb'); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 24, hy + Math.sin(ang) * 24); ctx.stroke();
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
      ctx.fillStyle = pc(e, 'wing', '#2e0040');
      ctx.save(); ctx.rotate(fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -16, -30, 5); ctx.quadraticCurveTo(-18, 2, 0, 6); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(-fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(22, -16, 30, 5); ctx.quadraticCurveTo(18, 2, 0, 6); ctx.fill(); ctx.restore();
      ctx.fillStyle = pc(e, 'body', '#1e0028'); ctx.beginPath(); ctx.ellipse(0, 2, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.state === 'windup' || diving ? '#ff6666' : pc(e, 'eye', '#ff2222');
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
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 18); gr.addColorStop(0, pc(e, 'g0', 'rgba(170,195,255,.9)')); gr.addColorStop(1, pc(e, 'g1', 'rgba(70,90,200,0)'));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-12, 8 + wv); ctx.quadraticCurveTo(-12, -18, 0, -20); ctx.quadraticCurveTo(12, -18, 12, 8 + wv); ctx.quadraticCurveTo(6, 4, 0, 8 + wv); ctx.quadraticCurveTo(-6, 4, -12, 8 + wv); ctx.fill();
      ctx.fillStyle = e.state === 'chase' ? pc(e, 'eye', '#001133') : '#ff3355';
      ctx.beginPath(); ctx.ellipse(-4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(4, -6, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
    },
  },
  // Blood Knight: armored (keeps attacking when hit, shield blocks 40% from the front while advancing).
  // Big overhead cleave up close; from range it lowers its head and charges.
  blood_knight: {
    hp: 130, speed: .9, xp: 18, w: 26, h: 56, soul: SOULS[3], armor: true, frontGuard: true, rest: 1100,
    blade: { px: 6, py: -12, arm: 10, len: 34, rest: 1.2, raise: -2.5, follow: 1.5 },
    attacks: {
      cleave: { swing: true, heavy: true, windup: 700, active: 170, recover: 700, dmg: 22, box: e => e.strikeBox(64, 44, -8), onStart: e => { e.vx = e.dir * 2.5; },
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
      ctx.lineCap = 'round'; ctx.lineWidth = 4.5; legs(ctx, e, pc(e, 'leg', '#1a0006'), 16, 10);
      ctx.fillStyle = pc(e, 'armor', '#220008'); ctx.fillRect(-13, -22, 26, 34); ctx.fillStyle = pc(e, 'armor2', '#3e000e'); ctx.fillRect(-10, -20, 20, 28);
      ctx.fillStyle = pc(e, 'helm', '#160006'); ctx.fillRect(-13, -22, 26, 12); ctx.fillStyle = pc(e, 'helm2', '#2a000c'); ctx.fillRect(-10, -22, 20, 8);
      ctx.fillStyle = e.state === 'windup' ? '#ffdd44' : pc(e, 'visor', '#ff0022'); ctx.fillRect(-4, -18, 14, 3);
      ctx.fillStyle = pc(e, 'shield', '#4a0a14'); ctx.beginPath(); ctx.ellipse(-12, -2, 6, 11, 0, 0, Math.PI * 2); ctx.fill();   // shield
      ctx.strokeStyle = pc(e, 'trim', '#aa2233'); ctx.lineWidth = 1.2; ctx.stroke();
      const ang = charging ? .2 : swingAngle(e, 1.2, -2.5, 1.5), hx = 6 + Math.cos(ang) * 10, hy = -12 + Math.sin(ang) * 10;
      ctx.strokeStyle = pc(e, 'helm2', '#2a000c'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(hx, hy); ctx.stroke();
      const kp = () => { ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 34, hy + Math.sin(ang) * 34); };
      glowStroke(pc(e, 'bladeGlow', '#ff0044'), 4, kp);
      ctx.strokeStyle = e.state === 'active' && e.atk && e.atk.swing ? '#ffffff' : pc(e, 'blade', '#bb0033'); ctx.lineWidth = 4; ctx.beginPath(); kp(); ctx.stroke();
    },
    fx(e, sx) { slashFx(e, sx, 50, '#ff4455'); },
  },
  // Necromancer: keeps its distance and backs away, casts dark orbs that home in slowly (slash them or duck),
  // and every third cast raises a skeleton from the floor.
  necromancer: {
    hp: 85, speed: .9, xp: 14, w: 22, h: 54, soul: SOULS[7], soul2: SOULS[8], rest: 1300, ranged: true,
    attacks: {
      orb: { windup: 650, active: 60, recover: 500, dmg: 0, track: true,
             onStart: e => { const { dx, dy } = e.toPlayer(); const a = Math.atan2(dy - 12, dx); shoot(e, a, 3.4, { dmg: 13, homing: .035, col: pc(e, 'orb', '#bb55ff'), r: 7, elem: e.type.elem }); e.casts++; } },
      summon: { windup: 900, active: 60, recover: 700, dmg: 0, heavy: true,
                onStart: e => { e.casts++; for (const s of [-1, 1]) { const mt = e.type.minion ? ET[e.type.minion] : ET.skeleton; const m = new Enemy({ ...mt, hp: 32 }, e.wx + s * 34, e.y + e.h / 2 - mt.h / 2, { minion: true }); m.alertT = 30; m.cool = 900; game.enemies.push(m); } addPart(e.wx, e.y + 18, '#9933cc', 16, 4); } },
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
      ctx.lineCap = 'round'; ctx.lineWidth = 3; legs(ctx, e, pc(e, 'robe', '#0e0820'), 13, 10);
      ctx.fillStyle = pc(e, 'robe', '#0e0820'); ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(10, -20); ctx.lineTo(12, 16); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pc(e, 'robe2', '#1a1030'); ctx.fillRect(-7, -18, 14, 30);
      ctx.fillStyle = pc(e, 'robe', '#0e0820'); ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(0, -34); ctx.lineTo(10, -20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pc(e, 'eye', '#ccaaff'); ctx.fillRect(-1, -26, 3, 2); ctx.fillRect(4, -26, 3, 2);
      const sy = casting ? -30 - e.prog * 6 : -22;
      ctx.strokeStyle = pc(e, 'staff', '#6633aa'); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(14, sy); ctx.lineTo(14, 20); ctx.stroke();
      glow(14, sy, pc(e, 'orb', '#cc00ff'), glowR / 1.6 + 3); ctx.fillStyle = pc(e, 'orb2', '#cc66ff'); ctx.beginPath(); ctx.arc(14, sy, casting ? 4 + e.prog * 3 : 4, 0, Math.PI * 2); ctx.fill();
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
    hp: 105, speed: 1.6, xp: 15, w: 28, h: 34, soul: SOULS[9], flying: true, rest: 1000,
    attacks: {
      slam: { windup: 520, active: 2000, recover: 900, dmg: 19, heavy: true, shake: true, untilLand: true,
              windupMove: e => { e.vx *= .85; e.vy = -.6; },
              move: e => { e.vy = Math.min(12, e.vy + 1.1); e.vx *= .9;
                const ground = e.vy > 0 && platforms.find(p => e.wx > p.wx && e.wx < p.wx + p.w && Math.abs(e.y + e.h / 2 - p.y) < 8 && (p.kind === 'solid' || p.y > player.y - 10));
                if (ground || e.y + e.h / 2 >= GROUND - 1) {
                  e.vy = 0; e.y = (ground ? ground.y : GROUND) - e.h / 2; shockwave(e, 90, 15, pc(e, 'wave', '#ffaa55')); e.state = 'recover'; e.stateT = 0; } },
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
      ctx.fillStyle = pc(e, 'body', '#222230'); ctx.fillRect(-14, -18, 28, 36);
      ctx.fillStyle = pc(e, 'wing', '#1a1a28'); ctx.save(); ctx.rotate(-wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-28, -20, -32, 10); ctx.quadraticCurveTo(-16, 4, 0, 0); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(wing); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(28, -20, 32, 10); ctx.quadraticCurveTo(16, 4, 0, 0); ctx.fill(); ctx.restore();
      ctx.fillStyle = pc(e, 'head', '#3a3a48'); ctx.fillRect(-12, -18, 24, 12); ctx.fillStyle = e.state === 'chase' ? pc(e, 'eye', '#ff6600') : '#ffdd55'; ctx.fillRect(-1, -14, 3, 3); ctx.fillRect(5, -14, 3, 3);
      ctx.fillStyle = '#2a2a36'; ctx.fillRect(-12, 16, 6, 4); ctx.fillRect(6, 16, 6, 4);   // talons
    },
  },
};
for (const t of Object.values(ET)) if (t.fx) { const fx = t.fx; for (const a of Object.values(t.attacks)) a.drawFx = a.drawFx || fx; }

// The Crimson Warden: scythe sweep, leaping slam with shockwave, fan of blood bolts.
// Below half health it gets faster, fires more bolts and calls bats.
export const BOSS_TYPE = {
  hp: 900, speed: 1.2, xp: 80, w: 44, h: 60, isBoss: true, soul: SOULS[8], armor: true, rest: 900,
  blade: { px: 14, py: -14, arm: 14, len: 56, r0: 12, hook: 30, rest: 1.45, raise: -2.6, follow: 1.6 },   // scythe
  attacks: {
    reap: { swing: true, heavy: true, windup: 650, active: 200, recover: 650, dmg: 24, box: e => e.strikeBox(92, 64, -6),
            onStart: e => { e.vx = e.dir * 4; } },
    leap: { heavy: true, windup: 550, active: 2000, recover: 800, dmg: 26, untilLand: true, shake: true,
            onStart: e => { const dx = player.x - e.wx; e.vy = -12; e.vx = Math.max(-9, Math.min(9, dx / 22)); },   // air drag included: lands where you stood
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

// display names (elite tags, boss bar)
const LABELS = { skeleton: 'Skeleton', bat: 'Bat', ghost: 'Ghost', blood_knight: 'Blood Knight', necromancer: 'Necromancer', gargoyle: 'Gargoyle' };
for (const [k, t] of Object.entries(ET)) t.label = LABELS[k] || k;

// ── regional variants ─────────────────────────────
// Built on a base creature (its moves stay readable), each with its own body (variantBodies.js), its own signature
// attack (variantAttacks.js), an element (their hits chill, poison, shock… see player.afflict) and its own soul:
// a Frost Skeleton drops its Rime Spears soul and/or a Frost soul.
const V = (id, base, label, o) => { ET[id] = { ...ET[base], base, label, ...o, hp: Math.round(ET[base].hp * (o.hpMul || 1)), speed: ET[base].speed * (o.spdMul || 1), soul: SOUL[o.souls[0]], soul2: o.souls[1] ? SOUL[o.souls[1]] : undefined }; };
// Darkwood
V('bramble_husk', 'skeleton', 'Bramble Husk', { souls: ['bramble', 'thorn'], elem: 'thorn', hpMul: 1.15, pal: { bone: '#8a7a42', eye: '#9aff5a', blade: '#5a8a3a' } });
V('forest_wisp', 'ghost', 'Forest Wisp', { souls: ['wisp', 'thorn'], elem: 'thorn', pal: { g0: 'rgba(170,255,160,.9)', g1: 'rgba(50,150,50,0)', eye: '#0a2a0a' } });
V('briar_bat', 'bat', 'Briar Bat', { souls: ['briar', 'thorn'], elem: 'thorn', pal: { wing: '#2a4a1a', body: '#1a3010', eye: '#b8ff5a' } });
// Catacombs
V('crypt_ghoul', 'skeleton', 'Crypt Ghoul', { souls: ['ghoul', 'drain'], spdMul: 1.3, hpMul: 1.1, pal: { bone: '#9aa08a', eye: '#d8ff6a', blade: '#6a6a5a' } });
// Cursed Swamp
V('rot_walker', 'skeleton', 'Rot Walker', { souls: ['rot', 'venom'], elem: 'venom', hpMul: 1.2, spdMul: .9, pal: { bone: '#7a8a52', eye: '#aaff44', blade: '#5a7a2a' } });
V('plague_bat', 'bat', 'Plague Bat', { souls: ['plague', 'venom'], elem: 'venom', pal: { wing: '#2a4a14', body: '#1a300a', eye: '#ccff33' } });
V('bog_witch', 'necromancer', 'Bog Witch', { souls: ['hex', 'venom'], elem: 'venom', minion: 'rot_walker', pal: { robe: '#1a2a10', robe2: '#2a3a1a', eye: '#ccff66', staff: '#4a6a2a', orb: '#88ff33', orb2: '#c8ff7a' } });
V('bog_wisp', 'ghost', 'Bog Wisp', { souls: ['miasma', 'venom'], elem: 'venom', pal: { g0: 'rgba(190,255,120,.85)', g1: 'rgba(60,120,20,0)', eye: '#1a2a00' } });
// Clockwork Tower
V('brass_sentinel', 'blood_knight', 'Brass Sentinel', { souls: ['brass', 'gear'], elem: 'gear', hpMul: 1.2, pal: { leg: '#3a2810', armor: '#5a3a14', armor2: '#8a5a20', helm: '#4a3010', helm2: '#6a4818', visor: '#ffcc33', shield: '#7a5a20', trim: '#ffcc66', blade: '#d8b060', bladeGlow: '#ffaa33' } });
V('tesla_drone', 'gargoyle', 'Tesla Drone', { souls: ['tesla', 'lightning'], elem: 'lightning', pal: { body: '#6a4a2a', wing: '#4a3a20', head: '#8a6a3a', eye: '#66ccff', wave: '#88ddff' } });
V('spark_wisp', 'ghost', 'Spark Wisp', { souls: ['spark', 'lightning'], elem: 'lightning', pal: { g0: 'rgba(255,240,140,.9)', g1: 'rgba(200,160,40,0)', eye: '#442200' } });
V('tinker_bones', 'skeleton', 'Tinker Bones', { souls: ['tinker', 'gear'], elem: 'gear', pal: { bone: '#c8b088', eye: '#ffcc33', blade: '#d8b060' } });
V('brass_bat', 'bat', 'Brass Bat', { souls: ['gyro', 'gear'], elem: 'gear', pal: { wing: '#6a4a20', body: '#4a3010', eye: '#ffd27a' } });
// Frozen Crypt
V('frost_skeleton', 'skeleton', 'Frost Skeleton', { souls: ['rimespear', 'ice'], elem: 'ice', hpMul: 1.15, pal: { bone: '#cfe8ff', eye: '#66ccff', blade: '#9fe0ff' } });
V('frost_bat', 'bat', 'Frost Bat', { souls: ['frostwing', 'ice'], elem: 'ice', pal: { wing: '#2a4a6a', body: '#1a3050', eye: '#9fe0ff' } });
V('rime_wraith', 'ghost', 'Rime Wraith', { souls: ['rimeshroud', 'ice'], elem: 'ice', hpMul: 1.2, pal: { g0: 'rgba(225,245,255,.95)', g1: 'rgba(120,200,255,0)', eye: '#003355' } });
V('frostbound_knight', 'blood_knight', 'Frostbound Knight', { souls: ['glacier', 'ice'], elem: 'ice', pal: { leg: '#14202e', armor: '#1a2a3a', armor2: '#2a4a6a', helm: '#142230', helm2: '#22384e', visor: '#9fe0ff', shield: '#2a4a6a', trim: '#9fe0ff', blade: '#cfefff', bladeGlow: '#66ccff' } });
V('frost_gargoyle', 'gargoyle', 'Frost Gargoyle', { souls: ['avalanche', 'ice'], elem: 'ice', pal: { body: '#3a4a5a', wing: '#2a3a4a', head: '#5a6a7a', eye: '#9fe0ff', wave: '#bfeaff' } });
// Soul Sanctuary
V('radiant_sentinel', 'blood_knight', 'Radiant Sentinel', { souls: ['aegis', 'holy'], elem: 'holy', hpMul: 1.25, pal: { leg: '#8a826a', armor: '#c8c0a8', armor2: '#e8e0c8', helm: '#b8b098', helm2: '#d8d0b8', visor: '#ffe08a', shield: '#e8d8a0', trim: '#ffd27a', blade: '#fff4d0', bladeGlow: '#ffe08a' } });
V('seraph_wisp', 'ghost', 'Seraph Wisp', { souls: ['seraph', 'holy'], elem: 'holy', pal: { g0: 'rgba(255,245,200,.95)', g1: 'rgba(255,210,120,0)', eye: '#5a4000' } });
V('marble_gargoyle', 'gargoyle', 'Marble Gargoyle', { souls: ['statue', 'holy'], elem: 'holy', hpMul: 1.2, pal: { body: '#c8c4bc', wing: '#a8a49c', head: '#e0dcd4', eye: '#ffe08a', wave: '#fff0b0' } });
// The Abyss
V('void_wraith', 'ghost', 'Void Wraith', { souls: ['voidphase', 'void'], elem: 'void', hpMul: 1.3, pal: { g0: 'rgba(170,90,255,.9)', g1: 'rgba(40,0,80,0)', eye: '#ff44ff' } });
V('abyssal_knight', 'blood_knight', 'Abyssal Knight', { souls: ['abyssal', 'void'], elem: 'void', hpMul: 1.3, pal: { leg: '#0a0410', armor: '#120818', armor2: '#24102e', helm: '#0e0614', helm2: '#1a0a24', visor: '#cc44ff', shield: '#24102e', trim: '#8a2aff', blade: '#aa55ff', bladeGlow: '#8a2aff' } });
V('void_bat', 'bat', 'Void Bat', { souls: ['voidbat', 'void'], elem: 'void', pal: { wing: '#1a0a2a', body: '#0e0418', eye: '#cc44ff' } });
V('abyss_caller', 'necromancer', 'Abyss Caller', { souls: ['caller', 'void'], elem: 'void', minion: 'void_husk', pal: { robe: '#0a0410', robe2: '#1a0a24', eye: '#ff66ff', staff: '#4a1a6a', orb: '#8a2aff', orb2: '#d0a0ff' } });
V('void_husk', 'skeleton', 'Void Husk', { souls: ['husk', 'void'], elem: 'void', hpMul: 1.2, pal: { bone: '#5a4a6a', eye: '#ff44ff', blade: '#8a2aff' } });

// Frontier creatures: distinct silhouettes and attack rotations, with established soul drops.
V('echo_knight','blood_knight','Hollow Retainer',{souls:['echo_retainer','void'],elem:'void',hpMul:1.65,spdMul:1.15});
V('echo_wisp','ghost','Memory Shade',{souls:['echo_memory','ghost'],elem:'void',hpMul:1.5,spdMul:1.3});
V('echo_scribe','necromancer','Ash Scribe',{souls:['echo_scribe','skull'],elem:'void',hpMul:1.5,minion:'void_husk'});
const echoVolley={name:'memory shards',windup:720,active:90,recover:650,dmg:0,onStart:e=>{const a=Math.atan2(player.y-e.y,player.x-e.wx);for(let i=-1;i<=1;i++)shoot(e,a+i*.25,4.3,{dmg:18,r:5,col:'#e9cb8b'});}};
const echoRush={name:'royal charge',heavy:true,windup:850,active:470,recover:900,dmg:25,move:e=>{e.vx=e.dir*8;},box:e=>({x:e.wx+e.dir*12,y:e.y,w:38,h:42})};
ET.echo_knight.ai=e=>{const {dist}=e.toPlayer();e.face();if(e.cool<=0&&dist<240)e.begin(dist<60?ET.blood_knight.attacks.cleave:echoRush);else if(dist>45)e.walk(e.type.speed);};
ET.echo_wisp.ai=(e,dt)=>{const {dx,dy,d2}=e.toPlayer();e.face();e.vx=Math.max(-2,Math.min(2,e.vx+Math.sign(dx)*.1));e.vy=Math.max(-1.6,Math.min(1.6,e.vy+Math.sign(dy-25)*.1));if(e.cool<=0&&d2<220)e.begin(echoVolley);};
ET.echo_scribe.ai=e=>{const {dist,dx}=e.toPlayer();e.face();if(dist<100)e.vx=-Math.sign(dx)*1.4;else if(dist>280)e.walk(e.type.speed);else e.vx*=.8;if(e.cool<=0&&dist<420)e.begin(echoVolley);};
ET.echo_knight.draw=(c,e)=>{c.fillStyle='#302a38';c.beginPath();c.moveTo(-10,-24);c.lineTo(-25,24);c.lineTo(10,19);c.lineTo(10,-24);c.fill();c.lineWidth=4;legs(c,e,'#716675',16,10);c.fillStyle='#8f8074';c.fillRect(-12,-23,24,34);c.fillStyle='#1a1724';c.fillRect(-9,-28,18,15);c.fillStyle='#ffe1a0';c.fillRect(-2,-22,9,3);const a=swingAngle(e,1.2,-2.5,1.5);c.strokeStyle='#d9b87c';c.lineWidth=4;c.beginPath();c.moveTo(8,-9);c.lineTo(8+Math.cos(a)*42,-9+Math.sin(a)*42);c.stroke();};
ET.echo_wisp.draw=(c,e)=>{c.strokeStyle='#e9cb8b';c.lineWidth=2;for(let i=0;i<3;i++){const a=e.animT*.04+i*Math.PI*2/3;c.beginPath();c.ellipse(Math.cos(a)*5,Math.sin(a)*4,12,15,a,0,Math.PI*1.5);c.stroke();}c.fillStyle='#292238';c.beginPath();c.ellipse(0,0,8,12,0,0,Math.PI*2);c.fill();c.fillStyle='#fff2c2';c.fillRect(-3,-5,6,3);};
ET.echo_scribe.draw=(c,e)=>{c.fillStyle='#383044';c.beginPath();c.moveTo(-10,-24);c.lineTo(-15,25);c.lineTo(15,25);c.lineTo(10,-24);c.fill();c.fillStyle='#bd9d73';c.fillRect(-8,-27,16,13);c.fillStyle='#14101b';c.fillRect(-5,-23,10,4);c.save();c.translate(16,-10+Math.sin(e.animT*.08)*3);c.fillStyle='#ece0b8';c.fillRect(-8,-7,16,14);c.strokeStyle='#6f4c43';c.beginPath();c.moveTo(0,-7);c.lineTo(0,7);c.stroke();c.restore();};
for(const [id,type] of Object.entries(ET))type.hurtId=id;
applyBodies(ET);   // each variant gets its own silhouette (variantBodies.js)
applySignatures(ET);   // …and its own signature attack (variantAttacks.js)

// which variant replaces which base creature in each region (2 of every 3 spawn points; the rest stay as they are)
export const REGION_FOES = {
  wood: { skeleton: 'bramble_husk', ghost: 'forest_wisp', bat: 'briar_bat' },
  crypt: { skeleton: 'crypt_ghoul' },
  swamp: { skeleton: 'rot_walker', bat: 'plague_bat', necromancer: 'bog_witch', ghost: 'bog_wisp' },
  clock: { blood_knight: 'brass_sentinel', gargoyle: 'tesla_drone', ghost: 'spark_wisp', skeleton: 'tinker_bones', bat: 'brass_bat' },
  frost: { skeleton: 'frost_skeleton', bat: 'frost_bat', ghost: 'rime_wraith', blood_knight: 'frostbound_knight', gargoyle: 'frost_gargoyle' },
  sanctuary: { blood_knight: 'radiant_sentinel', ghost: 'seraph_wisp', gargoyle: 'marble_gargoyle' },
  abyss: { ghost: 'void_wraith', blood_knight: 'abyssal_knight', bat: 'void_bat', necromancer: 'abyss_caller', skeleton: 'void_husk' },
};
// what each boss leaves behind (soul ids)
export const BOSS_SOULS = {
  archivist:['skull','void'],sovereign:['void','holy'],
  roadwarden: ['blood', 'bone'], warden: ['blood', 'drain'], thornwing: ['thorn', 'bat'], hollowstag: ['thorn', 'ghost'], colossus: ['bone', 'skull'], gravekeeper: ['skull', 'drain'],
  bogmother: ['venom', 'drain'], toadking: ['venom'], clockwork: ['gear', 'lightning'], artificer: ['gear', 'fire'], frostwraith: ['ice', 'ghost'], rimetroll: ['ice', 'bone'],
  seraph: ['holy', 'lightning'], mirrorknight: ['holy', 'shadow'], devourer: ['void', 'drain'],
};
BOSS_TYPE.label = 'Crimson Warden'; BOSS_TYPE.hurtId='warden';
