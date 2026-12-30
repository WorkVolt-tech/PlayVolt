// Every villager from three sides, at work and as a portrait: node scripts/sheet-folk.ts writes test-output/folk.ppm
import { writeFileSync } from 'node:fs'; import { FOLK } from '../src/sim/folk.ts'; import { sculptFolk, type FolkAnim } from '../src/client/art/folk.ts';
const F = 2, N = 72 * F, shots: [FolkAnim, number, number][] = [['idle', 0, 0], ['idle', 0, 1], ['idle', 0, 2], ['idle', 0, 4], ['walk', 2, 7], ['work', 0, 0], ['work', 2, 1]], W = N * FOLK.length, H = N * shots.length, out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) out.set([126, 158, 104], i * 3);
FOLK.forEach((_, i) => shots.forEach(([a, k, d], j) => { const c = sculptFolk(i, a, k, d * Math.PI / 4, F).render().color; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = (y * N + x) * 4; if (c[s + 3]) out.set([c[s], c[s + 1], c[s + 2]], ((j * N + y) * W + i * N + x) * 3); } }));
writeFileSync(new URL('../test-output/folk.ppm', import.meta.url), Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), out]));
