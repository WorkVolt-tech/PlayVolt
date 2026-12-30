// One journey on screen: ticks the host, draws the result, and publishes a small HUD state for React.
import { LANDMARKS } from '../sim/atlas.ts'; import { CHARGE, HZ, SPIN, SWING, type Act } from '../sim/player.ts'; import { waystoneNear, type Ev } from '../sim/sim.ts'; import type { Command, EnemyRow } from '../net/protocol.ts';
import type { Host, Status } from '../net/hosts.ts'; import { DELAY } from '../net/prediction.ts'; import { Input, type Device } from './input.ts'; import { View, type Quality } from './view.ts'; import { Explored } from './explored.ts'; import { hourOf } from './sky.ts'; import { store, type Options } from './storage.ts';
export interface PartyMember { id: number; name: string; hp: number; x: number; y: number }
export interface Hud { hp: number; maxHp: number; sta: number; winded: boolean; act: Act; mastery: number; x: number; y: number; found: number; ways: number; home: number; at: number; region: string; hour: number; party: PartyMember[]; away: string[]; status: Status; device: Device; toast: { id: number; title: string; sub: string } | null; saved: boolean; stats: string }
const facing = (x: number, y: number): [row: number, flip: boolean] => Math.abs(x) > Math.abs(y) * 0.9 ? [2, x < 0] : [y > 0 ? 0 : 1, false];
const TURN: [number, boolean][] = [[0, false], [2, false], [1, false], [2, true]];
const frameOf = (act: Act, t: number, gait: number, combo: number, now: number) => { switch (act) { case 'swing': return t < SWING[combo].a ? 6 : t < SWING[combo].b + 2 ? 7 : 8; case 'spin': return 7; case 'charge': return 6; case 'block': return 9; case 'dodge': return 10 + (t >> 2 & 3); case 'hop': return 3; case 'hurt': return 14; case 'down': return 15; default: return gait ? 2 + (Math.floor(now * (gait === 2 ? 14 : 9)) & 3) : Math.floor(now * 1.8) & 1; } };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
interface Float { el: HTMLElement; x: number; y: number; z: number; t: number }

export class Game {
  readonly host: Host; readonly view: View; readonly input: Input; readonly explored = new Explored(); hud: Hud | null = null; onReady: () => void = () => {}; onCut: () => void = () => {}; onWay: () => void = () => {};
  frames = 0; readonly cpu: number[] = [];
  private listeners = new Set<() => void>(); private layer: HTMLElement; private solo: boolean; private mapKey: string; private paused = false; private raf = 0; private off = new AbortController(); private opts: Options;
  private last = performance.now(); private acc = 0; private viewTick = 0; private hurt = 0; private stop = 0; private at = { x: NaN, z: 0 }; private vel = { x: 0, z: 0 }; private fps = 60; private slow = 0; private warm = 0; private floats: Float[] = []; private arrows = new Map<number, HTMLElement>(); private acts = new Map<number, string>(); private dust = 0; private saveAt = 0; private saved = true; private toastId = 0; private toast: Hud['toast'] = null; private toastEnd = 0; private place = '';
  constructor(canvas: HTMLCanvasElement, layer: HTMLElement, host: Host, opts: Options) {
    this.host = host; this.layer = layer; this.opts = opts; this.solo = host.code === null; this.mapKey = host.code ?? 'solo'; this.explored.decode(store.loadMap(this.mapKey));
    this.view = new View(canvas, host.world, matchMedia('(prefers-reduced-motion: reduce)').matches); this.setOptions(opts); this.input = new Input(canvas); this.input.onDevice = () => this.publish();
    const o = { signal: this.off.signal }; addEventListener('resize', () => this.view.resize(), o); addEventListener('pagehide', () => this.save(), o); document.addEventListener('visibilitychange', () => { this.last = performance.now(); if (document.visibilityState === 'hidden') { this.input.clear(); this.save(); } }, o);
    this.raf = requestAnimationFrame(this.frame);
  }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.hud;
  setOptions(o: Options) { this.opts = o; this.slow = this.warm = 0; if (o.quality !== 'auto') this.view.setQuality(o.quality); }
  /** While a menu is open the character ignores input. Solo time also stops; co-op time cannot. */
  setMenu(open: boolean) { this.input.enabled = !open; this.input.clear(); this.paused = open && this.solo; this.last = performance.now(); }
  command(c: Command) { this.host.command(c); if (this.solo) { this.host.step(); this.host.step(); this.host.step(); } }
  /** Same test the server applies before it allows a return to the last waystone. */
  inFight() { const s = this.host.net.snaps.at(-1); return Boolean(s?.es.some(e => e[5] !== 'idle' && Math.hypot(e[1] - s.me.x, e[2] - s.me.y) < 10)); }
  save() { const s = this.host.save(); if (s) this.saved = store.saveSolo(s); if (this.explored.changed) { store.saveMap(this.mapKey, this.explored.encode()); this.explored.changed = false; } }
  private closed = false;
  close(leave: boolean) { if (this.closed) return; this.closed = true; this.save(); cancelAnimationFrame(this.raf); this.off.abort(); this.input.dispose(); this.host.close(leave); this.view.dispose(); this.layer.replaceChildren(); this.listeners.clear(); }

