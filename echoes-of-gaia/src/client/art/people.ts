// What the six peoples look like: body, colours, hair, and whatever nature gave them. The skeleton and all
// movement are shared (hero.ts), so anyone can do everything; only the shapes hung on it differ.
import { readLook } from '../../sim/kin.ts'; import { mat, rgb, type Mat, type RGB, type Sculpt, type V3 } from './sculpt.ts';
export interface Look { kin: number; style: number; /** Overall size, and breadth on top of it. */ size: number; wide: number; skin: Mat; hair: Mat; coat: Mat; trim: Mat; legs: Mat; boot: Mat; horn: Mat; eye: string }
/** Five shades from one colour: shadows lean to violet, light to warm yellow. */
const shades = (c: string, extra: Omit<Mat, 'ramp'> = {}): Mat => { const b = rgb(c), to = (t: RGB, k: number): RGB => [0, 1, 2].map(i => Math.round(b[i] + (t[i] - b[i]) * k)) as unknown as RGB, d: RGB = [38, 20, 62], l: RGB = [255, 246, 206]; return { ramp: [to(d, 0.62), to(d, 0.34), b, to(l, 0.34), to(l, 0.66)], ...extra }; };
const LEGS = ['#4b3d5a', '#57364a', '#60493a', '#433a62'].map(c => shades(c)), BOOT = ['#70423a', '#5c3a52', '#744a34', '#4f4070'].map(c => shades(c));
type Row = [skin: string, hair: string, coat: string, trim: string, eye: string];
const BODY: { size: number; wide: number; horn: string; rough?: number; tones: [Row, Row, Row, Row] }[] = [
  { size: 1, wide: 1, horn: '#dcc3a0', tones: [['#f4bd94', '#d8623a', '#2f8ba4', '#e8b04a', '#2c5f86'], ['#c98a62', '#3a2c40', '#c2574e', '#f0dcb8', '#4a7a3c'], ['#8a5a44', '#241c28', '#5c9a50', '#dca05c', '#5a3a24'], ['#fcd8b8', '#ecc05a', '#7158b6', '#ff9c58', '#a05a2c']] },
  { size: 0.98, wide: 0.88, horn: '#a87c50', rough: 0.5, tones: [['#d8c890', '#5ca048', '#8a6a3c', '#d8e088', '#3f7a3c'], ['#c0b484', '#d08838', '#4a6e4c', '#f0c060', '#8a4a20'], ['#a88c68', '#b8506c', '#58486c', '#e8a8b0', '#7a2c50'], ['#e4dcb8', '#8cb8a0', '#3c6a78', '#e8f0c0', '#2c6a70']] },
  { size: 0.96, wide: 0.94, horn: '#fff0dc', tones: [['#e8843c', '#c8502c', '#3c5a84', '#ffd06a', '#3c7a4c'], ['#8c8a9c', '#5c5870', '#a83c4c', '#ece0d0', '#c08020'], ['#f0d8b0', '#e0a860', '#4c7a5a', '#e86c4c', '#6a4aa0'], ['#5c4048', '#342430', '#d0903c', '#ff7a50', '#e0a030']] },
  { size: 0.86, wide: 0.96, horn: '#e8d8b0', tones: [['#a88cc8', '#e4d4ec', '#4a3a78', '#ecc46c', '#ffe88a'], ['#7c88b8', '#d8e4f0', '#2c4a6c', '#a0e0d8', '#a8fff0'], ['#c8a0a8', '#f4dcc4', '#6c3458', '#ffb888', '#ffc0d8'], ['#6c6880', '#a8a0b4', '#3c3440', '#c89cff', '#d8a8ff']] },
  { size: 1.07, wide: 1.06, horn: '#d8ccb8', tones: [['#7ca8d0', '#e8f0f8', '#3c4e70', '#d8a868', '#f4e08a'], ['#a8c0d4', '#4c5a74', '#7c3c44', '#e8dcc8', '#e08050'], ['#6c84b4', '#b8c8dc', '#4c6858', '#f0c878', '#c8f0ff'], ['#b8b0d0', '#6c4c74', '#34506c', '#c8d4e4', '#ffb0c8']] },
  { size: 0.93, wide: 1.22, horn: '#8c9cb8', rough: 0.35, tones: [['#948c88', '#6c9c4c', '#7c4a34', '#e0a04c', '#ffd06a'], ['#b0785c', '#c87840', '#4c4458', '#f0d090', '#ffe8a0'], ['#6c7488', '#5c8c88', '#8c3c38', '#c8ccd4', '#a0f0ff'], ['#c0b498', '#a8b060', '#3c5c5c', '#d87c4c', '#c0ffa8']] },
];
const memo = new Map<number, Look>();
/** n: from packLook. -1, someone still choosing, looks like a villager. */
export function lookOf(n: number): Look {
  let l = memo.get(n); if (l) return l; const [k, style, tone] = n < 0 ? [0, 0, 0] : readLook(n), b = BODY[k] ?? BODY[0], [skin, hair, coat, trim, eye] = b.tones[tone] ?? b.tones[0], leafy = k === 1 || (k === 5 && style === 0);
  l = { kin: k, style, size: b.size, wide: b.wide, skin: shades(skin), hair: k === 5 && style === 1 ? { ...shades(hair), glow: true } : shades(hair, leafy ? { leaf: b.rough } : {}), coat: shades(coat), trim: shades(trim), legs: LEGS[tone], boot: BOOT[tone], horn: shades(b.horn), eye }; memo.set(n, l); return l;
}
/** Skin, hair and coat, for showing a choice of colours. */
export const skinOf = (kin: number, tone: number) => BODY[kin].tones[tone];
const GOLD = mat('#8f5a2c #cf9238 #ffcf5e #fff0a8'), WHITE = mat('#a89cb0 #d8d0dc #fffaf0 #ffffff');
type Place = (s: number, f: number, z: number) => V3;
/** Things on the back and body that go with a people. drag: how far loose things trail behind. */
export function adorn(g: Sculpt, l: Look, up: Place, trail: number, tuck: boolean) {
  if (l.kin === 1) { g.next(); for (let i = -2; i <= 2; i++) g.limb(up(i * 1.8, -3.4, 10), up(i * 2.7, -5.2 + trail * 0.6, -1 + Math.abs(i)), 1.9, 1.1, l.hair); }
  if (l.kin === 2 && !tuck) { const wag = trail * 0.7; g.next().limb(up(0, -4, 0), up(1, -10 + wag, -1), 1.8, 3.2, l.hair).limb(up(1, -10 + wag, -1), up(2.4, -14 + wag * 1.3, 4), 3.4, 3.4, l.hair); g.next().limb(up(2.4, -14 + wag * 1.3, 5), up(3, -14 + wag * 1.4, 9.5), 3.1, 0.9, WHITE); }
  if (l.kin === 3 && !tuck) for (const s of [-1, 1]) { g.next(); for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.3; g.limb(up(s * 1.6, -4, 7), up(s * (2 + Math.sin(a) * 10.5), -6 - Math.abs(trail) * 0.4, 7 + Math.cos(a) * 9), 0.9, 1.5, l.horn); } for (let i = 0; i < 3; i++) { const a = 1.9 + i * 0.35; g.limb(up(s * 1.6, -4, 6), up(s * (1.4 + Math.sin(a) * 6.5), -5.6, 6 + Math.cos(a) * 7), 0.9, 1.3, l.trim); } g.next().ball(up(s * 8.6, -5.4 - Math.abs(trail) * 0.4, 11.4), 1.7, l.coat); }
  if (l.kin === 4) { g.next(); for (let i = 0; i < 12; i++) { const r = i / 12 * 6.283; g.ball(up(Math.sin(r) * 5.6, Math.cos(r) * 4.4, 9.2), 2.5, l.hair); } }
  if (l.kin === 5) { g.next(); for (const s of [-1, 1]) { g.ball(up(s * 6.6, -0.4, 9.4), 3.6, l.skin, 3.2).ball(up(s * 5, -2.6, 11.4), 2.2, l.skin); } g.next().ball(up(6.4, -1, 11.8), 1.8, l.hair).ball(up(-5.4, -2.4, 12.6), 1.5, l.hair); }
}
/** Hair, ears, horns and the like. hd: a place on the head, relative to its middle. */
export function crown(g: Sculpt, l: Look, hd: Place, trail: number, drag: number) {
  const H = l.hair, cap = (r = 8.1, rv = 7.7, z = 1.4) => { g.next().ball(hd(0, -1.5, z), r, H, rv); }, fringe = () => { for (const [s, f, z, r] of [[5.4, 4.2, 4.4, 2.8], [2.4, 5.8, 4.9, 2.7], [-1.2, 6.2, 5.1, 2.7], [-4.6, 4.8, 4.6, 2.9], [6.7, 1.6, 1.4, 2], [-6.7, 1.6, 1.4, 2]]) g.ball(hd(s, f, z), r, H); }, spikes = (list: number[][], r0 = 3, r1 = 0.7, m = H) => { for (const [s, f, z, ts, tf, tz] of list) g.limb(hd(s, f, z), hd(ts, tf + drag, tz), r0, r1, m); };
  const curtain = (long: number, r = 2.8) => { g.next(); for (const [s, f] of [[6.6, 1], [7, -2.5], [5, -6], [1.6, -7.6], [-1.6, -7.6], [-5, -6], [-7, -2.5], [-6.6, 1]]) g.limb(hd(s, f, 2), hd(s * 1.08, f * 1.08 + drag * (0.4 + long * 0.05), 1 - long), r, r * 0.8, H); };
  const S = l.style;
  switch (l.kin) {
    case 0: cap(); fringe();
      if (S === 0) { g.next(); spikes([[0, 1, 7, -1, 1, 13], [4, 0, 6, 7, -1, 11.5], [-4, 0, 6, -8, 0, 10.5], [2, -4, 6, 4, -8, 11], [-3, -5, 5, -6, -9, 8.5], [0, -7, 2, 0, -12.5, 3], [5, -5, 1, 9, -9, 1.5], [-5, -5, 0, -9.5, -9, -1]]); }
      if (S === 1) { g.next(); g.ball(hd(0, -8.4, 3.5), 2.2, l.trim); g.limb(hd(0, -9, 3.5), hd(0.6, -12.5 + drag, -4), 3.2, 3.4, H).limb(hd(0.6, -12.5 + drag, -4), hd(1.2, -12 + trail * 1.1, -13 + Math.abs(trail) * 0.6), 3.3, 0.9, H); for (const s of [6.6, -6.6]) g.limb(hd(s, 3, 1), hd(s * 1.05, 2.6 + drag * 0.4, -6), 1.7, 0.8, H); }
      if (S === 2) { curtain(6); g.next().ball(hd(6.2, 0.5, 6.2), 1.9, l.trim); } break;
    case 1: cap(); fringe();                                   // leaves for hair, long leaf ears, young antlers
      g.next(); for (const s of [-1, 1]) g.limb(hd(s * 6.6, -0.5, 0.5), hd(s * 12.6, -3 + drag * 0.5, 3.6), 2.1, 0.6, l.skin); for (const s of [-1, 1]) g.next().limb(hd(s * 3, 0, 7), hd(s * 5, -1.5, 13), 1.15, 0.95, l.horn).limb(hd(s * 5, -1.5, 13), hd(s * 3.6, -1, 17), 0.95, 0.5, l.horn).limb(hd(s * 4.4, -1.2, 11), hd(s * 8.4, -1.4, 14.4), 0.9, 0.5, l.horn);
      if (S === 0) { g.next(); spikes([[0, 3, 7, 0, 7, 11], [3, 1, 7, 6, 4, 11], [-3, 1, 7, -6, 4, 11], [2, -4, 6, 3, -9, 11], [-3, -4, 6, -4, -9, 11], [0, -7, 2, 0, -12, 5]], 2.2, 0.7); } if (S === 1) curtain(12, 2.3); if (S === 2) { g.next(); for (let i = 0; i < 16; i++) { const a = i * 2.4, t = 0.3 + i / 16 * 1.1; spikes([[Math.cos(a) * 6 * Math.sin(t), Math.sin(a) * 6 * Math.sin(t) - 2, 3 + 5 * Math.cos(t), Math.cos(a) * 11 * Math.sin(t), Math.sin(a) * 11 * Math.sin(t) - 3, 3 + 9.5 * Math.cos(t)]], 1.9, 0.6); } } break;
    case 2: cap(7.9, 7.4); fringe(); g.next(); for (const s of [-1, 1]) g.limb(hd(s * 4.6, 0.4, 5.6), hd(s * 7, -0.6, 14), 3.3, 0.7, H); g.next(); for (const s of [-1, 1]) g.limb(hd(s * 4.9, 2.4, 6.6), hd(s * 6.5, 1, 11.4), 1.7, 0.5, WHITE); g.next().ball(hd(0, 6.8, -3), 2.9, WHITE, 2.1); g.dot(hd(0, 9.4, -2), '#33203c', 2, 1);
      if (S === 0) { g.next(); spikes([[0, 1, 7, 2, 2, 11.5], [-2, -3, 6, -3, -7, 10], [3, -4, 5, 6, -8, 7], [0, -7, 1, 1, -12, 1], [-5, -5, 0, -8.5, -8, -2]]); } if (S === 1) { curtain(8, 3.1); g.next(); for (const s of [-1, 1]) g.limb(hd(s * 6.8, 2, -1), hd(s * 7.6, 1.6, -7), 2.6, 0.9, WHITE); } if (S === 2) { g.next().ball(hd(0, -3, 9.4), 2.2, l.trim); g.limb(hd(0, -3.4, 10), hd(0.6, -7 + drag, 15), 2.6, 2.6, H).limb(hd(0.6, -7 + drag, 15), hd(1.4, -12 + drag * 1.6, 12), 2.5, 0.7, H); } break;
    case 3: cap(8.4, 8.2); for (const s of [-1, 1]) g.next().limb(hd(s * 2.4, 3, 7), hd(s * 5, 5, 13), 0.8, 0.7, l.horn).limb(hd(s * 5, 5, 13), hd(s * 9, 6 + drag * 0.4, 15), 0.9, 0.5, l.horn).ball(hd(s * 9.2, 6 + drag * 0.4, 15), 1.5, l.trim);
      if (S !== 1) { g.next(); fringe(); } if (S === 0) { g.next(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; g.ball(hd(Math.sin(a) * 7.4, Math.cos(a) * 5 - 3.4, 2 + (i & 1) * 2.4), 2.7, H); } } if (S === 1) { g.next().ball(hd(0, -1.8, 1.6), 9.2, l.coat, 8.6); g.next().ball(hd(0, 0.6, 0), 7.7, l.skin, 7.2); g.next(); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; if (Math.cos(a) > -0.75) g.ball(hd(Math.sin(a) * 7.4, 3.6, Math.cos(a) * 7.2 + 0.6), 1.5, l.trim); } g.next().limb(hd(0, -7, 5), hd(0, -12 + drag, 3), 3.6, 0.9, l.coat); } if (S === 2) curtain(13, 2.6); break;
    case 4: cap(8, 7.5); if (S !== 2) fringe(); for (const s of [-1, 1]) g.next().limb(hd(s * 5, -0.5, 5), hd(s * 10.4, -2, 7.6), 2.5, 2.2, l.horn).limb(hd(s * 10.4, -2, 7.6), hd(s * 12.6, 1, 2.6), 2.2, 1.7, l.horn).limb(hd(s * 12.6, 1, 2.6), hd(s * 10.6, 4.4, 0.4), 1.6, 0.6, l.horn);
      if (S === 0) { curtain(7, 3.2); g.next().limb(hd(0, 5.4, -5.4), hd(0, 5, -9.6), 2.6, 1, H); } if (S === 1) { for (const s of [-1, 1]) { g.next(); for (let i = 0; i < 5; i++) g.ball(hd(s * 6.6, 4.4 + drag * 0.1 * i, -2 - i * 2.9), 2.2, H, 1.9); g.next().ball(hd(s * 6.6, 4.4 + drag * 0.5, -15), 1.4, l.trim); } curtain(4); } break;
    case 5: g.next().limb(hd(-4.6, 5.4, 2.6), hd(4.6, 5.4, 2.6), 1.9, 1.9, l.skin);   // a heavy brow
      if (S === 0) { cap(8.3, 6.6, 2.4); g.next(); for (const [s, f, z, r] of [[3, 1, 8.4, 2.6], [-3.4, -1, 8.2, 2.9], [0, -5, 6.4, 3.2], [5.6, -3, 5, 2.4]]) g.ball(hd(s, f, z), r, H); g.next().limb(hd(0, 5.6, -4.8), hd(0, 5.4, -10.4), 3, 1.2, H); } if (S === 1) { g.next(); spikes([[0, 0, 5, 0, -1, 15], [3.6, -1, 5, 7, -2, 12.5], [-3.6, -1, 5, -7.6, -2, 11.5], [1.4, -5, 4, 2.6, -9, 10], [-2, 3, 5, -3, 4, 10.6]], 2.5, 0.8); } if (S === 2) { g.next().ball(hd(0, -1.4, 4.4), 7, l.skin, 4.6).ball(hd(4, -1, 7), 2.8, l.skin).ball(hd(-3, -3, 7.4), 2.4, l.skin); g.next().limb(hd(-6, 1.4, 4.6), hd(6, 1.4, 4.6), 0.9, 0.9, GOLD); } break;
  }
}
