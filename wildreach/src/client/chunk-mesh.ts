// Turns one chunk of world data into meshes. Everything flat in a chunk shares one geometry per
// material, so a loaded chunk costs two or three draw calls plus any buildings.
import * as THREE from 'three';
import { hash } from '../sim/noise.ts';
import { CHUNK, STEP, WATER, type ChunkData, type Prop, type World } from '../sim/world.ts';
import * as art from './art.ts';
export const PITCH = 0.72, TALL = 1 / Math.cos(PITCH);        // upright sprites are stretched so they look unsquashed from above
export interface Light { x: number; y: number; z: number; kind: 'fire' | 'lantern' | 'waystone' }
export interface ChunkMesh { group: THREE.Group; data: ChunkData; geo: THREE.BufferGeometry[]; lights: Light[] }

/** Materials and textures shared by every chunk. */
export class Kit {
  readonly terrain = new THREE.MeshLambertMaterial({ map: art.terrainAtlas(), vertexColors: true });
  readonly atlas = art.propAtlas(); readonly wind = { value: 0 }; readonly hero = { value: new THREE.Vector3() };
  readonly foam = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.5, depthWrite: false });
  readonly rim = new THREE.MeshBasicMaterial({ color: '#2a1a34', transparent: true, opacity: 0.65, depthWrite: false });
  readonly houses = [0, 1, 2].map(v => { const t = art.houseTextures(v); return { wall: new THREE.MeshLambertMaterial({ map: t.wall, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0 }), roof: new THREE.MeshLambertMaterial({ map: t.roof, side: THREE.DoubleSide }) }; });
  readonly cloth = [0, 1].map(v => new THREE.MeshLambertMaterial({ map: art.clothTexture(v), side: THREE.DoubleSide }));
  readonly stone = new THREE.MeshLambertMaterial({ map: art.stoneTexture() });
  readonly leaf: THREE.MeshLambertMaterial;
  constructor() {
    this.leaf = new THREE.MeshLambertMaterial({ map: this.atlas.map, alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide });
    this.leaf.onBeforeCompile = s => {
      s.uniforms.wind = this.wind; s.uniforms.hero = this.hero;
      s.vertexShader = 'uniform float wind;attribute float sway;varying vec3 wp;varying float solid;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=sin(wind*1.7+position.x*.6+position.z*.4)*max(sway,0.);\nsolid=-sway;\nwp=position;');
      // sway of -1 marks solid things. Foliage in front of the player turns into a pixel lattice, so nobody gets lost behind a tree.
      s.fragmentShader = 'uniform vec3 hero;varying vec3 wp;varying float solid;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
vec2 hd=vec2(wp.x-hero.x,(wp.y-hero.y-.9)*${Math.cos(PITCH).toFixed(4)}-(wp.z-hero.z)*${Math.sin(PITCH).toFixed(4)});float hr=length(hd);if(solid<.5&&wp.z>hero.z+.25&&hr<2.1){vec2 q=mod(floor(wp.xy*vec2(16.,12.03)),2.);if(hr<1.5||q.x==q.y)if(!(hr<1.5&&q.x+q.y<.5&&hr>.9))discard;}`);
    };
  }
  dispose() { for (const m of [this.terrain, this.leaf, this.foam, this.rim, this.stone, ...this.cloth, ...this.houses.flatMap(h => [h.wall, h.roof])]) { (m as THREE.MeshLambertMaterial).map?.dispose(); (m as THREE.MeshLambertMaterial).emissiveMap?.dispose(); m.dispose(); } }
}

type Attr = Record<string, [data: number[], size: number]>;
function geometry(pos: number[], idx: number[] | null, at: Attr = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const k in at) g.setAttribute(k, new THREE.Float32BufferAttribute(at[k][0], at[k][1]));
  if (idx) g.setIndex(idx); if (!at.normal) g.computeVertexNormals(); return g;
}
const QUAD = [0, 3, 1, 1, 3, 2];

export function buildChunk(w: World, cx: number, cz: number, kit: Kit): ChunkMesh {
  const data = w.chunk(cx, cz), group = new THREE.Group(), geo: THREE.BufferGeometry[] = [], lights: Light[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { geo.push(g); const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); };
  const ground = terrain(w, data); add(ground.top, kit.terrain, true); if (ground.foam) add(ground.foam, kit.foam, false); if (ground.rim) add(ground.rim, kit.rim, false);
  const flat: Prop[] = [];
  for (const p of data.props) {
    const y = w.height(p.x, p.y);
    if (p.kind === 'house') house(add, kit, p, y); else if (p.kind === 'tent') tent(add, kit, p, y); else if (p.kind === 'tower') tower(add, kit, p, y); else flat.push(p);
    if (p.kind === 'fire' || p.kind === 'lantern' || p.kind === 'waystone') lights.push({ x: p.x, y: y + (p.kind === 'fire' ? 1 : 2.4), z: p.y, kind: p.kind });
  }
  if (flat.length) add(billboards(w, flat, kit), kit.leaf, true);
  return { group, data, geo, lights };
}

function terrain(w: World, d: ChunkData) {
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], idx: number[] = [], fp: number[] = [], fi: number[] = [], rp: number[] = [], ri: number[] = [], X0 = d.cx * CHUNK, Z0 = d.cy * CHUNK, R = art.ROWS;
  const quad = (p: number[][], n: number[], tx: number, ty: number, vh: number, shade: number[]) => {
    const b = pos.length / 3, e = 0.02;
    p.forEach((q, i) => { pos.push(...q); normal.push(...n); uv.push((tx + (i === 1 || i === 2 ? 1 - e : e)) / 8, 1 - (ty + (i < 2 ? e : vh - e)) / R.count); color.push(shade[i], shade[i], shade[i]); });
    idx.push(...QUAD.map(k => b + k));
  };
  const L = (x: number, z: number) => { const i = x - X0, j = z - Z0; return i >= 0 && j >= 0 && i < CHUNK && j < CHUNK ? d.tiles[j * CHUNK + i].level : w.level(x, z); };
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const t = d.tiles[j * CHUNK + i], x = X0 + i, z = Z0 + j, l = t.level, y = l * STEP, biome = art.BIOMES.indexOf(t.biome), v = Math.floor(hash(3, x, z) * 4);
    const row = l === 0 ? R.bed : t.bridge ? R.bridge : t.path ? R.path : biome, N = [L(x, z - 1), L(x + 1, z), L(x, z + 1), L(x - 1, z)], D = [L(x - 1, z - 1), L(x + 1, z - 1), L(x + 1, z + 1), L(x - 1, z + 1)];
    const ao = (a: number, b: number, c: number) => 1 - 0.13 * (+(a > l) + +(b > l) + +(c > l)), tint = 0.94 + hash(5, x >> 2, z >> 2) * 0.08;
    quad([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], [0, 1, 0], v, row, 1, [ao(N[0], N[3], D[0]), ao(N[0], N[1], D[1]), ao(N[2], N[1], D[2]), ao(N[2], N[3], D[3])].map(a => a * tint));
    const sides = [[[x + 1, z], [x, z], [0, 0, -1]], [[x + 1, z + 1], [x + 1, z], [1, 0, 0]], [[x, z + 1], [x + 1, z + 1], [0, 0, 1]], [[x, z], [x, z + 1], [-1, 0, 0]]];
    sides.forEach(([a, b, n], k) => {
      if (N[k] < l) { const lo = N[k] * STEP; for (let top = y; top > lo; top--) { const bot = Math.max(lo, top - 1); quad([[a[0], top, a[1]], [b[0], top, b[1]], [b[0], bot, b[1]], [a[0], bot, a[1]]], n, 4 + v, t.bridge ? R.bridge : biome, top - bot, [1, 1, 0.72, 0.72]); } }
      // A strip along one side of a tile: foam where water meets land, a dark rim where an edge is too tall to walk.
      const strip = (p: number[], ix: number[], s: number, h: number) => { const q = p.length / 3, c = [[x, z, x + 1, z, x + 1, z + s, x, z + s], [x + 1 - s, z, x + 1, z, x + 1, z + 1, x + 1 - s, z + 1], [x, z + 1 - s, x + 1, z + 1 - s, x + 1, z + 1, x, z + 1], [x, z, x + s, z, x + s, z + 1, x, z + 1]][k]; for (let m = 0; m < 4; m++) p.push(c[m * 2], h, c[m * 2 + 1]); ix.push(...QUAD.map(m => q + m)); };
      if (l === 0 && N[k] > 0) strip(fp, fi, 0.16 + hash(9, x, z, k) * 0.12, WATER + 0.012);
      if (l - N[k] > 1 && N[k] > 0) strip(rp, ri, 0.14, y + 0.015);
    });
  }
  return { top: geometry(pos, idx, { normal: [normal, 3], uv: [uv, 2], color: [color, 3] }), foam: fi.length ? geometry(fp, fi) : null, rim: ri.length ? geometry(rp, ri) : null };
}

const SWAY: Partial<Record<Prop['kind'], number>> = { tree: 0.07, bush: 0.05, flower: 0.05, grass: 0.05 };
function billboards(w: World, props: Prop[], kit: Kit) {
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], sway: number[] = [], idx: number[] = [], { box, w: W, h: H } = kit.atlas;
  for (const p of props) {
    const t = w.tileAt(p.x, p.y), tree = p.kind === 'tree', y = t.level * STEP - (tree ? 0.14 : 0.05);
    const key = tree ? `tree-${t.biome}-${p.v & 1}` : p.kind === 'rock' ? 'rock-' + (t.biome === 'frost' ? 2 : p.v === 2 ? 0 : p.v) : p.kind === 'bush' || p.kind === 'grass' ? p.kind + '-' + t.biome : p.kind === 'flower' || p.kind === 'pillar' ? p.kind + '-' + p.v : p.kind;
    const [bx, by, bw, bh] = box[key], s = tree ? 0.92 + hash(2, p.x * 9, p.y * 9) * 0.3 : 1, hw = bw / 32 * s, h = bh / 16 * s * TALL, b = pos.length / 3;
    pos.push(p.x - hw, y + h, p.y, p.x + hw, y + h, p.y, p.x + hw, y, p.y, p.x - hw, y, p.y);
    uv.push(bx / W, 1 - by / H, (bx + bw) / W, 1 - by / H, (bx + bw) / W, 1 - (by + bh) / H, bx / W, 1 - (by + bh) / H);
    const bright = p.kind === 'fire' || p.kind === 'lantern' ? 1.6 : p.kind === 'waystone' ? 1.25 : 0.9 + hash(4, p.x * 7, p.y * 7) * 0.14;
    for (let k = 0; k < 4; k++) { normal.push(0, 0.78, 0.62); color.push(bright, bright, bright); sway.push(SWAY[p.kind] === undefined ? -1 : k < 2 ? SWAY[p.kind]! : 0); }
    idx.push(...QUAD.map(k => b + k));
  }
  return geometry(pos, idx, { normal: [normal, 3], uv: [uv, 2], color: [color, 3], sway: [sway, 1] });
}

type Add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => void;
/** Two sloped faces meeting at a ridge along x. */
const gable = (x: number, y: number, z: number, w: number, d: number, h: number) => geometry([-w, 0, d, w, 0, d, w, h, 0, -w, h, 0, w, 0, -d, -w, 0, -d, w, h, 0, -w, h, 0], [0, 1, 2, 0, 2, 3, 4, 5, 7, 4, 7, 6], { uv: [[0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1], 2] }).translate(x, y, z);
function house(add: Add, kit: Kit, p: Prop, y: number) {
  const H = 2.5, W = p.hx!, D = p.hy!, m = kit.houses[p.v], t = 1.4; add(new THREE.BoxGeometry(W * 2, H, D * 2).translate(p.x, y + H / 2, p.y), m.wall, true);
  add(gable(p.x, y + H - 0.12, p.y, W + 0.35, D + 0.45, 1.7), m.roof, true);
  add(geometry([W, 0, D, W, 0, -D, W, t, 0, -W, 0, -D, -W, 0, D, -W, t, 0], null, { uv: [[0.06, 0.9, 0.3, 0.9, 0.2, 0.7, 0.06, 0.9, 0.3, 0.9, 0.2, 0.7], 2] }).translate(p.x, y + H, p.y), m.wall, true);
}
function tent(add: Add, kit: Kit, p: Prop, y: number) {
  const W = p.hx!, D = p.hy!, H = 1.9, m = kit.cloth[p.v % 2];   // ridge runs north to south, opening faces the camera
  add(geometry([-W, 0, D, 0, H, D, 0, H, -D, -W, 0, -D, W, 0, D, 0, H, D, 0, H, -D, W, 0, -D], [0, 1, 3, 1, 2, 3, 5, 4, 7, 5, 7, 6], { uv: [[0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0], 2] }).translate(p.x, y, p.y), m, true);
  add(geometry([-W * 0.86, 0, 0, W * 0.86, 0, 0, 0, H * 0.86, 0], [0, 1, 2], { uv: [[0.2, 0.01, 0.8, 0.01, 0.5, 0.05], 2] }).translate(p.x, y, p.y + D * 0.5), m, false);
}
function tower(add: Add, kit: Kit, p: Prop, y: number) {
  const W = p.hx!, H = 6.4, body = new THREE.BoxGeometry(W * 2, H, W * 2), cap = new THREE.BoxGeometry(W * 2 + 0.6, 0.6, W * 2 + 0.6), uv = body.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 3.2);
  add(body.translate(p.x, y + H / 2, p.y), kit.stone, true); add(cap.translate(p.x, y + H, p.y), kit.stone, true);
  add(gable(p.x, y + H + 0.3, p.y, W + 0.5, W + 0.5, 2), kit.houses[1].roof, true);
  const win = new THREE.PlaneGeometry(0.7, 1.1), wu = win.getAttribute('uv'); for (let i = 0; i < 4; i++) wu.setXY(i, 0.14 + wu.getX(i) * 0.09, 0.27 + wu.getY(i) * 0.2);
  add(win.translate(p.x, y + 4.3, p.y + W + 0.02), kit.houses[0].wall, false);
}
