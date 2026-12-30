// One journey on screen: ticks the host, draws the result, and publishes a small HUD state for React.
import { LANDMARKS, type Biome } from '../sim/atlas.ts'; import { SPEC, healthOf, kindOf, natureOf } from '../sim/creatures.ts'; import { assist } from './assist.ts'; import { facing, heroCell, heroDir, heroFrame, mirrored, STRIDE } from './art/hero.ts'; import { beastCell, coatOf, type BeastAnim, type Coat } from './art/creatures.ts'; import { AID, BTN, GLIDE, HZ, chargeOf, costOf, weaponOf, type Act } from '../sim/player.ts'; import { ELEMENTS, SKILLS, BLOOM } from '../sim/skills.ts'; import { CHARGE, ULT_HOLD, WEAPONS, type Weapon, type WeaponId } from '../sim/weapons.ts'; import { TIERS, armOf, growing, lookOf, points, type Build } from '../sim/progress.ts'; import { CLASSES, ownerOf } from '../sim/classes.ts'; import { FOUND, HIT, KIN } from '../ui/copy.ts'; import { BASES, BAG, RARITIES, STUFF, type Item } from '../sim/items.ts'; import { ANVIL, COFFER, PEN, inTown } from '../sim/world.ts'; import { RARITY } from './art/gear.ts'; import { TINTS } from './tints.ts'; import { BLASTS, BOLTS, REVIVE_RANGE, waystoneNear, type Ev } from '../sim/sim.ts'; import { KNEEL, TALENTS, TAME_RANGE, WAYS, kindOfPet, type Pet } from '../sim/kin.ts'; import { KINDS } from '../sim/skills.ts'; import { tameAt, type Tame } from '../ui/logic.ts'; import type { Command, EnemyRow, Snap } from '../net/protocol.ts';
import type { Host, Status } from '../net/hosts.ts'; import { Input, type Device } from './input.ts'; import { View, type Quality } from './view.ts'; import { Explored } from './explored.ts'; import { hourOf } from './sky.ts'; import { store, type Options } from './storage.ts';
export interface PartyMember { id: number; name: string; /** Share of full health. */ hp: number; lv: number; x: number; y: number; down: boolean }
/** Places in town with a page of their own. */
export type Spot = 'forge' | 'chest' | 'stable';
const spotAt = (x: number, y: number): Spot | null => Math.hypot(x - ANVIL.x, y - ANVIL.y) < 1.9 ? 'forge' : Math.hypot(x - COFFER.x, y - COFFER.y) < 1.9 ? 'chest' : Math.hypot(x - PEN.x, y - PEN.y) < 1.9 ? 'stable' : null;
export interface Hud { /** Companions, the one at our side, its health and seconds left once it has fallen. */ pets: Pet[]; side: number; vigor: number; fall: number; /** A kneeling kindred in reach: what using it would do, or why that is not possible. */ tame: Tame | null; /** Gear not worn, what is in the town chest, and materials in the order of STUFF. */ bag: Item[]; box: Item[]; mats: number[]; /** Crafting and the chest are open to us. */ town: boolean; spot: Spot | null; /** Name of a fallen friend close enough to help, or null. */ help: string | null; /** Someone could still reach you while you are down. */ waiting: boolean; hp: number; maxHp: number; sta: number; winded: boolean; act: Act; b: Build; arm: 0 | 1 | 2; /** How far the class's combo has built. */ flow: number; /** Weapon whose next hit is lifted by a link in the tree, or -1. */ relay: number; mp: number; maxMp: number; /** Seconds left before each quick slot is ready. */ wait: number[]; cost: number[]; ult: number; /** Unspent skill points and tree points. */ points: number; grow: number; practice: boolean; /** Nothing has arrived for a moment. */ weak: boolean; /** In reach of a waystone, or practising: skills may be started over. */ respec: boolean; x: number; y: number; found: number; ways: number; home: number; at: number; region: string; hour: number; party: PartyMember[]; away: string[]; status: Status; device: Device; toast: { id: number; title: string; sub: string } | null; saved: boolean; stats: string }
const GRIT: Record<Biome, string> = { meadow: '#cfc49a', amber: '#dcb074', frost: '#f4faff', fen: '#8cae9c' };
/** How each weapon's strikes are shown: shape, colour, width, and whether the third comes down from above. */
const TRAIL: Record<WeaponId, [shape: 'slash' | 'thrust' | 'shot', color: string, wide: number, over?: boolean]> = {
  sword: ['slash', '#8cd8ff', 2.5, true], greatsword: ['slash', '#d8e8ff', 3.3, true], axe: ['slash', '#ffc8a0', 2.6, true], hammer: ['slash', '#ffd0a0', 2.8, true], scythe: ['slash', '#c8b0ff', 3.7], knives: ['slash', '#e0b8ff', 2],
  spear: ['thrust', '#8cd8ff', 0.15], gauntlets: ['thrust', '#ffe0b0', 0.3], whip: ['thrust', '#a8e08a', 0.12], bow: ['shot', '#ffffff', 0], crossbow: ['shot', '#ffe8c8', 0], pistol: ['shot', '#ffe090', 0], revolver: ['shot', '#ffd070', 0], repeater: ['shot', '#ffe090', 0], rifle: ['shot', '#ffe8a8', 0], cannon: ['shot', '#ffb860', 0], staff: ['shot', '#c8f0ff', 0], wand: ['shot', '#d8c0ff', 0], lantern: ['slash', '#8cf8c8', 2.4, true], cards: ['shot', '#d8b4ff', 0], bell: ['slash', '#a4dcf4', 2.7, true],
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A small bar over a hurt creature or a friend being helped. */
interface Bar { x: number; y: number; z: number; k: number; cls: string; tag?: string }
/** How high someone hangs in the air. */
const HIGH = 1.45;
interface Float { /** Damage so far and where it landed, on numbers that add up. */ n?: number; ox?: number; el: HTMLElement; x: number; y: number; z: number; t: number }

export class Game {
  readonly host: Host; readonly view: View; readonly input: Input; readonly explored = new Explored(); hud: Hud | null = null; onReady: () => void = () => {}; onCut: () => void = () => {}; onWay: () => void = () => {}; onSpot: (s: Spot) => void = () => {};
  frames = 0; readonly cpu: number[] = [];
  private listeners = new Set<() => void>(); private layer: HTMLElement; private solo: boolean; private mapKey: string; private slot: number; private paused = false; private raf = 0; private off = new AbortController(); private opts: Options;
  private last = performance.now(); private acc = 0; private viewTick = 0; private hurt = 0; private stop = 0; private frozen: { act: Act; t: number; combo: number; x: number; z: number } | null = null; private slip = { x: 0, z: 0 }; private foes = new Map<string, { x: number; y: number }>(); private bars = new Map<string, Bar>(); private barEls = new Map<string, HTMLElement>(); private aims = new Map<string, [number, number, number, number, number]>(); private at = { x: NaN, z: 0 }; private vel = { x: 0, z: 0 }; private fps = 60; private slow = 0; private warm = 0; private floats: Float[] = []; private arrows = new Map<number, HTMLElement>(); private acts = new Map<number, string>(); private lifts = new Map<number, number>(); private walks = new Map<string, { x: number; z: number; d: number; key: number; step: number; biome: Biome; used: boolean }>(); private saveAt = 0; private saved = true; private toastId = 0; private toast: Hud['toast'] = null; private toastEnd = 0; private place = '';
  constructor(canvas: HTMLCanvasElement, layer: HTMLElement, host: Host, opts: Options, slot = 0) {
    this.host = host; this.layer = layer; this.opts = opts; this.solo = host.code === null; this.slot = slot; this.mapKey = store.mapKey(this.solo ? 'solo' : 'coop', slot); if (!host.practice) this.explored.decode(store.loadMap(this.mapKey));
    this.view = new View(canvas, host.world, matchMedia('(prefers-reduced-motion: reduce)').matches); this.setOptions(opts); this.input = new Input(canvas); this.input.onDevice = () => this.publish();
    const o = { signal: this.off.signal }; addEventListener('resize', () => this.view.resize(), o); addEventListener('pagehide', () => this.save(), o); document.addEventListener('visibilitychange', () => { this.last = performance.now(); if (document.visibilityState === 'hidden') { this.input.clear(); this.save(); } }, o);
    this.raf = requestAnimationFrame(this.frame);
  }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.hud;
  setOptions(o: Options) { this.opts = o; this.slow = this.warm = 0; if (o.quality !== 'auto') this.view.setQuality(o.quality); }
  /** While a menu is open the character ignores input. Solo time also stops; co-op time cannot. */
  setMenu(open: boolean) { this.input.enabled = !open; this.input.clear(); this.paused = open && this.solo; this.last = performance.now(); }
  command(c: Command) { this.host.command(c); if (this.solo) { this.host.step(); this.host.step(); this.host.step(); const { net } = this.host; net.events = net.events.filter(e => e.k !== 'stuff' && e.k !== 'made'); this.publish(); } }
  /** Same test the server applies before it allows a return to the last waystone. */
  inFight() { const s = this.host.net.snaps.at(-1); return Boolean(s?.es.some(e => e[5] !== 'idle' && Math.hypot(e[1] - s.me.x, e[2] - s.me.y) < 10)); }
  save() { const s = this.host.save(); if (s && s.b.k < 0) return; if (s) this.saved = store.saveSolo(s, this.slot); if (this.explored.changed && !this.host.practice) { store.saveMap(this.mapKey, this.explored.encode()); this.explored.changed = false; } }
  private closed = false; private used = false;
  close(leave: boolean) { if (this.closed) return; this.closed = true; this.save(); cancelAnimationFrame(this.raf); this.off.abort(); this.input.dispose(); this.host.close(leave); this.view.dispose(); this.layer.replaceChildren(); this.listeners.clear(); }

  private frame = (t: number) => {
    this.raf = requestAnimationFrame(this.frame); const raw = Math.max(0, (t - this.last) / 1000), dt = Math.min(0.1, raw), now = t / 1000, began = performance.now(), { net } = this.host; this.last = t;
    const intent = this.input.read(); if (this.paused) return;
    this.acc = Math.min(this.acc + dt * HZ, 6); if (this.acc >= 1) this.input.used(); while (this.acc >= 1) { this.acc--; net.view = this.viewTick; net.tick(...(net.me ? assist(net.me, intent, this.foes.values()) : intent)); this.host.step(); }
    for (const e of net.events.splice(0)) this.event(e);
    const me = net.me; if (!me) return;
    const use = Boolean(intent[2] & BTN.use), spot = use && !this.used && me.act === 'idle' && !this.hud?.help && !this.hud?.tame ? spotAt(me.x, me.y) : null; this.used = use; if (spot) this.onSpot(spot);
    this.stop = Math.max(0, this.stop - dt); this.hurt = Math.max(0, this.hurt - dt * 2.2);
    // A hit holds the picture for a moment. The rules keep running, so nothing is lost: the figure slides back into place after.
    const k = this.acc, rx = mix(net.prev.x, me.x, k) + net.err.x, rz = mix(net.prev.y, me.y, k) + net.err.y;
    if (this.stop && !Number.isNaN(this.at.x)) { this.frozen ??= { act: me.act, t: me.t, combo: me.combo, x: this.at.x, z: this.at.z }; this.slip.x = this.frozen.x - rx; this.slip.z = this.frozen.z - rz; } else { this.frozen = null; const s = Math.exp(-dt * 16); this.slip.x *= s; this.slip.z *= s; } if (Math.hypot(this.slip.x, this.slip.z) > 2) this.slip.x = this.slip.z = 0;
    const x = rx + this.slip.x, z = rz + this.slip.z, first = Number.isNaN(this.at.x);
    if (first || Math.hypot(x - this.at.x, z - this.at.z) > 5) { this.view.cut(x, z); this.vel.x = this.vel.z = 0; if (first) { this.onReady(); if (this.host.practice) this.say('Practice', 'Everything is open. Your points are waiting in the Hero menu'); else if (this.solo && me.b.k >= 0 && me.b.lv > 1 && growing(me.b) === me.b.lv - 1) this.say(CLASSES[me.b.k].name, `Tree points waiting in the Hero menu: ${me.b.lv - 1}`); else if (this.solo && me.found === 1) this.say(LANDMARKS[0].name, 'Follow any road to explore'); } else this.onCut(); }
    else if (dt > 0) { this.vel.x = (x - this.at.x) / dt; this.vel.z = (z - this.at.z) / dt; }
    this.at.x = x; this.at.z = z;
    const f = this.frozen ?? me, auto = weaponOf(me).auto && me.act === 'swing', y = this.hero(me.id, lookOf(me.b), x, z, me.fx, me.fy, me.gait, f.act, f.t, f.combo, now, dt, armOf(me.b, me.arm), me.spell, me.ward > 0, me.safe > 0 && me.act !== 'down', me.b.m[me.b.w[me.arm]] >= 30 && !me.ult, chargeOf(me), auto ? me.held : f.act === 'charge' ? f.t : 0, me.air); for (const k of [1, 2]) this.view.actors.soon({ look: lookOf(me.b), seat: me.id, weapon: armOf(me.b, (me.arm + k) % 3) }); this.bars.clear(); this.foes.clear(); this.others(now, dt); this.view.actors.sweep(); this.view.combat.sweep(); this.view.loot.sweep(); this.view.stream(x, z); this.explored.reveal(x, z);
    const s = net.snaps[net.snaps.length - 1]; this.view.render({ dt, now, x, z, y, vx: this.vel.x, vz: this.vel.z, clock: s.clock, hurt: this.hurt }); this.overlay(dt, s.ps.map(p => [p[0], p[2], p[3]]), x, z);
    if (this.cpu.push(performance.now() - began) > 1200) this.cpu.shift(); this.adapt(raw); if (now > this.saveAt) { this.saveAt = now + 5; this.save(); } if (this.frames++ % 6 === 0) this.publish();
  };
  /** Automatic quality steps down on slower devices, and never bounces back up mid-session. */
  private adapt(raw: number) { this.fps += (1 / Math.max(raw, 0.001) - this.fps) * 0.05; if (this.opts.quality !== 'auto' || ++this.warm < 120 || document.visibilityState !== 'visible') return; this.slow = this.fps < 45 ? this.slow + 1 : 0; if (this.slow > 90 && this.view.quality > 0) { this.view.setQuality((this.view.quality - 1) as Quality); this.slow = this.warm = 0; } }

  /** Distance walked and direction last shown, per figure, so animation follows the ground covered. */
  private walk(key: string, x: number, z: number, fx: number, fy: number, biome?: () => Biome) {
    let w = this.walks.get(key); if (!w) this.walks.set(key, w = { x, z, d: 0, key: 0, step: 0, biome: biome?.() ?? 'meadow', used: true }); const d = Math.hypot(x - w.x, z - w.z); if (d < 2) w.d += d; w.x = x; w.z = z; w.used = true; w.key = facing(fx, fy, w.key); return { w, key: w.key };
  }
  private hero(id: number, look: number, x: number, z: number, fx: number, fy: number, gait: number, act: Act, t: number, combo: number, now: number, dt: number, carried: number, spell: number, warded: boolean, mercy = false, ultReady = false, [charged, ult]: [number, number] = [CHARGE, ULT_HOLD], held = act === 'charge' ? t : 0, air = 0) {
    const wp = carried % 100;
    const { w, key: way } = this.walk('p' + id, x, z, fx, fy), hop = act === 'hop', fxs = this.view.fx, [anim, k, turn] = heroFrame(act, t, gait, combo, now + id * 0.37, w.d, wp), grit = GRIT[this.host.world.tileAt(x, z).biome], up = this.lifts.get(id) ?? 0, high = up + (HIGH * Math.min(1, air / 9) - up) * Math.min(1, dt * (air ? 9 : 14)); if (air || high > 0.02) this.lifts.set(id, high); else this.lifts.delete(id);
    const y = this.view.actors.draw('p' + id, { look, seat: id, weapon: carried }, x, z, { cell: heroCell(anim, k, heroDir(way, turn)), flip: false, flash: held > charged ? 0.18 + Math.sin(now * 22) * 0.12 : mercy ? 0.14 + 0.12 * Math.sin(now * 20) : 0, lift: hop ? Math.sin(Math.min(1, t / 22) * Math.PI) * 0.9 : air || high > 0.02 ? high : 0, settle: air ? 1.2 : hop ? 9 : 16 }, dt);
    const key = act + (act === 'swing' ? combo : ''), was = this.acts.get(id);
    if (was !== key) {
      this.acts.set(id, key); const a = Math.atan2(fy, fx);
      const W = WEAPONS[wp], el = SKILLS[spell]?.el ?? 0;
      if (act === 'swing') this.strike(W, combo, x, y + high, z, fx, fy, a, grit, W.way === 'magic' ? TINTS[id === this.host.net.me?.id && this.host.net.me.last >= 0 ? this.host.net.me.last : CLASSES[ownerOf(wp)]?.el ?? 0] : undefined);
      if (act === 'spin') this.loose(W, combo === 1, x, y, z, a, grit);
      if (act === 'cast') fxs.spark(x, z, TINTS[el], 5);
      if (act === 'dodge') fxs.dust(x, z, grit, 6, 1.6); if (act === 'slide') fxs.dust(x, z, grit, 9, 2.2, 0.26); if (act === 'glide' && was !== 'swing0' && was !== 'swing1' && was !== 'swing2') { fxs.dust(x, z, grit, 12, 3, 0.28); this.view.magic.ring(x, z, 1.2, '#d8f4c0', 0.3); } if (act === 'step') { fxs.burst(x, z, '#d8c0ff', 9, 3); fxs.dust(x, z, grit, 5, 1.6); } if (act === 'bash') fxs.dust(x, z, grit, 6, 2); if (was === 'hop') fxs.dust(x, z, grit, 11, 2.8, 0.28);
    }
    if (held > 0 && (act === 'charge' || held > charged * 0.4) && Math.random() < dt * (held > charged ? 34 : 18)) fxs.gather(x, y, z, ultReady && held >= ult ? '#ff9ae0' : held > charged ? '#ffd27a' : '#9cdcff');
    if (act === 'cast' && Math.random() < dt * 60) fxs.gather(x, y, z, TINTS[SKILLS[spell]?.el ?? 0]); if (warded) this.view.magic.ward('p' + id, x, y, z, now);
    if (act === 'slide' && Math.random() < dt * 40) fxs.dust(x - fx * 0.5, z - fy * 0.5, grit, 1, 1, 0.24); if (act === 'glide' && t > GLIDE.rise && Math.random() < dt * 14) fxs.ember(x - fx * 0.4, y + high + 1.3, z - fy * 0.4, '#d8f4c0', 0.07, -0.6);
    const foot = Math.floor(w.d / (gait === 2 ? STRIDE.run : STRIDE.walk) * 2); if (gait && act === 'idle' && foot !== w.step) { w.step = foot; fxs.dust(x - fx * 0.25, z - fy * 0.25, grit, gait === 2 ? 3 : 1, gait === 2 ? 0.9 : 0.3, gait === 2 ? 0.22 : 0.13); }
    return y;
  }
  /** Trails and flashes for an ordinary attack. */
  private strike(W: Weapon, combo: number, x: number, y: number, z: number, fx: number, fy: number, a: number, grit: string, tint?: string) {
    const f = this.view.fx, m = W.steps[combo] ?? W.steps[0], plain = TRAIL[W.id], look: typeof plain = tint ? [plain[0], tint, plain[2], plain[3]] : plain, last = combo === 2, fin = tint ?? '#ffb860', late = (g: () => void, t = m.a) => setTimeout(g, Math.max(0, t - 6) * 16);
    if (W.shot) { const [n, gap] = W.shot.burst ?? [1, 0]; for (let k = 0; k < n; k++) late(() => { f.spark(x + fx * 0.9, z + fy * 0.9, look[1], W.family === 'Firearms' ? 2 : 1); f.dust(x + fx * 0.6, z + fy * 0.6, W.id === 'cannon' ? '#d8ccc4' : '#ffffff', W.id === 'cannon' ? 7 : 2, W.id === 'cannon' ? 1.6 : 0.8, W.id === 'cannon' ? 0.24 : 0.1); }, m.a + k * gap); return; }
    if (look[0] === 'thrust') return void late(() => { f.thrust(x, y, z, a, m.reach + 0.2, last ? fin : look[1], last ? look[2] * 1.6 : look[2]); });
    late(() => {
      if (last && look[3]) { f.slash(x, y, z, a, m.reach, 3.4, fin, false, true); if (W.family === 'Heavy') f.dust(x + fx * 1.4, z + fy * 1.4, grit, 9, 2.6, 0.3); else if (!tint) f.slash(x, y - 0.5, z, a, m.reach, 3.4, '#a86a30', false); }
      else if (last && W.id === 'knives') { f.slash(x, y, z, a, m.reach, 2.8, '#ffb0d8', false); f.slash(x, y + 0.2, z, a, m.reach, 2.8, '#ffb0d8', true); }
      else f.slash(x, y, z, a, m.reach, look[2] + (last ? 0.8 : 0), last ? fin : look[1], combo !== 1);
    });
  }
  /** The start of a charged attack or an ultimate. What it does on landing comes as events. */
  private loose(W: Weapon, ult: boolean, x: number, y: number, z: number, a: number, grit: string) {
    const f = this.view.fx, c = W.charged; if (ult) { this.view.magic.beam(x, z, '#ffe49a'); this.rumbleAt(x, z, 0.5); return; }
    if (W.shot) return void f.spark(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9, TRAIL[W.id][1], 5); f.dust(x, z, grit, 10, 3);
    const turn = (k: number, color: string) => { f.slash(x, y, z, a + k, c.reach, 6.2, color, false); f.slash(x, y + 0.25, z, a + k + 2, c.reach * 0.8, 6.2, '#ff8c50', false); };
    if (W.id === 'sword') { turn(0, '#ffc050'); f.spark(x, z, '#ffd27a', 8); } else if (W.id === 'axe') { turn(0, '#ffc050'); setTimeout(() => turn(2, '#ffc050'), 230); } else if (W.id === 'scythe') setTimeout(() => turn(0, '#d8b8ff'), 190); else if (W.id === 'whip') { for (const k of [0, 1, 2]) setTimeout(() => this.view.magic.ring(x, z, c.reach, '#ffd8a0', 0.3), 80 + k * 180); }
    else if (W.id === 'lantern') { f.burst(x, z, '#a0ffd8', 14, 4); this.view.magic.ring(x, z, 1.6, '#a0ffd8', 0.4, true); } else if (W.id === 'bell') this.view.magic.ring(x, z, 1.8, '#c8ecff', 0.3, true);
    else if (W.id === 'spear') f.thrust(x, y, z, a, 4, '#ffc050', 0.34); else if (W.id === 'knives') { f.thrust(x, y, z, a, 4.4, '#d8a8ff', 0.4); f.spark(x, z, '#e8c8ff', 6); } else if (W.id === 'gauntlets') setTimeout(() => { f.thrust(x, y, z, a, 1.8, '#ffc050', 0.5); f.burst(x + Math.cos(a), z + Math.sin(a), '#ffe0a0', 10, 5, 1.2); }, 80);
  }
  private others(now: number, dt: number) {
    const { snaps } = this.host.net, top = snaps[snaps.length - 1].tick, goal = top - this.host.net.delay; this.viewTick = Math.abs(goal - this.viewTick) > 20 ? goal : this.viewTick + (this.stop ? 0 : dt * HZ) + (goal + 1.5 - this.viewTick) * 0.04;
    const pair = this.host.net.around(this.viewTick); if (!pair) return; const [A, B, k] = pair;
    for (const p of B.ps) { let o = A.ps.find(q => q[0] === p[0]) ?? p; if (Math.hypot(p[2] - o[2], p[3] - o[3]) > 3) o = p; this.hero(p[0], p[17], mix(o[2], p[2], k), mix(o[3], p[3], k), p[4], p[5], p[6], p[7], p[8], p[9], now, dt, p[13], p[14], Boolean(p[16] & 1), false, false, undefined, undefined, p[16] & 2 ? 20 : 0); if (p[7] === 'down') this.bars.set('p' + p[0], { x: p[2], z: p[3], y: 1, k: p[12] / AID, cls: 'aid' }); }
    for (const e of B.es) { const o: EnemyRow = A.es.find(q => q[0] === e[0]) ?? e, m = e[5], moving = Math.hypot(e[1] - o[1], e[2] - o[2]) > 0.01, x = mix(o[1], e[1], k), z = mix(o[2], e[2], k), { w, key } = this.walk('e' + e[0], x, z, e[3], e[4], () => kindOf(this.host.world, e[0])), { dir, flip } = mirrored(key), anim: BeastAnim = m === 'wind' || m === 'lunge' || m === 'stun' ? m : moving ? 'move' : 'idle';
      const f = anim === 'move' ? Math.floor(w.d / 1.5 * 6) : anim === 'idle' ? Math.floor(now * 5 + w.biome.length) : anim === 'wind' ? (e[6] > 8 ? 1 : 0) : anim === 'lunge' ? Math.floor(now * 24) : Math.floor(now * 6), s = SPEC[w.biome], full = healthOf(w.biome, e[10]), burning = e[11] & 1, held = e[11] & 4, iced = e[11] & 8, t = o[5] === m ? mix(o[6], e[6], k) : e[6], id = 'e' + e[0]; this.foes.set(id, { x, y: z });
      const leap = m === 'lunge' && s.shape === 'leap' ? Math.sin(Math.min(1, t / s.act) * Math.PI) * 1.7 : 0;
      const top = this.view.actors.draw(id, { beast: w.biome, coat: coatOf(natureOf(this.host.world.seed, e[0], w.biome, e[10])) }, x, z, { cell: beastCell(anim, f, dir), flip, flash: e[8] > 2 ? 0.9 : m === 'wind' ? 0.12 + 0.12 * Math.sin(now * (s.wind - t < s.lock ? 60 : 28)) : 0, tint: iced ? '#7cc4ff' : e[11] & 2 ? '#b4dcff' : undefined, lift: leap || (m === 'lunge' && w.biome === 'meadow' ? 0.15 : 0), settle: 16 }, dt);
      // The warning stays on the landing spot while a leap is in the air.
      if (m === 'wind') this.aims.set(id, [x, z, e[3], e[4], e[9]]); else if (m !== 'lunge' || s.shape !== 'leap') this.aims.delete(id); const aim = this.aims.get(id); if (aim) this.view.combat.warn(id, w.biome, ...aim, m === 'wind' ? Math.min(1, t / (s.wind + (s.shape === 'leap' ? s.act : 0))) : Math.min(1, (s.wind + t) / (s.wind + s.act)));
      if (m === 'stun' && Math.random() < dt * 9) this.view.fx.stars(x, top + 1.5, z, now); if (m === 'lunge' && w.biome === 'amber' && Math.random() < dt * 40) this.view.fx.dust(x, z, '#ffb060', 1, 0.8, 0.2); if (m === 'wind' && s.shape === 'orb' && Math.random() < dt * 24) this.view.fx.gather(x, top, z, '#8cffd0');
      if (burning && Math.random() < dt * 26) this.view.fx.ember(x, top + 0.5, z, Math.random() < 0.5 ? '#ffb040' : '#ff6a30', 0.13, 1.6); if (e[11] & 16 && Math.random() < dt * 16) this.view.fx.ember(x, top + 0.7, z, '#e8405a', 0.09, -1.4); if (e[11] & 32 && Math.random() < dt * 12) this.view.fx.ember(x, top + 1.1, z, '#8cf8c8', 0.1, 1.1); if (held && Math.random() < dt * 7) this.view.magic.spikes(x, z, 0.5, '#4f8a4a', 2, 0.6, 0.55);
      if (e[7] < full || m !== 'idle') this.bars.set(id, { x, z, y: 1.75 + leap, k: e[7] / full, cls: (e[11] & 64 ? 'kin ' : '') + (iced ? 'foe iced' : m === 'stun' ? 'foe dazed' : 'foe'), tag: 'Lv ' + e[10] }); else if (e[11] & 64) this.bars.set(id, { x, z, y: 1.75, k: 0, cls: 'kin calm' }); if (e[11] & 64 && Math.random() < dt * 5) this.view.fx.ember(x + (Math.random() - 0.5) * 0.6, top + 1.3, z, '#ff9cc4', 0.08, 0.7); }
    for (const b of B.bs) { if (BOLTS[b[1]] === 'image') { this.mirror(b[0], b[6], b[2], b[3], b[4], b[5], now, dt, B.ps); continue; } const a = A.bs.find(q => q[0] === b[0]), x = a ? mix(a[2], b[2], k) : b[2], z = a ? mix(a[3], b[3], k) : b[3]; this.view.magic.bolt(b[0], b[1], x, z, b[4], b[5], now, dt, b[6]); }
    for (const b of B.os) { const a = A.os.find(q => q[0] === b[0]), x = a ? mix(a[1], b[1], k) : b[1], z = a ? mix(a[2], b[2], k) : b[2]; this.view.combat.orb(b[0], x, z, b[5] === 1, now); }
    for (const e of B.ks) { const o = A.ks.find(q => q[0] === e[0]) ?? e, x = mix(o[3], e[3], k), z = mix(o[4], e[4], k), id = 'k' + e[0], { w, key } = this.walk(id, x, z, e[5], e[6]), { dir, flip } = mirrored(key); const top = this.view.actors.draw(id, { beast: KINDS[e[1]], coat: e[2] as Coat }, x, z, { cell: e[9] ? beastCell('move', Math.floor(w.d * 4), dir) : beastCell('stun', Math.floor(now * 1.4), dir), flip, flash: e[9] ? 0 : 0.1 + 0.08 * Math.sin(now * 5), lift: 0, settle: 16 }, dt); if (!e[9]) { this.bars.set(id, { x, z, y: 1.8, k: 1 - e[7] / KNEEL, cls: 'kneel', tag: 'Lv ' + e[8] }); if (Math.random() < dt * 7) this.view.fx.ember(x + (Math.random() - 0.5) * 0.7, top + 0.5, z, '#ff9cc4', 0.09, 0.9); } }
    for (const e of B.ms) { const o = A.ms.find(q => q[0] === e[0] && Math.hypot(q[3] - e[3], q[4] - e[4]) < 3) ?? e, m = e[7], x = mix(o[3], e[3], k), z = mix(o[4], e[4], k), moving = Math.hypot(e[3] - o[3], e[4] - o[4]) > 0.01, kind = KINDS[e[1]], id = 'b' + e[0], { w, key } = this.walk(id, x, z, e[5], e[6]), { dir, flip } = mirrored(key), down = m === 'down', anim: BeastAnim = down ? 'stun' : m === 'wind' || m === 'lunge' ? m : moving ? 'move' : 'idle', f = anim === 'move' ? Math.floor(w.d * 5.5) : anim === 'idle' ? Math.floor(now * 5) : anim === 'wind' ? (e[8] > 8 ? 1 : 0) : anim === 'lunge' ? Math.floor(now * 24) : 0;
      const top = this.view.actors.draw(id, { beast: kind, coat: 3 + e[2] as Coat, seat: e[0] }, x, z, { cell: beastCell(anim, f, dir), flip, flash: down ? 0 : m === 'wind' ? 0.12 : 0, tint: down ? '#9a90b0' : undefined, lift: m === 'lunge' && kind === 'frost' ? Math.sin(Math.min(1, e[8] / WAYS.frost.act) * Math.PI) * 1.1 : 0, settle: 16 }, dt);
      if (down) { this.bars.set(id, { x, z, y: 1.1, k: e[13] / AID, cls: 'aid', tag: `${e[14]} ${e[12]}` }); if (Math.random() < dt * 5) this.view.fx.ember(x, top + 0.4, z, '#c8b8e8', 0.08, 0.7); } else if (e[9] < e[10]) this.bars.set(id, { x, z, y: 1.15, k: e[9] / e[10], cls: 'mate' }); }
    for (const d of B.dr) this.view.loot.show(d[0], d[1], d[2], d[3], d[4], this.host.net.me?.b.k ?? 0, now);
    for (const k of this.aims.keys()) if (!this.foes.has(k)) this.aims.delete(k);
    for (const [k, w] of this.walks) if (w.used) w.used = false; else this.walks.delete(k);
  }
  /** The image a back step leaves: its owner's own likeness, standing still and slightly see-through. */
  private mirror(id: number, own: number, x: number, z: number, fx: number, fy: number, now: number, dt: number, ps: Snap['ps']) {
    const me = this.host.net.me, p = ps.find(q => q[0] === own), look = p ? p[17] : me?.id === own ? lookOf(me.b) : null; if (look === null) return;
    this.view.actors.draw('m' + id, { look, seat: own, weapon: p ? p[13] : armOf(me!.b, me!.arm) }, x, z, { cell: heroCell('idle', Math.floor(now * 5) % 6, heroDir(facing(fx, fy))), flip: false, flash: 0.22 + 0.08 * Math.sin(now * 9), tint: '#c8b0ff', lift: 0, settle: 16, thin: true }, dt); if (Math.random() < dt * 10) this.view.fx.ember(x, this.host.world.height(x, z) + 0.6, z, '#d8c0ff', 0.08, 1);
  }
  private event(e: Ev) {
    const mine = e.by === this.host.net.me?.id, { fx } = this.view;
    switch (e.k) {
      case 'hit': if (e.weak === -2) { fx.spark(e.x, e.y, '#c8c0d4', 3); this.float(HIT.immune, 'dull', e.x, e.y); break; } fx.spark(e.x, e.y, e.crit ? '#ffd050' : '#ffffff', e.crit ? 9 : 5); fx.burst(e.x, e.y, e.crit ? '#ffe27a' : '#ffb0a0', e.crit ? 10 : 5); this.tally(e.n, (e.crit ? 'crit' : '') + (e.el === undefined ? '' : ' e' + e.el) + (e.weak === 1 ? ' weak' : e.weak === -1 ? ' dull' : ''), e.x, e.y, e.weak === 1 ? HIT.weak : e.weak === -1 ? HIT.resisted : ''); if (mine) { const big = e.crit || e.weak === 1 || this.host.net.me!.act === 'spin' || this.host.net.me!.combo === 2; this.view.shake = Math.min(1, this.view.shake + (big ? 0.5 : 0.28)); this.hold(big ? 0.075 : 0.045); } break;
      case 'kill': fx.burst(e.x, e.y, '#f7dcc0', 18, 6); fx.dust(e.x, e.y, '#fff4e4', 14, 2.6, 0.36); if (mine) this.hold(0.09); break;
      case 'hurt': fx.burst(e.x, e.y, '#ff5a6a', 8); this.float(String(e.n), 'bad', e.x, e.y); if (mine) { this.hurt = 1; this.view.shake = 0.8; } break;
      case 'parry': fx.spark(e.x, e.y, '#fff3b0', 12); fx.burst(e.x, e.y, '#fff3b0', 12, 6); this.float('Parry', 'crit', e.x, e.y); if (mine) { this.hold(0.1); this.view.shake = Math.min(1, this.view.shake + 0.45); } break;
      case 'block': fx.spark(e.x, e.y, '#c8dcff', 4); this.float('Block', '', e.x, e.y); if (mine) this.view.shake = Math.min(1, this.view.shake + 0.25); break;
      case 'break': fx.burst(e.x, e.y, '#c8dcff', 12, 5); this.float('Guard broken', 'bad', e.x, e.y); break;
      case 'daze': this.float('Dazed', 'good', e.x, e.y); fx.spark(e.x, e.y, '#ffe27a', 8); break;
      case 'alert': this.float('!', 'crit', e.x, e.y); break;
      case 'crash': fx.dust(e.x, e.y, '#ffe0b0', 16, 3, 0.36); this.float('Dazed', 'good', e.x, e.y); this.rumble(e, 0.5); break;
      case 'land': fx.dust(e.x, e.y, '#eef8ff', 18, 4.2, 0.32); fx.burst(e.x, e.y, '#a8e4ff', 12, 5, 0.2); this.rumble(e, 0.35); break;
      case 'pop': fx.burst(e.x, e.y, '#8cffd0', 9, 3); break;
      case 'up': fx.burst(e.x, e.y, '#b8f08a', 24, 5); this.float('Back up', 'good', e.x, e.y); break;
      case 'down': fx.dust(e.x, e.y, '#e8d8ff', 14, 2, 0.34); break;
      case 'mastery': if (mine) { const w = Math.floor(e.n / 100), r = e.n % 100, tier = TIERS.find(t => t[0] === r); if (tier) { this.say(tier[1](w), `${WEAPONS[w].name} mastery ${r}`); fx.burst(e.x, e.y, '#ffe27a', 18, 5); } else this.float(`${WEAPONS[w].name} ${r}`, 'good', e.x, e.y); this.saveAt = 0; } break;
      case 'level': this.view.magic.beam(e.x, e.y, '#ffe49a'); if (mine) { this.say('Level ' + e.n, this.host.net.me!.b.k < 0 ? 'One skill point to spend' : 'One skill point and one tree point'); this.saveAt = 0; } break;
      case 'echo': if (mine) this.float(`${ELEMENTS[e.el!].name} echo ${e.n} of 3`, 'e' + e.el, e.x, e.y); break;
      case 'awake': this.view.magic.beam(e.x, e.y, TINTS[e.el!]); if (mine) { this.say(ELEMENTS[e.el!].name + ' answers', 'You can now learn its magic'); this.saveAt = 0; } break;
      case 'cast': fx.burst(e.x, e.y, TINTS[e.el!], 8, 3); break;
      case 'blast': if (e.n === -1) this.view.magic.field(e.x, e.y, e.r!, BLOOM.pulses * BLOOM.every / HZ); else if (e.n < 0) fx.burst(e.x, e.y, '#fff0d8', 4, 2); else { const look = BLASTS[e.n]; this.view.magic.blast(look, e.x, e.y, e.r ?? 1, e.el); if (look === 'slam') this.rumble(e, mine ? 0.8 : 0.4); else if (look === 'flame' || look === 'burst' || look === 'bash' || look === 'sun' || (look === 'coil' && e.r! < 3) || (look === 'dark' && e.r! < 3)) this.rumble(e, 0.4); } break;
      case 'heal': this.float('+' + e.n, 'good', e.x, e.y); fx.burst(e.x, e.y, '#b8f08a', 5, 2); break;
      case 'ward': if (e.n === 1) { this.view.magic.ring(e.x, e.y, 1.4, '#a8e8ff'); } else { fx.burst(e.x, e.y, '#c8f0ff', e.n ? 8 : 20, 4); this.float(e.n ? 'Warded' : 'Ward broken', 'e2', e.x, e.y); } break;
      case 'freeze': this.view.magic.spikes(e.x, e.y, 0.6, '#a8dcf8', 6, 1.1, 0.8); fx.burst(e.x, e.y, '#d8f6ff', 12, 3); this.float('Frozen', 'e2', e.x, e.y); break;
      case 'spring': this.view.magic.beam(e.x, e.y, '#b8f08a'); this.float('Second Spring', 'good', e.x, e.y); break;
      case 'found': if (mine) { this.say(LANDMARKS[e.n].name, LANDMARKS[e.n].kind === 'hollow' ? 'Secret found. Health and mana restored' : 'Discovered'); this.saveAt = 0; } break;
      case 'way': fx.burst(e.x, e.y, '#9ff4ff', 26, 5); if (mine) { this.say(LANDMARKS[e.n].name, 'Waystone touched. Health restored.'); this.saveAt = 0; this.onWay(); } break;
      case 'loot': if (mine) { const r = Math.floor(e.n / 100); fx.burst(e.x, e.y, RARITY[r], 8 + r * 5, 3 + r * 0.6); if (r >= 2) this.view.magic.ring(e.x, e.y, 1 + r * 0.3, RARITY[r], 0.4); if (r >= 3) { this.view.magic.beam(e.x, e.y, RARITY[r]); this.say(BASES[e.n % 100].name, `${RARITIES[r]} find`); } else this.float(BASES[e.n % 100].name, 'found r' + r, e.x, e.y); } break;
      case 'kneel': fx.burst(e.x, e.y, '#ffb0d0', 16, 4); if (mine) { this.hold(0.09); this.say(...KIN.kneels); } break;
      case 'tamed': fx.burst(e.x, e.y, '#ff9cc4', 26, 5); this.view.magic.beam(e.x, e.y, '#ffb8d4'); if (mine) { const q = this.host.net.me!.pets.at(-1); if (q) this.say(...KIN.tamed(q.n, e.n === 1)); this.saveAt = 0; } break;
      case 'shy': fx.dust(e.x, e.y, '#fff4e4', 10, 3); if (mine) this.say(...KIN.shy); break;
      case 'felled': fx.dust(e.x, e.y, '#e8d8ff', 12, 2, 0.3); if (mine) { this.say(...KIN.felled(this.mate)); this.saveAt = 0; } break;
      case 'lost': fx.burst(e.x, e.y, '#d8c8ff', 20, 2.4); if (mine) { this.say(...KIN.lost(this.mate)); this.saveAt = 0; } break;
      case 'grown': fx.burst(e.x, e.y, '#ffe49a', 14, 4); if (mine) { const q = this.host.net.me!.pets.find(q => q.i === this.host.net.me!.side), t = q && TALENTS[kindOfPet(q)].find(t => t.lv === e.n); if (q && t) this.say(`${q.n} learned ${t.name}`, t.text); else this.float('Lv ' + e.n, 'good', e.x, e.y); } break;
      case 'stuff': if (mine) this.float(`+${e.n % 1000} ${STUFF[Math.floor(e.n / 1000)]}`, 'found', e.x, e.y); break;
      case 'full': if (mine) this.say(FOUND.full, FOUND.fullSub(BAG)); break;
    }
  }
  /** Name of the companion at our side, kept for the moment after it is gone. */ private mate = '';
  private hold(s: number) { this.stop = Math.max(this.stop, s); }
  private rumble(e: Ev, k: number) { this.rumbleAt(e.x, e.y, k); }
  private rumbleAt(x: number, z: number, k: number) { const d = Math.hypot(x - this.at.x, z - this.at.z); if (d < 8) this.view.shake = Math.max(this.view.shake, k * (1 - d / 8)); }
  private say(title: string, sub: string) { this.toast = { id: ++this.toastId, title, sub }; this.toastEnd = performance.now() + 3200; }
  /** Quick hits on one creature add up in a single number instead of piling into an unreadable stack. */
  private tally(n: number, cls: string, x: number, z: number, word = '') { const f = this.floats.find(f => f.n !== undefined && f.t < 0.3 && Math.hypot(f.ox! - x, f.z - z) < 0.55); if (!f) { this.float(String(n), cls, x, z); Object.assign(this.floats.at(-1)!, { n, ox: x }); if (word) this.floats.at(-1)!.el.dataset.word = word; return; } if (word) f.el.dataset.word = word; f.n! += n; f.el.textContent = String(f.n); if (cls.includes('crit') || !f.el.className.includes('crit')) f.el.className = 'float ' + cls; f.t = 0; }
  private float(text: string, cls: string, x: number, z: number) { const el = document.createElement('b'); el.className = 'float ' + cls; el.textContent = text; this.layer.append(el); this.floats.push({ el, x: x + (Math.random() - 0.5) * 0.5, y: this.host.world.height(x, z) + 2.1, z, t: 0 }); if (this.floats.length > 24) this.floats.shift()!.el.remove(); }
  /** Damage numbers, and arrows at the screen edge that point to party members out of view. */
  private overlay(dt: number, party: [number, number, number][], x: number, z: number) {
    this.floats = this.floats.filter(f => { f.t += dt; if (f.t > 0.8) { f.el.remove(); return false; } const [sx, sy] = this.view.project(f.x, f.y + f.t * 1.1, f.z); f.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - f.t) * 4})`; f.el.style.opacity = String(Math.min(1, (0.8 - f.t) * 4)); return true; });
    for (const [k, b] of this.bars) { let el = this.barEls.get(k); if (!el) { el = document.createElement('div'); el.append(document.createElement('i'), document.createElement('small')); this.layer.append(el); this.barEls.set(k, el); } const [sx, sy] = this.view.project(b.x, this.host.world.height(b.x, b.z) + b.y, b.z); if (el.className !== 'mark ' + b.cls) el.className = 'mark ' + b.cls; el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%)`; (el.firstChild as HTMLElement).style.width = Math.min(1, b.k) * 100 + '%'; if (el.lastChild!.textContent !== (b.tag ?? '')) el.lastChild!.textContent = b.tag ?? ''; }
    for (const [k, el] of this.barEls) if (!this.bars.has(k)) { el.remove(); this.barEls.delete(k); }
    const { w, h } = this.view.size, seen = new Set<number>(), y = this.host.world.height(x, z);
    for (const [id, px, pz] of party) {
      const far = Math.hypot(px - x, pz - z), k = Math.min(1, 14 / (far || 1)), [cx, cy] = this.view.project(x, y + 1, z), [tx, ty] = this.view.project(x + (px - x) * k, y + 1, z + (pz - z) * k), [ax, ay] = far < 22 ? this.view.project(px, this.host.world.height(px, pz) + 1, pz) : [-1, -1];
      if (ax > 0 && ay > 0 && ax < w && ay < h) continue; seen.add(id); let el = this.arrows.get(id); if (!el) { el = document.createElement('div'); el.className = 'arrow'; el.dataset.c = String(id % 4); el.append(document.createElement('i'), document.createElement('span')); this.layer.append(el); this.arrows.set(id, el); }
      const dx = tx - cx, dy = ty - cy, m = 46, s = Math.min(Math.abs((dx > 0 ? w - m - cx : cx - m) / (dx || 1e-6)), Math.abs((dy > 0 ? h - m - cy : cy - m) / (dy || 1e-6))); el.style.transform = `translate(${cx + dx * s}px,${cy + dy * s}px) translate(-50%,-50%)`; (el.firstChild as HTMLElement).style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; el.lastChild!.textContent = String(Math.round(far));
    }
    for (const [id, el] of this.arrows) if (!seen.has(id)) { el.remove(); this.arrows.delete(id); }
  }
  publish() {
    const { net } = this.host, me = net.me, s = net.snaps[net.snaps.length - 1]; if (!me || !s) return; const region = this.host.world.region(me.x, me.y).name, now = performance.now();
    if (region !== this.place) { if (this.place && !this.toast) this.say(region, 'Entering'); this.place = region; } if (this.toast && now > this.toastEnd) this.toast = null;
    const pet = me.pets.find(q => q.i === me.side); if (pet) this.mate = pet.n; const near = me.act === 'idle' ? s.ks.filter(q => !q[9]).map(q => ({ q, d: Math.hypot(q[3] - me.x, q[4] - me.y) })).sort((a, b) => a.d - b.d)[0] : undefined, fallen = s.ms.find(q => q[7] === 'down' && Math.hypot(q[3] - me.x, q[4] - me.y) < REVIVE_RANGE)?.[14];
    this.hud = { pets: me.pets, side: pet ? me.side : 0, vigor: me.vigor, fall: Math.ceil(me.fall / HZ), tame: near && near.d < TAME_RANGE ? tameAt(me.mats, me.pets.length, near.q[8], near.q[2] > 0) : null, bag: me.bag, box: me.box, mats: me.mats, town: this.host.practice || inTown(me.x, me.y), spot: me.act === 'idle' ? spotAt(me.x, me.y) : null, hp: me.hp, maxHp: me.maxHp, sta: me.sta, winded: me.winded, act: me.act, b: me.b, arm: me.arm, flow: me.flow, relay: me.relay, mp: me.mp, maxMp: me.maxMp, wait: me.b.s.map(i => i < 0 ? 0 : me.cds[i] / HZ), cost: me.b.s.map(i => i < 0 ? 0 : costOf(me, i)), ult: me.ult, points: points(me.b), grow: growing(me.b), practice: this.host.practice, weak: this.host.weak, respec: this.host.practice || waystoneNear(me.x, me.y) >= 0, x: me.x, y: me.y, found: me.found, ways: me.ways, home: me.home, at: me.act === 'idle' ? waystoneNear(me.x, me.y) : -1, region, hour: hourOf(s.clock), party: s.ps.map(p => ({ id: p[0], name: p[1], hp: p[10] / p[11], lv: p[15], x: p[2], y: p[3], down: p[7] === 'down' })), help: me.act === 'idle' ? s.ps.find(p => p[7] === 'down' && Math.hypot(p[2] - me.x, p[3] - me.y) < REVIVE_RANGE)?.[1] ?? fallen ?? null : null, waiting: me.act === 'down' && me.wake > 200, away: s.aw, status: this.host.status, device: this.input.device, toast: this.toast, saved: this.saved,
      stats: this.opts.stats ? `${Math.round(this.fps)} fps, ${this.view.renderer.info.render.calls} draws, ${this.view.chunks.size} chunks, quality ${['low', 'medium', 'high'][this.view.quality]}${this.solo ? '' : `, ${Math.round(net.ping)} ms`}` : '' };
    for (const f of this.listeners) f();
  }
}
