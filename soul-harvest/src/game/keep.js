import {createVisualBudget,visualLimits} from './core/visualBudget.js';
import {partyPose,setPartyPeers,drawPartyPeers,capturePartyActions} from './partyPeers.js';
import { enemyHurtboxes } from './entities/enemyHurtboxes.js';
import { clearSummons, soldiers } from './combat/summons.js';
// Soul Harvest — The Crimson Keep. Entry point: wires the systems together and runs the fixed-step loop.
import { meleeDamage } from './combat/attrs.js';
import { drawPts } from './combat/blade.js';
import { drawClash, updateClash } from './combat/clash.js';
import {sharedWorld} from './sharedCombat.js';
import {activeClash} from './combat/clashRules.js';
import { installCreatureSkills } from './combat/creatureSkills.js';
import { cancelCharge, masteryFx } from './combat/mastery.js';
import { ammo, wshots } from './combat/ranged.js';
import { SOULS } from './combat/souls.js';
import { codeMap, loadBinds } from './controls.js';
import { clearHeld, held, press, release, setBinds, stopUIInput, setUIInputBlocked } from './core/input.js';
import { GROUND, S, VH, VW, cam, ctx, enemyShots, floatTexts, fxs, particles, projectiles, setCtx, setVW, soulInv, soulOrbs } from './core/state.js';
import { updateCam, notif } from './core/util.js';
import { BOSSES } from './entities/bosses.js';
import { Enemy } from './entities/enemy.js';
import { BOSS_TYPE, ET } from './entities/enemyTypes.js';
import { buildMoves } from './entities/movesets.js';
import { PLAYER_BASE_HP, clearTaps, player, xpFor } from './entities/player.js';
import { game } from './game.js';
import { resolveLoadout } from './gear.js';
import { rollGem, rollItem } from './loot/items.js';
import { updateHP, updateMP, updatePotions, updateSkillBar, updateSoulPanel, updateSouls, updateXP } from './ui/hud.js';
import { cycleEquip, getSkills, setEquip } from './ui/skillsPanel.js';
import { platforms } from './world/level.js';
import { adminInfo, adminSetClass, adminResetTree, adminGiveSP, adminSetAttr, adminGiveAP, adminResetAttrs, practiceInfo, enterPractice, exitPractice, fusionInfo, fuseSoul, evolutionInfo, chooseEvolution, finishLoadedTransition, leaveUnavailableLair, achievementInfo, equipTitle, labInfo, labEquip, labTargets, labToggleProtection, adventures, applyKit, attrInfo, buy, craftInfo, craftItem, defenseInfo, drawWorldOverlay, equipItem, exportSave, forgeItem, fuseGems, gearSource, importSave, infuseGem, infuseWeapon, inventory, equipmentSetInfo, assignOtherEquipmentSet, switchEquipmentSet, stashInfo, moveStash, claimPendingReward, learnNode, loadAmmo, loadMap, mapInfo, masteryInfo, ownedGear, passiveInfo, pickClass, previewSocket, questAccept, questInfo, questList, questTurnIn, resetAP, resetTree, salvageItem, salvageItems, save, allocateAP, setDefense, setPassive, setTrack, shopInfo, socketGem, spendAP, startWorld, storyInfo, storySeen, trackInfo, travelInfo, travelTo, treeInfo, unequipSlot, unsocketGem, updateWorld, weaponSoulInfo, world } from './world/world.js';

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
  clearSummons();
  Object.assign(player, { x: 200, y: GROUND - 40, vx: 0, vy: 0, dir: 1, onGround: false, hp: PLAYER_BASE_HP + S.kit.stats.hp, maxHp: PLAYER_BASE_HP + S.kit.stats.hp, atkCD: 0, dashCD: 0, dashing: false, iframes: 0, wraith: false, atkBox: null, atkT: 0, combo: 0, comboT: 0, animT: 0, level: 1, xp: 0, xpNext: xpFor(1), souls: 0, dead: false, healCD: 0, mp: 60, maxMp: 60, potions: { hp: 2, mp: 1 }, potionCD: 0, wraithT: 0, chillT: 0, dot: null,
    atk: null, comboStep: 0, buffer: 0, coyote: 0, jumpBuf: 0, airJumps: 1, airDash: true, ghosts: [], squash: 0, lean: 0, flip: 0, runPhase: 0, plunging: false, shock: null, crouching: false, crouchAmt: 0, dropPlat: null, dropHold: false, lastDownTap: -1e9, dodgeT: 0, dodged: false, stunT: 0 });
  S.hitStop = 0;
  SOULS.forEach(s => soulInv[s.id] = 0);
  game.enemies = []; game.wave = 0; game.waveT = 2500; game.spawnQ = [];
  game.equip = [null, null]; game.skillCD = [0, 0]; game.spellPow = 0;
  particles.length = 0; floatTexts.length = 0; soulOrbs.length = 0; projectiles.length = 0;
  S.gamePaused = false; game.timers = []; enemyShots.length = 0; S.clash = null; fxs.length = 0;
  document.getElementById('msg').style.display = 'none'; document.getElementById('boss-bar').style.display = 'none';
  document.getElementById('wave-display').textContent = 'WAVE 0';
  updateHP(); updateXP(); updateSouls(); updateSkillBar(); updateSoulPanel(); updateMP(); updatePotions();
  S.reapplyKit = () => lastLoadout && applyLoadout(lastLoadout); S.updateHP = updateHP;
  startWorld(Object.values(S.kit.ids));                // continue the saved game (or begin at Haven)
}

