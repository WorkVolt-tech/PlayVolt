// Melee move sets — each weapon type has its own fighting style, not a re-timed copy of the sword.
import { RANGED, RANGED_IDLE } from '../combat/ranged.js';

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

// Gear stats scale damage; the weapon type picks the move set.
export function buildMoves(w, st) {
  const ranged = RANGED[w.type], set = ranged || MOVESETS[w.type] || MOVESETS.sword;
  const m = d => ({ ...d, dmg: Math.max(1, Math.round(d.dmg * st.dmgMult + st.dmg)) });
  return { type: ranged || w.type in MOVESETS ? w.type : 'sword', ranged: !!ranged, trait: set.trait, combo: set.combo.map(m), crouch: m(set.crouch), air: m(set.air), up: m(set.up),
    plunge: { ...(set.plunge || MOVESETS.sword.plunge), blade: ranged ? RANGED_IDLE[w.type].len : (set.plunge || MOVESETS.sword.plunge).blade } };
}