  private frame = (t: number) => {
    this.raf = requestAnimationFrame(this.frame); const raw = Math.max(0, (t - this.last) / 1000), dt = Math.min(0.1, raw), now = t / 1000, began = performance.now(), { net } = this.host; this.last = t;
    const intent = this.input.read(); if (this.paused) return;
    this.acc = Math.min(this.acc + dt * HZ, 6); while (this.acc >= 1) { this.acc--; net.tick(...intent); this.host.step(); }
    for (const e of net.events.splice(0)) this.event(e);
    const me = net.me; if (!me) return;
    this.stop = Math.max(0, this.stop - dt); this.hurt = Math.max(0, this.hurt - dt * 2.2);
    const k = this.stop ? 0 : this.acc, x = mix(net.prev.x, me.x, k) + net.err.x, z = mix(net.prev.y, me.y, k) + net.err.y, first = Number.isNaN(this.at.x);
    if (first || Math.hypot(x - this.at.x, z - this.at.z) > 5) { this.view.cut(x, z); this.vel.x = this.vel.z = 0; if (first) { this.onReady(); if (this.solo && me.found === 1) this.say(LANDMARKS[0].name, 'Follow any road to explore'); } else this.onCut(); }
    else if (dt > 0) { this.vel.x = (x - this.at.x) / dt; this.vel.z = (z - this.at.z) / dt; }
    this.at.x = x; this.at.z = z;
    const y = this.hero(me.id, x, z, me.fx, me.fy, me.gait, me.act, me.t, me.combo, now, dt); this.others(now, dt); this.view.actors.sweep(); this.view.stream(x, z); this.explored.reveal(x, z);
    const s = net.snaps[net.snaps.length - 1]; this.view.render({ dt, now, x, z, y, vx: this.vel.x, vz: this.vel.z, clock: s.clock, hurt: this.hurt }); this.overlay(dt, s.ps.map(p => [p[0], p[2], p[3]]), x, z);
    if (this.cpu.push(performance.now() - began) > 1200) this.cpu.shift(); this.adapt(raw); if (now > this.saveAt) { this.saveAt = now + 5; this.save(); } if (this.frames++ % 6 === 0) this.publish();
  };
  /** Automatic quality steps down on slower devices, and never bounces back up mid-session. */
  private adapt(raw: number) { this.fps += (1 / Math.max(raw, 0.001) - this.fps) * 0.05; if (this.opts.quality !== 'auto' || ++this.warm < 120 || document.visibilityState !== 'visible') return; this.slow = this.fps < 45 ? this.slow + 1 : 0; if (this.slow > 90 && this.view.quality > 0) { this.view.setQuality((this.view.quality - 1) as Quality); this.slow = this.warm = 0; } }

