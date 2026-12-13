export const ARROW = { kind: 'arrow', spd: 13, grav: .05, life: 70, col: '#f4e4c0', r: 4 };
const BOLT = { kind: 'bolt', spd: 17, grav: 0, life: 60, col: '#dfe8f0', r: 4, pierce: 3 };
export const ORB = { kind: 'orb', spd: 7.5, grav: 0, life: 75, col: '#b48aff', r: 7, aoe: 58 };
// A small, low-DPS spirit bolt, separate from the heavy orbs used by soul/weapon skills.
const SOUL_BOLT = { kind:'orb', spd:7, grav:0, life:48, col:'#a48aff', r:5, aoe:19, staffBolt:true };
const SPARK = { kind: 'spark', spd: 11, grav: 0, life: 50, col: '#ffb060', r: 4, homing: .09 };

const BULLET = { kind: 'bullet', spd: 22, grav: 0, life: 42, col: '#ffe9a0', r: 3, muzzle: 1 };
const ROCKET = { kind: 'rocket', spd: 5, accel: .45, max: 15, grav: 0, life: 80, col: '#ff8a3a', r: 6, aoe: 95, muzzle: 1 };
export const AMMO_KIND = { arrow: ARROW, bolt: BOLT, orb: ORB, spark: SPARK, bullet: BULLET, rocket: ROCKET };
// one gun move = the same shot pointed four ways
const gun = (base, extra = {}) => ({
  trait: { clashPow: .6, ...extra },
  combo: (base.combo || [base]).map((d, i) => ({ id: 'g' + i, aim: 0, ...d })),
  crouch: { ...base, id: 'crouch', aim: .03 }, air: { ...base, id: 'air', aim: .55 }, up: { ...base, id: 'up', aim: -1.15 },
});

export const RANGED = {
  glock: gun({ combo: [{ dur: 170, a0: 40, a1: 60, dmg: 9, blade: 12, shot: BULLET, kb: 2 }, { dur: 170, a0: 40, a1: 60, dmg: 9, blade: 12, aim: -.03, shot: BULLET, kb: 2 }], dur: 170, a0: 40, a1: 60, dmg: 9, blade: 12, shot: BULLET, kb: 2 }, { mag: 12, reload: 900 }),
  revolver: gun({ dur: 430, a0: 60, a1: 80, dmg: 26, blade: 14, shot: { ...BULLET, pierce: 2, critBonus: .2, spd: 25 }, kb: 7, recoil: 1.5 }, { mag: 6, reload: 1500 }),
  machinegun: gun({ dur: 95, a0: 20, a1: 40, dmg: 5, blade: 24, shot: { ...BULLET, jitter: .06 }, kb: 1.5 }, { mag: 40, reload: 1800, auto: true }),
  rifle: gun({ dur: 430, a0: 50, a1: 70, fires: [50, 120, 190], dmg: 9, blade: 26, shot: { ...BULLET, spd: 24 }, kb: 2.5 }, { mag: 24, reload: 1300 }),
  bazooka: gun({ dur: 650, a0: 140, a1: 160, dmg: 60, blade: 26, shot: ROCKET, kb: 10, recoil: 6, heavy: true }, { mag: 1, reload: 1100 }),

  bow: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'b1', dur: 330, a0: 170, a1: 200, dmg: 15, aim: 0, blade: 22, shot: ARROW },
      { id: 'b2', dur: 330, a0: 170, a1: 200, dmg: 15, aim: -.04, blade: 22, shot: ARROW },
      { id: 'b3', dur: 520, a0: 300, a1: 330, dmg: 11, aim: -.03, blade: 22, shot: { ...ARROW, n: 3, spread: .12 }, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 330, a0: 170, a1: 200, dmg: 15, aim: .04, blade: 22, shot: ARROW },
    air: { id: 'air', dur: 330, a0: 140, a1: 170, dmg: 14, aim: .55, blade: 22, shot: ARROW },
    up: { id: 'up', dur: 340, a0: 170, a1: 200, dmg: 15, aim: -1.15, blade: 22, shot: ARROW },
  },
  crossbow: {
    trait: { clashPow: .7 },
    combo: [
      { id: 'x1', dur: 640, a0: 260, a1: 290, dmg: 30, aim: 0, blade: 20, shot: BOLT, recoil: 3, kb: 8, heavy: true },
    ],
    crouch: { id: 'crouch', dur: 640, a0: 260, a1: 290, dmg: 30, aim: .03, blade: 20, shot: BOLT, recoil: 2, kb: 8 },
    air: { id: 'air', dur: 600, a0: 220, a1: 250, dmg: 28, aim: .6, blade: 20, shot: BOLT, recoil: 0, kb: 6 },
    up: { id: 'up', dur: 640, a0: 260, a1: 290, dmg: 30, aim: -1.15, blade: 20, shot: BOLT, kb: 6 },
  },
  staff: {
    trait: { clashPow: .7, mana: 1, castSlow: .55 },
    combo: [{ id:'soulbolt',dur:460,a0:210,a1:245,dmg:10,aim:-.04,blade:40,shot:SOUL_BOLT,kb:2 }],
    crouch: { id:'crouch',dur:400,a0:150,a1:185,dmg:0,aim:-.9,blade:40,shot:{kind:'summon'} },
    air: { id:'air',dur:440,a0:180,a1:215,dmg:10,aim:.85,blade:40,shot:SOUL_BOLT,kb:2 },
    up: { id:'up',dur:600,a0:290,a1:325,dmg:0,aim:-1.2,blade:40,shot:{kind:'summon'} },
  },
  wand: {
    trait: { clashPow: .7, mana: 1 },                             // cheap, fast, cast on the move
    combo: [
      { id: 'w1', dur: 200, a0: 70, a1: 95, dmg: 8, aim: 0, blade: 16, shot: SPARK },
      { id: 'w2', dur: 200, a0: 70, a1: 95, dmg: 8, aim: -.06, blade: 16, shot: SPARK },
      { id: 'w3', dur: 300, a0: 110, a1: 135, dmg: 7, aim: 0, blade: 16, shot: { ...SPARK, n: 2, spread: .2 } },
    ],
    crouch: { id: 'crouch', dur: 200, a0: 70, a1: 95, dmg: 8, aim: .05, blade: 16, shot: SPARK },
    air: { id: 'air', dur: 220, a0: 70, a1: 95, dmg: 8, aim: .55, blade: 16, shot: SPARK },
    up: { id: 'up', dur: 220, a0: 70, a1: 95, dmg: 8, aim: -1.15, blade: 16, shot: SPARK },
  },
};
// what each weapon looks like when held but not attacking
export const RANGED_IDLE = { glock: { len: 12, idle: 1.2, run: 1.3 }, revolver: { len: 14, idle: 1.2, run: 1.3 }, machinegun: { len: 24, idle: .5, run: .6 }, rifle: { len: 26, idle: .45, run: .55 }, bazooka: { len: 26, idle: -.15, run: -.1 }, bow: { len: 22, idle: 1.05, run: 1.3 }, crossbow: { len: 20, idle: .55, run: .7 }, staff: { len: 40, idle: -1.3, run: -1.1 }, wand: { len: 16, idle: 1.15, run: 2.3 } };
export const isRanged = type => type in RANGED;


export const GUNS = new Set(['glock', 'revolver', 'machinegun', 'rifle', 'bazooka']);
