// The five weapons as solid shapes, used in the hands of a hero and again as menu icons.
import { Sculpt, mat, type V3 } from './sculpt.ts'; import type { Pose } from './hero.ts';
const STEEL = mat('#5d6f8c #93a8c2 #cfdeec #ffffff'), GRIP = mat('#4a2f35 #6f4640'), GOLD = mat('#8f5a2c #cf9238 #ffcf5e #fff0a8'), WOOD = mat('#53331f #83522f #b57a45 #dba868'), STONE = mat('#3d4660 #5f6c8a #8c9cb8 #c0cee0'), CLOTH = mat('#7c2433 #bb3f45 #ea6c5c'), LEAF = mat('#2f5b45 #4c8a5c #7cbb76 #b7e29a'), STRING = mat('#cfc4b0 #fff6e4');
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (d: V3): V3 => { const n = Math.hypot(...d) || 1; return [d[0] / n, d[1] / n, d[2] / n]; };
const across = (u: V3): V3 => Math.abs(u[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1];
export function sword(g: Sculpt, h: V3, u: V3, len = 19) { const s = across(u); g.next().limb(add(h, u, -2.6), add(h, u, 2), 1, 1, GRIP).ball(add(h, u, -3.2), 1.3, GOLD); g.next().limb(add(h, u, 4), add(h, u, len - 3), 1.65, 1.5, STEEL).limb(add(h, u, len - 3), add(h, u, len), 1.4, 0.7, STEEL); g.next().limb(add(add(h, u, 2.8), s, -2.6), add(add(h, u, 2.8), s, 2.6), 1.05, 1.05, GOLD); }
export function spear(g: Sculpt, h: V3, u: V3, back = 10, front = 18) { g.next().limb(add(h, u, -back), add(h, u, front - 5), 0.95, 0.95, WOOD).ball(add(h, u, -back), 1.3, GOLD); g.next().limb(add(h, u, front - 5), add(h, u, front - 2), 1.5, 2.1, STEEL).limb(add(h, u, front - 2), add(h, u, front + 3), 2.1, 0.5, STEEL); g.next().ball(add(h, u, front - 6), 1.7, CLOTH).limb(add(h, u, front - 6.5), add(add(h, u, front - 9), across(u), -2), 1.2, 0.7, CLOTH); }
export function hammer(g: Sculpt, h: V3, u: V3, len = 15) { const s = across(u), top = add(h, u, len); g.next().limb(add(h, u, -4), add(h, u, len), 1.1, 1.1, WOOD).ball(add(h, u, -4.6), 1.5, GOLD); g.next().limb(add(top, s, -4.6), add(top, s, 4.6), 3.4, 3.4, STONE); g.next().ball(add(top, s, -5.6), 3.3, GOLD, 3.3).ball(add(top, s, 5.6), 3.3, GOLD, 3.3); g.next().ball(add(top, u, 2.4), 1.6, GOLD); }
export function knife(g: Sculpt, h: V3, u: V3, len = 10.5) { g.next().limb(add(h, u, -1.8), add(h, u, 1.6), 1, 1, CLOTH); g.next().limb(add(h, u, 2.6), add(h, u, len - 3), 1.35, 1.5, STEEL).limb(add(h, u, len - 3), add(h, u, len), 1.4, 0.5, STEEL); g.next().ball(add(h, u, 2), 1.5, GOLD); }
/** up: along the bow. fwd: the way it shoots. pull: where the string is held. */
export function bow(g: Sculpt, h: V3, up: V3, fwd: V3, pull: V3 | null, arrow = Boolean(pull)) {
  const at = (k: number): V3 => add(add(h, up, k * 11), fwd, 1.5 - k * k * 5.5), mid = pull ?? add(add(h, up, 0), fwd, -4); g.next(); for (const [a, b] of [[0.18, 0.6], [0.6, 1], [-0.18, -0.6], [-0.6, -1]]) g.limb(at(a), at(b), 1.35, Math.abs(b) === 1 ? 0.8 : 1.2, LEAF); g.limb(at(-0.18), at(0.18), 1.6, 1.6, GRIP); g.ball(at(1), 1.2, GOLD).ball(at(-1), 1.2, GOLD);
  g.next().limb(at(1), mid, 0.55, 0.55, STRING).limb(mid, at(-1), 0.55, 0.55, STRING); if (arrow) g.next().limb(mid, add(h, fwd, 7), 0.7, 0.7, WOOD).limb(add(h, fwd, 7), add(h, fwd, 9.5), 1.4, 0.5, STEEL);
}
/** rolled: direction to tuck the weapon while tumbling. */
export function drawWeapon(g: Sculpt, w: number, q: Pose, hr: V3, hl: V3, rolled: V3 | null) {
  const u = unit(rolled ? [0.2, -0.7, 0.3] : q.blade), l = unit(rolled ? [-0.2, -0.7, 0.3] : q.bladeL ?? [-u[0], u[1], u[2]]);
  if (w === 0) sword(g, hr, u, rolled ? 6 : 19); else if (w === 1) spear(g, hr, u, rolled ? 4 : 10, rolled ? 8 : 18); else if (w === 2) hammer(g, hr, u, rolled ? 6 : 15); else if (w === 3) { knife(g, hr, u, rolled ? 5 : 10.5); knife(g, hl, l, rolled ? 5 : 10.5); }
  else if (!rolled) { if (q.draw === undefined) bow(g, hl, unit([-0.1, 0.35, 0.93]), unit([-0.3, 0.9, -0.3]), null); else bow(g, hl, [0, 0, 1], [0, 1, 0], q.draw > 0.1 ? hr : null); }
}
