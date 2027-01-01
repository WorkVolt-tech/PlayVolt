// How finished drawings travel from whoever draws them to the graphics card. Kept apart from three.js, so that the worker stays small.
/** One finished picture, rows from the bottom up as textures want them. */
export interface Picture { color: Uint8ClampedArray; normal: Uint8Array }
/** n: pixels to a side. */
export function picture(r: { color: Uint8ClampedArray; normal: Uint8ClampedArray | Uint8Array }, n: number): Picture { const color = new Uint8ClampedArray(n * n * 4), normal = new Uint8Array(n * n * 2); for (let j = 0; j < n; j++) { const from = j * n * 4, to = (n - 1 - j) * n; color.set(r.color.subarray(from, from + n * 4), to * 4); for (let i = 0; i < n; i++) { normal[(to + i) * 2] = r.normal[from + i * 4]; normal[(to + i) * 2 + 1] = r.normal[from + i * 4 + 1]; } } return { color, normal }; }
