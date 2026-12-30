import { useEffect, useRef } from 'react'; import { FIGURE, figure } from '../client/art/portrait.ts';
/** Someone standing and breathing, drawn by the game's own artist. */
export function Figure({ look, weapon, dir }: { look: number; weapon: number; dir: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const g = ref.current!.getContext('2d')!; let k = 0; const draw = () => { g.clearRect(0, 0, FIGURE.w * FIGURE.fine, FIGURE.h * FIGURE.fine); g.drawImage(figure(look, weapon, dir, k++ % 5, FIGURE.fine), 0, 0); }; draw(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(draw, 190); return () => clearInterval(t); }, [look, weapon, dir]);
  return <canvas ref={ref} className="figure" width={FIGURE.w * FIGURE.fine} height={FIGURE.h * FIGURE.fine} aria-hidden="true" />;
}
