// Characters and creatures: upright lit sprites with a contact shadow, plus a tinted silhouette
// wherever terrain or a building hides them.
import * as THREE from 'three';
import type { Biome } from '../sim/atlas.ts'; import type { World } from '../sim/world.ts';
import { canvas, texture } from './art/textures.ts'; import { BEAST, BEAST_ANIM, beastCell, ELDER, HUGE, type BeastAnim, type Coat } from './art/creatures.ts'; import { MOTHER, MOTHER_ANIM, motherCell, type MotherAnim } from './art/quenchmother.ts'; import { MOUNT, MOUNT_ANIM, mountCell, type MountAnim } from './art/mounts.ts'; import { Herd, Reel, fineness } from './art/figure/reel.ts'; import { creatureOf } from './art/figure/worker.ts'; import { CELL as FIG, SOLE } from './art/figure/cell.ts'; import type { Anim } from './art/hero.ts'; import { GLOWS, glow, PITCH, PX, TALL } from './chunk-mesh.ts';
export type Kind = { /** From lookOf in progress.ts. */ look: string; /** Colour of the seat, for the outline behind walls. */ seat?: number; /** From armOf: weapon and rarity. */ weapon: number } | { beast: Biome; coat: Coat; /** Whose companion it is. */ seat?: number } | { /** Index in MOUNTS. */ mount: number; coat: number; /** Wears a saddle. */ tack: boolean; seat?: number } | { /** The Quenchmother: 1 glowing, 0 cracked by water. */ mother: 0 | 1; seat?: number } | { /** Index in FOLK. */ folk: number; seat?: number };
export interface Pose { /** Creatures: a place in their sheet. */ cell?: number; /** People: what they do, how many frames into it, and the direction they face. */ fig?: { a: Anim | 'work'; t: number; dir: number }; flip: boolean; /** 0 to 1, towards white. */ flash: number; lift: number; /** Colour cast, such as blue for frozen. */ tint?: string; /** Ground-follow rate; lower is floatier. */ settle: number; /** Not really there: an image someone left behind. */ thin?: boolean; /** Part of a rider and animal: drawn this much nearer to the camera, so the two overlap the right way round. */ near?: number }
interface Actor { body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>; ghost: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; shade: THREE.Mesh; maps: THREE.Texture[]; sheet: Herd | Reel; y: number; x: number; z: number; seen: boolean }
const GHOST = ['#5cc0c4', '#ee7f83', '#98cc62', '#ab90dd'];
/** Lists every cell of a sheet as [animation, frame, direction]. */
const cells = <A extends string>(anims: Record<A, number>, dirs: number, at: (a: A, k: number, d: number) => number) => { const out: [A, number, number][] = []; for (let d = 0; d < dirs; d++) for (const a of Object.keys(anims) as A[]) for (let k = 0; k < anims[a]; k++) out[at(a, k, d)] = [a, k, d]; return out; };
const BEAST_CELLS = cells<BeastAnim>(BEAST_ANIM, BEAST.dirs, beastCell), MOUNT_CELLS = cells<MountAnim>(MOUNT_ANIM, MOUNT.dirs, mountCell), MOTHER_CELLS = cells<MotherAnim>(MOTHER_ANIM, MOTHER.dirs, motherCell);
/** Towards the camera. */
const EYE = [Math.sin(PITCH), Math.cos(PITCH)];
const quad = (cell: number, foot: number) => { const s = cell / PX, g = new THREE.PlaneGeometry(s, s * TALL).translate(0, (foot / cell - 0.5) * s * TALL, 0), n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.62, 0.78); return g as THREE.PlaneGeometry; };

