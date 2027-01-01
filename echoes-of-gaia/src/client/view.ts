// The renderer: camera, chunk streaming and post-processing. Reads game state, never changes it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CHUNK, WATER, type World } from '../sim/world.ts';
import { WEATHER, weatherAt, type WeatherKind } from '../sim/weather.ts'; import type { Biome } from '../sim/atlas.ts'; import { waterTexture } from './art/textures.ts'; import { CombatView } from './combat-view.ts'; import { MagicView } from './magic-view.ts'; import { LootView } from './loot-view.ts'; import { Actors } from './actors.ts'; import { Effects } from './effects.ts'; import { Sky } from './sky.ts';
import { SPEC } from '../sim/creatures.ts'; import { under } from '../sim/ringworks.ts'; import { WorksView } from './works-view.ts'; import { Kit, PITCH, glow, buildChunk, type ChunkMesh, type Light } from './chunk-mesh.ts';
const Grade = { uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, blur: { value: 1 }, hurt: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // Tilt-shift blur towards the top and bottom, vignette, a red edge when hurt, and the colours of the screen. All in one pass: each
  // further one is another copy of the whole screen, and phones pay dearly for those.
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 px;uniform float blur,hurt;varying vec2 v;
  void main(){float d=smoothstep(.14,.62,abs(v.y-.46));float r=d*7.*blur;vec3 c=texture2D(tDiffuse,v).rgb;
  if(r>.35){float w=1.;for(int i=0;i<14;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/14.)*r;c+=texture2D(tDiffuse,v+vec2(cos(a),sin(a))*q*px).rgb;w+=1.;}c/=w;}
  vec2 e=(v-.5)*vec2(1.,.85);float vg=dot(e,e);c*=1.-vg*.62;c=mix(c,vec3(.75,.05,.1),hurt*vg*1.6);gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` };
export type Quality = 0 | 1 | 2;
/** Phones and tablets: sharper pixels than they can show large, and less room for heat. */
const HAND = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, SHARP = HAND ? [1, 1.25, 1.5] : [0.75, 1, 1.5];
export interface Frame { dt: number; now: number; x: number; z: number; y: number; vx: number; vz: number; clock: number; hurt: number; /** Tick of the world, for things that go by it underground. */ tick: number; /** Our own opened chests. */ opened: number }

export class View {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(26, 1, 1, 90); readonly chunks = new Map<string, ChunkMesh>();
  readonly actors: Actors; readonly fx: Effects; readonly combat: CombatView; readonly magic: MagicView; readonly loot: LootView; readonly sky: Sky; readonly works: WorksView; shake = 0; built = 0; quality: Quality = 2; private reduced: boolean;
  private world: World; private kit = new Kit(); private water: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>; private composer: EffectComposer; private grade: ShaderPass; private bloom: UnrealBloomPass; private focus = new THREE.Vector3(); private look = { x: 0, z: 0 }; private hero = new THREE.Vector3(); private tmp = new THREE.Vector3(); private el: HTMLCanvasElement;
  constructor(el: HTMLCanvasElement, world: World, reduced: boolean) {
    this.el = el; this.world = world; this.reduced = reduced; const r = this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.info.autoReset = false;
    const wt = waterTexture(); wt.repeat.set(27, 27); this.water = new THREE.Mesh(new THREE.PlaneGeometry(108, 108).rotateX(-Math.PI / 2) as THREE.PlaneGeometry, new THREE.MeshLambertMaterial({ map: wt, transparent: true, opacity: 0.8 })); this.water.position.y = WATER; this.water.receiveShadow = true; this.scene.add(this.water);
    this.sky = new Sky(this.scene); this.actors = new Actors(this.scene, world, r); this.fx = new Effects(this.scene, world, reduced); this.combat = new CombatView(this.scene, world); this.magic = new MagicView(this.scene, world, this.fx); this.loot = new LootView(this.scene, world); this.works = new WorksView(this.scene, world, this.kit, this.fx);
    // Glints: whole-pixel sparkles that wander across the water and catch the bloom.
    this.water.material.onBeforeCompile = s => { s.uniforms.wind = this.kit.wind; s.vertexShader = 'varying vec3 ww;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nww=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'uniform float wind;varying vec3 ww;\nfloat gh(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 gc=floor(ww.xz*vec2(4.,12.));float gt=gh(gc),gs=max(0.,sin(wind*1.3+gt*6.28*9.)),gw=.5+.5*sin(ww.x*.35+ww.z*.6+wind*.5);if(gt>.93)totalEmissiveRadiance+=diffuse*vec3(.8,.95,1.)*step(.72,gs*gw)*.75;'); };
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: HAND ? 0 : 2 })); this.composer.addPass(new RenderPass(this.scene, this.cam)); this.composer.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.15)); this.composer.addPass(this.grade = new ShaderPass(Grade)); this.resize(); el.addEventListener('webglcontextrestored', () => { this.actors.forget(); this.stale = true; });
  }
  get size() { return { w: this.el.clientWidth || innerWidth, h: this.el.clientHeight || innerHeight }; }
  /** The picture was wiped by a change of size and has to be drawn again, even while the game stands still. */ stale = false;
  resize() { this.stale = true; const { w, h } = this.size, r = Math.min(devicePixelRatio, SHARP[this.quality]); this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(r); this.composer.setSize(w, h); this.grade.uniforms.px.value.set(1 / w, 1 / h); this.cam.aspect = w / h; this.cam.fov = w < h ? 36 : 26; this.cam.updateProjectionMatrix(); }
  setQuality(q: Quality) { if (q !== this.quality) { this.quality = q; this.bloom.enabled = q > 0; this.resize(); } }
  /** Jump the camera instead of gliding, and load everything around the new spot. */
  cut(x: number, z: number) { this.focus.set(x, this.world.height(x, z), z); this.look.x = this.look.z = 0; this.stream(x, z, Infinity); if (!this.ready) this.warm(x + 300, z); }
  private ready = false; private kept = new WeakSet<object>();
  /** Shows one of everything a fight brings, far out of sight, and has its programs built while the game is loading. On a phone each one
      built later holds the picture still for a moment. */
  private warm(x: number, z: number) {
    this.ready = true; const { fx, combat, magic, loot, renderer: r } = this; fx.slash(x, 0, z, 0, 1, 1, '#ffffff', false); combat.warn('warm', SPEC.meadow, x, z, 1, 0, 1, 0); combat.orb(-9, x, z, false, 0); loot.show(-9, x, z, 0, 2, 0); magic.ward('warm', x, 0, z, 0);
    for (const look of ['ice', 'star', 'slam'] as const) magic.blast(look, x, z, 2); magic.field(x, z, 1, 0.1); const was = r.getRenderTarget(); r.setRenderTarget(HAND || this.quality > 0 ? this.composer.readBuffer : null); r.compile(this.scene, this.cam); r.setRenderTarget(was); this.keep();
  }
  /** three.js throws a program away with the last thing that used it, and the next sword stroke would have to build it again. */
  private keep() { for (const p of this.renderer.info.programs ?? []) if (!this.kept.has(p)) { this.kept.add(p); (p as unknown as { usedTimes: number }).usedTimes++; } }
  /** Loads missing chunks, nearest first, and drops distant ones. One a frame, so walking never causes a hitch. */
  stream(x: number, z: number, budget = 1): number {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), R = this.quality ? 3 : 2, want: [number, number, number][] = [];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (!this.chunks.has(cx + i + ',' + (cz + j))) want.push([cx + i, cz + j, Math.hypot(i, j + 0.6)]);
    want.sort((a, b) => a[2] - b[2]);
    for (const [i, j] of want.slice(0, budget)) { const c = buildChunk(this.world, i, j, this.kit); this.scene.add(c.group); this.chunks.set(i + ',' + j, c); this.built++; }
    for (const [k, c] of this.chunks) if (Math.abs(c.data.cx - cx) > R + 1 || Math.abs(c.data.cy - cz) > R + 1) { this.scene.remove(c.group); c.geo.forEach(g => g.dispose()); this.chunks.delete(k); }
    return Math.max(0, want.length - budget);
  }
  private *chimneys(): Iterable<THREE.Vector3> { for (const c of this.chunks.values()) yield* c.smoke; }
  /** Weather eases when you cross into another region, so the sky never snaps. */
  private sense(clock: number, x: number, z: number, dt: number) {
    const biome = this.world.tileAt(x, z).biome, goal = weatherAt(clock, biome); if (WEATHER[biome] !== this.kind && this.power > 0.02) this.power = Math.max(0, this.power - dt * 0.8); else { this.kind = WEATHER[biome]; this.biome = biome; this.power += (goal - this.power) * (1 - Math.exp(-dt * 1.2)); }
  }
  /** Every second frame, when phones draw shadows anew. */ private beat = false;
  kind: WeatherKind = 'rain'; biome: Biome = 'meadow'; power = 0;
  private *lights(): Iterable<Light> { yield* this.works.lights(); for (const c of this.chunks.values()) yield* c.lights; }
  /** World position to pixels inside the canvas. */
  project(x: number, y: number, z: number): [number, number] { const v = this.tmp.set(x, y, z).project(this.cam), { w, h } = this.size; return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }
  render(f: Frame) {
    const p = this.focus, ease = (r: number) => 1 - Math.exp(-f.dt * r), { w, h } = this.size;
    // The camera leads slightly in the direction of travel, so you see more of where you are going.
    const lead = this.reduced ? 0 : 0.22; this.look.x += (f.vx * lead - this.look.x) * ease(2.2); this.look.z += (f.vz * lead - this.look.z) * ease(2.2);
    p.x += (f.x + this.look.x - p.x) * ease(9); p.z += (f.z + this.look.z - p.z) * ease(9); p.y += (f.y - p.y) * ease(4);
    this.shake = Math.max(0, this.shake - f.dt * 2.4); const s = this.reduced ? 0 : this.shake ** 2 * 0.35, sx = Math.sin(f.now * 61) * s, D = w < h ? 27 : 30;
    this.cam.position.set(p.x + sx, p.y + 0.9 + Math.sin(PITCH) * D + Math.sin(f.now * 47) * s, p.z + Math.cos(PITCH) * D); this.cam.lookAt(p.x + sx, p.y + 0.9, p.z); this.cam.updateMatrixWorld();
    this.hero.set(f.x, f.y, f.z); this.sense(f.clock, f.x, f.z, f.dt); this.actors.work(Math.min(16, Math.max(4, f.dt * 250))); const deep = under(f.x); this.works.update(f.dt, f.now, f.tick, f.x, f.z, this.world.gates, f.opened); this.sky.update(f.clock, f.now, p, this.hero, this.lights(), this.kind, this.power, deep); const night = this.sky.night; glow.value = 0.3 + night * 0.75;
    for (const g of this.kit.houses) g.wall.emissiveIntensity = night * 1.7; this.kit.wind.value = f.now; this.kit.hero.value.copy(this.hero); this.kit.foam.opacity = 0.75 * (1 - night * 0.55);
    this.water.position.x = p.x; this.water.position.z = p.z; this.water.material.map!.offset.set(p.x / 4 + Math.sin(f.now * 0.3) * 0.1, -p.z / 4 + f.now * 0.03); this.magic.update(f.dt); this.fx.update(f.dt, f.now, p, night, this.biome, this.power, this.quality, this.chimneys(), deep);
    this.renderer.info.reset(); this.grade.uniforms.hurt.value = f.hurt; this.grade.uniforms.blur.value = [0, 0.8, 1][this.quality];
    // A phone always goes through the same steps: drawing straight to the screen needs other programs, and building those froze it in mid-play. A PC builds them quickly and gains more from skipping a step.
    const m = this.renderer.shadowMap; m.autoUpdate = !HAND; if (HAND && (this.beat = !this.beat)) m.needsUpdate = true; if (HAND || this.quality > 0) this.composer.render(f.dt); else this.renderer.render(this.scene, this.cam); this.keep();
  }
  dispose() { for (const c of this.chunks.values()) c.geo.forEach(g => g.dispose()); this.chunks.clear(); this.actors.dispose(); this.fx.dispose(); this.combat.dispose(); this.magic.dispose(); this.loot.dispose(); this.works.dispose(); this.sky.dispose(); this.kit.dispose(); this.water.geometry.dispose(); this.water.material.map!.dispose(); this.water.material.dispose(); this.composer.dispose(); this.bloom.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
