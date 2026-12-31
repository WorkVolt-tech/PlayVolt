import { useEffect, useRef } from 'react'; import { WHOLE, framed, type Crop } from '../client/art/portrait.ts'; import { sketch } from '../client/art/figure/reel.ts'; import type { Order } from '../client/art/figure/worker.ts';
/** What someone in a menu can be seen doing: poses in order, and how many a second. */
export type Doing = 'stand' | 'run' | 'strike'; type Beat = [Order['a'], number]; const run = (a: Order['a'], n: number, step = 0.5): Beat[] => Array.from({ length: n / step }, (_, i) => [a, i * step]);
const BEATS: Record<Doing, { at: Beat[]; rate: number }> = { stand: { at: run('idle', 6), rate: 7 }, run: { at: run('run', 8), rate: 26 }, strike: { at: [...run('swing0', 6), ...run('swing1', 6), ...run('swing2', 7), ...Array.from({ length: 12 }, (): Beat => ['swing2', 6])], rate: 22 } };
const kept = new Map<string, HTMLCanvasElement>();
/** Someone moving as they do in the game, drawn by the game's own artist. The last picture stays until the next is ready. */
export function Figure({ look, weapon, dir, doing = 'stand', px = 3, crop = WHOLE }: { look: string; weapon: number; dir: number; doing?: Doing; px?: number; crop?: Crop }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!, { at, rate } = BEATS[doing], still = matchMedia('(prefers-reduced-motion: reduce)').matches; let gone = false, n = 0;
    const pic = async ([a, t]: Beat) => { const key = [look, weapon, dir, px, crop.y, a, t].join('/'); let c = kept.get(key); if (!c) { c = framed((await sketch({ of: look, a, t, yaw: dir * Math.PI / 4, arm: weapon, px })).color, px, crop); if (kept.size > 160) kept.clear(); kept.set(key, c); } return c; };
    const step = async () => { while (!gone) { const from = performance.now(), c = await pic(at[n++ % at.length]); if (gone) return; g.clearRect(0, 0, 9999, 9999); g.drawImage(c, 0, 0); if (still) return; await new Promise(r => setTimeout(r, Math.max(4, 1000 / rate - (performance.now() - from)))); } };
    void step(); return () => { gone = true; };
  }, [look, weapon, dir, doing, px, crop]);
  return <canvas ref={ref} className="figure" width={crop.w * px} height={crop.h * px} aria-hidden="true" />;
}
