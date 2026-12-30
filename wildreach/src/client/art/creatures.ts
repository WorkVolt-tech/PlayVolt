// One creature for each region. Behaviour lives in src/sim/creatures.ts.
import type { Biome } from '../../sim/atlas.ts'; import { Sculpt, mat, type V3 } from './sculpt.ts';
export const BEAST = { cell: 56, foot: 44, cols: 20, dirs: 5 };
export const BEAST_ANIM = { idle: 6, move: 6, wind: 2, lunge: 4, stun: 2 } as const; export type BeastAnim = keyof typeof BEAST_ANIM;
const START: Record<BeastAnim, number> = { idle: 0, move: 6, wind: 12, lunge: 14, stun: 18 };
export const beastCell = (a: BeastAnim, k: number, dir: number) => dir * BEAST.cols + START[a] + k % BEAST_ANIM[a];
export const BEASTS: Record<Biome, string> = { meadow: 'Sproutcap', amber: 'Cinderback', frost: 'Rimehare', fen: 'Bogglow' };
const DARK = '#2c1c34';
export function sculptBeast(biome: Biome, a: BeastAnim, k: number, yaw: number): Sculpt {
  const g = new Sculpt(BEAST.cell, BEAST.cell, BEAST.cell / 2, BEAST.foot).face(yaw), p = k / BEAST_ANIM[a] * Math.PI * 2, s = Math.sin(p), c = Math.cos(p), move = a === 'move', wind = a === 'wind', lunge = a === 'lunge', stun = a === 'stun';
  const curl = lunge && biome === 'amber'; const breath = a === 'idle' ? s * 0.4 : 0, squash = wind ? 2.6 + k * 0.6 : 0, up = move ? Math.abs(s) * 3 : lunge ? 4 : 0, lean = lunge ? 4 : wind ? -3 : stun ? (k ? 1.5 : -1.5) : 0;
  const eyes = (x: number, f: number, z: number, h = 3) => { for (const q of [x, -x]) { if (stun) g.dot([q, f, z], DARK, 3, 1); else { g.dot([q, f, z], DARK, 2, h); g.dot([q + 0.3, f + 0.3, z + 1], '#ffffff', 1, 1); if (wind || lunge) g.dot([q * 0.8, f + 0.2, z + 2.6], DARK, 3, 1); } } };
  const feet = (x: number, f: number, r: number, m: ReturnType<typeof mat>) => { for (const q of [1, -1]) g.next().limb([q * x, f + (move ? c * q * 3 : 0), r + up * 0.7 + (move ? Math.max(0, -s * q) * 2 : 0)], [q * x, f + 2.2 + (move ? c * q * 3 : 0), r + up * 0.7 - 0.2], r, r * 0.9, m); };
  if (biome === 'meadow') {
    const stem = mat('#a07a64 #d0ad88 #f0dab4 #fff4d8'), cap = mat('#4c1c54 #76307a #a04c98 #c878b4 #eeb0d4'), spot = mat('#e0b8a0 #ffeed4 #ffffff'), gill = mat('#8a5058 #b98070 #d8a88c'), top = 17 - squash + breath + up;
    feet(3.6, 0, 2.3, mat('#5c3438 #855048 #ab7460')); g.next().limb([0, lean * 0.2, 5 + up], [0, lean * 0.6, top], 6, 5.2, stem); for (const q of [1, -1]) g.next().limb([q * 5.4, 1, top - 4], [q * 8, 3 + lean * 0.4, top - 6 + (wind ? 4 : 0)], 1.8, 1.6, stem);
    g.next().ball([0, lean, top + 0.6], 11, gill, 2); g.next().ball([0, lean, top], 11.8 + squash * 0.5, cap, 9.6 - squash * 0.5, top + 0.4); g.next(); const R = 10.8 + squash * 0.4; for (const [d, e, r] of [[20, 0.55, 2.6], [95, 0.5, 2.8], [165, 0.6, 2.3], [235, 0.45, 2.8], [310, 0.65, 2.2], [0, 1.35, 3]]) { const y = d * Math.PI / 180; g.ball([Math.sin(y) * Math.cos(e) * R, lean + Math.cos(y) * Math.cos(e) * R, top + Math.sin(e) * (8.8 - squash * 0.5)], r, spot); } for (const q of [1, -1]) g.next().limb([0, lean, top + 9 - squash * 0.5], [q * 7, lean - (move ? s : 0), top + 15 - squash + breath], 1.6, 2.6, mat('#2c6a3c #4c9a48 #86cc5c #c4ec88')); eyes(2.7, 5.8 + lean * 0.5, top - 7.4, 4); g.dot([0, 6 + lean * 0.5, top - 10.4], DARK, 2, 1); for (const q of [4.6, -4.6]) g.dot([q, 4.6 + lean * 0.5, top - 9.4], '#f0907c', 2, 1);
  } else if (curl) {                                                                        // rolled up, spines out, spinning forwards
    const fur = mat('#5a3030 #85483a #b06a4a'), spine = mat('#6e2a24 #a8402a #dc6a30 #ffa648'), ember = mat('#ff8a30 #ffc050 #fff0a0', { glow: true }), z = 10.5; g.next().ball([0, 0, z], 8, fur);
    for (let i = 0; i < 9; i++) { const q = (i + k * 0.5) / 9 * Math.PI * 2; for (const x of [-5, 0, 5]) { const r = x ? 6.6 : 8, o = q + (x ? 0.35 : 0), f = Math.cos(o), h = -Math.sin(o); g.next().limb([x, f * r, z + h * r], [x * 1.3, f * (r + 4), z + h * (r + 4)], 1.9, 0.8, spine); g.ball([x * 1.32, f * (r + 4.3), z + h * (r + 4.3)], 1.1, ember); } }
  } else if (biome === 'amber') {
    const fur = mat('#5a3030 #85483a #b06a4a #d8956a'), face = mat('#a87058 #dba37c #f7d2a8'), spine = mat('#6e2a24 #a8402a #dc6a30 #ffa648'), ember = mat('#ff8a30 #ffc050 #fff0a0', { glow: true }), z = 7.4 + up - squash * 0.5 + breath * 0.5;
    for (const q of [1, -1]) for (const f of [4, -4]) { const w = move ? c * q * Math.sign(f) * 2.6 : 0; g.next().limb([q * 4, f, z - 2], [q * 4.2, f + w + 0.8, 1.4 + up * 0.6], 2, 1.7, fur); }
    g.next().limb([0, -5, z + 0.6], [0, 5 + lean * 0.5, z], 6.8, 5.4, fur); g.next().limb([0, 6 + lean, z], [0, 11 + lean, z - 1.6], 4.4, 1.9, face); g.ball([0, 12.4 + lean, z - 1.4], 1.4, mat('#2c1c34 #4a3040')); for (const q of [1, -1]) g.next().ball([q * 4, 5.6 + lean, z + 3.6], 1.9, fur);
    const raise = wind ? 1.35 : lunge ? 0.75 : 1; for (let i = 0; i < 5; i++) for (let j = -2; j <= 2; j++) { const f = 3 - i * 2.9, y = j * 0.52, bx = Math.sin(y) * 6, bz = z + Math.cos(y) * 6; g.next().limb([bx, f, bz], [bx * 1.45 * raise, f - 3.6 / raise, z + (bz - z) * (1.55 * raise)], 1.9, 0.9, spine); g.ball([bx * 1.52 * raise, f - 4 / raise, z + (bz - z) * (1.64 * raise)], wind ? 1.5 : 1, ember); }
    eyes(2.7, 9 + lean, z + 1.4, 2);
  } else if (biome === 'frost') {
    const fur = mat('#7686b0 #a9b9d8 #d8e4f3 #ffffff', { leaf: 0.12 }), pink = mat('#a87a9c #d8a6bc #f2ccd6'), ice = mat('#4aa0d8 #86d4f4 #d0f8ff', { glow: true }), z = 8.6 + up * 1.4 - squash + breath, back = move ? -2 - s : lunge ? -5 : 0;
    for (const q of [1, -1]) g.next().limb([q * 4.4, -2 + (move ? -Math.abs(c) * 2 : 0), 2 + up], [q * 4.6, 3 + (move ? Math.abs(s) * -2 : 0), 1.7 + up], 2.4, 1.9, fur); g.next().ball([0, -8.4, z], 3.1, fur); g.next().limb([0, -3, z], [0, 2 + lean * 0.4, z + 1], 7.6, 6.6, fur); g.next().ball([0, 5 + lean, z + 5.6], 6.2, fur, 5.7);
    for (const q of [1, -1]) { g.next().limb([q * 2.8, 3.4 + lean, z + 10], [q * (stun ? 8 : 4.4), 1 + lean + back, z + (stun ? 13 : 20 - squash)], 2.1, 1.7, fur); g.limb([q * 2.9, 5.2 + lean, z + 12], [q * (stun ? 7 : 4.2), 2.8 + lean + back, z + (stun ? 13.6 : 18.4 - squash)], 0.9, 0.7, pink); }
    g.next().limb([0, 8.4 + lean, z + 9.4], [0, 13 + lean, z + 15], 1.8, 0.6, ice); g.ball([0, 11.2 + lean, z + 4], 1, pink); eyes(3, 10 + lean, z + 6.2);
  } else {
    const skin = mat('#1f3a4e #2f6064 #4c8f78 #86c290', { leaf: 0.06 }), belly = mat('#7a8a68 #b5bf88 #e2e4b0'), wart = mat('#54407c #8262ac #b594d6'), bulb = mat('#6ad8b0 #a8ffd0 #f0fff0', { glow: true }), z = 7 + up - squash * 0.7 + breath * 0.6;
    for (const q of [1, -1]) { g.next().limb([q * 7, -3, 4 + up], [q * 9.5, lunge ? -8 : 1.5 + (move ? c * 2 : 0), 1.8 + up * 0.5], 3.4, 2, skin); g.next().limb([q * 4.6, 4, z - 2], [q * 6, 6.4 + (move ? -c * 2 : 0) + lean, 1.5 + up * 0.8], 1.9, 1.6, skin); }
    g.next().ball([0, -1, z], 9.6, skin, 7.4); g.ball([0, 4 + lean * 0.5, z + 1], 7.8, skin, 6); g.next().ball([0, 5.8 + lean * 0.5, z - 1.8 + (wind ? 0.5 : 0)], 6.4 + (wind ? 1.6 : 0), belly, 4.4); for (const [x, f, h, r] of [[4, -5, 5.6, 1.7], [-5, -3, 5.4, 1.9], [0, -7.5, 4, 1.8], [6.6, -1, 4, 1.3]]) g.next().ball([x, f, z + h], r, wart);
    for (const q of [1, -1]) { const e: V3 = [q * 4.8, 6 + lean * 0.5, z + 7]; g.next().ball(e, 2.9, skin); g.ball([e[0], e[1] + 1.4, e[2] + 0.2], 2.2, mat('#d8a840 #ffe07a #fff6c0')); if (stun) g.dot([e[0], e[1] + 3.6, e[2] + 0.2], DARK, 4, 1); else g.dot([e[0], e[1] + 3.6, e[2] + 0.2], DARK, 1, 3); } g.dot([0, 11.6 + lean * 0.5, z + 0.6], '#1c3440', 7, 1);
    const sway = Math.sin(p) * 1.4; g.next().limb([0, 0, z + 7], [sway * 0.5, 3 + lean, z + 15], 1, 0.8, wart).limb([sway * 0.5, 3 + lean, z + 15], [sway, 9 + lean * 1.3, z + 16 - squash], 0.8, 0.8, wart); g.next().ball([sway, 10.5 + lean * 1.3, z + 13.8 - squash], wind ? 3.4 : 2.7, bulb);
  }
  return g;
}
