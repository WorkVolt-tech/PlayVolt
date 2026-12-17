// Melee move sets — each weapon type has its own fighting style, not a re-timed copy of the sword.
import { RANGED, RANGED_IDLE } from '../combat/rangedMoves.js';

// Times are ms: a0..a1 is when the blade cuts. Angles are in the knight's facing space
// (0 = forward, -π/2 = up, π/2 = down); the blade sweeps from `from` to `to` (a wind-up pulls it .4 rad back first).
// blade = cutting length (px). thrust = how far the hand drives forward (stabs). off = the off-hand dagger strikes;
// both = both daggers. pull = the hit drags enemies toward you. pogo = a hit while airborne bounces you up.
//
//   Sword   — balanced 3-hit chain ending in a heavy overhead; strongest in a blade lock.
//   Scythe  — a bit slower than the sword but hits harder: reaping swing (cuts behind, pulls enemies in) → stab →
//             spinning slash finisher that hits all around; airborne it spins 360°.
//   Daggers — fast 4-hit flurry of stabs and cuts with both hands; hits on an enemy's back are backstabs (+75%),
//             and a jump can cancel any dagger attack.

//   Greatsword — slow, huge sweeps that can't be interrupted while the blade is moving; the finisher flattens a crowd.
//   Spear      — long thrusts that hit from far away, then a wide sweep.
//   Axe        — heavy chops that ignore 25% of a foe's armor.
//   Gauntlets  — a fast 5-punch combo with both fists ending in an uppercut that launches foes.
//   Whip       — the longest reach; lashes stun foes and the crack drags them toward you.

