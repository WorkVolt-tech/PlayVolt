// Which picture of a figure shows a state of the game: the same key poses as ever, with the moments between them.
import { ANIM, STRIDE, heroFrame, type Anim } from '../hero.ts'; import type { Act } from '../../../sim/player.ts';
export interface Moment { a: Anim; /** Frames into the animation, in halves. */ t: number; /** Eighths of a turn to add while whirling round. */ turn: number }
/** Halves of a key pose: enough to be smooth, few enough to draw. */
const HALF = (v: number) => Math.floor(v * 2) / 2;
export function moment(act: Act, t: number, gait: number, combo: number, now: number, walked: number, w = 0): Moment {
  const at = (u: number) => heroFrame(act, u, gait, combo, now, walked, w), [a, k, turn] = at(t); if (a === 'run' || a === 'walk') return { a, t: HALF(((walked / STRIDE[a] * 8) % 8 + 8) % 8), turn }; if (a === 'idle') return { a, t: HALF(now * 3.2 % ANIM.idle), turn }; if (a === 'spin' || a === 'ride') return { a, t: k, turn };
  let from = t, to = t + 1; while (from > 0 && t - from < 40 && at(from - 1)[1] === k && at(from - 1)[0] === a) from--; while (to - t < 40 && at(to)[1] === k && at(to)[0] === a) to++; const next = at(to); return { a, t: next[0] === a && next[1] === k + 1 ? k + HALF((t - from) / (to - from)) : k, turn };
}
