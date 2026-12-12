// The defense button (the old Dash key): one defensive move equipped at a time, swapped in the Armory.
import { S } from '../core/state.js';
import { addPart, floatTxt } from '../core/util.js';
import { game } from '../game.js';
import { platforms } from '../world/level.js';

// Dash is the starter. The rest are found: boss drops and hard-to-reach chests.
//
//   dash      dash through attacks (air dash too). Breaker Dash shatters cracked walls.
//   guard     hold to raise a guard: frontal hits are mostly blocked; block right as a hit lands to PARRY —
//             no damage, the attacker is staggered, +MP. You can't move while guarding.
//   slide     a long low slide along the ground, untouchable the whole way; also breaks cracked walls.
//             In the air it is a short air dash.
//   sidestep  a quick hop backwards, facing your foe. Shortest cooldown; a dodge during it is PERFECT —
//             the cooldown resets and you regain MP.
//   blink     teleport a short way forward through enemies (not walls), in the air too. Long cooldown.


export const DEFENSES = {
  dash: { name: 'Dash', icon: '💨', how: 'Dash through attacks — on the ground or once in the air. With Breaker Dash it shatters cracked walls.', where: 'Starting move' },
  guard: { name: 'Guard', icon: '🛡️', how: 'Hold to block hits from the front (80% less damage). Block just as a hit lands to PARRY: no damage, the attacker is staggered and you regain MP. You stand still while guarding.', where: 'Dropped by the Road Warden (Forgotten Road)' },
  slide: { name: 'Slide', icon: '🦶', how: 'A long, low slide along the ground — untouchable the whole way. Breaks cracked walls with Breaker Dash. In the air: a short air dash.', where: 'A hidden chest high in the hollow of Canopy Walk' },
  sidestep: { name: 'Sidestep', icon: '↩️', how: 'A quick hop backwards, still facing your foe. Shortest cooldown. Dodge a hit during it for a PERFECT dodge: cooldown resets and you regain MP.', where: 'Dropped by the Grave Keeper (Catacombs)' },
  blink: { name: 'Blink', icon: '✨', how: 'Vanish and reappear a short way ahead, straight through enemies (not walls) — in the air too. Long cooldown.', where: 'A hidden chest at the top of the Frost chimney' },
};
export const DEFENSE_IDS = Object.keys(DEFENSES);
export const defenseNow = () => (S.defense && DEFENSES[S.defense] ? S.defense : 'dash');

// blink: the farthest point up to `dist` ahead that doesn't end inside a wall
export function blinkTarget(p, dist) {
  let x = p.x;
  for (let s = 6; s <= dist; s += 6) {
    const nx = p.x + p.dir * s, l = nx - p.w / 2, r = nx + p.w / 2, t = p.y - p.h / 2 + 2, b = p.y + p.h / 2 - 2;
    if (platforms.some(q => q.kind === 'solid' && !q.off && l < q.wx + q.w && r > q.wx && t < q.y + q.h && b > q.y)) break;
    x = nx;
  }
  return x;
}

// guard: a hit from the front while guarding. Returns the damage still taken (0 on a parry), or -1 if not blocked.
export function guardBlock(p, d, fromX) {
  if (!p.guarding || fromX === undefined) return -1;
  const side = fromX === p.x ? p.dir : Math.sign(fromX - p.x);
  if (side !== p.dir) return -1;                                       // hit from behind: the guard doesn't help
  if (p.clock - p.guardStart < 170) {                                  // parry
    let best = null, bd = 140;
    for (const e of game.enemies) { if (e.dead) continue; const dd = Math.abs(e.wx - fromX) + Math.abs(e.y - p.y) * .5; if (dd < bd) { bd = dd; best = e; } }
    if (best && !best.isBoss) { best.stun = Math.max(best.stun || 0, 900); best.atk = null; best.state = 'chase'; best.cool = Math.max(best.cool || 0, 900); best.vx = p.dir * 4; }
    else if (best) { best.stun = Math.max(best.stun || 0, 350); }
    p.mp = Math.min(p.maxMp, p.mp + 6);
    floatTxt(p.x, p.y - 44, 'PARRY', '#ffe8a0'); addPart(p.x + p.dir * 16, p.y - 4, '#ffe8a0', 14, 4);
    p.iframes = 250; p.guardStart = -1e9;
    return 0;
  }
  floatTxt(p.x, p.y - 40, 'BLOCK', '#c8d8e8'); addPart(p.x + p.dir * 16, p.y - 4, '#c8d8e8', 6, 3);
  p.vx = -p.dir * 2.5;
  return Math.max(1, Math.round(d * .2));
}
