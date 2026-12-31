import { useEffect } from 'react'; import { waiting } from '../client/binds.ts';
/** Lets a gamepad drive menus: D-pad or stick moves focus, A presses, B goes back. */
export function usePadMenu(active: boolean, back?: () => void) {
  useEffect(() => {
    if (!active) return; let raf = 0, was = -1, next = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop); let now = 0, way = [0, 0];
      for (const g of navigator.getGamepads?.() ?? []) if (g?.connected) { const on = (i: number) => Boolean(g.buttons[i]?.pressed), a = g.axes; if (on(13) || on(15) || a[1] > 0.6 || a[0] > 0.6) now |= 1; if (Math.abs(a[0]) > 0.6 || Math.abs(a[1]) > 0.6) way = [a[0], a[1]]; if (on(12)) way = [0, -1]; if (on(13)) way = [0, 1]; if (on(14)) way = [-1, 0]; if (on(15)) way = [1, 0]; if (on(12) || on(14) || a[1] < -0.6 || a[0] < -0.6) now |= 2; if (on(0)) now |= 4; if (on(1)) now |= 8; }
      if (was < 0 || waiting.on) { was = now; return; }                       // ignore buttons already held when the menu opened
      const press = now & ~was, step = (now & 3) && (press & 3 || t > next) ? (now & 1 ? 1 : -1) : 0; if (press & 3) next = t + 380; else if (step) next = t + 130; was = now;
      // Something that is itself a map, such as the tree, takes directions first. It lets go at its edges.
      const map = document.activeElement?.closest?.('[data-pad]'); if (map && (step || press & 4) && !map.dispatchEvent(new CustomEvent('pad', { cancelable: true, detail: { x: way[0], y: way[1], ok: Boolean(press & 4) } }))) return;
      if (step) { const all = [...document.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,summary,[data-pad]')].filter(e => (e.offsetParent || e.matches('[data-pad]')) && !e.closest('.touch,.top-buttons')), i = all.indexOf(document.activeElement as HTMLElement), el = all[i < 0 ? 0 : (i + step + all.length) % all.length]; el?.focus(); el?.scrollIntoView({ block: 'nearest' }); }
      if (press & 4) (document.activeElement as HTMLElement | null)?.click?.(); if (press & 8) back?.();
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [active, back]);
}
