// Soul Harvest — The Crimson Keep. Entry point: wires the systems together and runs the fixed-step loop.
import { drawPts } from './combat/blade.js';
import { drawClash, updateClash } from './combat/clash.js';
import { SOULS } from './combat/souls.js';
import { codeMap, loadBinds } from './controls.js';
import { held, press, release, setBinds } from './core/input.js';
import { GROUND, S, VH, VW, cam, ctx, enemyShots, floatTexts, fxs, particles, projectiles, saveRS, setCtx, soulInv, soulOrbs } from './core/state.js';
import { updateCam } from './core/util.js';
import { Enemy } from './entities/enemy.js';
import { BOSS_TYPE, ET } from './entities/enemyTypes.js';
import { buildMoves } from './entities/movesets.js';
import { PLAYER_BASE_HP, clearTaps, player } from './entities/player.js';
import { game } from './game.js';
import { resolveLoadout } from './gear.js';
import { updateHP, updateMP, updatePotions, updateSkillBar, updateSoulPanel, updateSouls, updateXP } from './ui/hud.js';
import { getSkills, setEquip } from './ui/skillsPanel.js';

//
//   core/state.js      shared state           core/util.js     camera, flash, particles, text
//   core/input.js      rebindable input        world/level.js   platforms, background, collision
//   entities/player.js the knight + move sets  entities/enemy.js enemy state machine + attack helpers
//   entities/enemyTypes.js every enemy & boss  combat/clash.js  blade lock
//   combat/souls.js    skill catalogue         combat/skills.js skill effects
//   game.js            waves, loot, update/draw ui/hud.js       DOM HUD        ui/skillsPanel.js Armory skills tab
//
// ── restart ───────────────────────────────────────
function restart() {
  Object.assign(player, { x: 200, y: GROUND - 40, vx: 0, vy: 0, dir: 1, onGround: false, hp: PLAYER_BASE_HP + S.kit.stats.hp, maxHp: PLAYER_BASE_HP + S.kit.stats.hp, atkCD: 0, dashCD: 0, dashing: false, iframes: 0, wraith: false, atkBox: null, atkT: 0, combo: 0, comboT: 0, animT: 0, level: 1, xp: 0, xpNext: 30, souls: 0, dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0,
    atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true, ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null, crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, lastDownTap: -1e9, dodgeT: 0, dodged: false, stunT: 0 });
  S.hitStop = 0;
  SOULS.forEach(s => soulInv[s.id] = 0);
  game.enemies = []; game.wave = 0; game.waveT = 2500; game.spawnQ = [];
  game.equip = [null, null, null, null, null]; game.skillCD = [0, 0, 0, 0, 0]; game.spellPow = 0;
  particles.length = 0; floatTexts.length = 0; soulOrbs.length = 0; projectiles.length = 0;
  S.gamePaused = false; game.timers = []; enemyShots.length = 0; S.clash = null; fxs.length = 0;
  document.getElementById('msg').style.display = 'none'; document.getElementById('boss-bar').style.display = 'none';
  document.getElementById('wave-display').textContent = 'WAVE 0';
  updateHP(); updateXP(); updateSouls(); updateSkillBar(); updateSoulPanel(); updateMP(); updatePotions();
}

// ── game loop (driven by the Phaser scene) ────────
let last = 0;
// Add ?fps to the page address to show frame rate and how long each frame takes to compute + draw.
const showFps = /[?&]fps\b/.test(location.search);
// Add ?hitbox to see the traced blade points.
const showHit = /[?&]hitbox\b/.test(location.search);
const perf = { frames: 0, acc: 0, fps: 0, work: 0, worst: 0, worstShown: 0, t0: 0 };
const STEP = 1000 / 60;
let acc = 0;
function simulate(dt) {
  if (S.gamePaused || S.armoryOpen || S.focusLost) return;
  if (S.hitStop > 0) S.hitStop -= dt; else if (S.clash && !S.clash.result) updateClash(dt); else { if (S.clash) updateClash(dt); game.update(dt); }
  updateCam();
}
// Resolution watchdog: learns the screen's refresh interval (60, 120, 144 Hz…) and counts frames that arrive late.
// If more than 1 in 8 frames is late for two half-second windows in a row, draw at a lower resolution
// (2× → 1.5× → 1×) and remember it for next time.
const fr = { prev: 0, n: 0, late: 0, sum: 0, slow: 0, changedAt: 0, refresh: 1000 / 60 };
function watchFrameRate(ts) {
  const dt = ts - fr.prev; fr.prev = ts;
  if (!(dt > 0 && dt < 100) || S.gamePaused || S.armoryOpen || S.focusLost || S.rs <= 1 || /[?&]hires\b/.test(location.search)) return;
  fr.refresh = Math.max(6, Math.min(17.5, dt < fr.refresh ? dt : fr.refresh + .001));   // fastest interval seen ≈ the screen's refresh
  fr.n++; fr.sum += dt; if (dt > fr.refresh * 1.5) fr.late++;
  if (fr.n < 30) return;
  const bad = fr.late / fr.n > .125 || fr.sum / fr.n > 18.2;
  fr.n = 0; fr.late = 0; fr.sum = 0;
  fr.slow = bad ? fr.slow + 1 : 0;
  if (fr.slow >= 2 && ts - fr.changedAt > 1000) {
    S.rs = S.rs > 1.5 ? 1.5 : 1; saveRS(S.rs); fr.slow = 0; fr.changedAt = ts;
  }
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
  watchFrameRate(ts);
  ctx.setTransform(S.rs, 0, 0, S.rs, 0, 0);        // draw in game units on the RS× canvas
  game.draw();
  if (showHit) {                                   // ?hitbox: show where blades actually cut this step
    if (player.atkBox && player.atkBox.pts) drawPts(ctx, player.atkBox.pts, cam.x, '#00ffcc');
    for (const e of game.enemies) if (e.blade) drawPts(ctx, e.blade, cam.x, '#ff2266');
  }
  drawClash();
  if (S.focusLost && !S.armoryOpen) {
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
  const prevHp = S.kit.stats.hp;
  S.kit = resolveLoadout(l);
  S.ATK = buildMoves(S.kit.gear.weapon, S.kit.stats);
  player.atk = null; player.atkBox = null; player.comboStep = 0;
  player.maxHp = Math.max(1, player.maxHp + S.kit.stats.hp - prevHp);
  player.hp = Math.max(player.dead ? 0 : 1, Math.min(player.hp, player.maxHp));
  updateHP();
}
function setArmoryOpen(v) {
  S.armoryOpen = !!v;
  for (const k in held) held[k] = false;
  clearTaps();
}

export function startKeep({ canvas, loadout, onArmoryKey }) {
  setCtx(canvas.getContext('2d'));
  S.kit = resolveLoadout(loadout);
  S.ATK = buildMoves(S.kit.gear.weapon, S.kit.stats);
  S.binds = loadBinds(); S.byCode = codeMap(S.binds);
  S.onArmoryKey = onArmoryKey; S.restart = restart;
  restart();
  return { get renderScale() { return S.rs; }, step, applyLoadout, setArmoryOpen, restart, press, release, setBinds, getSkills, setEquip, simulate,
    debug: { game, player, ET, Enemy, GROUND, SOULS, soulInv, soulOrbs, BOSS_TYPE, get clash() { return S.clash; } } };
}
