// The drawing code for the preview page, in a worker of its own. Bundled by scripts/hero-trial/build.ts.
import { drawHero, CELL } from '../../src/client/art/heroic/hero.ts'; import { SETS, STARTERS } from '../../src/client/art/heroic/outfits.ts'; import { drawVillager } from '../../src/client/art/figure/people.ts'; import { drawFigure } from '../../src/client/art/figure/figure.ts';
import { ANIM, type Anim } from '../../src/client/art/hero.ts'; import { WEAPONS } from '../../src/sim/weapons.ts'; import { BUILDS, HAIRS, MAN, SKINS, TINTS, type Persona } from '../../src/sim/looks.ts'; import { HERO_DYES } from '../../src/client/art/heroic/forge.ts';
export const lists = { STARTERS: [...STARTERS], SETS: [...SETS], HAIRS: [...HAIRS], SKINS: [...SKINS], TINTS: [...TINTS], BUILDS: [...BUILDS], DYES: HERO_DYES.map(d => [d[0], d[1]]), WEAPONS: WEAPONS.map(w => w.name), ANIM: { ...ANIM }, CELL };
export interface Ask { id: number; px: number; a: Anim; t: number; dir: number; folk?: number; who?: Partial<Persona>; w?: number; set?: number | null; crowned?: boolean; grade?: number; today?: boolean }
export function draw(o: Ask): Uint8ClampedArray {
  const yaw = o.dir * Math.PI / 4, p = { ...MAN, ...o.who }; if (o.folk !== undefined) return drawVillager(o.folk, 'idle', o.t, yaw, o.px).render().color;
  return (o.today ? drawFigure(p, o.a, o.t, yaw, o.w ?? 0, 0, o.px, Array.from({ length: 5 }, () => ({ make: -1, r: 0 }))) : drawHero(p, o.a, o.t, yaw, o.w ?? 0, 0, o.px, { set: o.set ?? null, crowned: o.crowned ?? true, grade: o.grade ?? 0 })).render().color;
}
if (typeof document === 'undefined') { const me = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: unknown, t?: Transferable[]) => void }; me.onmessage = e => { const c = draw(e.data); me.postMessage({ id: e.data.id, c }, [c.buffer as ArrayBuffer]); }; me.postMessage({ lists }); }
else Object.assign(window, { Easel: { draw, lists } });