export const MOVESETS = {
  sword: {
    trait: { clashPow: 1.35 },
    combo: [
      { id: 's1', dur: 290, a0: 70,  a1: 145, dmg: 20, lunge: 4.5, from: -2.0, to: 1.15, kb: 4,  stop: 50, shake: 2, blade: 34 },
      { id: 's2', dur: 300, a0: 70,  a1: 150, dmg: 24, lunge: 4.5, from: 1.3,  to: -2.2, kb: 5,  stop: 55, shake: 3, blade: 34 },
      { id: 's3', dur: 470, a0: 175, a1: 265, dmg: 44, lunge: 8.5, from: -2.3, to: 1.6,  kb: 11, stop: 95, shake: 9, blade: 42, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 270, a0: 60, a1: 145, dmg: 18, lunge: 1.5, from: -.6, to: 1.25, kb: 4, stop: 45, shake: 2, blade: 34 },
    air:    { id: 'air', dur: 330, a0: 50, a1: 190, dmg: 22, lunge: 0, from: -2.7, to: 2.5, kb: 4, stop: 45, shake: 2, blade: 36, pogo: true },
    up:     { id: 'up', dur: 300, a0: 70, a1: 150, dmg: 22, lunge: 1, from: .7, to: -2.8, kb: 3, stop: 50, shake: 3, blade: 34 },          // rising arc overhead
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 36, from: 1.57, to: 1.57 },
  },
  scythe: {
    trait: { clashPow: 1 },
    combo: [
      // reaping swing: from behind, under, and up in front — cuts behind you too and drags enemies in
      { id: 'r1', dur: 360, a0: 130, a1: 230, dmg: 26, lunge: 4,   from: 2.9, to: .1,  kb: 5,  stop: 55,  shake: 3, blade: 46, pull: true },
      // stab: drive the blade point straight through
      { id: 'r2', dur: 340, a0: 120, a1: 200, dmg: 30, lunge: 6,   from: .3,  to: .05, thrust: 15, kb: 6, stop: 60, shake: 4, blade: 48 },
      // finisher: a full spinning slash that hits everything around you
      { id: 'r3', dur: 560, a0: 170, a1: 400, dmg: 52, lunge: 3,   from: -1.57, to: 4.71, kb: 12, stop: 110, shake: 9, blade: 50, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 380, a0: 130, a1: 240, dmg: 22, lunge: 1, from: 3.0, to: .2, kb: 4, stop: 50, shake: 3, blade: 46, pull: true },
    air:    { id: 'air', dur: 420, a0: 60, a1: 310, dmg: 26, lunge: 0, from: -1.57, to: 4.71, kb: 6, stop: 50, shake: 3, blade: 46, pogo: true },
    up:     { id: 'up', dur: 420, a0: 150, a1: 270, dmg: 30, lunge: 0, from: 1.2, to: -3.3, kb: 4, stop: 60, shake: 4, blade: 46 },       // big upward reap
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 46, from: 1.57, to: 1.57 },
  },
  greatsword: {
    trait: { clashPow: 1.6, armor: true },
    combo: [
      { id: 'G1', dur: 520, a0: 210, a1: 320, dmg: 38, lunge: 5, from: -2.4, to: 1.4, kb: 9, stop: 80, shake: 6, blade: 54 },
      { id: 'G2', dur: 560, a0: 230, a1: 340, dmg: 42, lunge: 5, from: 1.5, to: -2.3, kb: 10, stop: 85, shake: 6, blade: 54 },
      { id: 'G3', dur: 780, a0: 330, a1: 450, dmg: 80, lunge: 10, from: -2.9, to: 1.65, kb: 14, stop: 130, shake: 12, blade: 58, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 520, a0: 200, a1: 300, dmg: 34, lunge: 2, from: -.4, to: 1.3, kb: 8, stop: 70, shake: 5, blade: 54 },
    air:    { id: 'air', dur: 560, a0: 120, a1: 380, dmg: 36, lunge: 0, from: -2.6, to: 2.6, kb: 8, stop: 70, shake: 5, blade: 52, pogo: true },
    up:     { id: 'up', dur: 540, a0: 220, a1: 330, dmg: 38, lunge: 1, from: .9, to: -2.9, kb: 6, stop: 75, shake: 6, blade: 54 },
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 54, from: 1.57, to: 1.57 },
  },
  spear: {
    trait: { clashPow: 1.1 },
    combo: [
      // all thrusts, two-handed: jab, jab, a quick double thrust, a high thrust, then a lunging power thrust
      { id: 'P1', name: 'Thrust', dur: 250, a0: 65, a1: 125, dmg: 15, lunge: 3, from: .04, to: 0, thrust: 24, kb: 3, stop: 35, shake: 1, blade: 56 },
      { id: 'P2', name: 'Thrust', dur: 250, a0: 65, a1: 125, dmg: 15, lunge: 3, from: -.06, to: -.03, thrust: 24, kb: 3, stop: 35, shake: 1, blade: 56 },
      { id: 'P3', name: 'Double Thrust', dur: 340, a0: 70, a1: 250, dmg: 14, rehit: 125, jabs: 2, lunge: 3, from: .03, to: 0, thrust: 24, kb: 3, stop: 30, shake: 2, blade: 56 },
      { id: 'P4', name: 'High Thrust', dur: 280, a0: 80, a1: 145, dmg: 19, lunge: 3, from: -.34, to: -.3, thrust: 24, kb: 4, stop: 45, shake: 2, blade: 56 },
      { id: 'P5', name: 'Lunging Thrust', dur: 480, a0: 170, a1: 270, dmg: 40, lunge: 9, from: .02, to: 0, thrust: 32, kb: 12, stop: 100, shake: 7, blade: 58, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 300, a0: 90, a1: 160, dmg: 17, lunge: 2, from: .38, to: .32, thrust: 20, kb: 4, stop: 40, shake: 2, blade: 56 },
    air:    { id: 'air', dur: 330, a0: 80, a1: 170, dmg: 18, lunge: 0, from: .95, to: .9, thrust: 18, kb: 4, stop: 40, shake: 2, blade: 54, pogo: true },
    up:     { id: 'up', dur: 320, a0: 90, a1: 160, dmg: 18, lunge: 0, from: -1.45, to: -1.5, thrust: 18, kb: 3, stop: 40, shake: 2, blade: 54 },
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 54, from: 1.57, to: 1.57 },
  },
  axe: {
    trait: { clashPow: 1.3, pen: .25 },
    combo: [
      { id: 'A1', dur: 360, a0: 140, a1: 220, dmg: 28, lunge: 4.5, from: -2.2, to: 1.2, kb: 7, stop: 60, shake: 4, blade: 36 },
      { id: 'A2', dur: 380, a0: 150, a1: 230, dmg: 30, lunge: 4.5, from: 1.3, to: -2.2, kb: 7, stop: 60, shake: 4, blade: 36 },
      { id: 'A3', dur: 560, a0: 240, a1: 330, dmg: 56, lunge: 8, from: -2.8, to: 1.6, kb: 12, stop: 110, shake: 10, blade: 38, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 360, a0: 130, a1: 210, dmg: 26, lunge: 1.5, from: -.6, to: 1.3, kb: 6, stop: 55, shake: 3, blade: 36 },
    air:    { id: 'air', dur: 400, a0: 70, a1: 260, dmg: 28, lunge: 0, from: -2.7, to: 2.5, kb: 6, stop: 55, shake: 3, blade: 36, pogo: true },
    up:     { id: 'up', dur: 380, a0: 140, a1: 220, dmg: 28, lunge: 1, from: .7, to: -2.8, kb: 5, stop: 60, shake: 4, blade: 36 },
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 36, from: 1.57, to: 1.57 },
  },
  gauntlets: {
    trait: { clashPow: .9, jumpCancel: true },
    // a boxer's combo: jab, jab, cross (rear hand, stepping in), lead uppercut, rear uppercut (launches)
    combo: [
      { id: 'F1', name: 'Jab', dur: 150, a0: 30, a1: 75, dmg: 15, lunge: 2, from: .06, to: 0, thrust: 16, kb: 2, stop: 25, shake: 1, blade: 9 },
      { id: 'F2', name: 'Jab', dur: 150, a0: 30, a1: 75, dmg: 15, lunge: 2, from: .06, to: 0, thrust: 16, kb: 2, stop: 25, shake: 1, blade: 9 },
      { id: 'F3', name: 'Cross', dur: 220, a0: 60, a1: 115, dmg: 26, lunge: 4.5, from: .1, to: .02, thrust: 19, kb: 4, stop: 40, shake: 2, blade: 9, off: true },
      { id: 'F4', name: 'Lead Uppercut', dur: 240, a0: 75, a1: 135, dmg: 28, lunge: 2.5, from: 1.3, to: -1.2, thrust: 4, kb: 3, stop: 40, shake: 2, blade: 9, stun: 350 },
      { id: 'F5', name: 'Rear Uppercut', dur: 380, a0: 115, a1: 200, dmg: 48, lunge: 3.5, from: 1.35, to: -1.4, thrust: 5, kb: 5, stop: 80, shake: 6, blade: 9, heavy: true, launch: true, off: true },
    ],
    crouch: { id: 'crouch', name: 'Body Blow', dur: 170, a0: 40, a1: 90, dmg: 12, lunge: 2, from: .7, to: .6, thrust: 12, kb: 2, stop: 25, shake: 1, blade: 9 },
    air:    { id: 'air', dur: 230, a0: 45, a1: 120, dmg: 16, lunge: 0, from: .12, to: .04, thrust: 14, kb: 3, stop: 30, shake: 2, blade: 9, both: true },   // a straight two-fist jab forward (Down + Attack is the plunge)
    // Up + Attack: Rising Dragon — a jumping uppercut that carries you up, hitting all the way (once per jump)
    up:     { id: 'up', name: 'Rising Dragon', dur: 520, a0: 50, a1: 330, dmg: 13, rehit: 85, lunge: 0, rise: 8.2, drift: 1.8, from: .9, to: -1.5, thrust: 6, kb: 3, stop: 30, shake: 3, blade: 10, launch: true },
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 8, from: 1.57, to: 1.57 },
  },
  whip: {
    trait: { clashPow: .5 },
    combo: [
      { id: 'W1', dur: 380, a0: 150, a1: 230, dmg: 18, lunge: 1, from: -1.6, to: .3, kb: 3, stop: 40, shake: 2, blade: 82, stun: 550 },
      { id: 'W2', dur: 380, a0: 150, a1: 230, dmg: 18, lunge: 1, from: .9, to: -.6, kb: 3, stop: 40, shake: 2, blade: 82, stun: 550 },
      { id: 'W3', dur: 520, a0: 210, a1: 300, dmg: 34, lunge: 2, from: -2.4, to: .1, kb: 6, stop: 80, shake: 5, blade: 92, heavy: true, stun: 900, pull: true },
    ],
    crouch: { id: 'crouch', dur: 380, a0: 150, a1: 230, dmg: 17, lunge: 0, from: .1, to: .45, kb: 3, stop: 40, shake: 2, blade: 82, stun: 550 },
    air:    { id: 'air', dur: 440, a0: 80, a1: 320, dmg: 18, lunge: 0, from: -2.5, to: 2.5, kb: 3, stop: 40, shake: 2, blade: 70, pogo: true, stun: 450 },
    up:     { id: 'up', dur: 400, a0: 150, a1: 240, dmg: 20, lunge: 0, from: .8, to: -2.6, kb: 3, stop: 40, shake: 2, blade: 82, stun: 550 },
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 22, from: 1.57, to: 1.57 },
  },
  daggers: {
    trait: { clashPow: .8, backstab: 1.75, jumpCancel: true },
    combo: [
      { id: 'd1', dur: 185, a0: 45, a1: 95,  dmg: 9,  lunge: 3.5, from: .15, to: .05, thrust: 12, kb: 2, stop: 28, shake: 1, blade: 20 },
      { id: 'd2', dur: 185, a0: 45, a1: 95,  dmg: 9,  lunge: 3.5, from: .25, to: .1,  thrust: 12, kb: 2, stop: 28, shake: 1, blade: 17, off: true },
      { id: 'd3', dur: 220, a0: 55, a1: 120, dmg: 11, lunge: 3,   from: -1.5, to: 1.1, kb: 3, stop: 35, shake: 2, blade: 20 },
      { id: 'd4', dur: 330, a0: 110, a1: 190, dmg: 20, lunge: 6.5, from: -1.8, to: 1.3, kb: 8, stop: 70, shake: 5, blade: 20, both: true, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 200, a0: 50, a1: 100, dmg: 10, lunge: 2, from: .75, to: .7, thrust: 11, kb: 2, stop: 30, shake: 1, blade: 20 },
    air:    { id: 'air', dur: 260, a0: 40, a1: 170, dmg: 12, lunge: 0, from: -2.6, to: 2.4, kb: 3, stop: 30, shake: 1, blade: 20, pogo: true, both: true },
    up:     { id: 'up', dur: 200, a0: 50, a1: 100, dmg: 11, lunge: 0, from: -1.4, to: -1.5, thrust: 12, kb: 2, stop: 30, shake: 1, blade: 20 },   // stab straight up
    plunge: { id: 'plunge', dur: 99999, a0: 0, a1: 99999, blade: 20, from: 1.57, to: 1.57 },
  },
};

