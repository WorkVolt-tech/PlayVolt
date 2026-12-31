// Ready-made heroes: one of the six old schools, a weapon, and a tree grown towards it the way a player would. For trying one part of the game, and for the balance checks.
import { STYLES } from './styles.ts'; import { oldLook } from './looks.ts'; import { TREE, along, canTake, keysFull, ways } from './tree.ts'; import { grow, growing, newBuild, openOf, wear, type Build } from './progress.ts'; import { baseOfWeapon, make, socketsMost, type Item } from './items.ts'; import { WEAPONS } from './weapons.ts';
/** Mastery a player has with their main weapon at a level. */
export const masteryAt = (lv: number) => Math.min(30, 1 + Math.floor(lv * 0.6));
export const person = (k: number, w: number, lv: number, carry: number[] = STYLES[k].weapons): Build => ({ ...newBuild(), k, c: k, o: k, l: oldLook(k, k % 3, k % 4), lv, e: [0, 1, 2, 3].map(i => i === STYLES[k].el ? 3 : 0), w: [w, ...carry.filter(x => x !== w), 0, 1, 2].slice(0, 3) as Build['w'], m: WEAPONS.map(() => masteryAt(lv)) });
/** Worth of a node to someone who fights with this weapon. */
function worth(id: number, w: number, el: number) { const { fx, w: about, kind, rule } = TREE[id]; let s = 0; for (const [k, v] of Object.entries(fx)) s += k === 'w' + w ? v : k === 'p' + w ? v * 1.1 : k === 'c' + w || k === 'crit' ? v * .65 : k === 'dmg' ? v : k === 'pace' ? v : k === 'hp' || k === 'def' ? v * .5 : k === 'cdm' ? v * .12 : k === 'a' + WEAPONS[w].fit[0] ? v * .004 : k === 'a' + WEAPONS[w].fit[1] ? v * .002 : k === 'shot' && WEAPONS[w].way === 'shot' ? v : k === 'x' + w ? v * .3 : WEAPONS[w].way === 'magic' && k === 'e' + el ? v * .4 : 0; if (kind === 'notable' && about === w) s += .08; if (kind === 'notable' && about === undefined) s += .03; if (kind === 'key') s = rule === 'glass' || rule === 'sure' || rule === 'swarm' ? 0 : s - .05; return s; }
/** Always walks to the node that gives most for each point on the way there. */
export function focused(b: Build, w: number): Build {
  const el = STYLES[b.o].el, value = TREE.map(n => worth(n.id, w, el)); while (growing(b) > 0) { let best: number[] = [], bs = 0; const from = ways(openOf(b), b.n); for (const n of TREE) { if (from.get(n.id) === -1 || keysFull(b.n, n.id)) continue; const p = along(from, n.id); if (!p.length || p.length > growing(b)) continue; const s = p.reduce((q, i) => q + value[i], 0) / p.length; if (s > bs) { bs = s; best = p; } } if (!best.length) return b; b = grow(b, best) ?? b; } return b;
}
/** Points spent with no plan: whatever is near, in a fixed pseudo-random order. */
export function drifting(b: Build, seed = 1): Build { while (growing(b) > 0) { const open = TREE.filter(n => n.kind !== 'key' && canTake(openOf(b), b.n, n.id)); seed = seed * 48271 % 2147483647; b = grow(b, [open[seed % open.length].id])!; } return b; }
/** Dresses a hero the way ordinary play would by that level: mostly uncommon and rare, a little behind their level. fine: legendary, improved and full of gems. */
export function geared(b: Build, w: number, fine = false, seed = 5): Build {
  const d = () => (seed = seed * 48271 % 2147483647) / 2147483647, lv = Math.max(1, fine ? b.lv : b.lv - 2), piece = (base: number): Item => { const r = fine ? 4 : base % 3 ? 1 : 2, it = { ...make(base, r, lv, d), i: base + 1 }; return fine ? { ...it, u: 5, g: Array.from({ length: socketsMost(it) }, () => 1) } : it; };
  const kind = WEAPONS[w].way === 'magic' ? 0 : 1; for (let s = 0; s < 5; s++) b = wear(b, piece(s * 4 + (s === 1 || s === 4 ? 3 : kind))).b; for (const q of b.w) b = wear(b, piece(baseOfWeapon(q))).b; return b;
}
