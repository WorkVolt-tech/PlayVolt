// Turns one chunk of world data into meshes. Everything flat in a chunk shares one geometry per
// material, so a loaded chunk costs two or three draw calls plus any buildings.
import * as THREE from 'three';
import { hash, noise } from '../sim/noise.ts';
import { CHUNK, STEP, WATER, type ChunkData, type Prop, type World } from '../sim/world.ts';
import { under } from '../sim/ringworks.ts'; import * as art from './art/textures.ts'; import { propAtlas } from './art/props.ts';
export const PX = 24, PITCH = 0.72, TALL = 1 / Math.cos(PITCH);        // upright sprites are stretched so they look unsquashed from above
export interface Light { x: number; y: number; z: number; kind: 'fire' | 'lantern' | 'waystone' | 'slag' }
export interface ChunkMesh { group: THREE.Group; data: ChunkData; geo: THREE.BufferGeometry[]; lights: Light[]; /** Chimney tops. */ smoke: THREE.Vector3[] }

/** Pixels drawn slightly transparent in the source art are light sources. */
export const GLOWS = '#include <emissivemap_fragment>\nif(sampledDiffuseColor.a<.95)totalEmissiveRadiance+=pow(sampledDiffuseColor.rgb,vec3(1.7))*glow;';
/** How strongly light sources shine. Low by day, so they do not wash out the picture. */
export const glow = { value: 0.3 };