// Base melee pacing: wind-up, active swing, recovery, and minimum recovery
// fraction before chaining. Whip retains its own timing in player.js.
const MELEE_PACE = {
  gauntlets:  [1.10,1.15,1.15,.50],
  daggers:    [1.10,1.15,1.10,.50],
  spear:      [1.18,1.25,1.20,.60],
  sword:      [1.25,1.30,1.15,.65],
  scythe:     [1.20,1.25,1.20,.75],
  axe:        [1.25,1.35,1.25,.80],
  greatsword: [1.10,1.20,1.10,.85],
};
function paceMelee(type,d) {
  const profile=MELEE_PACE[type];
  if(!profile||d.id==='plunge'||d.shot)return d;
  const [wind,swing,rest,chain]=profile;
  const a0=Math.round(d.a0*wind);
  const a1=a0+Math.round((d.a1-d.a0)*swing);
  const recovery=Math.round((d.dur-d.a1)*rest);
  const timing=d.rehit?{rehitSource:{a0:d.a0,a1:d.a1,interval:d.rehit}}:{};
  return {...d,...timing,a0,a1,dur:a1+recovery,chainDelay:Math.min(recovery,Math.max(25,Math.round(recovery*chain)))};
}

// Gear stats scale damage; the weapon type picks the move set.
export function buildMoves(w, st) {
  const ranged = RANGED[w.type], set = ranged || MOVESETS[w.type] || MOVESETS.sword;
  const m = d => ({ ...(!ranged ? paceMelee(w.type in MOVESETS ? w.type : 'sword',d) : d), dmg: Math.max(1, Math.round(d.dmg * st.dmgMult + st.dmg)) });
  return { type: ranged || w.type in MOVESETS ? w.type : 'sword', ranged: !!ranged, trait: set.trait, combo: set.combo.map(m), crouch: m(set.crouch), air: m(set.air), up: m(set.up),
    plunge: { ...(set.plunge || MOVESETS.sword.plunge), blade: ranged ? RANGED_IDLE[w.type].len : (set.plunge || MOVESETS.sword.plunge).blade } };
}
