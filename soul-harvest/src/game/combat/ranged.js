import {inView} from '../core/visualBudget.js';
import {createRangedCombat} from './rangedCombatRules.js';
import {stepProjectiles} from './projectileRules.js';
import * as rules from './ammoRules.js';
import {stepReloadTap} from './reloadTap.js';
import {TWIN_TYPES} from './twinPistols.js';
import { enemyAreaHit } from '../entities/enemyHurtboxes.js';
// Ranged & magic weapons — bow, crossbow, staff, wand. Same buttons as melee (Attack, Up+Attack, Down+Attack,
import { bloodMult, critMult, meleeDamage } from './attrs.js';
import { elemBit } from './elemFx.js';
import { staffCast, wandAttunement } from './summons.js';
import { onMasteryHit, shotMarks, recordMachineRound, momentum } from './mastery.js';
import { addFx } from './skills.js';
import { S, ctx, shake, cam, VW, VH } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { knock, player } from '../entities/player.js';
import { game } from '../game.js';
import { LIFT, SHOULDER, reachAt, bazookaMuzzle } from '../hero.js';
import { onWeaponHit } from '../loot/effects.js';
import { AMMO, FAMILY } from '../loot/items.js';
import { visible, enemyContact, wallContact } from '../loot/soulCombatChecks.js';
import { drawSoulShot } from '../loot/weaponSoulVisuals.js';
import { shotPayload, soulShot } from '../loot/soulweapon.js';
import { platforms } from '../world/level.js';

// Attack in the air), but the weapon looses a shot at the release time `a0` instead of sweeping a blade.
//
//   Bow      — quick two-arrow chain ending in a 3-arrow volley; arrows arc a little and hit harder after flying
//              a long way (precision: +30% past 260 px).
//   Crossbow — slow, heavy bolts that fly flat and pierce up to 3 foes; the shot kicks you back a step.
//   Staff    — slow soul bolts; Up + Attack summons, Down + Attack recalls.
//   Wand     — fast elemental bolts with selectable attunements.
// Staff and wand attacks cost mana (staff 4 per orb, double on the finisher; wand 1 per spark). With too little
// mana they still fire, but fizzle: 40% damage and no blast.
// Guns carry a magazine: when it runs dry the knight reloads (and tops up on his own after a pause — firing cuts a top-up short).
//   Glock         — quick pistol shots, 12 rounds.          Revolver     — slow, heavy, piercing, +20% crit chance.
//   Machine gun   — hold Attack: a stream of bullets, 40.   Assault rifle— accurate 3-round bursts.
//   Bazooka       — one rocket, a big blast, a big kick.
//
// aim = angle in the knight's facing space (0 forward, negative up). blade = how long the weapon is drawn.


import { ARROW, ORB, GUNS } from './rangedMoves.js';
import { STORM_TRACER } from './momentum.js';
export { AMMO_KIND, RANGED, RANGED_IDLE, isRanged, GUNS } from './rangedMoves.js';

export const wshots = [];


// Solo adapter retains the existing shared export; online fighters use createAmmo separately.
export const ammo=rules.createAmmo();
function syncAmmo(){rules.syncAmmo(ammo,S.ATK,S.kit?.stats||{});}
function reloadFx(){dropMag();floatTxt(player.x,player.y-48,'RELOAD','#c8d8e8');}
export function canFire(){return rules.canFire(ammo,S.ATK,S.kit?.stats||{},momentum.storm,reloadFx);}
// a spent magazine (or shell, or rocket tube cap) tumbling out of the gun
function dropMag() {
  const x0 = player.x + player.dir * 10, y0 = player.y - 2, vx = -player.dir * 1.2; let t = 0, y = y0, vy = -1.5, x = x0, rot = 0;
  addFx({ visualKind:'class_reload_mag',visualData:()=>({x,y,rot}),update(dt) { t += dt; this.t=t; vy += .35; y += vy; x += vx; rot += .2; return t < 700 && y < player.y + 30; },
    draw() { ctx.save(); ctx.translate(worldToScreen(x), y); ctx.rotate(rot); ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-2, -4, 4, 8); ctx.fillStyle = '#c8a050'; ctx.fillRect(-2, -4, 4, 1.5); ctx.restore(); } });
}
export const reloadTap=input=>stepReloadTap(player,input,ammo,S.ATK,S.kit?.stats||{},momentum.storm,reloadFx);
export function reloadPose(){return rules.reloadPose(ammo);}
export const reloadTime=()=>rules.reloadTime(S.ATK,S.kit.stats);
export const autoFire=()=>rules.autoFire(S.ATK);

