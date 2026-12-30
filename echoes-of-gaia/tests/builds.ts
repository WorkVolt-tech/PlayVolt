// Plausible characters for the balance checks: a people, a weapon, and a tree grown towards it the way a player would.
import { KIN } from '../src/sim/kin.ts'; import { TREE, pathTo } from '../src/sim/tree.ts'; import { grow, growing, newBuild, type Build } from '../src/sim/progress.ts'; import { WEAPONS } from '../src/sim/weapons.ts';
/** Mastery a player has with their main weapon at a level. */
export const masteryAt = (lv: number) => Math.min(30, 1 + Math.floor(lv * 0.6));
export const bestKin = (w: number, sign = 1) => KIN.map((k, i) => ({ i, s: (k.base[WEAPONS[w].fit[0]] + k.grow[WEAPONS[w].fit[0]] * 49) * 2 + k.base[WEAPONS[w].fit[1]] + k.grow[WEAPONS[w].fit[1]] * 49 })).sort((a, b) => sign * (b.s - a.s))[0].i;
export const person = (k: number, w: number, lv: number, other = w === 4 ? 0 : 4): Build => ({ ...newBuild(), k, lv, e: [0, 1, 2, 3].map(i => i === KIN[k].el ? 3 : 0), w: [w, other], m: WEAPONS.map(() => masteryAt(lv)) });
/** Worth of a node to someone who fights with this weapon. */
function worth(id: number, w: number) { const { fx, w: about, kind, rule } = TREE[id]; let s = 0; for (const [k, v] of Object.entries(fx)) s += k === 'w' + w ? v : k === 'p' + w ? v * 1.1 : k === 'c' + w || k === 'crit' ? v * .65 : k === 'dmg' ? v : k === 'pace' ? v : k === 'hp' || k === 'def' ? v * .5 : k === 'cdm' ? v * .12 : k === 'a' + WEAPONS[w].fit[0] ? v * .004 : k === 'a' + WEAPONS[w].fit[1] ? v * .002 : k === 'shot' && WEAPONS[w].shot && WEAPONS[w].family !== 'Channels' ? v : 0; if (kind === 'notable' && about === w) s += .08; if (kind === 'notable' && about === undefined) s += .03; if (kind === 'key') s = rule === 'glass' || rule === 'sure' || rule === 'swarm' ? 0 : s - .05; return s; }
/** Always walks to the node that gives most for each point on the way there. */
export function focused(b: Build, w: number): Build {
  while (growing(b) > 0) { let best: number[] = [], bs = 0; for (const n of TREE) { const p = pathTo(b.k, b.n, n.id); if (!p.length || p.length > growing(b)) continue; const s = p.reduce((q, i) => q + worth(i, w), 0) / p.length; if (s > bs) { bs = s; best = p; } } if (!best.length) return b; b = grow(b, best) ?? b; } return b;
}
/** Points spent with no plan: whatever is near, in a fixed pseudo-random order. */
export function drifting(b: Build, seed = 1): Build { while (growing(b) > 0) { const open = TREE.filter(n => pathTo(b.k, b.n, n.id).length === 1 && n.kind !== 'key'); seed = seed * 48271 % 2147483647; b = grow(b, [open[seed % open.length].id])!; } return b; }