// ── game loop (driven by the Phaser scene) ────────
let last = 0;
// Add ?fps to the page address to show frame rate and how long each frame takes to compute + draw.
const showFps = /[?&](fps\b|lab=1\b)/.test(location.search);
// Add ?hitbox to see the traced blade points.
const showHit = /[?&]hitbox\b/.test(location.search);
const perf = { frames: 0, acc: 0, fps: 0, work: 0, worst: 0, worstShown: 0, t0: 0 };
const STEP = 1000 / 60;
let acc = 0, networkPaused = false, inputMap=null;
const visualBudget=createVisualBudget();
// Drop held keys the moment a map loads. Waiting for the next frame also wiped keys
// pressed after the load, and key repeat never re-arms them, so the hero stood still.
function syncInputMap(){if(inputMap!==world.mapId){inputMap=world.mapId;clearHeld();}}
S.onMapChange=syncInputMap;
function simulate(dt) {
  syncInputMap();
  // Network confirmation can pause combat immediately after map load, never the fade-out.
  if(networkPaused){finishLoadedTransition(dt);return;}
  if (S.gamePaused || S.armoryOpen || S.focusLost) return;
  if(sharedWorld()){
    // Hit-stop and blade locks never suspend the online map. Only the involved actors lock.
    S.hitStop=0;
    if(activeClash(S.clash))player.tickClashVitals(dt);
    if(S.clash)updateClash(dt);
    game.update(dt);updateWorld(dt);
  }else if (S.hitStop > 0) S.hitStop -= dt; else if (S.clash && !S.clash.result) updateClash(dt); else { if (S.clash) updateClash(dt); game.update(dt); updateWorld(dt); }
  updateCam();
}
function step(ts) {
  const w0 = performance.now();
  if (showFps) { if (!perf.t0) perf.t0 = ts; perf.frames++; if (ts - perf.t0 >= 1000) { perf.fps = perf.frames; perf.worstShown = perf.worst; perf.frames = 0; perf.worst = 0; perf.t0 = ts; } }
  // Fixed timestep: the simulation always advances in 1/60 s steps, however fast the screen refreshes
  // (30, 60, 120, 144 Hz…), so movement, physics and combat timing are identical on every device.
  const frameTime=ts-last;S.visualTier=visualBudget.sample(frameTime);const cap=visualLimits(S.visualTier).particles;
  if(particles.length>cap)particles.splice(0,particles.length-cap);
  acc += Math.max(0, Math.min(frameTime, 100)); last = ts;
  let steps = 0;
  while (acc >= STEP && steps < 6) { simulate(STEP); capturePartyActions(); acc -= STEP; steps++; }
  if (steps === 6) acc = 0;                       // fell far behind (tab was hidden): don't fast-forward
  game.draw();
  drawPartyPeers();
  drawWorldOverlay();
  if (showHit) {                                   // ?hitbox: show where blades actually cut this step
    ctx.save(); ctx.translate(0, -Math.round(cam.y));
    if (player.atkBox && player.atkBox.pts) drawPts(ctx, player.atkBox.pts, cam.x, '#00ffcc');
    for(const e of game.enemies){if(e.dead||e.hidden)continue;if(e.blade)drawPts(ctx,e.blade,cam.x,'#ff2266');ctx.strokeStyle='#00ee99';ctx.lineWidth=1;for(const b of enemyHurtboxes(e))ctx.strokeRect(b.left-cam.x,b.top,b.w,b.h);}
    ctx.restore();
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
    ctx.fillText(perf.fps + ' fps  work ' + perf.work.toFixed(1) + 'ms Q' + S.visualTier, VW - 172, VH - 31);
    ctx.fillText('worst ' + perf.worstShown.toFixed(1) + 'ms  foes ' + game.enemies.filter(e => !e.dead).length, VW - 172, VH - 18);
    ctx.restore();
  }
}

