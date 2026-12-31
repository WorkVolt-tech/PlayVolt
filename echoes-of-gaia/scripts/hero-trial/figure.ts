// Stands in for figure/figure.ts in the hero try-out build only: the same call, answered by the prototype.
import { drawHero } from '../../src/client/art/heroic/hero.ts'; import type { Persona, Seen } from '../../src/sim/looks.ts'; import type { Anim } from '../../src/client/art/hero.ts';
/** What someone wears on the chest decides between their starter clothes and an example set: rare or better Moonthread, Bastion and Ringwrought show one. */
export function drawFigure(p: Persona, a: Anim, t: number, yaw: number, w: number, cls: number, px: number, worn: Seen['worn']) {
  const k = Math.floor(w / 100), grade = k >= 4 ? 2 : k >= 2 ? 1 : 0, c = worn[1], set = c && c.r >= 2 ? [2, -1, 0, -1, 1][c.make] ?? -1 : -1; return drawHero(p, a, t, yaw, w % 100, cls, px, set >= 0 ? { set, crowned: worn[0]?.make >= 0, grade } : { set: null, grade });
}
