// Short-lived visuals: sword arcs, particle bursts and the drifting motes of each region.
import * as THREE from 'three';
import type { Biome } from '../sim/atlas.ts'; import { hash } from '../sim/noise.ts'; import type { World } from '../sim/world.ts';
const MAX = 160, MOTES = 140; type Bit = { p: THREE.Vector3; v: THREE.Vector3; t: number; c: THREE.Color };
const TINT: Record<Biome, string> = { meadow: '#ffe9f2', amber: '#ffab4d', frost: '#ffffff', fen: '#a8f0d0' };
const cloud = (n: number, color: boolean) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); if (color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; };
export class Effects {
  private scene: THREE.Scene; private world: World; private bits: Bit[] = []; private arcs: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number }[] = [];
  private dots = new THREE.Points(cloud(MAX, true), new THREE.PointsMaterial({ size: 0.16, vertexColors: true })); private motes = new THREE.Points(cloud(MOTES, false), new THREE.PointsMaterial({ size: 0.1, transparent: true, depthWrite: false }));
  constructor(scene: THREE.Scene, world: World) { this.scene = scene; this.world = world; this.dots.frustumCulled = this.motes.frustumCulled = false; scene.add(this.dots, this.motes); }
  slash(x: number, y: number, z: number, angle: number, r: number, arc: number, color: string, reverse: boolean) {
    const n = 14, p: number[] = [], c: number[] = [], id: number[] = [];
    for (let i = 0; i <= n; i++) { const f = i / n, a = angle - arc / 2 + arc * (reverse ? 1 - f : f), w = Math.sin(f * Math.PI) * 0.3 * r; p.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a) * (r - w), 0.02, Math.sin(a) * (r - w)); c.push(f, f, f, f * 0.25, f * 0.25, f * 0.25); if (i < n) { const b = i * 2; id.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y + 0.75, z); this.scene.add(m); this.arcs.push({ m, t: 0 });
  }
  burst(x: number, z: number, color: string, n: number, speed = 4, up = 0.7) {
    const y = this.world.height(x, z) + up;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7); this.bits.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * s, 1 + Math.random() * speed * 0.8, Math.sin(a) * s), t: 0.3 + Math.random() * 0.3, c: new THREE.Color(color) }); }
    if (this.bits.length > MAX) this.bits.splice(0, this.bits.length - MAX);
  }
  update(dt: number, now: number, focus: THREE.Vector3, night: number) {
    this.arcs = this.arcs.filter(s => { s.t += dt; s.m.material.opacity = Math.max(0, 1 - s.t / 0.2); s.m.scale.setScalar(1 + s.t * 0.8); if (s.t <= 0.2) return true; this.scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); return false; });
    this.bits = this.bits.filter(b => (b.t -= dt) > 0); const pos = this.dots.geometry.getAttribute('position'), col = this.dots.geometry.getAttribute('color');
    this.bits.forEach((b, n) => { b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt); pos.setXYZ(n, b.p.x, b.p.y, b.p.z); col.setXYZ(n, b.c.r, b.c.g, b.c.b); }); this.dots.geometry.setDrawRange(0, this.bits.length); pos.needsUpdate = col.needsUpdate = true;
    const biome = this.world.tileAt(focus.x, focus.z).biome, snow = biome === 'frost', fly = night > 0.5 && !snow, mat = this.motes.material, mp = this.motes.geometry.getAttribute('position'), count = snow ? MOTES : fly ? 50 : 60;   // fireflies at night
    mat.color.set(fly ? '#f4ff9a' : TINT[biome]); if (fly) mat.color.multiplyScalar(2.2); mat.size = snow ? 0.13 : 0.1; const wrap = (q: number, c: number, r: number) => ((q - c) % r + r * 1.5) % r - r / 2 + c;
    for (let n = 0; n < count; n++) { const r = hash(1, n, 1), q = hash(1, n, 2), e = hash(1, n, 3), sp = snow ? 1.6 : 0.5; mp.setXYZ(n, wrap(r * 40 + now * (fly ? 0.3 : 0.9) + Math.sin(now + n) * 0.5, focus.x, 34), focus.y + (fly ? 0.5 + q * 2 + Math.sin(now * 1.3 + n) * 0.4 : 9 - (q * 9 + now * sp) % 9), wrap(e * 40 + Math.cos(now * 0.7 + n) * 0.6, focus.z, 28)); }
    this.motes.geometry.setDrawRange(0, count); mp.needsUpdate = true;
  }
  dispose() { for (const s of this.arcs) { s.m.geometry.dispose(); s.m.material.dispose(); } for (const p of [this.dots, this.motes]) { p.geometry.dispose(); p.material.dispose(); } }
}
