// Packs sculpted frames into one colour and one normal texture. Normals keep two of three parts: they always
// face the viewer, so three.js works out the third, and sheets take a quarter less memory.
import * as THREE from 'three'; import type { Sculpt } from './sculpt.ts';
export function texturePair(w: number, h: number, smooth = false) {
  const make = (srgb: boolean) => { const t = new THREE.DataTexture(new Uint8Array(w * h * (srgb ? 4 : 2)), w, h, srgb ? THREE.RGBAFormat : THREE.RGFormat); t.magFilter = t.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const color = make(true), normal = make(false); normal.image.data!.fill(128);
  /** Copies a drawing in. y counts from the top, as in an image; textures count from the bottom. */
  const put = (g: Sculpt, x: number, y: number, outline = true) => { const r = g.render(outline); for (let j = 0; j < g.h; j++) { const to = ((h - 1 - y - j) * w + x) * 4, a = j * g.w * 4, b = a + g.w * 4; (color.image.data as Uint8Array).set(r.color.subarray(a, b), to); const n = normal.image.data as Uint8Array; for (let i = a, k = to / 2; i < b; i += 4, k += 2) { n[k] = r.normal[i]; n[k + 1] = r.normal[i + 1]; } } };
  return { color, normal, put, w, h };
}
/** An animation sheet drawn a few frames at a time, so a friend joining never freezes the game. */
export class Sheet {
  readonly cols: number; readonly rows: number; readonly color: THREE.DataTexture; readonly normal: THREE.DataTexture; ready = false; private n = 0; private count: number; private draw: (i: number) => Sculpt; private pair; private cell: number;
  constructor(cell: number, count: number, cols: number, draw: (i: number) => Sculpt) { this.cell = cell; this.count = count; this.cols = cols; this.rows = Math.ceil(count / cols); this.draw = draw; this.pair = texturePair(cell * cols, cell * this.rows); this.color = this.pair.color; this.normal = this.pair.normal; }
  work(ms: number) { const end = performance.now() + ms; while (this.n < this.count && performance.now() < end) { const i = this.n++; this.pair.put(this.draw(i), i % this.cols * this.cell, Math.floor(i / this.cols) * this.cell); } if (this.n >= this.count && !this.ready) { this.ready = true; this.color.needsUpdate = this.normal.needsUpdate = true; } return this.ready; }
  dispose() { this.color.dispose(); this.normal.dispose(); }
}
