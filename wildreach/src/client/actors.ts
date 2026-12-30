// Characters and creatures: upright sprites with a contact shadow, plus a tinted silhouette
// wherever terrain or a building hides them.
import * as THREE from 'three';
import type { World } from '../sim/world.ts';
import * as art from './art.ts'; import { TALL } from './chunk-mesh.ts';
export interface Pose { frame: number; row: number; flip: boolean; flash: number; lift: number; /** Ground-follow rate; lower is floatier. */ settle: number }
interface Actor { body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>; ghost: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; shade: THREE.Mesh; tex: THREE.Texture; y: number; x: number; z: number; seen: boolean }
const GHOST = ['#5cc0c4', '#ee7f83', '#98cc62', '#ab90dd'];

export class Actors {
  private live = new Map<string, Actor>(); private scene: THREE.Scene; private world: World;
  private plane = new THREE.PlaneGeometry(2, 2 * TALL).translate(0, TALL * 0.88, 0) as THREE.PlaneGeometry; private disc = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
  private heroes = art.PALETTES.map(art.heroSheet); private sprout = art.sproutSheet(); private shadeMat: THREE.MeshBasicMaterial;
  constructor(scene: THREE.Scene, world: World) {
    this.scene = scene; this.world = world; const n = this.plane.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.75, 0.66);
    const [c, g] = art.canvas(16, 16); g.fillStyle = 'rgba(20,12,40,.42)'; g.beginPath(); g.ellipse(8, 8, 6, 4, 0, 0, 7); g.fill(); this.shadeMat = new THREE.MeshBasicMaterial({ map: art.texture(c), transparent: true, depthWrite: false });
  }
  /** Places an actor for this frame and returns the ground height under it. */
  draw(key: string, kind: number | 'sprout', x: number, z: number, p: Pose, dt: number): number {
    const ground = this.world.height(x, z), cols = kind === 'sprout' ? 8 : art.POSES, rows = kind === 'sprout' ? 1 : 3; let a = this.live.get(key);
    if (!a) {
      const tex = (kind === 'sprout' ? this.sprout : this.heroes[kind % 4]).clone(); tex.needsUpdate = true;
      const body = new THREE.Mesh(this.plane, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0, emissiveMap: tex })); body.castShadow = true;
      const ghost = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, color: kind === 'sprout' ? '#ff6a78' : GHOST[kind % 4], transparent: true, opacity: 0.55, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false })); ghost.renderOrder = 5;
      a = { body, ghost, shade: new THREE.Mesh(this.disc, this.shadeMat), tex, x, z, y: ground, seen: true }; this.scene.add(a.body, a.ghost, a.shade); this.live.set(key, a);
    }
    if (Math.hypot(x - a.x, z - a.z) > 4) a.y = ground; else a.y += (ground - a.y) * Math.min(1, dt * p.settle);
    a.seen = true; a.x = x; a.z = z; a.body.position.set(x, a.y + p.lift, z); a.ghost.position.copy(a.body.position); a.shade.position.set(x, ground + 0.03, z + 0.08);
    a.tex.repeat.set((p.flip ? -1 : 1) / cols, 1 / rows); a.tex.offset.set((p.frame + (p.flip ? 1 : 0)) / cols, 1 - (p.row + 1) / rows); a.body.material.emissiveIntensity = p.flash; return a.y;
  }
  private remove(k: string, a: Actor) { this.scene.remove(a.body, a.ghost, a.shade); a.tex.dispose(); a.body.material.dispose(); a.ghost.material.dispose(); this.live.delete(k); }
  /** Drops actors that were not drawn since the last sweep. */
  sweep() { for (const [k, a] of this.live) if (a.seen) a.seen = false; else this.remove(k, a); }
  dispose() { for (const [k, a] of this.live) this.remove(k, a); this.plane.dispose(); this.disc.dispose(); this.shadeMat.map!.dispose(); this.shadeMat.dispose(); for (const t of [...this.heroes, this.sprout]) t.dispose(); }
}