export class Actors {
  private gpu: THREE.WebGLRenderer; private live = new Map<string, Actor>(); private scene: THREE.Scene; private world: World; private sheets = new Map<string, Herd | Reel>(); private shadeMat: THREE.MeshBasicMaterial; private disc = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
  private figurePlane = quad(FIG, SOLE + 2.5); private beastPlane = quad(BEAST.cell, BEAST.foot); private mountPlane = quad(MOUNT.cell, MOUNT.foot); private motherPlane = quad(MOTHER.cell, MOTHER.foot); private elderPlane = quad(BEAST.cell * HUGE, BEAST.foot * HUGE);
  constructor(scene: THREE.Scene, world: World, renderer: THREE.WebGLRenderer) { this.gpu = renderer; this.scene = scene; this.world = world; const [c, g] = canvas(24, 24); g.fillStyle = 'rgba(20,12,40,.42)'; for (let j = -5; j <= 5; j++) { const w = Math.round(Math.sqrt(1 - (j / 5.6) ** 2) * 8); g.fillRect(12 - w, 12 + j, w * 2, 1); } this.shadeMat = new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }); }
  private sheet(kind: Kind): Herd | Reel {
    if ('look' in kind || 'folk' in kind) { const folk = 'folk' in kind, key = folk ? 'v' + kind.folk : `h${kind.look}/${kind.weapon}`; let r = this.sheets.get(key); if (!r) { r = folk ? new Reel(kind.folk) : new Reel(kind.look, kind.weapon); this.trim(); this.sheets.set(key, r); } return r; }
    const key = 'mother' in kind ? 'q' + kind.mother : 'mount' in kind ? `r${kind.mount}${kind.coat}${kind.tack ? 't' : ''}` : 'b' + kind.beast + kind.coat; let s = this.sheets.get(key);
    // The large ones are drawn a little coarser, as they have size enough to show their detail.
    if (!s) { const px = fineness(); s = 'mother' in kind ? new Herd(creatureOf.mother(kind.mother), MOTHER.cell, MOTHER_CELLS, 5, 2) : 'mount' in kind ? new Herd(creatureOf.mount(kind.mount, kind.coat, kind.tack), MOUNT.cell, MOUNT_CELLS, 6, px) : kind.coat === ELDER ? new Herd(creatureOf.beast(kind.beast, ELDER), BEAST.cell, BEAST_CELLS, 6, HUGE * 2) : new Herd(creatureOf.beast(kind.beast, kind.coat), BEAST.cell, BEAST_CELLS, 8, px); this.trim(); this.sheets.set(key, s); }
    return s;
  }
  /** Every look, weapon and coat has its own sheet, so forget old ones nobody is using. */
  private trim() { const used = new Set([...this.live.values()].map(a => a.sheet)); for (const [mark, most] of [['h', 6], ['r', 4], ['v', 8], ['b', 6]] as const) { const all = [...this.sheets].filter(([k]) => k[0] === mark), spare = all.filter(([, s]) => !used.has(s) && !(s instanceof Herd && s.fresh)); if (all.length > most) for (const [k, s] of spare.slice(0, all.length - most)) { s.dispose(); this.sheets.delete(k); } } }
  /** Has a creature that will be needed soon drawn standing, each way it can look. */
  soon(kind: Exclude<Kind, { look: string } | { folk: number }>) { const s = this.sheet(kind); if (s instanceof Herd) s.soon(); }
  /** Sends finished pictures on, a few each frame. They are drawn elsewhere, or here where that is not possible. */
  work(ms: number) { let most = 6; for (const s of this.sheets.values()) { s.work(ms / 2); most -= s.send(this.gpu, most); } }
  /** The graphics card forgot everything, as phones do with a game left in the background: draw everyone again. */
  forget() { for (const [k, a] of this.live) this.remove(k, a); for (const s of this.sheets.values()) s.dispose(); this.sheets.clear(); }
  /** Places an actor for this frame and returns the height it is drawn at. */
  draw(key: string, kind: Kind, x: number, z: number, p: Pose, dt: number): number {
    const ground = this.world.height(x, z), pick = (s: Herd | Reel) => s instanceof Reel ? s.show(p.fig!.a, p.fig!.t, p.fig!.dir) : s.show(p.cell ?? 0); let sheet = this.sheet(kind), shown = pick(sheet), a = this.live.get(key);
    // Until the first picture of someone new is there, whoever stood here goes on, or nobody does.
    if (shown < 0) { if (!a) return ground; sheet = a.sheet; shown = pick(sheet); }
    if (a && a.sheet !== sheet) { const [m, n] = [sheet.color.clone(), sheet.normal.clone()]; a.maps.forEach(t => t.dispose()); a.maps = [m, n]; a.sheet = sheet; a.body.material.map = a.ghost.material.map = m; a.body.material.normalMap = n; m.needsUpdate = n.needsUpdate = true; }
    if (!a) {
      const map = sheet.color.clone(), normalMap = sheet.normal.clone(); map.needsUpdate = normalMap.needsUpdate = true; const hero = 'look' in kind || 'folk' in kind, plane = hero ? this.figurePlane : 'mother' in kind ? this.motherPlane : 'mount' in kind ? this.mountPlane : kind.coat === ELDER ? this.elderPlane : this.beastPlane;
      const body = new THREE.Mesh(plane, new THREE.MeshLambertMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.55, 0.55), alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 })); body.castShadow = true; body.material.onBeforeCompile = s => { s.uniforms.glow = glow; s.fragmentShader = 'uniform float glow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', GLOWS); };
      const ghost = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, color: 'folk' in kind ? '#f0dca8' : hero || kind.seat !== undefined ? GHOST[(kind.seat ?? 0) % 4] : '#ff6a78', transparent: true, opacity: hero ? 0.55 : 0.3, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false })); ghost.renderOrder = 5;
      a = { body, ghost, shade: new THREE.Mesh(this.disc, this.shadeMat), maps: [map, normalMap], sheet, x, z, y: ground, seen: true }; this.scene.add(a.body, a.ghost, a.shade); this.live.set(key, a);
    }
    if (Math.hypot(x - a.x, z - a.z) > 4) a.y = ground; else a.y += (ground - a.y) * Math.min(1, dt * p.settle);
    a.seen = true; a.x = x; a.z = z; const n = p.near ?? 0, elder = 'mother' in kind || ('beast' in kind && kind.coat === ELDER), big = 'mount' in kind || elder, g = n || big ? n + 0.4 : 0; a.body.position.set(x, a.y + p.lift + EYE[0] * n, z + EYE[1] * n); a.ghost.position.set(x, a.y + p.lift + EYE[0] * g, z + EYE[1] * g); a.shade.visible = big || p.near === undefined; a.shade.position.set(x, ground + 0.03, z + 0.08); a.shade.scale.setScalar((elder ? 2.3 : big ? 1.7 : 1) * (1 - Math.min(0.5, p.lift * 0.4)));
    const col = shown % sheet.cols, row = Math.floor(shown / sheet.cols); for (const m of a.maps) { m.repeat.set((p.flip ? -1 : 1) / sheet.cols, 1 / sheet.rows); m.offset.set((col + (p.flip ? 1 : 0)) / sheet.cols, 1 - (row + 1) / sheet.rows); }
    a.body.material.color.set(p.tint ?? '#ffffff'); /* Everyone carries their own deeper shading, so daylight lifts them a little. */ a.body.material.color.multiplyScalar(1.28); a.body.material.emissiveIntensity = p.flash; if (p.thin && !a.body.material.transparent) { a.body.material.transparent = true; a.body.material.opacity = 0.62; a.body.castShadow = false; a.body.material.needsUpdate = true; } return a.y;
  }
  private remove(k: string, a: Actor) { this.scene.remove(a.body, a.ghost, a.shade); a.maps.forEach(m => m.dispose()); a.body.material.dispose(); a.ghost.material.dispose(); this.live.delete(k); }
  /** Drops actors that were not drawn since the last sweep. */
  sweep() { for (const [k, a] of this.live) if (a.seen) a.seen = false; else this.remove(k, a); }
  dispose() { for (const [k, a] of this.live) this.remove(k, a); this.figurePlane.dispose(); this.beastPlane.dispose(); this.mountPlane.dispose(); this.elderPlane.dispose(); this.motherPlane.dispose(); this.disc.dispose(); this.shadeMat.map!.dispose(); this.shadeMat.dispose(); for (const s of this.sheets.values()) s.dispose(); }
}
