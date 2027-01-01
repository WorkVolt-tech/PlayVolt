// Packs sculpted frames into one colour and one normal texture. Normals keep two of three parts: they always
// face the viewer, so three.js works out the third, and sheets take a quarter less memory.
import * as THREE from 'three'; import type { Sculpt } from './sculpt.ts'; import { picture, type Picture } from './picture.ts';
export function texturePair(w: number, h: number, smooth = false) {
  const make = (srgb: boolean) => { const t = new THREE.DataTexture(new Uint8Array(w * h * (srgb ? 4 : 2)), w, h, srgb ? THREE.RGBAFormat : THREE.RGFormat); t.magFilter = t.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const color = make(true), normal = make(false); normal.image.data!.fill(128);
  /** Copies a drawing in. y counts from the top, as in an image; textures count from the bottom. */
  const put = (g: Sculpt, x: number, y: number, outline = true) => { const r = g.render(outline); for (let j = 0; j < g.h; j++) { const to = ((h - 1 - y - j) * w + x) * 4, a = j * g.w * 4, b = a + g.w * 4; (color.image.data as Uint8Array).set(r.color.subarray(a, b), to); const n = normal.image.data as Uint8Array; for (let i = a, k = to / 2; i < b; i += 4, k += 2) { n[k] = r.normal[i]; n[k + 1] = r.normal[i + 1]; } } };
  return { color, normal, put, w, h };
}
/** A texture of equal places that lives on the graphics card alone. Each picture goes there in one piece: sent row by row, as three.js
    does with parts of a texture, a single pose took 528 calls, which Safari on a phone cannot bear. */
export class Cells {
  readonly cols: number; readonly rows: number; readonly color: THREE.DataTexture; readonly normal: THREE.DataTexture; private cell: number;
  constructor(cell: number, cols: number, rows: number) { this.cell = cell; this.cols = cols; this.rows = rows; const make = (f: THREE.PixelFormat) => { const t = new THREE.DataTexture(null, cell * cols, cell * rows, f); t.magFilter = t.minFilter = THREE.NearestFilter; t.source.dataReady = false; t.needsUpdate = true; return t; }; this.color = make(THREE.RGBAFormat); this.color.colorSpace = THREE.SRGBColorSpace; this.normal = make(THREE.RGFormat); }
  put(r: THREE.WebGLRenderer, i: number, p: Picture) { const n = this.cell, at = new THREE.Vector2(i % this.cols * n, (this.rows - 1 - Math.floor(i / this.cols)) * n); r.copyTextureToTexture(new THREE.DataTexture(p.color as unknown as Uint8Array<ArrayBuffer>, n, n), this.color, null, at); r.copyTextureToTexture(new THREE.DataTexture(p.normal as Uint8Array<ArrayBuffer>, n, n, THREE.RGFormat), this.normal, null, at); }
  dispose() { this.color.dispose(); this.normal.dispose(); }
}
/** An animation sheet. A frame that is wanted now is drawn at once; the rest follow a few at a time, so changing weapon or a friend joining never freezes the game or shows the wrong thing. */
export class Sheet extends Cells {
  ready = false; private n = 0; private count: number; private draw: (i: number) => Sculpt; private size: number; private done: Uint8Array;
  constructor(cell: number, count: number, cols: number, draw: (i: number) => Sculpt) { super(cell, cols, Math.ceil(count / cols)); this.size = cell; this.count = count; this.draw = draw; this.done = new Uint8Array(count); }
  /** Makes sure a frame can be shown now. */
  need(r: THREE.WebGLRenderer, i: number) { if (this.done[i]) return; this.done[i] = 1; this.put(r, i, picture(this.draw(i).render(), this.size)); }
  /** Draws for some milliseconds. */
  work(r: THREE.WebGLRenderer, ms: number) { const end = performance.now() + ms; while (this.n < this.count && performance.now() < end) this.need(r, this.n++); this.ready = this.n >= this.count; }
}
