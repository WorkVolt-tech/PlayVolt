// What a player must be able to read in a fight: where an attack will land, and thrown orbs.
import * as THREE from 'three';
import type { World } from '../sim/world.ts'; import type { Spec } from '../sim/creatures.ts'; import { canvas, texture } from './art/textures.ts';
const NX = 16, NY = 4, VERT = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// A filled outline that grows until the attack lands. Shape and growth carry the meaning, not just the colour.
const FRAG = `uniform vec2 size;uniform float k,round,fade;varying vec2 v;void main(){vec2 q=(floor(v*size*24.)+.5)/24.;float edge,fill,mark=0.;
  if(round>.5){float r=size.x*.5,d=length(q-r)/r;if(d>1.)discard;edge=step(1.-.09/r,d);fill=step(d,k);}
  else{float side=min(q.y,size.y-q.y);edge=step(min(side,min(q.x,size.x-q.x)),.085);fill=step(q.x/size.x,k);mark=step(.62,fract(q.x*.9-abs(q.y-size.y*.5)*.7));}
  vec3 c=mix(vec3(.95,.03,.16),vec3(1.,.86,.74),max(edge,mark*.35));gl_FragColor=vec4(c,(max(edge*.95,.24+fill*.34+mark*.08))*fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
interface Zone { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; at: string; seen: boolean }
interface OrbView { mesh: THREE.Mesh; shade: THREE.Mesh; seen: boolean }
export class CombatView {
  private scene: THREE.Scene; private world: World; private zones = new Map<string, Zone>(); /** Used again: a new one each time would need its program built again. */ private spare: Zone[] = []; private orbs = new Map<number, OrbView>(); private plane = new THREE.PlaneGeometry(0.85, 0.85); private disc = new THREE.CircleGeometry(0.26, 10).rotateX(-Math.PI / 2); private mats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]; private shadeMat = new THREE.MeshBasicMaterial({ color: '#140c28', transparent: true, opacity: 0.35, depthWrite: false });
  constructor(scene: THREE.Scene, world: World) {
    this.scene = scene; this.world = world;
    const orb = (rings: [number, string][]) => { const [c, g] = canvas(16, 16); for (const [r, col] of rings) { g.fillStyle = col; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 7.5) < r) g.fillRect(x, y, 1, 1); } g.fillStyle = '#ffffff'; g.fillRect(5, 4, 2, 2); const m = new THREE.MeshBasicMaterial({ map: texture(c), alphaTest: 0.5, fog: false }); m.color.setScalar(1.7); return m; };
    this.mats = [orb([[7.4, '#2c1c50'], [6.4, '#5a3aa8'], [5, '#4cc8a0'], [3, '#c8ffe4']]), orb([[7.4, '#5a2c10'], [6.4, '#d07820'], [5, '#ffc850'], [3, '#fff4c0']])];
  }
  /** Shows where creature `key` is about to strike. k runs from 0 to 1 when the attack lands. */
  warn(key: string, s: Spec, x: number, z: number, dx: number, dz: number, reach: number, k: number, wide?: number) {
    const leap = s.shape === 'leap', orb = s.shape === 'orb', r = wide ?? (orb ? 0.34 : s.r); let q = this.zones.get(key);
    if (!q && (q = this.spare.pop())) { q.at = ''; this.scene.add(q.mesh); this.zones.set(key, q); }
    if (!q) { q = { at: '', seen: true, mesh: new THREE.Mesh(new THREE.PlaneGeometry(1, 1, NX, NY), new THREE.ShaderMaterial({ uniforms: { size: { value: new THREE.Vector2() }, k: { value: 0 }, round: { value: 0 }, fade: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })) }; q.mesh.frustumCulled = false; q.mesh.renderOrder = 2; this.scene.add(q.mesh); this.zones.set(key, q); }
    q.seen = true; const u = q.mesh.material.uniforms, at = [x, z, dx, dz, reach, r].map(v => v.toFixed(2)).join(); u.k.value = k; u.fade.value = Math.min(1, 0.45 + k); if (at === q.at) return; q.at = at;
    const L = leap ? r * 2 : reach + r, W = r * 2, from = leap ? wide ? -r : reach - r : 0, p = q.mesh.geometry.getAttribute('position'), y0 = this.world.level(x, z), ground = this.world.height(x, z); u.size.value.set(L, W); u.round.value = leap ? 1 : 0;
    const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    // The shape lies on the ground, so it follows steps in the terrain. It never climbs a wall it cannot reach over.
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = from + i / NX * L, b = (0.5 - j / NY) * W, px = x + ux * a - uz * b, pz = z + uz * a + ux * b, lv = this.world.level(px, pz); p.setXYZ(j * (NX + 1) + i, px, 0.07 + (lv && Math.abs(lv - y0) <= 2 ? this.world.height(px, pz) : ground), pz); }
    p.needsUpdate = true;
  }
  orb(id: number, x: number, z: number, mine: boolean, now: number) {
    let o = this.orbs.get(id); if (!o) { o = { mesh: new THREE.Mesh(this.plane, this.mats[0]), shade: new THREE.Mesh(this.disc, this.shadeMat), seen: true }; this.scene.add(o.mesh, o.shade); this.orbs.set(id, o); }
    const y = this.world.height(x, z); o.seen = true; o.mesh.material = this.mats[mine ? 1 : 0]; o.mesh.position.set(x, y + 0.75 + Math.sin(now * 9 + id) * 0.05, z); o.mesh.rotation.z = Math.floor(now * 10) * Math.PI / 2; o.shade.position.set(x, y + 0.05, z);
  }
  /** Removes whatever was not drawn since the last sweep. */
  sweep() {
    for (const [k, q] of this.zones) if (q.seen) q.seen = false; else { this.scene.remove(q.mesh); this.spare.push(q); this.zones.delete(k); }
    for (const [k, o] of this.orbs) if (o.seen) o.seen = false; else { this.scene.remove(o.mesh, o.shade); this.orbs.delete(k); }
  }
  dispose() { this.sweep(); this.sweep(); for (const q of this.spare) { q.mesh.geometry.dispose(); q.mesh.material.dispose(); } this.plane.dispose(); this.disc.dispose(); this.shadeMat.dispose(); for (const m of this.mats) { m.map!.dispose(); m.dispose(); } }
}
