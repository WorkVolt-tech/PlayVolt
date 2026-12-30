// Projectiles, spell bursts and lasting magic. Everything here is decoration for results the rules already decided.
import * as THREE from 'three'; import type { World } from '../sim/world.ts'; import { BOLTS, type BlastLook, type BoltKind } from '../sim/sim.ts'; import type { Effects } from './effects.ts';
interface Bit { mesh: THREE.Mesh; t: number; life: number; step: (k: number, m: THREE.Mesh) => void; own?: THREE.Material }
interface BoltView { mesh: THREE.Mesh; shade: THREE.Mesh; seen: boolean; puff: number }
const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
const GEO = { ring: flat(new THREE.RingGeometry(0.86, 1, 28)), disc: flat(new THREE.CircleGeometry(1, 28)), cone: new THREE.ConeGeometry(0.16, 1, 5).translate(0, 0.5, 0), arrow: new THREE.BoxGeometry(0.95, 0.07, 0.07), wave: flat(new THREE.RingGeometry(0.62, 1.05, 14, 1, -1.05, 2.1)), shard: new THREE.OctahedronGeometry(0.2).scale(2.3, 0.8, 0.8), orb: new THREE.IcosahedronGeometry(0.24, 1), rod: new THREE.BoxGeometry(0.08, 2.4, 0.08), bubble: new THREE.IcosahedronGeometry(1, 2), petal: new THREE.OctahedronGeometry(0.17).scale(1, 0.5, 1) };
const LOOK: Record<BoltKind, [keyof typeof GEO, string, number, string]> = { arrow: ['arrow', '#ffe9b8', 1.3, '#fff0d0'], wave: ['wave', '#9ce4ff', 1.7, '#bff0ff'], cinder: ['orb', '#ff8a34', 2, '#ff9a4c'], shard: ['shard', '#a8e6ff', 1.6, '#c8f0ff'], wisp: ['orb', '#b48cff', 1.7, '#c39bff'] };
export const TINTS = ['#8fd66a', '#ff9a4c', '#8fdcff', '#c39bff'];
export class MagicView {
  private scene: THREE.Scene; private world: World; private fx: Effects; private bits: Bit[] = []; private bolts = new Map<number, BoltView>(); private bubbles = new Map<string, { mesh: THREE.Mesh; seen: boolean }>(); private mats = new Map<string, THREE.MeshBasicMaterial>(); private solid = new Map<string, THREE.MeshLambertMaterial>(); private shadeMat = new THREE.MeshBasicMaterial({ color: '#140c28', transparent: true, opacity: 0.3, depthWrite: false });
  constructor(scene: THREE.Scene, world: World, fx: Effects) { this.scene = scene; this.world = world; this.fx = fx; }
  private light(color: string, power = 1.5) { const k = color + power; let m = this.mats.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color, fog: false }); m.color.multiplyScalar(power); this.mats.set(k, m); } return m; }
  private matter(color: string) { let m = this.solid.get(color); if (!m) this.solid.set(color, m = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25, flatShading: true })); return m; }
  private add(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, life: number, step: Bit['step'], own = false) { const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.frustumCulled = false; step(0, mesh); this.scene.add(mesh); this.bits.push({ mesh, t: 0, life, step, ...(own ? { own: mat } : {}) }); if (this.bits.length > 90) this.bits[0].t = 99; }
  private fade(color: string, opacity: number) { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.color.multiplyScalar(1.3); return m; }
  /** A ring racing outwards over the ground. inward: drawn together instead. */
  ring(x: number, z: number, r: number, color: string, life = 0.35, inward = false) { const m = this.fade(color, 0.9), y = this.world.height(x, z) + 0.1; this.add(GEO.ring, m, x, y, z, life, (k, o) => { const e = 1 - (1 - k) ** 2, s = Math.max(0.05, r * (inward ? 1 - e : e)); o.scale.set(s, 1, s); m.opacity = (inward ? k : 1 - k) * 0.95; }, true); }
  private glowDisc(x: number, z: number, r: number, color: string, life: number, strength = 0.35) { const m = this.fade(color, 0), y = this.world.height(x, z) + 0.08; this.add(GEO.disc, m, x, y, z, life, (k, o) => { o.scale.set(r, 1, r); m.opacity = Math.min(1, k * 8, (1 - k) * 4) * strength; }, true); }
  /** Thorns or crystals bursting out of the ground. */
  spikes(x: number, z: number, r: number, color: string, n: number, life = 0.7, tall = 1) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), d = r * (0.2 + Math.random() * 0.7), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = tall * (0.7 + Math.random() * 0.6), lean = 0.35 + Math.random() * 0.3; this.add(GEO.cone, this.matter(color), px, this.world.height(px, pz) - 0.05, pz, life, (k, o) => { o.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean); const s = Math.min(1, k * 7) * Math.min(1, (1 - k) * 4); o.scale.set(0.6 + h * 0.5, Math.max(0.01, h * s), 0.6 + h * 0.5); }); } }
  private fall(x: number, z: number, color: string, delay = 0, tall = 1) { const y = this.world.height(x, z); this.add(GEO.rod, this.light(color, 1.8), x, y, z, 0.24 + delay, (k, o) => { const t = Math.max(0, (k * (0.24 + delay) - delay) / 0.24); o.visible = t > 0; o.scale.y = tall; o.position.y = y + 0.9 * tall + (1 - Math.min(1, t * 1.8)) * 7; o.rotation.z = 0.12; }); }
  blast(look: BlastLook, x: number, z: number, r: number) {
    const { fx } = this;
    switch (look) {
      case 'slam': this.ring(x, z, r, '#ffe0a0'); this.ring(x, z, r * 0.6, '#ffffff', 0.22); fx.dust(x, z, '#e8d4b0', 22, 4.5, 0.36); this.spikes(x, z, r * 0.8, '#8a7a70', 9, 0.45, 0.55); break;
      case 'shock': this.ring(x, z, r, '#ffd080', 0.4); fx.dust(x, z, '#e8d4b0', 14, 5.5, 0.3); break;
      case 'fire': this.ring(x, z, r, '#ff9040', 0.28); fx.burst(x, z, '#ffb050', 16, 5); fx.burst(x, z, '#ff6030', 10, 3); fx.dust(x, z, '#584048', 6, 1.5, 0.34); this.glowDisc(x, z, r, '#ff7a30', 0.35, 0.6); break;
      case 'flame': this.ring(x, z, r, '#ff8030', 0.34); this.ring(x, z, r * 0.8, '#ffd070', 0.26); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; fx.burst(x + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6, k & 1 ? '#ffc050' : '#ff6a30', 4, 3, 0.3); } this.glowDisc(x, z, r, '#ff7030', 0.4, 0.6); break;
      case 'briar': this.spikes(x, z, 0.75, '#4f8a4a', 5, 1.1, 1); this.spikes(x, z, 0.6, '#d8607c', 1, 1.1, 0.7); fx.dust(x, z, '#b8d890', 4, 1.5, 0.2); break;
      case 'ice': if (r > 1) this.ring(x, z, r, '#a8e8ff', 0.3); this.spikes(x, z, r * 0.8, '#a8dcf8', r > 1 ? 12 : 2, r > 1 ? 0.8 : 0.35, r > 1 ? 1 : 0.5); fx.burst(x, z, '#d8f6ff', r > 1 ? 16 : 5, 3); break;
      case 'dark': this.ring(x, z, r, '#a070ff', r > 3 ? 0.55 : 0.25, r > 3); this.glowDisc(x, z, r * 0.7, '#7a48d8', r > 3 ? 0.65 : 0.3, 0.5); fx.burst(x, z, '#c8a0ff', r > 3 ? 4 : 18, r > 3 ? 1 : 5); break;
      case 'star': this.fall(x, z, '#ffe9a0', 0, 1.2); this.ring(x, z, r, '#ffe9a0', 0.3); fx.spark(x, z, '#fff0b8', 6); break;
      case 'cut': { const y = this.world.height(x, z), a = Math.random() * 6.283; fx.slash(x, y, z, a, r, 3.2, '#a8e4ff', false); fx.slash(x, y + 0.2, z, a + 2, r, 3.2, '#d8b8ff', true); break; }
      case 'arrows': for (let k = 0; k < 7; k++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; this.fall(x + Math.cos(a) * d, z + Math.sin(a) * d, '#fff0c8', k * 0.025, 0.55); } this.glowDisc(x, z, r, '#ffe0a0', 0.25, 0.22); fx.dust(x, z, '#e8d8b8', 5, 3, 0.2); break;
    }
  }
  /** Bloom: a lasting circle of flowers. */
  field(x: number, z: number, r: number, life: number) { this.glowDisc(x, z, r, '#9fe070', life, 0.3); this.ring(x, z, r, '#c8ff90', 0.5); for (let i = 0; i < 22; i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / 22), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; this.add(GEO.petal, this.matter(['#ff9ab4', '#fff0b0', '#ffffff'][i % 3]), px, this.world.height(px, pz) + 0.12, pz, life, (k, o) => { const t = Math.max(0, Math.min(1, (k * life - i * 0.02) * 6)) * Math.min(1, (1 - k) * 6); o.scale.setScalar(Math.max(0.01, t)); o.rotation.y = a + k * 2; }); } }
  /** A falling line of light over someone: levels, blessings. */
  beam(x: number, z: number, color: string) { const m = this.fade(color, 0.7), y = this.world.height(x, z); this.add(GEO.rod, m, x, y + 2.4, z, 0.8, (k, o) => { o.scale.set(7 * (1 - k) + 0.2, 2, 7 * (1 - k) + 0.2); m.opacity = (1 - k) * 0.7; }, true); this.ring(x, z, 1.8, color, 0.6); this.fx.burst(x, z, color, 18, 4); }
  bolt(id: number, kind: number, x: number, z: number, vx: number, vz: number, now: number, dt: number) {
    const name = BOLTS[kind], [geo, color, power, trail] = LOOK[name]; let b = this.bolts.get(id); if (!b) { b = { mesh: new THREE.Mesh(GEO[geo], name === 'wave' ? this.fade(color, 0.85) : this.light(color, power)), shade: new THREE.Mesh(GEO.disc, this.shadeMat), seen: true, puff: 0 }; b.shade.scale.setScalar(0.22); this.scene.add(b.mesh, b.shade); this.bolts.set(id, b); }
    const y = this.world.height(x, z); b.seen = true; b.mesh.position.set(x, y + (name === 'wave' ? 0.6 : 0.85) + (name === 'wisp' ? Math.sin(now * 12 + id) * 0.12 : 0), z); b.mesh.rotation.y = -Math.atan2(vz, vx); if (name === 'cinder' || name === 'wisp') b.mesh.scale.setScalar((name === 'cinder' ? 1.25 : 0.8) + Math.sin(now * 30 + id) * 0.12); b.shade.position.set(x, y + 0.05, z);
    b.puff += dt * (name === 'arrow' ? 20 : 45); while (b.puff > 1) { b.puff--; this.fx.ember(x, y + 0.8, z, trail, name === 'arrow' ? 0.05 : 0.11); }
  }
  /** Winter Ward: a shell of ice around someone. */
  ward(key: string, x: number, y: number, z: number, now: number) { let b = this.bubbles.get(key); if (!b) { b = { mesh: new THREE.Mesh(GEO.bubble, new THREE.MeshBasicMaterial({ color: '#9cdcff', transparent: true, opacity: 0.2, depthWrite: false, wireframe: false, blending: THREE.AdditiveBlending })), seen: true }; b.mesh.renderOrder = 6; this.scene.add(b.mesh); this.bubbles.set(key, b); } b.seen = true; b.mesh.position.set(x, y + 0.8, z); b.mesh.scale.set(0.95, 1.1, 0.95); (b.mesh.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.sin(now * 5) * 0.05; }
  update(dt: number) {
    this.bits = this.bits.filter(b => { b.t += dt; if (b.t < b.life) { b.step(b.t / b.life, b.mesh); return true; } this.scene.remove(b.mesh); b.own?.dispose(); return false; });
    for (const [k, b] of this.bolts) if (b.seen) b.seen = false; else { this.scene.remove(b.mesh, b.shade); if (b.mesh.geometry === GEO.wave) (b.mesh.material as THREE.Material).dispose(); this.bolts.delete(k); }
    for (const [k, b] of this.bubbles) if (b.seen) b.seen = false; else { this.scene.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); this.bubbles.delete(k); }
  }
  dispose() { for (const b of this.bits) b.t = 99; this.update(0); this.update(0); for (const m of [...this.mats.values(), ...this.solid.values(), this.shadeMat]) m.dispose(); }
}