let lastLoadout = null;
function applyLoadout(l) {
  lastLoadout = l;
  const prevHp = S.kit.stats.hp, prevMp = S.kit.stats.mp || 0;
  S.kit = applyKit(resolveLoadout(l));                          // base items + the bonuses rolled on the equipped copies
  S.ATK = buildMoves(S.kit.gear.weapon, S.kit.stats);
  player.atk = null; player.atkBox = null; player.comboStep = 0;
  player.maxHp = Math.max(1, player.maxHp + S.kit.stats.hp - prevHp);
  player.maxMp = Math.max(1, player.maxMp + (S.kit.stats.mp || 0) - prevMp); player.mp = Math.min(player.mp, player.maxMp); updateMP();
  player.hp = Math.max(player.dead ? 0 : 1, Math.min(player.hp, player.maxHp));
  updateHP();
}
function setNetworkPaused(v) {
  if(networkPaused===!!v)return;
  networkPaused=!!v;S.networkInputBlocked=networkPaused;acc=0;cancelCharge();stopUIInput();
}
function setArmoryOpen(v) {
  cancelCharge();
  S.armoryOpen = !!v;
  stopUIInput();
}
function setPanelInputBlocked(v){cancelCharge();setUIInputBlocked(v);}

export function startKeep({ canvas, loadout, onArmoryKey, onWorldUI, onEscape, onEquipmentSwitch }) {
  networkPaused=false;S.networkInputBlocked=false;S.uiInputBlocked=false;acc=0;last=0;inputMap=null;clearHeld();visualBudget.reset();S.visualTier=0;setPartyPeers([]);
  installCreatureSkills();                                  // the 26 creature-soul skills (creatureSkills.js)
  setCtx(canvas.getContext('2d'));
  lastLoadout = loadout; S.kit = applyKit(resolveLoadout(loadout));
  S.ATK = buildMoves(S.kit.gear.weapon, S.kit.stats);
  S.binds = loadBinds(); S.byCode = codeMap(S.binds);
  S.onArmoryKey = onArmoryKey; S.restart = () => { world.deadT = 1e9; };   // R when dead: wake at the waystone now
  S.onEquipmentSwitch=()=>{
    if(networkPaused||world.trans||S.clash&&!S.clash.result){const error='Finish the current action before switching gear.';notif(error);return {error};}
    const info=equipmentSetInfo();if(!info.unlocked){const error='Equipment Set 2 unlocks at level 50.';notif(error);return {error};}
    const result=switchEquipmentSet(1-info.active);
    if(result.error){notif(result.error);return result;}
    if(result.gear){cancelCharge();onEquipmentSwitch?.(result.gear);notif('Equipment Set '+(2-info.active)+' active'+(result.missing?.length?' · unavailable gear replaced':''));}
    return result;
  };
  S.openWorldUI = onWorldUI || null; S.onEscape = onEscape || null;
  restart();
  return { partyPose,setPartyPeers,setViewWidth(w) { setVW(w); updateCam(); }, visualTier: () => S.visualTier, step, applyLoadout, setArmoryOpen, setNetworkPaused, setPanelInputBlocked, stopUIInput, restart, press, release, clearHeld, setBinds, getSkills, setEquip, cycleEquip, simulate,
    world: { adminInfo, adminSetClass, adminResetTree, adminGiveSP, adminSetAttr, adminGiveAP, adminResetAttrs, leaveUnavailableLair, practiceInfo, enterPractice, exitPractice, fusionInfo, fuseSoul, evolutionInfo, chooseEvolution, achievementInfo, equipTitle, labInfo,labEquip,labTargets,labToggleProtection,info: () => ({ map: world.mapId, gold: world.prog.gold, owned: ownedGear(), waystones: [...world.prog.waystones] }), shopInfo, buy, travelInfo, travelTo, ownedGear, gearSource, mapInfo, adventures, questInfo, questAccept, questTurnIn, questList, attrInfo, allocateAP, spendAP, resetAP, inventory, equipmentSetInfo, assignOtherEquipmentSet, switchEquipmentSet, stashInfo, moveStash, claimPendingReward, equipItem, unequipSlot, salvageItem, salvageItems, socketGem, unsocketGem, infuseGem, infuseWeapon, loadAmmo, craftInfo, craftItem, fuseGems, forgeItem, treeInfo, pickClass, learnNode, resetTree, passiveInfo, setPassive, masteryInfo, weaponSoulInfo, previewSocket, save, exportSave, importSave, storyInfo, storySeen, trackInfo, setTrack, defenseInfo, setDefense, guideOn: v => { if (v !== undefined) { world.prog.guide = v; save(); } return world.prog.guide !== false; } },
    debug: { game, player, get inputState(){return {...held,blocked:S.uiInputBlocked};}, soldiers, ET, Enemy, get GROUND() { return GROUND; }, SOULS, soulInv, soulOrbs, fxs, BOSS_TYPE, BOSSES, enemyShots, meleeDamage, world, loadMap, platforms, get clash() { return S.clash; }, rollItem, rollGem, wshots, ammo, masteryFx, get kit() { return S.kit; } } };
}