/** Materials and textures shared by every chunk. */
export class Kit {
  readonly terrain = new THREE.MeshLambertMaterial({ map: art.terrainAtlas(), vertexColors: true });
  readonly atlas = propAtlas(); readonly wind = { value: 0 }; readonly hero = { value: new THREE.Vector3() };
  readonly foam = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.6, depthWrite: false });
  readonly fringe = new THREE.MeshLambertMaterial({ map: art.fringeTexture(), vertexColors: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  readonly rim = new THREE.MeshBasicMaterial({ color: '#2a1a34', transparent: true, opacity: 0.65, depthWrite: false });
  readonly houses = [0, 1, 2].map(v => { const t = art.houseTextures(v); return { wall: new THREE.MeshLambertMaterial({ map: t.wall, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0 }), roof: new THREE.MeshLambertMaterial({ map: t.roof, side: THREE.DoubleSide }) }; });
  readonly cloth = [0, 1].map(v => new THREE.MeshLambertMaterial({ map: art.clothTexture(v), side: THREE.DoubleSide }));
  readonly stone = new THREE.MeshLambertMaterial({ map: art.stoneTexture() });
  readonly slag = new THREE.MeshBasicMaterial({ map: art.slagTexture() }); readonly pool = new THREE.MeshLambertMaterial({ map: art.waterTexture(), color: '#8cd8ff', transparent: true, opacity: 0.86, emissive: '#1c5c80', emissiveIntensity: 0.5 });
  readonly leaf: THREE.MeshLambertMaterial;
  constructor() {
    this.slag.color.setScalar(1.25); this.leaf = new THREE.MeshLambertMaterial({ map: this.atlas.map, normalMap: this.atlas.normal, normalScale: new THREE.Vector2(0.7, 0.7), alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide });
    this.leaf.onBeforeCompile = s => {
      s.uniforms.glow = glow; s.uniforms.wind = this.wind; s.uniforms.hero = this.hero;
      s.vertexShader = 'uniform float wind;attribute float sway;attribute float flick;varying vec3 wp;varying float solid;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x+=floor(mod(wind*9.,4.))*flick;vNormalMapUv.x=vMapUv.x;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=sin(wind*1.7+position.x*.6+position.z*.4)*max(sway,0.);\nsolid=-sway;\nwp=position;');
      // sway of -1 marks solid things. Foliage in front of the player turns into a pixel lattice, so nobody gets lost behind a tree.
      s.fragmentShader = 'uniform float glow;uniform vec3 hero;varying vec3 wp;varying float solid;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
vec2 hd=vec2(wp.x-hero.x,(wp.y-hero.y-.9)*${Math.cos(PITCH).toFixed(4)}-(wp.z-hero.z)*${Math.sin(PITCH).toFixed(4)});float hr=length(hd);if(solid<.5&&wp.z>hero.z+.25&&hr<2.1){vec2 q=mod(floor(wp.xy*vec2(${PX}.,${(PX / TALL).toFixed(2)})),2.);if(hr<1.5||q.x==q.y)if(!(hr<1.5&&q.x+q.y<.5&&hr>.9))discard;}`).replace('#include <emissivemap_fragment>', GLOWS);
    };
    // Waves: foam runs up the shore and slides back, in whole pixels.
    this.foam.onBeforeCompile = s => { s.uniforms.wind = this.wind; s.vertexShader = 'attribute vec2 shore;varying vec2 sh;varying vec3 fw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsh=shore;fw=position;'); s.fragmentShader = 'uniform float wind;varying vec2 sh;varying vec3 fw;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 q=floor(fw.xz*12.)/12.;float a=.42+.24*sin(wind*1.1+q.x*.9+q.y*.7)+.1*sin(q.x*7.3+q.y*5.1+wind*.6),e=floor(sh.y*12.)/12.;if(e>a||(e<a-.3&&e>.12&&e<a-.18))discard;diffuseColor.a*=e>a-.12?1.:.45;'); };
  }
  dispose() { this.atlas.normal.dispose(); for (const m of [this.slag, this.pool, this.terrain, this.leaf, this.fringe, this.foam, this.rim, this.stone, ...this.cloth, ...this.houses.flatMap(h => [h.wall, h.roof])]) { (m as THREE.MeshLambertMaterial).map?.dispose(); (m as THREE.MeshLambertMaterial).emissiveMap?.dispose(); m.dispose(); } }
}

type Attr = Record<string, [data: number[], size: number]>;
function geometry(pos: number[], idx: number[] | null, at: Attr = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const k in at) g.setAttribute(k, new THREE.Float32BufferAttribute(at[k][0], at[k][1]));
  if (idx) g.setIndex(idx); if (!at.normal) g.computeVertexNormals(); return g;
}
const QUAD = [0, 3, 1, 1, 3, 2];

export function buildChunk(w: World, cx: number, cz: number, kit: Kit): ChunkMesh {
  const data = w.chunk(cx, cz), group = new THREE.Group(), geo: THREE.BufferGeometry[] = [], lights: Light[] = [], smoke: THREE.Vector3[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { geo.push(g); const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); };
  const ground = terrain(w, data); add(ground.top, kit.terrain, true); if (ground.fringe) add(ground.fringe, kit.fringe, false); if (ground.foam) add(ground.foam, kit.foam, false); if (ground.rim) add(ground.rim, kit.rim, false); if (ground.slag) add(ground.slag, kit.slag, false);
  const flat: Prop[] = [];
  for (const p of data.props) {
    if (MOVES.has(p.kind)) continue;
    const y = w.height(p.x, p.y);
    if (p.kind === 'house') { house(add, kit, p, y); smoke.push(new THREE.Vector3(p.x + CHIMNEY.x, y + CHIMNEY.y + 0.5, p.y + CHIMNEY.z)); } else if (p.kind === 'tent') tent(add, kit, p, y); else if (p.kind === 'tower') tower(add, kit, p, y); else flat.push(p);
    if (p.kind === 'forge' || p.kind === 'greatring') lights.push({ x: p.x, y: y + 1.6, z: p.y + 0.8, kind: p.kind === 'forge' ? 'fire' : 'waystone' });
    if (p.kind === 'fire' || p.kind === 'lantern' || p.kind === 'waystone') lights.push({ x: p.x, y: y + (p.kind === 'fire' ? 1 : 2.4), z: p.y, kind: p.kind }); if (p.kind === 'spring') lights.push({ x: p.x, y: y + 1.2, z: p.y, kind: 'waystone' });
  }
  if (under(cx * CHUNK)) for (let j = 2; j < CHUNK; j += 5) for (let i = 2; i < CHUNK; i += 5) if (data.tiles[j * CHUNK + i].floor === 'slag') lights.push({ x: cx * CHUNK + i, y: 1.3, z: cz * CHUNK + j, kind: 'slag' });
  const taken = new Set(data.props.map(p => Math.floor(p.x) + ',' + Math.floor(p.y))), dress: Dress[] = [];
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) { const t = data.tiles[j * CHUNK + i], x = cx * CHUNK + i, z = cz * CHUNK + j; if (!t.level || t.path || t.floor || taken.has(x + ',' + z) || hash(21, x, z) > 0.05 * (0.4 + noise(22, x / 9, z / 9, 1) * 1.6)) continue; const px = x + 0.25 + hash(23, x, z) * 0.5, py = z + 0.3 + hash(24, x, z) * 0.5; if (w.clear(px, py, 0.9)) dress.push({ x: px, y: py, detail: Math.floor(hash(25, x, z) * 3) }); }
  if (flat.length || dress.length) add(billboards(w, [...flat, ...dress], kit), kit.leaf, true);
  return { group, data, geo, lights, smoke };
}

function terrain(w: World, d: ChunkData) {
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], idx: number[] = [], fp: number[] = [], fi: number[] = [], fs: number[] = [], ep: number[] = [], eu: number[] = [], ec: number[] = [], en: number[] = [], ei: number[] = [], sp: number[] = [], su: number[] = [], si: number[] = [], rp: number[] = [], ri: number[] = [], X0 = d.cx * CHUNK, Z0 = d.cy * CHUNK, R = art.ROWS;
  const quad = (p: number[][], n: number[], tx: number, ty: number, vh: number, shade: number[]) => {
    const b = pos.length / 3, e = 0.02;
    p.forEach((q, i) => { pos.push(...q); normal.push(...n); uv.push((tx + (i === 1 || i === 2 ? 1 - e : e)) / 8, 1 - (ty + (i < 2 ? e : vh - e)) / R.count); color.push(shade[i], shade[i], shade[i]); });
    idx.push(...QUAD.map(k => b + k));
  };
  // Where two kinds of ground meet at the same height, the wilder one creeps over the edge.
  const rank = (t: { path: boolean; bridge: boolean; biome: string; level: number }) => t.path ? 0 : 1 + art.BIOMES.indexOf(t.biome as 'meadow');
  const fringe = (t: ChunkData['tiles'][0], x: number, z: number, y: number, tones: number[]) => {
    const mine = rank(t), s = art.FRINGE.size, near = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([i, j]) => { const n = tileOf(x + i, z + j); return n.level === t.level && !n.bridge ? rank(n) : 0; }), shade = tones[0];
    const lay = (c: number[], row: number, col: number, wide: number, deep: number) => { const b = ep.length / 3, u = col / art.FRINGE.cols, v = 1 - row / 4; for (let m = 0; m < 4; m++) { ep.push(c[m * 2], y + 0.006, c[m * 2 + 1]); en.push(0, 1, 0); ec.push(shade, shade, shade); } eu.push(u + 0.001, v - 0.002, u + wide / art.FRINGE.cols - 0.001, v - 0.002, u + wide / art.FRINGE.cols - 0.001, v - deep / 4, u + 0.001, v - deep / 4); ei.push(...QUAD.map(m => b + m)); };
    near.forEach((r, k) => { if (r <= mine) return; const v = Math.floor(hash(33, x, z, k) * 4); lay([[x, z, x + 1, z, x + 1, z + s, x, z + s], [x + 1, z, x + 1, z + 1, x + 1 - s, z + 1, x + 1 - s, z], [x + 1, z + 1, x, z + 1, x, z + 1 - s, x + 1, z + 1 - s], [x, z + 1, x, z, x + s, z, x + s, z + 1]][k], r - 1, v, 1, 0.99); });
    [[-1, -1, 0, 3], [1, -1, 1, 0], [1, 1, 2, 1], [-1, 1, 3, 2]].forEach(([i, j, a, b], k) => { const n = tileOf(x + i, z + j), r = n.level === t.level && !n.bridge ? rank(n) : 0; if (r <= mine || near[a] >= r || near[b] >= r) return; lay([[x, z, x + s, z, x + s, z + s, x, z + s], [x + 1, z, x + 1, z + s, x + 1 - s, z + s, x + 1 - s, z], [x + 1, z + 1, x + 1 - s, z + 1, x + 1 - s, z + 1 - s, x + 1, z + 1 - s], [x, z + 1, x, z + 1 - s, x + s, z + 1 - s, x + s, z + 1]][k], r - 1, 4, 10 / 24, 0.99); });
  };
  const tileOf = (x: number, z: number) => { const i = x - X0, j = z - Z0; return i >= 0 && j >= 0 && i < CHUNK && j < CHUNK ? d.tiles[j * CHUNK + i] : w.tileAt(x, z); };
  // Underground, walls that would hide the room behind them are cut down to a kerb.
  const deep = under(X0), high = (t: ChunkData['tiles'][0], x: number, z: number) => t.floor === 'wall' && [1, 2, 3].some(k => tileOf(x, z - k).floor !== 'wall') ? KERB : t.level, L = (x: number, z: number) => deep ? high(tileOf(x, z), x, z) : tileOf(x, z).level;
  // Broad, smooth light and dark patches stop large meadows from looking stamped.
  const tone = (x: number, z: number) => 0.86 + noise(31, x / 7, z / 7, 1) * 0.16 + noise(31, x / 23, z / 23, 2) * 0.12;
  for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
    const t = d.tiles[j * CHUNK + i], x = X0 + i, z = Z0 + j, l = deep ? high(t, x, z) : t.level, y = l * STEP, biome = art.BIOMES.indexOf(t.biome), v = Math.floor(hash(3, x, z) * 4);
    const under = t.floor === 'floor' ? [v, R.works] : t.floor ? [{ grate: 0, pool: 2, slag: 2, well: 2, dais: 4, wall: 6 }[t.floor] + (v & 1), R.floor] : null;
    if (t.floor === 'slag') { const b = sp.length / 3; sp.push(x, WATER + 0.03, z, x + 1, WATER + 0.03, z, x + 1, WATER + 0.03, z + 1, x, WATER + 0.03, z + 1); su.push(x / 4, -z / 4, (x + 1) / 4, -z / 4, (x + 1) / 4, -(z + 1) / 4, x / 4, -(z + 1) / 4); si.push(...QUAD.map(k => b + k)); }
    const row = l === 0 ? R.bed : t.bridge ? R.bridge : t.path ? R.path : biome, N = [L(x, z - 1), L(x + 1, z), L(x, z + 1), L(x - 1, z)], D = [L(x - 1, z - 1), L(x + 1, z - 1), L(x + 1, z + 1), L(x - 1, z + 1)];
    const ao = (a: number, b: number, c: number) => 1 - 0.13 * (+(a > l) + +(b > l) + +(c > l)), tones = [tone(x, z), tone(x + 1, z), tone(x + 1, z + 1), tone(x, z + 1)];
    quad([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], [0, 1, 0], under ? under[0] : v, under ? under[1] : row, 1, [ao(N[0], N[3], D[0]), ao(N[0], N[1], D[1]), ao(N[2], N[1], D[2]), ao(N[2], N[3], D[3])].map((a, m) => a * tones[m]));
    if (l && !t.bridge && !deep) fringe(t, x, z, y, tones);
    const sides = [[[x + 1, z], [x, z], [0, 0, -1]], [[x + 1, z + 1], [x + 1, z], [1, 0, 0]], [[x, z + 1], [x + 1, z + 1], [0, 0, 1]], [[x, z], [x, z + 1], [-1, 0, 0]]];
    sides.forEach(([a, b, n], k) => {
      if (N[k] < l) { const lo = N[k] * STEP; for (let top = y; top > lo; top--) { const bot = Math.max(lo, top - 1); quad([[a[0], top, a[1]], [b[0], top, b[1]], [b[0], bot, b[1]], [a[0], bot, a[1]]], n, 4 + v, deep ? R.works : t.bridge ? R.bridge : biome, top - bot, [1, 1, 0.72, 0.72]); } }
      // A strip along one side of a tile: foam where water meets land, a dark rim where an edge is too tall to walk.
      const strip = (p: number[], ix: number[], s: number, h: number) => { const q = p.length / 3, c = [[x, z, x + 1, z, x + 1, z + s, x, z + s], [x + 1 - s, z, x + 1, z, x + 1, z + 1, x + 1 - s, z + 1], [x, z + 1 - s, x + 1, z + 1 - s, x + 1, z + 1, x, z + 1], [x, z, x + s, z, x + s, z + 1, x, z + 1]][k]; for (let m = 0; m < 4; m++) p.push(c[m * 2], h, c[m * 2 + 1]); ix.push(...QUAD.map(m => q + m)); };
      if (l === 0 && N[k] > 0 && t.floor !== 'slag') { strip(fp, fi, 0.6, WATER + 0.012); fs.push(...[[0, 0, 0, 0, 0, 1, 0, 1], [0, 1, 0, 0, 0, 0, 0, 1], [0, 1, 0, 1, 0, 0, 0, 0], [0, 0, 0, 1, 0, 1, 0, 0]][k]); }
      if (l - N[k] > 1 && N[k] > 0) strip(rp, ri, 0.14, y + 0.015);
    });
  }
  return { slag: si.length ? geometry(sp, si, { uv: [su, 2] }) : null, top: geometry(pos, idx, { normal: [normal, 3], uv: [uv, 2], color: [color, 3] }), fringe: ei.length ? geometry(ep, ei, { normal: [en, 3], uv: [eu, 2], color: [ec, 3] }) : null, foam: fi.length ? geometry(fp, fi, { shore: [fs, 2] }) : null, rim: ri.length ? geometry(rp, ri) : null };
}

/** A small region detail that exists only on screen. */
interface Dress { x: number; y: number; detail: number }
/** Things that change underground. works-view.ts draws them. */
const MOVES = new Set<Prop['kind']>(['gate', 'lever', 'coffer', 'brazier']);
const KERB = 2.7;
const SWAY: Partial<Record<Prop['kind'], number>> = { tree: 0.07, bush: 0.05, flower: 0.06, grass: 0.06 };
/** Which drawing in the atlas shows a prop. */
export function pictureOf(p: Prop, biome: string): string {
  switch (p.kind) { case 'tree': return `tree-${biome}-${p.v % 3}`; case 'rock': return (biome === 'frost' ? 'ice-' : 'rock-') + p.v; case 'bush': case 'flower': case 'grass': return `${p.kind}-${biome}-${p.v & 1}`; case 'gate': return p.v ? 'crack' : 'gate-' + Math.round(p.hx! * 2); case 'lever': case 'coffer': case 'brazier': return p.kind + '-0'; case 'pillar': if (under(p.x)) return 'column-' + p.v; return 'pillar-' + p.v; case 'stall': return p.kind + '-' + p.v; default: return p.kind; }
}
/** One upright picture standing at the origin, for things that move or change. */
export function card(kit: Kit, name: string) { const [bx, by, bw, bh, frames] = kit.atlas.box[name], { w: W, h: H } = kit.atlas, hw = bw / 2 / PX, h = bh / PX * TALL, foot = 4 / PX * TALL, u0 = bx / W, u1 = (bx + bw) / W, v0 = 1 - by / H, v1 = 1 - (by + bh) / H; return geometry([-hw, h - foot, 0, hw, h - foot, 0, hw, -foot, 0, -hw, -foot, 0], QUAD, { normal: [[0, 0.78, 0.62, 0, 0.78, 0.62, 0, 0.78, 0.62, 0, 0.78, 0.62], 3], uv: [[u0, v0, u1, v0, u1, v1, u0, v1], 2], color: [Array(12).fill(1), 3], sway: [[-1, -1, -1, -1], 1], flick: [Array(4).fill(frames > 1 ? bw / W : 0), 1] }); }
function billboards(w: World, props: (Prop | Dress)[], kit: Kit) {
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], sway: number[] = [], flick: number[] = [], idx: number[] = [], { box, w: W, h: H } = kit.atlas;
  for (const p of props) {
    const t = w.tileAt(p.x, p.y), kind = 'kind' in p ? p.kind : null, tree = kind === 'tree', y = t.level * STEP - (tree ? 0.1 : 0.04);
    const [bx, by, bw, bh, frames] = box['kind' in p ? pictureOf(p, t.biome) : `detail-${t.biome}-${p.detail}`], s = tree ? 0.8 + hash(2, p.x * 9, p.y * 9) * 0.28 : 1, hw = bw / 2 / PX * s, h = bh / PX * s * TALL, b = pos.length / 3, foot = (tree ? 5 : 4) / PX * s * TALL;
    const f = kind !== 'pillar' && kind !== 'fire' && kind !== 'stall' && kind !== 'board' && hash(8, p.x * 5, p.y * 5) > 0.5 && kind !== 'waystone' && !under(p.x) && kind !== 'hatch', u0 = (f ? bx + bw : bx) / W, u1 = (f ? bx : bx + bw) / W;   // half of the plants are mirrored
    pos.push(p.x - hw, y + h - foot, p.y, p.x + hw, y + h - foot, p.y, p.x + hw, y - foot, p.y, p.x - hw, y - foot, p.y);
    uv.push(u0, 1 - by / H, u1, 1 - by / H, u1, 1 - (by + bh) / H, u0, 1 - (by + bh) / H);
    const bright = 0.92 + hash(4, p.x * 7, p.y * 7) * 0.14, bend = kind ? SWAY[kind] : 0;
    for (let k = 0; k < 4; k++) { normal.push(0, 0.78, 0.62); color.push(bright, bright, bright); sway.push(bend === undefined ? -1 : k < 2 ? bend : 0); flick.push(frames > 1 ? bw / W : 0); }
    idx.push(...QUAD.map(k => b + k));
  }
  return geometry(pos, idx, { normal: [normal, 3], uv: [uv, 2], color: [color, 3], sway: [sway, 1], flick: [flick, 1] });
}

type Add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => void;
/** Two sloped faces meeting at a ridge along x. */
const gable = (x: number, y: number, z: number, w: number, d: number, h: number) => geometry([-w, 0, d, w, 0, d, w, h, 0, -w, h, 0, w, 0, -d, -w, 0, -d, w, h, 0, -w, h, 0], [0, 1, 2, 0, 2, 3, 4, 5, 7, 4, 7, 6], { uv: [[0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1], 2] }).translate(x, y, z);
const CHIMNEY = { x: 1.25, y: 4.35, z: -0.55 };
function house(add: Add, kit: Kit, p: Prop, y: number) {
  const H = 2.5, W = p.hx!, D = p.hy!, m = kit.houses[p.v], t = 1.4; add(new THREE.BoxGeometry(W * 2, H, D * 2).translate(p.x, y + H / 2, p.y), m.wall, true);
  add(gable(p.x, y + H - 0.12, p.y, W + 0.35, D + 0.45, 1.7), m.roof, true);
  add(geometry([W, 0, D, W, 0, -D, W, t, 0, -W, 0, -D, -W, 0, D, -W, t, 0], null, { uv: [[0.06, 0.9, 0.3, 0.9, 0.2, 0.7, 0.06, 0.9, 0.3, 0.9, 0.2, 0.7], 2] }).translate(p.x, y + H, p.y), m.wall, true);
  add(new THREE.BoxGeometry(0.62, 1.7, 0.62).translate(p.x + CHIMNEY.x, y + CHIMNEY.y - 0.6, p.y + CHIMNEY.z), kit.stone, true); add(new THREE.BoxGeometry(0.8, 0.2, 0.8).translate(p.x + CHIMNEY.x, y + CHIMNEY.y + 0.3, p.y + CHIMNEY.z), kit.stone, true);
  const step = new THREE.BoxGeometry(1.3, 0.16, 0.5); add(step.translate(p.x, y + 0.08, p.y + D + 0.22), kit.stone, false);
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
