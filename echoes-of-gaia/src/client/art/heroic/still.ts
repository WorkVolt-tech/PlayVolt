// The weapons lying still, for the interface and for loot on the ground: the very shapes heroes hold, fitted to a small square.
import type { V3 } from '../sculpt.ts'; import { WEAPONS } from '../../../sim/weapons.ts'; import { cross, unit } from '../figure/easel.ts'; import { HeroEasel } from './forge.ts'; import * as A from './arms.ts';
const O: V3 = [0, 0, 0], D = unit([0.68, 0, 0.73]), flatly = unit([0.86, 0, 0.5]);
const LAY: Record<(typeof WEAPONS)[number]['id'], (g: HeroEasel, r: number) => void> = {
  trident: (g,r) => A.trident(g,O,D,r,9,13), quarterstaff: (g,r) => A.quarterstaff(g,O,D,r,13,13), warshield: (g,r) => A.warshield(g,O,[0,1,0],r),
  sword: (g, r) => A.sword(g, O, D, r), spear: (g, r) => A.spear(g, O, D, r, 9, 15), hammer: (g, r) => A.hammer(g, O, D, r, 13), knives: (g, r) => { A.knife(g, [-5, 0, -6], unit([0.6, 0, 0.8]), r); A.knife(g, [5, -2.5, -6], unit([-0.6, 0, 0.8]), r); }, bow: (g, r) => A.bow(g, O, unit([0.7, 0, -0.7]), unit([0.7, 0, 0.7]), null, r),
  greatsword: (g, r) => A.greatsword(g, O, D, r), axe: (g, r) => A.axe(g, O, D, r, 12), scythe: (g, r) => { const u = unit([0.5, 0, 0.87]); A.scythe(g, O, u, unit(cross(u, [0, 1, 0])), r, 9, 12); }, gauntlets: (g, r) => { A.fist(g, [-4, -2, 1.5], unit([0.25, 0.35, 0.9]), r); A.fist(g, [4, 2, -2.5], unit([0.25, 0.35, 0.9]), r); },
  whip: (g, r) => A.whip(g, [-6, 0, -7], D, r, Array.from({ length: 16 }, (_, i): V3 => { const a = 2.6 - i * 0.42, q = 8 - i * 0.32; return [8 + Math.cos(a) * q, 0, 9 + Math.sin(a) * q]; })), crossbow: (g, r) => A.crossbow(g, O, unit([0.6, 0.45, 0.66]), r), pistol: (g, r) => A.pistol(g, O, unit([0.98, 0, 0.2]), r), revolver: (g, r) => A.revolver(g, O, unit([0.98, 0, 0.2]), r), repeater: (g, r) => A.repeater(g, O, flatly, r),
  rifle: (g, r) => A.rifle(g, O, D, r), cannon: (g, r) => A.cannon(g, O, flatly, r), staff: (g, r) => A.staff(g, O, D, r, 9, 13), wand: (g, r) => A.wand(g, O, D, r, 10), lantern: (g, r) => A.lantern(g, O, unit([0.62, 0, 0.78]), r, 11), cards: (g, r) => A.cards(g, O, unit([0, 0.05, 1]), r, 5), bell: (g, r) => A.bell(g, O, unit([0.2, 0, -0.98]), r, 1.05),
};
const bounds = (d: Uint8ClampedArray, N: number) => { let l = N, t = N, r = 0, b = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3]) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = y; } return { l, t, w: r - l + 1, h: b - t + 1 }; }, sizes = new Map<number, number>();
/** Weapon w of rarity r in a square of N pixels, four bytes each. */
export function still(w: number, r: number, N = 40): Uint8ClampedArray<ArrayBuffer> {
  const draw = (px: number) => { const M = Math.ceil(72 * px), g = new HeroEasel(M, M, M / 2, M / 2, 0, px); LAY[WEAPONS[w].id](g, r); const d = g.render().color; return { d, M, ...bounds(d, M) }; };
  let px = sizes.get(w); if (!px) { const o = draw(1); sizes.set(w, px = Math.min(2.3, (N - 2) / Math.max(o.w, o.h))); } let o = draw(px); while (Math.max(o.w, o.h) > N) o = draw(px *= (N - 0.5) / Math.max(o.w, o.h));
  const out = new Uint8ClampedArray(N * N * 4), x = Math.floor((N - o.w) / 2), y = Math.floor((N - o.h) / 2); for (let j = 0; j < o.h; j++) out.set(o.d.subarray(((o.t + j) * o.M + o.l) * 4, ((o.t + j) * o.M + o.l + o.w) * 4), ((y + j) * N + x) * 4); return out;
}
