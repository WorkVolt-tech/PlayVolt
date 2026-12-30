// Things lying on the ground: a small turning picture, a glow in the colour of its rarity, and a line of light for the good ones.
import * as THREE from 'three'; import type { World } from '../sim/world.ts'; import { itemCanvas } from './art/icons.ts'; import { RARITY } from './art/gear.ts'; import { texture } from './art/textures.ts';
interface Lying { mesh: THREE.Mesh; glow: THREE.Mesh; beam: THREE.Mesh | null; seen: boolean; born: number }
export class LootView {
  private scene: THREE.Scene; private world: World; private all = new Map<number, Lying>(); private plane = new THREE.PlaneGeometry(1.05, 1.4); private disc = new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2); private pole = new THREE.PlaneGeometry(0.16, 3.4).translate(0, 1.7, 0); private pics = new Map<number, THREE.MeshBasicMaterial>(); private lights = new Map<string, THREE.MeshBasicMaterial>();
  constructor(scene: THREE.Scene, world: World) { this.scene = scene; this.world = world; }
  private light(r: number, opacity: number) { const k = r + '.' + opacity; let m = this.lights.get(k); if (!m) this.lights.set(k, m = new THREE.MeshBasicMaterial({ color: RARITY[r], transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); return m; }
  /** cls: whoever finds it, so it looks the way they would wear it. */
  show(id: number, x: number, z: number, base: number, r: number, cls: number, now: number) {
    let o = this.all.get(id); const y = this.world.height(x, z);
    if (!o) { const key = (cls * 1000 + base) * 10 + r; let m = this.pics.get(key); if (!m) this.pics.set(key, m = new THREE.MeshBasicMaterial({ map: texture(itemCanvas(base, r, cls)), alphaTest: 0.5, fog: false }));
      o = { mesh: new THREE.Mesh(this.plane, m), glow: new THREE.Mesh(this.disc, this.light(r, 0.42)), beam: r >= 2 ? new THREE.Mesh(this.pole, this.light(r, 0.5)) : null, seen: true, born: now }; this.scene.add(o.mesh, o.glow); if (o.beam) this.scene.add(o.beam); this.all.set(id, o); o.glow.position.set(x, y + 0.06, z); o.beam?.position.set(x, y, z - 0.05); }
    const t = Math.min(1, (now - o.born) * 2.6); o.seen = true; o.mesh.position.set(x, y + 0.72 + Math.sin(t * Math.PI) * 0.9 + (t < 1 ? 0 : Math.sin(now * 2.6 + id) * 0.07), z); const s = 1 + Math.sin(now * 3 + id) * 0.08; o.glow.scale.set(s, 1, s);
  }
  sweep() { for (const [k, o] of this.all) if (o.seen) o.seen = false; else { this.scene.remove(o.mesh, o.glow); if (o.beam) this.scene.remove(o.beam); this.all.delete(k); } }
  dispose() { this.sweep(); this.sweep(); this.plane.dispose(); this.disc.dispose(); this.pole.dispose(); for (const m of this.pics.values()) { m.map!.dispose(); m.dispose(); } for (const m of this.lights.values()) m.dispose(); }
}
