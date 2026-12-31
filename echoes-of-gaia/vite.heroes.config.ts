// The game with the prototype heroes put in at build time. For looking at and trying out; no game file knows about it, and nothing here is deployed.
//   VITE_WILDREACH_TEST=1 npx vite build -c vite.heroes.config.ts --outDir test-output/dist-heroes
import { defineConfig, type Plugin } from 'vite'; import { fileURLToPath } from 'node:url'; import base from './vite.config.ts';
/** OLD=1 keeps today's heroes, CROWD=1 calls eight villagers to the square, as many as the game keeps drawn: both for comparing pictures. */
const OLD = process.env.OLD === '1', CROWD = process.env.CROWD === '1';
const swap = (): Plugin => ({ name: 'heroes', enforce: 'pre',
  resolveId: (id, from) => !OLD && id === './figure.ts' && from?.split('?')[0].endsWith('/art/figure/worker.ts') ? fileURLToPath(new URL('scripts/hero-trial/figure.ts', import.meta.url)) : undefined,
  transform: (code, id) => { if (CROWD && id.split('?')[0].endsWith('/sim/folk.ts')) return code.replace('export function folkAt(', 'function folkDay(') + `\nconst SPOTS = [[-3.9,3.6,1],[-2.6,2.2,1],[-1.2,1.4,0],[2.6,1.5,7],[4.2,2.3,7],[5.4,4.2,6],[6.4,2.9,6],[-3.2,6.4,2],[-1.7,7.3,3],[0.5,1,0],[1.1,2.4,0],[3.6,6.4,5],[5,5.9,5]]; FOLK.forEach((f, i) => { (f as { at: number }).at = i < 8 ? 0 : 1; }); export function folkAt(i: number, clock: number): Whereabouts { const s = SPOTS[i], q = folkDay(i, clock); if (!s) return q; const a = s[2] * Math.PI / 4; return { ...q, x: s[0], y: s[1], fx: Math.sin(a), fy: Math.cos(a), walk: false }; }`;
    if (OLD || !id.split('?')[0].endsWith('/sim/looks.ts')) return; const out = code.replace("OUTFITS = ['Jerkin', 'Tunic', 'Long coat']", "OUTFITS = ['Oathward', 'Fernstride', 'Lorewoven', 'Duskrunner']"); if (out === code) throw new Error('clothes list not found'); return out; } });
export default defineConfig({ ...base, plugins: [swap(), ...(base as { plugins: Plugin[] }).plugins], worker: { plugins: () => [swap()] } });
