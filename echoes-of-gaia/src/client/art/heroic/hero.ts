// A hero, whole: body, stance, clothes, hair and weapon. PROTOTYPE, called only by the preview page and its scripts.
// The drawing asks for the same things as drawFigure does today, so it can take its place once it is approved.
import { ANIM, type Anim, type Pose } from '../hero.ts'; import { drawWeapon, gild, iceWall, wings } from '../weapon.ts'; import { WEAPONS } from '../../../sim/weapons.ts'; import { EYES, SKINS, TINTS, type Persona } from '../../../sim/looks.ts'; import type { V3 } from '../sculpt.ts';
import { LAYER, add, cross, lerp3, sub, unit } from '../figure/easel.ts'; import { neck, skinMat } from '../figure/body.ts'; import { poseAt, stance } from '../figure/motion.ts'; import { CELL, SOLE } from '../figure/cell.ts';
import { HERO_DYES, HeroEasel, glow, heroShape, rich, type Air, type Hero } from './forge.ts'; import { face, hair } from './head.ts'; import { crown, regalia, starter } from './outfits.ts'; import * as arms from './arms.ts';
export { CELL, SOLE };
/** What someone has on: one of the four starters, or a set. crowned: with its headpiece. */
export interface Dress { set: number | null; crowned?: boolean; /** Weapon: 0 plain, 1 fine, 2 legendary. */ grade: number }
type Id = (typeof WEAPONS)[number]['id']; const LEFT = new Set<string>(['bow', 'knives', 'gauntlets']);
/** How someone stands with each kind of weapon: weight on the back foot, one shoulder leading, ready. The weapon stays in the right hand. */
function ready(id: Id, w: number, cls: number, t: number): Pose {
  const b = Math.sin(t / ANIM.idle * 6.2832), q = poseAt('idle', t, w, cls), base: Pose = { ...q, hip: [-0.3, -0.5, 11.75 + b * 0.09], lean: 0.015 + b * 0.012, nod: -0.04 - b * 0.02, twist: -0.42, footR: [4.1, -2, 1.6], footL: [-3.6, 2.5, 1.6], handL: [-7.4, 1.2, 13.6 + b * 0.2], guard: 0, trail: -1.1 + b * 0.8 }, B = b * 0.25, hold = (p: Partial<Pose>): Pose => ({ ...base, ...p });
  switch (id) {
    case 'sword': return hold({ handR: [8.8, -1.2, 13 + B], blade: unit([0.62, 0.1, -0.76]), handL: [-6.6, 4.2, 14.6 + B] });
    case 'greatsword': return hold({ handR: [7, 4.2, 15.4 + B], blade: unit([0.3, -0.62, 0.72]), handL: [-6.6, 0.4, 13.2], twist: -0.3 });
    case 'hammer': case 'axe': return hold({ handR: [7, 4.4, 15.2 + B], blade: unit([0.34, -0.6, 0.72]), handL: [-6.6, 0.4, 13.2], twist: -0.3, footR: [4.4, -1.6, 1.6] });
    case 'spear': return hold({ handR: [9, 1.6, 16.4 + B], blade: unit([0.1, 0.02, 1]) }); case 'staff': return hold({ handR: [8.8, 2.4, 16.2 + B], blade: unit([0.08, 0.05, 1]), handL: [-7, 2.6, 15 + B] });
    case 'scythe': return hold({ handR: [8.4, 1.4, 15.8 + B], blade: unit([0.14, -0.1, 1]), edge: unit([-0.9, -0.42, 0]) });
    case 'knives': return hold({ hip: [-0.2, -0.8, 11.1 + b * 0.09], lean: 0.12, handR: [7.6, 3.4, 13.6 + B], handL: [-6.4, 5.4, 15.6 - B], blade: unit([0.72, 0.42, -0.5]), bladeL: unit([-0.86, 0.3, 0.42]), footR: [4.6, -2.8, 1.6], footL: [-3.8, 3.4, 1.6] });
    case 'bow': return hold({ handL: [-7.8, 4, 14.2 + B], handR: [7, 1.4, 13.4], twist: 0.36, footR: [3.6, 2.2, 1.6], footL: [-4.1, -2, 1.6] });
    case 'pistol': case 'revolver': return hold({ handR: [7.2, 3.4, 17 + B], blade: unit([0.12, 0.3, 0.94]) }); case 'wand': return hold({ handR: [7.8, 4.4, 16.4 + B], blade: unit([0.25, 0.4, 0.88]), handL: [-7.2, 3.4, 15.4 - B] });
    default: return { ...base, handR: [q.handR[0], q.handR[1], q.handR[2] + 0.4], handL: q.handL, blade: q.blade, bladeL: q.bladeL, twist: -0.18, lash: q.lash, sway: q.sway };
  }
}
/** The same key poses as in the fight, with the hips and shoulders behind them: a longer step, a deeper turn, a lower centre. Timing and reach of the weapon stay as they are. */
function weight(a: Anim, t: number, w: number, cls: number): Pose | undefined {
  const q = poseAt(a, t, w, cls); if (a === 'swing0' || a === 'swing1' || a === 'swing2' || a === 'charge') { const on = Math.sin(Math.min(1, t / (ANIM[a] - 1)) * Math.PI), z = a === 'swing2' ? 1.1 : 0.7; return { ...q, twist: q.twist * 1.4, lean: q.lean * 1.35 + on * 0.05, hip: [q.hip[0], q.hip[1] + on * 0.8, q.hip[2] - on * z], footR: [q.footR[0] + 0.6, q.footR[1] - on * 1.2, q.footR[2]], footL: [q.footL[0] - 0.6, q.footL[1] + on * 1.4, q.footL[2]], trail: q.trail - on * 3 }; }
  if (a === 'cast') { const k = Math.min(1, t / 1.5); return { ...q, lean: q.lean - 0.1 * k, twist: 0.35 * k, hip: [q.hip[0], q.hip[1], q.hip[2] - 0.5 * k], footR: [4, -2.4, 1.6], footL: [-3.8, 2.8, 1.6], handL: lerp3(q.handL, [-4, 8.6, 20.5], k), nod: -0.12 * k, trail: -2 - 3 * k }; }
  if (a === 'block') { const on = Math.min(1, t); return { ...q, hip: [q.hip[0], q.hip[1] - 0.6 * on, q.hip[2] - 1 * on], lean: q.lean + 0.1 * on, footR: [4.4, -3, 1.6], footL: [-3.8, 3, 1.6] }; } return undefined;
}
const skins = new Map<number, ReturnType<typeof skinMat>>(), hue = new Map<number, Record<'main' | 'second' | 'hide' | 'lining', ReturnType<typeof rich>>>(), mane = new Map<number, ReturnType<typeof rich>>(), hold = <K, V>(m: Map<K, V>, k: K, f: () => V) => m.get(k) ?? (m.set(k, f()), m.get(k)!);
const TIPS = ['#39304a', '#7a4226', '#c06a28', '#f0bc48', '#f8ecc0', '#d84a2c', '#d8dcf0', '#4c84d0', '#9a54c0'];
/** One picture. The first six are as in drawFigure. outfit: place in STARTERS. */
export function drawHero(p: Persona, a: Anim, t: number, yaw: number, w = 0, cls = 0, px = 2, dress: Dress = { set: null, grade: 0 }, only: number | null = null): HeroEasel {
  const id = WEAPONS[w].id, b = heroShape(p.sex, p.build), mine = a === 'idle' ? ready(id, w, cls, t) : weight(a, t, w, cls), s = stance(a, t, w, cls, b, mine), N = CELL * px, g = new HeroEasel(N, N, N / 2, SOLE * px, 0.36, px).face(yaw) as HeroEasel, q = s.q, down = (q.prone ?? 0) > 0.5; g.warp = s.warp; g.only = only;
  const T = Math.min(0, s.trail), air: Air = { T, wind: Math.min(1, Math.max(0.16, -T / 6.5)), phase: (a === 'idle' ? t / ANIM.idle : a === 'run' || a === 'walk' ? t / 8 * 2 : t / 6) * 6.2832 }, skin = hold(skins, p.skin, () => skinMat(SKINS[p.skin])), locks = hold(mane, p.tint, () => rich(TIPS[p.tint] ?? TINTS[p.tint])), dye = hold(hue, p.dye, () => { const [, m, c, h, l] = HERO_DYES[p.dye]; return { main: rich(m), second: rich(c), hide: rich(h), lining: rich(l) }; });
  const guard = id === 'sword' && a !== 'cast' && a !== 'move' && cls !== 5, both = !s.tuck && !down && Math.hypot(...cross(sub(s.armL.b, s.armR.b), unit(q.blade))) < 1.6 && Math.hypot(...sub(s.armL.b, s.armR.b)) > 2, grips: [V3 | null, V3 | null] = [down ? null : id === 'bow' && q.draw === undefined ? null : q.blade, down ? null : both ? q.blade : LEFT.has(id) ? id === 'bow' ? [0, 0.2, 1] : q.bladeL ?? q.blade : guard && q.guard ? [1, 0, 0] : null];
  const f: Hero = { g, b, s, skin, hair: locks, ...dye, grips, air, sex: p.sex }; g.layer = LAYER.skin; neck(g, b, s, skin); if (dress.set === null) starter(f, p.outfit); else regalia(f, dress.set);
  g.layer = LAYER.skin; face(g, b, s, skin, locks, { eye: EYES[p.eyes], mark: p.mark, paint: HERO_DYES[p.dye][2], beard: p.beard, woman: p.sex === 1, shut: a === 'hurt' || a === 'down' || (a === 'idle' && t >= ANIM.idle - 0.6), cry: a === 'swing2' || a === 'hurt' || a === 'spin' }); g.layer = LAYER.hair; hair(f, p.hair); if (dress.set !== null && dress.crowned !== false) crown(f, dress.set);
  g.layer = LAYER.weapon; if (!down) weapon(f, id, w, q, dress.grade, s.tuck, a === 'idle'); if (guard && !s.tuck && !down) arms.shield(f, s.armL.b, q.guard ? unit([-0.1, 1, 0.05]) : a === 'idle' ? unit([-0.72, 0.68, 0.12]) : unit([-1, 0.22, 0.08]), dress.grade);
  if (q.hang !== undefined) wings(g, s.armR.b, s.armL.b, q.hang); if (cls === 5 && (a === 'block' || a === 'move')) iceWall(g, [s.armL.b[0] + 0.4, s.armL.b[1] + 3.4, Math.max(17, s.armL.b[2] - 4)]);
  if (a === 'cast' && t >= 0.5) { const o = add(s.armL.b, [0, 2.4, 2.6]), k = Math.min(1, t / 1.5), L = glow('#4c7cff #a4d4ff #ffffff'); g.next().egg(o, [2.1 * k, 2.1 * k, 2.1 * k], L); for (let i = 0; i < 6; i++) { const v = i / 6 * 6.2832 + t * 1.3; g.next().egg(add(o, [Math.cos(v) * 4.4 * k, Math.sin(v) * 1.6, Math.sin(v) * 4.4 * k]), [0.5, 0.5, 0.5 + (i & 1) * 0.5], L); } }
  return g;
}
function weapon({ g, s, hide }: Hero, id: Id, w: number, q: Pose, k: number, tuck: boolean, idle: boolean) {
  const r = s.armR.b, l = s.armL.b, u = unit(tuck ? [0.2, -0.7, 0.3] : q.blade), v = unit(tuck ? [-0.2, -0.7, 0.3] : q.bladeL ?? [-u[0], u[1], u[2]]), foot = idle ? Math.max(8, r[2] - 0.6) : 11;
  switch (id) {
    case 'sword': return void arms.sword(g, r, u, k, tuck); case 'greatsword': return void arms.greatsword(g, r, u, k, tuck); case 'spear': return void arms.spear(g, r, u, k, tuck ? 4 : idle ? foot : 12, tuck ? 7 : idle ? 21 : 19); case 'hammer': return void arms.hammer(g, r, u, k, tuck ? 7 : 16); case 'knives': arms.knife(g, r, u, k); return void arms.knife(g, l, v, k);
    case 'bow': return tuck ? undefined : q.draw === undefined ? void arms.bow(g, l, unit([-0.3, 0.32, 0.9]), unit([-0.55, 0.75, -0.35]), null, k) : void arms.bow(g, l, [0, 0, 1], [0, 1, 0], q.draw > 0.1 ? r : null, k); case 'staff': return tuck ? undefined : void arms.staff(g, r, u, k, idle ? foot : 12, idle ? 19 : 17); case 'scythe': return tuck ? undefined : void arms.scythe(g, r, u, q.edge ?? unit(cross(u, [0, 1, 0])), k, idle ? foot : 10, idle ? 19 : 16);
    default: g.slim = id === 'gauntlets' ? 0.7 : id === 'cannon' || id === 'bell' ? 0.85 : 0.75; g.swap = gild([0, 2, 4][k]); drawWeapon(g, w, { ...q, guard: 0 } as Pose, r, l, tuck ? [0, 1, 9] : null); g.swap = null; g.slim = 1; } void hide;
}
