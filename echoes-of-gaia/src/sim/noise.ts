/** Integer hash to [0, 1). The only source of randomness in the simulation. */
export function hash(seed: number, x: number, y: number, k = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((seed + k * 101) | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** Smooth value noise in [0, 1). */
export function noise(seed: number, x: number, y: number, k: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = smooth(x - x0), v = smooth(y - y0);
  const a = hash(seed, x0, y0, k), b = hash(seed, x0 + 1, y0, k), c = hash(seed, x0, y0 + 1, k), d = hash(seed, x0 + 1, y0 + 1, k);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
