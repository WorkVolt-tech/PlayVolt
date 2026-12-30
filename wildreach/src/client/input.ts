// Keyboard, mouse, touch and gamepad all become the same intent: a direction and a button mask.
import { BTN } from '../sim/player.ts';
const KEYS: Record<string, number> = { KeyJ: BTN.attack, KeyZ: BTN.attack, KeyK: BTN.block, KeyX: BTN.block, ShiftLeft: BTN.block, Space: BTN.dodge, KeyL: BTN.dodge, KeyC: BTN.dodge, KeyE: BTN.use, KeyF: BTN.use, Enter: BTN.use };
const PAD: [button: number, mask: number][] = [[2, BTN.attack], [7, BTN.attack], [4, BTN.block], [6, BTN.block], [0, BTN.dodge], [1, BTN.dodge], [3, BTN.use]];
const DEAD = 0.18;
export type Intent = [x: number, y: number, buttons: number];
export type Device = 'keys' | 'touch' | 'pad';
/** Radial dead zone, rescaled so movement starts from zero at its edge. */
export function deadzone(x: number, y: number): [number, number] { const l = Math.hypot(x, y); if (l < DEAD) return [0, 0]; const k = Math.min(1, (l - DEAD) / (0.95 - DEAD)) / l; return [x * k, y * k]; }

export class Input {
  readonly touch = { x: 0, y: 0, btn: 0 }; device: Device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys'; enabled = true;
  onMenu: () => void = () => {}; onMap: () => void = () => {}; onDevice: (d: Device) => void = () => {};
  private keys = new Set<string>(); private mouse = 0; private padWas = 0; private muted = 0; private live = true; private off = new AbortController();
  constructor(canvas: HTMLElement) {
    const o = { signal: this.off.signal };
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input')) return;
      if (e.code === 'Escape' && !e.repeat) { this.onMenu(); return; } if (e.code === 'KeyM' && !e.repeat) { this.onMap(); return; }
      if (!this.enabled) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); this.use('keys'); this.keys.add(e.code);
    }, o);
    addEventListener('keyup', e => this.keys.delete(e.code), o); addEventListener('blur', () => this.clear(), o);
    canvas.addEventListener('contextmenu', e => e.preventDefault(), o);
    canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { this.use('keys'); this.mouse |= e.button === 2 ? BTN.block : BTN.attack; } else this.use('touch'); }, o);
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse') this.mouse = 0; }, o);
  }
  private use(d: Device) { if (d !== this.device) { this.device = d; this.onDevice(d); } }
  clear() { this.keys.clear(); this.mouse = 0; this.touch.x = this.touch.y = this.touch.btn = 0; }
  read(): Intent {
    let x = 0, y = 0, b = 0, menu = 0;
    for (const g of navigator.getGamepads?.() ?? []) if (g?.connected) {
      const on = (i: number) => Boolean(g.buttons[i]?.pressed), [dx, dy] = deadzone(g.axes[0] ?? 0, g.axes[1] ?? 0); x += dx + +on(15) - +on(14); y += dy + +on(13) - +on(12);
      for (const [i, m] of PAD) if (on(i)) b |= m; if (on(9)) menu |= 1; if (on(8)) menu |= 2; if (dx || dy || b || menu) this.use('pad');
    }
    const press = menu & ~this.padWas; this.padWas = menu; if (press & 1) this.onMenu(); if (press & 2) this.onMap();
    if (!this.enabled) { this.live = false; return [0, 0, 0]; }
    const k = (...c: string[]) => +c.some(q => this.keys.has(q)); x += k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.touch.x; y += k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + this.touch.y;
    b |= this.mouse | this.touch.btn; for (const c of this.keys) b |= KEYS[c] ?? 0; 
    // The press that closed a menu must not also act in the game: ignore it until it is released.
    if (!this.live) { this.live = true; this.muted = b; } this.muted &= b; b &= ~this.muted;
    const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l, b] : [x, y, b];
  }
  dispose() { this.off.abort(); this.clear(); }
}
