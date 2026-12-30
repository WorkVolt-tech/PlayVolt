// Time of day: sun, ambient light, fog colour and the nearest lamps.
import * as THREE from 'three';
import type { WeatherKind } from '../sim/weather.ts'; import { DAY } from '../net/protocol.ts'; import type { Light } from './chunk-mesh.ts';
type Key = [hour: number, sun: string, power: number, sky: string, ground: string, fill: number, fog: string];
const KEYS: Key[] = [
  [0, '#7d9cff', 0.55, '#4a5fae', '#232a52', 0.75, '#141b3c'], [5, '#8fa0ff', 0.5, '#5a68b0', '#2c2f58', 0.75, '#28305c'], [6.5, '#ffb07a', 2.0, '#c0a5d8', '#6e5a62', 0.9, '#d9a5a0'], [9, '#fff0d2', 3.1, '#bfdcff', '#7f8a5c', 1.15, '#bfe0ee'],
  [15, '#fff0d2', 3.1, '#bfdcff', '#7f8a5c', 1.15, '#bfe0ee'], [18.2, '#ff9a55', 2.5, '#c79ac8', '#6a4a58', 0.9, '#f0a57e'], [19.6, '#a080d8', 0.8, '#6a62b4', '#33305c', 0.8, '#51407a'], [24, '#7d9cff', 0.55, '#4a5fae', '#232a52', 0.75, '#141b3c']];
export const hourOf = (clock: number) => clock / DAY * 24 % 24;
/** How each kind of weather at full strength changes the light: sun, ambient, fog colour, and how near the fog comes. */
const MOOD: Record<WeatherKind, [sun: number, fill: number, fog: string, near: number]> = { rain: [0.35, 0.95, '#7488a0', 12], leaves: [0.85, 1, '#e0a468', 5], snow: [0.45, 1.05, '#d4e0ee', 17], mist: [0.5, 0.95, '#84a8a4', 21] };
const SPAN = 48, MAP = 2048;
export class Sky {
  night = 0; private scene: THREE.Scene; private sun = new THREE.DirectionalLight(); private fill = new THREE.HemisphereLight(); private lamps: THREE.PointLight[] = []; private own = new THREE.PointLight('#ffcf8a', 0, 8, 1.6); private tmp = new THREE.Color();
  constructor(scene: THREE.Scene) {
    this.scene = scene; const s = this.sun, c = s.shadow.camera; s.castShadow = true; s.shadow.mapSize.set(MAP, MAP); c.left = c.bottom = -SPAN / 2; c.right = c.top = SPAN / 2; c.near = 1; c.far = 80; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03;
    for (let i = 0; i < 4; i++) this.lamps.push(new THREE.PointLight('#ff9d4a', 0, 11, 1.5));
    scene.fog = new THREE.Fog('#bfe0ee', 34, 62); scene.background = new THREE.Color(); scene.add(s, s.target, this.fill, this.own, ...this.lamps);
  }
  update(clock: number, now: number, focus: THREE.Vector3, hero: THREE.Vector3, lights: Iterable<Light>, kind: WeatherKind, weather: number, deep = false) {
    const h = hourOf(clock); let i = 0; while (KEYS[i + 1][0] < h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), mix = (out: THREE.Color, k: 1 | 3 | 4 | 6) => out.set(a[k]).lerp(this.tmp.set(b[k]), t), num = (k: 2 | 5) => a[k] + (b[k] - a[k]) * t;
    mix(this.sun.color, 1); this.sun.intensity = num(2); mix(this.fill.color, 3); mix(this.fill.groundColor, 4); this.fill.intensity = num(5); mix(this.scene.background as THREE.Color, 6); (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);
    const [dim, soft, veil, near0] = MOOD[kind], fog = this.scene.fog as THREE.Fog, shade = 0.25 + 0.75 * Math.min(1, this.sun.intensity / 3); this.sun.intensity *= 1 + (dim - 1) * weather; this.fill.intensity *= 1 + (soft - 1) * weather; fog.color.lerp(this.tmp.set(veil).multiplyScalar(shade), weather * 0.75); (this.scene.background as THREE.Color).copy(fog.color); fog.near = 34 - near0 * weather; fog.far = 62 - near0 * 0.7 * weather;
    this.night = h < 5 || h > 19.6 ? 1 : h < 7 ? (7 - h) / 2 : h > 17.6 ? (h - 17.6) / 2 : 0;
    if (deep) { this.sun.color.set('#9a9ce0'); this.sun.intensity = 1.35; this.fill.color.set('#a498c8'); this.fill.groundColor.set('#7c4a42'); this.fill.intensity = 1.9; (this.scene.background as THREE.Color).set('#0a0712'); fog.color.set('#0a0712'); fog.near = 34; fog.far = 58; this.night = 1; }
    const day = deep ? 0.35 : h > 6 && h < 19 ? (h - 6) / 13 : 0.3, s = SPAN / MAP * 4, tx = Math.round(focus.x / s) * s, tz = Math.round(focus.z / s) * s - 4;      // snapped so shadows do not crawl
    this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx + Math.cos(day * Math.PI) * 20, 19 + Math.sin(day * Math.PI) * 13, tz + 15);
    this.own.position.set(hero.x, hero.y + 1.6, hero.z + 0.6); this.own.intensity = this.night * 5;
    const near = [...lights].map(l => ({ l, d: Math.hypot(l.x - focus.x, l.z - focus.z) })).filter(q => q.d < 26).sort((p, q) => p.d - q.d);
    this.lamps.forEach((lamp, n) => { const l = near[n]?.l; if (!l) { lamp.intensity = 0; return; } const fire = l.kind === 'fire'; lamp.position.set(l.x, l.y, l.z + 0.4); lamp.color.set(l.kind === 'waystone' ? '#7fe8ff' : l.kind === 'slag' ? '#ff6a2c' : '#ff9d4a'); lamp.intensity = (fire ? 11 + Math.sin(now * 11) * 1.9 + Math.sin(now * 23) * 1.6 : 8) * (0.12 + this.night * 0.88); });
  }
  dispose() { this.sun.dispose(); this.fill.dispose(); this.own.dispose(); this.lamps.forEach(l => l.dispose()); }
}
