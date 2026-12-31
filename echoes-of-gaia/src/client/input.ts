// Keyboard, mouse, touch and gamepad all become the same intent: a direction and a button mask.
import { ACTS, MASK, PAD_MENU, binds, meet, waiting, type Act } from './binds.ts';
const codes = (kind: 'keys' | 'pad', code: string): Act | undefined => ACTS[kind].find(a => binds[kind][a].includes(code)), PAGES: readonly Act[] = ['map', 'hero', 'notes'];
const DEAD = 0.18;
export type Intent = [x: number, y: number, buttons: number];
export type Device = 'keys' | 'touch' | 'pad';
/** Radial dead zone, rescaled so movement starts from zero at its edge. */
export function deadzone(x: number, y: number): [number, number] { const l = Math.hypot(x, y); if (l < DEAD) return [0, 0]; const k = Math.min(1, (l - DEAD) / (0.95 - DEAD)) / l; return [x * k, y * k]; }

export class Input {
  readonly touch = { x: 0, y: 0, btn: 0 }; device: Device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys'; enabled = true;
  onMenu: () => void = () => {}; onMap: () => void = () => {}; onHero: () => void = () => {}; onNotes: () => void = () => {}; onDevice: (d: Device) => void = () => {};
  /** Presses no game tick has used yet. A quick tap still counts when it falls between two ticks. */ private taps = 0;
  private keys = new Set<string>(); private padWas = 0; private padHeld = 0; private muted = 0; private live = true; private magic = false; private off = new AbortController();
  constructor(canvas: HTMLElement) {
    const o = { signal: this.off.signal };
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input')) return;
      if (e.code === 'Escape' && !e.repeat) { this.onMenu(); return; } const act = codes('keys', e.code), native = /^(Enter|Space|Arrow)/.test(e.code);
      if (act && PAGES.includes(act) && !e.repeat && (this.enabled || !native)) { e.preventDefault(); this.page(act); return; }   // in a menu, these keys belong to the menu
      if (!this.enabled || !act || (e.repeat && !this.keys.has(e.code))) return; if (e.code !== 'Enter') e.preventDefault(); this.use('keys'); this.keys.add(e.code); if (!e.repeat) this.taps |= MASK[act] ?? 0;
    }, o);
    addEventListener('keyup', e => this.keys.delete(e.code), o); addEventListener('blur', () => this.clear(), o);
    canvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }, o); canvas.addEventListener('contextmenu', e => e.preventDefault(), o);
    canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { this.use('keys'); const c = 'Mouse' + e.button, act = codes('keys', c); if (act && PAGES.includes(act)) this.page(act); else if (act) { this.keys.add(c); this.taps |= MASK[act] ?? 0; } } else this.use('touch'); }, o);
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse') for (const c of this.keys) if (c.startsWith('Mouse')) this.keys.delete(c); }, o);
  }
  private page(a: Act) { (a === 'map' ? this.onMap : a === 'hero' ? this.onHero : this.onNotes)(); }
  press(mask: number) { this.touch.btn |= mask; this.taps |= mask; }
  private use(d: Device) { if (d !== this.device) { this.device = d; this.onDevice(d); } }
  clear() { this.keys.clear(); this.taps = 0; this.touch.x = this.touch.y = this.touch.btn = 0; }
  /** Call once a tick has used what `read` gave. */
  used() { this.taps = 0; }
  read(): Intent {
    let x = 0, y = 0, b = 0, menu = 0; const P = binds.pad, K = binds.keys;
    for (const g of navigator.getGamepads?.() ?? []) if (g?.connected) {
      const on = (i: number) => Boolean(g.buttons[i]?.pressed), [dx, dy] = deadzone(g.axes[0] ?? 0, g.axes[1] ?? 0); meet(g.id ?? ''); x += dx; y += dy;
      const all = g.buttons.map((_, i) => i); for (const i of all) if (!on(i)) this.padHeld &= ~(1 << i); const magic = on(Number(P.shift[0])); if (magic !== this.magic) { this.magic = magic; this.padHeld = all.reduce((n, i) => on(i) && codes('pad', 'm' + i) ? n | 1 << i : n, 0); }
      // A button already down when the shoulder changes keeps doing nothing until it is pressed again.
      let step = false; for (const i of all) if (on(i) && !(this.padHeld & 1 << i)) {
        const a = (magic && codes('pad', 'm' + i)) || codes('pad', String(i)); if (!a) continue; b |= MASK[a] ?? 0; if (a === 'map') menu |= 2; if (a === 'hero') menu |= 4; if (a === 'notes') menu |= 8;
        if (a === 'up') y--; if (a === 'down') y++; if (a === 'left') x--; if (a === 'right') x++; step ||= a === 'up' || a === 'down' || a === 'left' || a === 'right';
      }
      if (on(PAD_MENU)) menu |= 1; if (dx || dy || b || menu || magic || step) this.use('pad');
    }
    const press = menu & ~this.padWas; this.padWas = menu; if (!waiting.on) { if (press & 1) this.onMenu(); if (press & 2) this.onMap(); if (press & 4) this.onHero(); if (press & 8) this.onNotes(); }
    if (!this.enabled) { this.live = false; return [0, 0, 0]; }
    const k = (a: Act) => +K[a].some(q => this.keys.has(q)); x += k('right') - k('left') + this.touch.x; y += k('down') - k('up') + this.touch.y;
    // The gamepad press that closed a menu must not also act in the game: ignore it until it is released. Keys take care of this as they arrive.
    if (!this.live) { this.live = true; this.muted = b; } this.muted &= b; b &= ~this.muted;
    b |= this.touch.btn | this.taps; for (const c of this.keys) { const a = codes('keys', c); if (a) b |= MASK[a] ?? 0; }
    const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l, b] : [x, y, b];
  }
  dispose() { this.off.abort(); this.clear(); }
}
