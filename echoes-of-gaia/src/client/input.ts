// Keyboard, mouse, touch and gamepad all become the same intent: a direction and a button mask.
import { BTN } from '../sim/player.ts';
const KEYS: Record<string, number> = { KeyJ: BTN.attack, KeyZ: BTN.attack, KeyK: BTN.block, KeyX: BTN.block, ShiftLeft: BTN.block, Space: BTN.dodge, KeyL: BTN.dodge, KeyC: BTN.dodge, KeyE: BTN.use, KeyF: BTN.use, Enter: BTN.use, KeyQ: BTN.swap, KeyI: BTN.swap, Digit1: BTN.s1, Digit2: BTN.s2, Digit3: BTN.s3, KeyU: BTN.s1, KeyO: BTN.s2, KeyP: BTN.s3, KeyR: BTN.ride };
const PAD: [button: number, mask: number][] = [[2, BTN.attack], [7, BTN.attack], [4, BTN.block], [6, BTN.block], [0, BTN.dodge], [1, BTN.dodge], [3, BTN.use], [10, BTN.ride]];
/** With the right shoulder held, the face buttons cast and swap instead. */
const PAD_MAGIC: typeof PAD = [[2, BTN.s1], [0, BTN.s2], [1, BTN.s3], [3, BTN.swap], [7, BTN.attack], [4, BTN.block], [6, BTN.block]];
const DEAD = 0.18;
export type Intent = [x: number, y: number, buttons: number];
export type Device = 'keys' | 'touch' | 'pad';
/** Radial dead zone, rescaled so movement starts from zero at its edge. */
export function deadzone(x: number, y: number): [number, number] { const l = Math.hypot(x, y); if (l < DEAD) return [0, 0]; const k = Math.min(1, (l - DEAD) / (0.95 - DEAD)) / l; return [x * k, y * k]; }

export class Input {
  readonly touch = { x: 0, y: 0, btn: 0 }; device: Device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys'; enabled = true;
  onMenu: () => void = () => {}; onMap: () => void = () => {}; onHero: () => void = () => {}; onNotes: () => void = () => {}; onDevice: (d: Device) => void = () => {};
  /** Presses no game tick has used yet. A quick tap still counts when it falls between two ticks. */ private taps = 0;
  private keys = new Set<string>(); private mouse = 0; private padWas = 0; private padHeld = 0; private muted = 0; private live = true; private magic = false; private off = new AbortController();
  constructor(canvas: HTMLElement) {
    const o = { signal: this.off.signal };
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input')) return;
      if (e.code === 'Escape' && !e.repeat) { this.onMenu(); return; } if (e.code === 'KeyM' && !e.repeat) { this.onMap(); return; } if (e.code === 'KeyT' && !e.repeat) { this.onHero(); return; } if (e.code === 'KeyN' && !e.repeat) { this.onNotes(); return; }
      if (!this.enabled || (e.repeat && KEYS[e.code] && !this.keys.has(e.code))) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); this.use('keys'); this.keys.add(e.code); if (!e.repeat) this.taps |= KEYS[e.code] ?? 0;
    }, o);
    addEventListener('keyup', e => this.keys.delete(e.code), o); addEventListener('blur', () => this.clear(), o);
    canvas.addEventListener('contextmenu', e => e.preventDefault(), o);
    canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { this.use('keys'); const m = e.button === 2 ? BTN.block : BTN.attack; this.mouse |= m; this.taps |= m; } else this.use('touch'); }, o);
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse') this.mouse = 0; }, o);
  }
  press(mask: number) { this.touch.btn |= mask; this.taps |= mask; }
  private use(d: Device) { if (d !== this.device) { this.device = d; this.onDevice(d); } }
  clear() { this.keys.clear(); this.taps = 0; this.mouse = 0; this.touch.x = this.touch.y = this.touch.btn = 0; }
  /** Call once a tick has used what `read` gave. */
  used() { this.taps = 0; }
  read(): Intent {
    let x = 0, y = 0, b = 0, menu = 0;
    for (const g of navigator.getGamepads?.() ?? []) if (g?.connected) {
      const on = (i: number) => Boolean(g.buttons[i]?.pressed), [dx, dy] = deadzone(g.axes[0] ?? 0, g.axes[1] ?? 0); x += dx + +on(15) - +on(14); y += dy + +on(13) - +on(12);
      for (const i of [0, 1, 2, 3, 4, 6, 7, 10]) if (!on(i)) this.padHeld &= ~(1 << i); const magic = on(5); if (magic !== this.magic) { this.magic = magic; this.padHeld = [0, 1, 2, 3].reduce((n, i) => on(i) ? n | 1 << i : n, 0); }
      // A button already down when the shoulder changes keeps doing nothing until it is pressed again.
      for (const [i, m] of magic ? PAD_MAGIC : PAD) if (on(i) && !(this.padHeld & 1 << i)) b |= m; if (on(9)) menu |= 1; if (on(8)) menu |= 2; if (dx || dy || b || menu || magic) this.use('pad');
    }
    const press = menu & ~this.padWas; this.padWas = menu; if (press & 1) this.onMenu(); if (press & 2) this.onMap();
    if (!this.enabled) { this.live = false; return [0, 0, 0]; }
    const k = (...c: string[]) => +c.some(q => this.keys.has(q)); x += k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.touch.x; y += k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + this.touch.y;
    // The gamepad press that closed a menu must not also act in the game: ignore it until it is released. Keys take care of this as they arrive.
    if (!this.live) { this.live = true; this.muted = b; } this.muted &= b; b &= ~this.muted;
    b |= this.mouse | this.touch.btn | this.taps; for (const c of this.keys) b |= KEYS[c] ?? 0;
    const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l, b] : [x, y, b];
  }
  dispose() { this.off.abort(); this.clear(); }
}