  private hero(id: number, x: number, z: number, fx: number, fy: number, gait: number, act: Act, t: number, combo: number, now: number, dt: number) {
    const [row, flip] = act === 'spin' && t < SPIN.b ? TURN[t >> 1 & 3] : facing(fx, fy), hop = act === 'hop', fxs = this.view.fx;
    const y = this.view.actors.draw('p' + id, id, x, z, { frame: frameOf(act, t, gait, combo, now), row, flip, flash: act === 'charge' && t > CHARGE ? 0.35 + Math.sin(now * 30) * 0.25 : 0, lift: hop ? Math.sin(Math.min(1, t / 22) * Math.PI) * 0.9 : 0, settle: hop ? 9 : 16 }, dt);
    const key = act + (act === 'swing' ? combo : ''), was = this.acts.get(id);
    if (was !== key) {
      this.acts.set(id, key); const a = Math.atan2(fy, fx); if (act === 'swing') fxs.slash(x, y, z, a, SWING[combo].reach, combo === 2 ? 3.4 : 2.5, combo === 2 ? '#ffe0a0' : '#bfeaff', combo === 1);
      if (act === 'spin') { fxs.slash(x, y, z, a, SPIN.reach, 6.2, '#ffd27a', false); fxs.burst(x, z, '#ffd27a', 14); } if (act === 'dodge') fxs.burst(x, z, '#d9cfb0', 5, 2, 0.2); if (was === 'hop') fxs.burst(x, z, '#d9cfb0', 9, 2.5, 0.1);
    }
    if (gait === 2 && now > this.dust) { this.dust = now + 0.12; fxs.burst(x - fx * 0.3, z - fy * 0.3, '#d9cfb0', 2, 1.2, 0.1); }
    return y;
  }
  private others(now: number, dt: number) {
    const { snaps } = this.host.net, top = snaps[snaps.length - 1].tick, goal = top - DELAY; this.viewTick = Math.abs(goal - this.viewTick) > 20 ? goal : this.viewTick + dt * HZ + (goal + 1.5 - this.viewTick) * 0.04;
    const pair = this.host.net.around(this.viewTick); if (!pair) return; const [A, B, k] = pair;
    for (const p of B.ps) { let o = A.ps.find(q => q[0] === p[0]) ?? p; if (Math.hypot(p[2] - o[2], p[3] - o[3]) > 3) o = p; this.hero(p[0], mix(o[2], p[2], k), mix(o[3], p[3], k), p[4], p[5], p[6], p[7], p[8], p[9], now, dt); }
    for (const e of B.es) { const o: EnemyRow = A.es.find(q => q[0] === e[0]) ?? e, m = e[5], moving = Math.hypot(e[1] - o[1], e[2] - o[2]) > 0.01; this.view.actors.draw('e' + e[0], 'sprout', mix(o[1], e[1], k), mix(o[2], e[2], k), { frame: m === 'wind' ? 4 : m === 'lunge' ? 5 : m === 'stun' ? 6 : moving ? 2 + (Math.floor(now * 8) & 1) : Math.floor(now * 2) & 1, row: 0, flip: e[3] < 0, flash: e[8] > 2 ? 1.4 : m === 'wind' ? 0.25 + 0.25 * Math.sin(now * 28) : 0, lift: m === 'lunge' ? 0.25 : moving ? Math.abs(Math.sin(now * 12)) * 0.12 : 0, settle: 16 }, dt); }
  }
  private event(e: Ev) {
    const mine = e.by === this.host.net.me?.id, { fx } = this.view;
    switch (e.k) {
      case 'hit': fx.burst(e.x, e.y, e.crit ? '#ffe27a' : '#ff8d8d', e.crit ? 12 : 7); this.float(String(e.n), e.crit ? 'crit' : '', e.x, e.y); if (mine) { this.view.shake = Math.min(1, this.view.shake + (e.crit ? 0.5 : 0.28)); this.stop = 0.045; } break;
      case 'kill': fx.burst(e.x, e.y, '#f7dcc0', 22, 6); break;
      case 'hurt': fx.burst(e.x, e.y, '#ff5a6a', 8); this.float(String(e.n), 'bad', e.x, e.y); if (mine) { this.hurt = 1; this.view.shake = 0.8; } break;
      case 'parry': fx.burst(e.x, e.y, '#fff3b0', 18, 6); this.float('Parry', 'crit', e.x, e.y); break;
      case 'block': this.float('Block', '', e.x, e.y); break;
      case 'mastery': if (mine) this.float('Sword mastery ' + e.n, 'good', e.x, e.y); break;
      case 'found': if (mine) { this.say(LANDMARKS[e.n].name, 'Discovered'); this.saveAt = 0; } break;
      case 'way': fx.burst(e.x, e.y, '#9ff4ff', 26, 5); if (mine) { this.say(LANDMARKS[e.n].name, 'Waystone touched. Health restored.'); this.saveAt = 0; this.onWay(); } break;
    }
  }
  private say(title: string, sub: string) { this.toast = { id: ++this.toastId, title, sub }; this.toastEnd = performance.now() + 3200; }
  private float(text: string, cls: string, x: number, z: number) { const el = document.createElement('b'); el.className = 'float ' + cls; el.textContent = text; this.layer.append(el); this.floats.push({ el, x: x + (Math.random() - 0.5) * 0.5, y: this.host.world.height(x, z) + 2.1, z, t: 0 }); if (this.floats.length > 24) this.floats.shift()!.el.remove(); }
  /** Damage numbers, and arrows at the screen edge that point to party members out of view. */
  private overlay(dt: number, party: [number, number, number][], x: number, z: number) {
    this.floats = this.floats.filter(f => { f.t += dt; if (f.t > 0.8) { f.el.remove(); return false; } const [sx, sy] = this.view.project(f.x, f.y + f.t * 1.1, f.z); f.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - f.t) * 4})`; f.el.style.opacity = String(Math.min(1, (0.8 - f.t) * 4)); return true; });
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
    this.hud = { hp: me.hp, maxHp: me.maxHp, sta: me.sta, winded: me.winded, act: me.act, mastery: me.mastery, x: me.x, y: me.y, found: me.found, ways: me.ways, home: me.home, at: me.act === 'idle' ? waystoneNear(me.x, me.y) : -1, region, hour: hourOf(s.clock), party: s.ps.map(p => ({ id: p[0], name: p[1], hp: p[10], x: p[2], y: p[3] })), away: s.aw, status: this.host.status, device: this.input.device, toast: this.toast, saved: this.saved,
      stats: this.opts.stats ? `${Math.round(this.fps)} fps, ${this.view.renderer.info.render.calls} draws, ${this.view.chunks.size} chunks, quality ${['low', 'medium', 'high'][this.view.quality]}` : '' };
    for (const f of this.listeners) f();
  }
}