// release the shot(s) of a ranged move from the tip of the weapon
// one shot from anywhere (mastery techniques: aimed shots, rain from the sky)
let combat;
function rangedCombat(){
 return combat??=createRangedCombat({player,kit:()=>S.kit,moves:()=>S.ATK,targets:()=>game.enemies,platforms:()=>platforms,ammo,wshots,momentum,shotMarks,recordMachineRound,
 meleeDamage,critMult,bloodMult,spellPower:()=>game.spellPow,onWeaponHit,onMasteryHit,knock,staffCast,wandAttunement,soulShot,shotPayload,
 addFx,context:()=>ctx,worldToScreen,addPart,floatTxt,impact:n=>{shake.t=Math.max(shake.t,n);},hitStop:n=>{S.hitStop=Math.max(S.hitStop,n);},updateHP:()=>S.updateHP?.(),updateMP:()=>S.updateMP?.(),reloadFx,visualRandom:Math.random});
}
export const pushShot=(...args)=>rangedCombat().pushShot(...args);
export const fireShots=(...args)=>rangedCombat().fireShots(...args);
export const ammoHit=(...args)=>rangedCombat().ammoHit(...args);
export const updateWeaponShots=(...args)=>rangedCombat().updateWeaponShots(...args);

export function drawWeaponShots(rows=wshots) {
  for (const s of rows) {
    if(!inView(s.x,s.y,cam,VW,VH,Math.max(100,s.boom?(s.aoe||0)+40:0)))continue;
    const sx = worldToScreen(s.x);
    ctx.save();
    if (s.boom) {                                         // staff burst
      const k = 1 - s.boom / 14;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = s.col; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(sx, s.y, 10 + k * s.aoe, 0, Math.PI * 2); ctx.stroke();ctx.restore();if(s.el&&s.elCol){const t=performance.now(),sc=s.soul?.mix?.element||1;ctx.save();for(let i=0;i<6;i++){const a=i*Math.PI/3,R=(10+k*s.aoe)*.7;elemBit(ctx,s.el,s.elCol,sx+Math.cos(a)*R,s.y+Math.sin(a)*R,k,i,t,0,1,sc);}ctx.restore();}continue;
    }
    const a = Math.atan2(s.vy, s.vx);
    if (s.kind === 'bullet') {
      ctx.globalCompositeOperation = 'lighter'; ctx.translate(sx, s.y); ctx.rotate(a);
      const hot = s.momentumTracer, storm = hot === STORM_TRACER;       // Overdrive: long orange streaks · Lead Storm: heavy red ones
      if (hot) { ctx.lineCap = 'round'; ctx.strokeStyle = hot; ctx.globalAlpha = .3; ctx.lineWidth = storm ? 9 : 6; ctx.beginPath(); ctx.moveTo(storm ? -46 : -32, 0); ctx.lineTo(1, 0); ctx.stroke(); }
      ctx.strokeStyle = hot||s.col; ctx.globalAlpha = hot ? .9 : .45; ctx.lineWidth = hot?storm?5:3.5:2.5; ctx.beginPath(); ctx.moveTo(hot?storm?-42:-30:-16, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(1, 0); ctx.stroke();
    } else if (s.kind === 'rocket') {
      ctx.translate(sx, s.y); ctx.rotate(a);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffb040'; ctx.globalAlpha = .9;
      ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(-16 - Math.random() * 6, 0); ctx.lineTo(-8, 2.5); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#4a5a3a'; ctx.fillRect(-9, -2.6, 12, 5.2);
      ctx.fillStyle = '#c84a2a'; ctx.beginPath(); ctx.moveTo(3, -2.6); ctx.lineTo(7, 0); ctx.lineTo(3, 2.6); ctx.fill();
      ctx.fillStyle = '#3a4a2a'; ctx.beginPath(); ctx.moveTo(-9, -2.6); ctx.lineTo(-12, -5); ctx.lineTo(-7, -2.6); ctx.moveTo(-9, 2.6); ctx.lineTo(-12, 5); ctx.lineTo(-7, 2.6); ctx.fill();
    } else if (s.kind === 'arrow' || s.kind === 'bolt') {
      ctx.globalAlpha = .35; ctx.strokeStyle = s.col; ctx.lineWidth = 1;
      if(s.momentumTracer){ctx.strokeStyle=s.momentumTracer;ctx.lineWidth=2;}
      if (s.trail.length) { ctx.beginPath(); ctx.moveTo(worldToScreen(s.trail[0][0]), s.trail[0][1]); ctx.lineTo(sx, s.y); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.translate(sx, s.y); ctx.rotate(a);
      const L = s.kind === 'bolt' ? 14 : 18;
      ctx.strokeStyle = s.kind === 'bolt' ? '#5a4a3a' : '#8a6a3a'; ctx.lineWidth = s.kind === 'bolt' ? 2.4 : 1.6;
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = s.elCol ? s.elCol[1] : '#d8dde4'; ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-3, -2.4); ctx.lineTo(-3, 2.4); ctx.fill();       // head (element-tinted)
      ctx.fillStyle = s.kind === 'bolt' ? '#8a2a2a' : '#e8e0d0';                                                                   // fletching
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L - 4, -3); ctx.lineTo(-L + 4, 0); ctx.lineTo(-L - 4, 3); ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      s.trail.forEach(([tx, ty], i) => { ctx.globalAlpha = (i + 1) / s.trail.length * .4; ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(worldToScreen(tx), ty, s.r * (i + 1) / s.trail.length, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(sx, s.y, 0, sx, s.y, s.r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.35, s.col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, s.y, s.r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if(s.soul&&visible(s.x,s.y,cam,VW,VH))drawSoulShot(ctx,s,sx,s.y,a,performance.now());
    if (s.el && s.elCol) {                                        // the element streams off the shot
      const t=performance.now(),pts=[...s.trail,[s.x,s.y]],n=Math.min(4,pts.length),sc=s.soul?.mix?.element||1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const [tx, ty] = pts[pts.length - 1 - i * Math.max(1, Math.floor(pts.length / n))] || pts[0]; elemBit(ctx, s.el, s.elCol, worldToScreen(tx), ty, (t * .003 + i * .3) % 1, i,t,0,1,.9*sc); }
      if (s.kind === 'bullet' || s.kind === 'arrow' || s.kind === 'bolt') { ctx.globalAlpha = .5; glow(sx, s.y, s.elCol[0],6*sc,.5); }
      ctx.restore();
    }
  }
}

// rounds left: a thin bar over the knight's head while a gun is out (only when not full)
export function drawAmmo() {
  syncAmmo();
  if (!ammo.type || (ammo.left >= ammo.mag && !ammo.reloadT)) return;
  const x = worldToScreen(player.x) - 14, y = player.y - 44, k = ammo.reloadT ? 1 - ammo.reloadT / (ammo.reloadMax||S.ATK.trait.reload) : ammo.left / ammo.mag;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - 1, y - 1, 30, 4);
  ctx.fillStyle = ammo.reloadT ? '#8aa8c8' : ammo.left <= ammo.mag * .25 ? '#ff6a4a' : '#ffe9a0'; ctx.fillRect(x, y, 28 * k, 2);
  ctx.restore();
}

// how the four weapons look in the hand. pull = how far the string / charge is drawn (0..1)
export function drawRangedWeapon(c2, w, ang, hx, hy, pull, live) {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;       // along the aim, and across it
  c2.lineCap = 'round';
  if (w.type === 'bow') {
    const tip = 17, bend = 9, nock = 2 + pull * 11;
    c2.strokeStyle = w.blade; c2.lineWidth = 3.1;
    c2.beginPath(); c2.moveTo(hx + px * tip - c * 3, hy + py * tip - s * 3); c2.quadraticCurveTo(hx + c * bend, hy + s * bend, hx - px * tip - c * 3, hy - py * tip - s * 3); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 3.2; c2.beginPath(); c2.moveTo(hx - px * 2.5, hy - py * 2.5); c2.lineTo(hx + px * 2.5, hy + py * 2.5); c2.stroke();   // grip
    c2.strokeStyle = 'rgba(240,235,220,.85)'; c2.lineWidth = .8;
    c2.beginPath(); c2.moveTo(hx + px * tip - c * 3, hy + py * tip - s * 3); c2.lineTo(hx - c * nock, hy - s * nock); c2.lineTo(hx - px * tip - c * 3, hy - py * tip - s * 3); c2.stroke();
    if (pull > 0) { c2.strokeStyle = '#8a6a3a'; c2.lineWidth = 1.4; c2.beginPath(); c2.moveTo(hx - c * nock, hy - s * nock); c2.lineTo(hx + c * 8, hy + s * 8); c2.stroke(); }
  } else if (w.type === 'crossbow') {
    const cocked = pull > 0 || !live;
    c2.strokeStyle = w.guard; c2.lineWidth = 3.6;
    c2.beginPath(); c2.moveTo(hx - c * 9, hy - s * 9); c2.lineTo(hx + c * 13, hy + s * 13); c2.stroke();         // stock
    const fx = hx + c * 11, fy = hy + s * 11, lb = cocked ? 4 : 1;
    c2.strokeStyle = w.blade; c2.lineWidth = 2.4;                                                                 // the prod
    c2.beginPath(); c2.moveTo(fx + px * 10 - c * lb, fy + py * 10 - s * lb); c2.quadraticCurveTo(fx + c * 2, fy + s * 2, fx - px * 10 - c * lb, fy - py * 10 - s * lb); c2.stroke();
    const sx2 = cocked ? hx - c * 1 : fx - c * 1, sy2 = cocked ? hy - s * 1 : fy - s * 1;
    c2.strokeStyle = 'rgba(230,225,210,.85)'; c2.lineWidth = .8;
    c2.beginPath(); c2.moveTo(fx + px * 10 - c * lb, fy + py * 10 - s * lb); c2.lineTo(sx2, sy2); c2.lineTo(fx - px * 10 - c * lb, fy - py * 10 - s * lb); c2.stroke();
    if (cocked) { c2.strokeStyle = '#5a4a3a'; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(hx, hy); c2.lineTo(hx + c * 15, hy + s * 15); c2.stroke(); }
  } else if (w.type === 'staff') {
    const len = 40, tx = hx + c * len, ty = hy + s * len, tint = '#9b79ff';
    c2.strokeStyle = w.blade; c2.lineWidth = 3;
    c2.beginPath(); c2.moveTo(hx - c * 16, hy - s * 16); c2.lineTo(tx, ty); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 1.6;                                                                 // claws around the stone
    for (const k of [-1, 1]) { c2.beginPath(); c2.moveTo(tx - c * 4, ty - s * 4); c2.quadraticCurveTo(tx + px * k * 6, ty + py * k * 6, tx + c * 6 + px * k * 2, ty + s * 6 + py * k * 2); c2.stroke(); }
    c2.strokeStyle=w.guard;c2.lineWidth=1.6;c2.beginPath();c2.arc(tx+c*3,ty+s*3,5.3,0,Math.PI*2);c2.stroke();
    const r = 3.4 + pull * 2.5, g = c2.createRadialGradient(tx + c * 3, ty + s * 3, 0, tx + c * 3, ty + s * 3, r * 2.6);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(tx + c * 3, ty + s * 3, r * 2.6, 0, Math.PI * 2); c2.fill(); c2.restore();
  } else if (GUNS.has(w.type)) {
    drawGun(c2, w, c, s, px, py, hx, hy, live);
  } else {                                                // wand
    const len = 16, tx = hx + c * len, ty = hy + s * len, tint = wandAttunement().col;
    c2.strokeStyle = w.blade; c2.lineWidth = 1.65; c2.beginPath(); c2.moveTo(hx - c * 3, hy - s * 3); c2.lineTo(tx, ty); c2.stroke();
    c2.strokeStyle = w.guard; c2.lineWidth = 2.2; c2.beginPath(); c2.moveTo(hx + c * 1, hy + s * 1); c2.lineTo(hx + c * 3, hy + s * 3); c2.stroke();
    const r = 1.65 + pull * 1.7 + (live ? 1.7 : 0), g = c2.createRadialGradient(tx, ty, 0, tx, ty, r * 2.5);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(tx, ty, r * 2.5, 0, Math.PI * 2); c2.fill(); c2.restore();
  }
}

// Pistols are held by the grip, so the fist sits below the barrel line. The barrel stays on the aim line.
export const PISTOLS = TWIN_TYPES, PISTOL_SCALE = .8;
// where the fist closes, high on the grip, and where its index finger lies on the trigger (in drawn size)
export const PISTOL_GRIP = { glock: [-1.4, 3.6], revolver: [-1.8, 3.6] };
export const PISTOL_TRIGGER = { glock: [3.1, 2.1], revolver: [2.7, 2.1] };
function drawPistol(c2, w, P, poly) {
  const metal = w.blade, dark = w.type === 'glock' ? '#3a3f4b' : w.guard, deep = '#15161b', edge = '#aab0bb';
  const line = (pts, col, width) => { c2.strokeStyle = col; c2.lineWidth = width; c2.beginPath(); pts.forEach(([a, b], i) => i ? c2.lineTo(...P(a, b)) : c2.moveTo(...P(a, b))); c2.stroke(); };
  if (w.type === 'glock') {
    poly([[-3.6, 1], [2.6, 1], [1.4, 6], [.2, 11], [-6, 10.2], [-4.2, 4.6]], dark);                       // raked grip
    poly([[-6.4, 9.9], [.5, 10.7], [.2, 12], [-6.7, 11.2]], deep);                                         // magazine base
    line([[2, 1.6], [2.6, 5], [6.2, 5], [7.4, 1.6]], dark, 1.1); line([[4.2, 1.8], [3.7, 3.7]], deep, .8);    // trigger guard, trigger
    poly([[-4.6, -.2], [12, -.2], [12, 1.8], [-3.8, 1.8]], dark);                                          // frame
    poly([[-5.4, -4], [13.4, -4], [13.4, .2], [-5.4, .2]], metal);                                         // square slide
    line([[-5, -3.6], [13, -3.6]], edge, .7);
    for (let i = 0; i < 4; i++) line([[-4.2 + i * 1.2, -2.8], [-4.2 + i * 1.2, -.2]], deep, .5);           // grip lines on the slide
    poly([[4, -3.4], [7.4, -3.4], [7.4, -1.9], [4, -1.9]], deep);                                          // ejection port
    poly([[-5, -5.1], [-3.6, -5.1], [-3.6, -4], [-5, -4]], deep); poly([[11.6, -5], [12.7, -5], [12.7, -4], [11.6, -4]], deep);   // sights
    line([[13.2, -2.6], [13.2, -1.2]], deep, 1);                                                           // muzzle
    return 13.5;
  }
  poly([[-3.4, .6], [1.4, .6], [.6, 4.6], [-1.4, 8], [-2.4, 11.2], [-7.2, 9.8], [-5.8, 5]], dark);         // curved wooden grip
  line([[1.2, 1.8], [2, 5], [5.4, 4.8], [6.2, 1.6]], shadeHex(metal), 1); line([[3.6, 1.8], [3.1, 3.7]], deep, .8);
  poly([[-4, -3.2], [8, -3.2], [8, 1.8], [-3.2, 1.8]], shadeHex(metal));                                   // frame
  poly([[-3.4, -3], [-5.6, -5.4], [-4.4, -6], [-1.8, -3.2]], shadeHex(metal));                             // hammer
  poly([[7, -3], [17, -3], [17, -.4], [7, -.4]], metal); poly([[7.6, -.6], [14, -.6], [14, .8], [7.6, .8]], shadeHex(metal));   // barrel, ejector rod
  poly([[.6, -3.8], [6.6, -3.8], [6.6, 1.6], [.6, 1.6]], metal);                                           // cylinder
  line([[1, -2], [6.2, -2]], deep, .6); line([[1, .1], [6.2, .1]], deep, .6); line([[7.4, -2.7], [16.6, -2.7]], edge, .6);
  poly([[15.2, -4.1], [16.4, -4.1], [16.4, -3], [15.2, -3]], deep);                                        // front sight
  return 17;
}

// guns: drawn along the aim from the hand; the muzzle flashes on the shot
function drawGun(c2, w, c, s, px, py, hx, hy, live) {
  const k = PISTOLS.has(w.type) ? PISTOL_SCALE : 1, P = (a, b) => [hx + (c * a + px * b) * k, hy + (s * a + py * b) * k];          // a along the barrel, b across (+ = below)
  const poly = (pts, fill) => { c2.fillStyle = fill; c2.beginPath(); pts.forEach(([a, b], i) => { const [x, y] = P(a, b); if (i) c2.lineTo(x, y); else c2.moveTo(x, y); }); c2.closePath(); c2.fill(); };
  const metal = w.blade, dark = w.guard;
  let muzzle = 12;
  if (w.type === 'glock' || w.type === 'revolver') {
    muzzle = drawPistol(c2, w, P, poly);
  } else if (w.type === 'machinegun') {
    poly([[-10, -2.4], [16, -2.4], [16, 2], [-10, 2]], metal); poly([[16, -1.2], [25, -1.2], [25, .6], [16, .6]], shadeHex(metal));
    poly([[2, 2], [8, 2], [8, 8], [2, 8]], dark); poly([[-10, -1.4], [-16, -.6], [-16, 3.6], [-10, 2]], dark); poly([[-2, 2], [1, 2], [0, 6], [-3, 6]], dark); muzzle = 25;
  } else if (w.type === 'rifle') {
    poly([[-8, -2], [18, -2], [18, 1.6], [-8, 1.6]], metal); poly([[18, -1], [27, -1], [27, .4], [18, .4]], shadeHex(metal));
    poly([[3, 1.6], [7, 1.6], [9, 7], [5, 7.4]], dark); poly([[-8, -1.2], [-17, 0], [-17, 4.4], [-8, 1.6]], dark); poly([[-2, 1.6], [1, 1.6], [0, 5.5], [-3, 5.5]], dark);
    poly([[4, -2], [8, -2], [8, -3.4], [4, -3.4]], '#2a2a2a'); muzzle = 27;
  } else {                                                    // bazooka: a tube resting on the shoulder
    poly([[-18, -3.6], [24, -3.6], [24, 3.6], [-18, 3.6]], metal); poly([[22, -4.4], [27, -4.4], [27, 4.4], [22, 4.4]], dark);
    poly([[-20, -4.4], [-16, -4.4], [-16, 4.4], [-20, 4.4]], dark); poly([[0, 3.6], [3, 3.6], [2, 8], [-1, 8]], dark); poly([[4, -3.6], [8, -3.6], [8, -6], [4, -6]], '#2a2a2a'); muzzle = 27;
  }
  // Portrait-like hard metal upper rail, muzzle rim, cylinder or receiver detail.
  const railStart=w.type==='bazooka'?-15:-7;
  if(!PISTOLS.has(w.type)){c2.strokeStyle='rgba(255,255,255,.46)';c2.lineWidth=.7;c2.beginPath();c2.moveTo(...P(railStart,w.type==='bazooka'?-3:-1.8));c2.lineTo(...P(muzzle-1,w.type==='bazooka'?-3:-1.8));c2.stroke();}
  if(w.type==='machinegun'||w.type==='rifle'){c2.strokeStyle='rgba(0,0,0,.65)';c2.lineWidth=.65;for(let j=0;j<4;j++){c2.beginPath();c2.moveTo(...P(10+j*1.5,-1.6));c2.lineTo(...P(10+j*1.5,1));c2.stroke();}}
  if (live) {                                                  // muzzle flash
    const [mx, my] = P(muzzle + 2, 0), r = w.type === 'bazooka' ? 9 : w.type === 'revolver' ? 6 : 4.5;
    const g = c2.createRadialGradient(mx, my, 0, mx, my, r * 1.6); g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#ffd060'); g.addColorStop(1, 'rgba(255,120,0,0)');
    c2.save(); c2.globalCompositeOperation = 'lighter'; c2.fillStyle = g; c2.beginPath(); c2.arc(mx, my, r * 1.6, 0, Math.PI * 2); c2.fill(); c2.restore();
  }
}
const shadeHex = h => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.round(v * .7)); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join(''); };
