// Small pictures of gear, weapons and spells, drawn like everything else, as data URLs for the interface.
import { Sculpt, mat, type V3 } from './sculpt.ts'; import { BASES } from '../../sim/items.ts'; import { MAN } from '../../sim/looks.ts'; import { drawHero } from './heroic/hero.ts'; import { still } from './heroic/still.ts'; import { LAYER } from './figure/easel.ts'; import { CELL } from './figure/cell.ts'; import { SKILLS } from '../../sim/skills.ts';
const M = (c: string) => mat(c), GREEN = M('#2c6a3c #4fa04c #8fd66a #d6f7a0'), PINK = M('#b84a6c #f08aa0 #ffd0d8'), GOLD = M('#c98a2c #ffd25c #fff4b8'), FIRE = M('#b8302c #f0642c #ffb040 #fff0a0'), ICE = M('#3c78b8 #6cb8ec #b4e8ff #ffffff'), DARK = M('#3c2470 #6c46b4 #a884ec #e4d0ff');
const ring = (g: Sculpt, r: number, n: number, f: (p: V3, a: number, i: number) => void) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; f([Math.sin(a) * r, 0, Math.cos(a) * r], a, i); } };
const DRAW: Record<string, (g: Sculpt) => void> = {
  briar: g => { for (const [x, h, t] of [[-7, 9, -3], [0, 17, 2], [7, 11, 4]]) g.next().limb([x, 0, -10], [x + t * 0.3, 0, -10 + h * 0.6], 2.6, 2.1, GREEN).limb([x + t * 0.3, 0, -10 + h * 0.6], [x + t, 0, -10 + h], 2.1, 0.5, GREEN); },
  bloom: g => { ring(g, 6.2, 6, p => g.next().ball(p, 4, PINK)); g.next().ball([0, 3, 0], 3.6, GOLD); }, cinder: g => { g.next().limb([-9, 0, 9], [1, 0, -2], 1, 5, FIRE); g.next().ball([3, 1, -4], 6.4, FIRE); g.next().ball([4, 6, -5], 2.6, GOLD); },
  ring: g => ring(g, 8, 9, (p, _, i) => g.next().limb(p, [p[0] * 1.4, 0, p[2] * 1.4 + 1.5], i & 1 ? 3 : 2.4, 0.6, FIRE)), shard: g => { for (const [x, z] of [[-6, -3], [0, 3], [6, -3]]) g.next().limb([x, 0, z - 6], [x, 0, z + 1], 0.8, 2.6, ICE).limb([x, 0, z + 1], [x, 0, z + 7], 2.6, 0.4, ICE); },
  ward: g => { g.next(); for (let i = -7; i <= 7; i++) for (let j = -9; j <= 8; j++) if (Math.abs(i) < 7.6 - Math.max(0, -j) * 0.75) g.ball([i, 0, j + 1], 1, ICE); g.next().limb([0, 3, -5], [0, 3, 6], 1.1, 1.1, GOLD).limb([-4, 3, 2], [4, 3, 2], 1.1, 1.1, GOLD); },
  wisp: g => { for (const [x, z] of [[-5, 4], [6, 5], [0, -4]]) { g.next().limb([x, 0, z], [x - 4, 0, z - 6], 3.4, 0.5, DARK); g.next().ball([x + 0.5, 3, z + 0.5], 1.5, PINK); } }, tow: g => { for (let k = 0; k < 3; k++) { g.next(); for (let i = 0; i < 12; i++) { const a = k * 2.094 + i * 0.17, r = 11 - i * 0.75; g.ball([Math.cos(a) * r, 0, Math.sin(a) * r], 0.8 + i * 0.16, DARK); } } g.next().ball([0, 4, 0], 2.6, M('#1c1038 #2c1a50')); },
  gust: g => {const c=M('#468c8a #92f3df #eafff8');for(let i=0;i<3;i++)g.next().limb([-10,0,-7+i*6],[8-i*2,0,-2+i*6],0.85,1.75,c);},
  cyclone: g => ring(g,8,12,(p,a)=>g.next().limb(p,[Math.sin(a+0.45)*11,0,Math.cos(a+0.45)*11],1.5,0.4,M('#468c8a #92f3df #eafff8'))),
  spike: g => {const c=M('#795138 #d9ad78 #fff0bc');for(const j of [-6,0,6])g.next().limb([j,0,-8],[j*0.7,0,5+(j===0?5:0)],3,0.4,c);},
  bulwark: g => {const c=M('#78543a #d9ad78 #fff0bc');for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)g.next().limb([i*6,0,j*6-3],[i*6,1,j*6+3],2.8,2.8,c);},
  surge: g => {const c=M('#244888 #579dff #d1f2ff');for(let j=0;j<3;j++)g.next().limb([-10,0,-7+j*6],[8,0,2+j*5],2.4,0.5,c);},
  rain: g => {const c=M('#244888 #579dff #d1f2ff');for(const [x,z] of [[-6,3],[0,7],[7,1],[-3,-5],[5,-7]])g.next().limb([x,0,z+4],[x,0,z],0.4,2,c).ball([x,0,z-1],2,c);},
  beam: g => {g.next().limb([-10,0,-8],[9,0,8],1.8,3.4,GOLD).ball([7,0,6],3.7,GOLD);},
  venom: g => { const c = M('#365722 #6c9f2c #b6e657 #eaffac'); g.next().limb([-10,0,-8],[6,0,5],1,4,c).ball([6,0,5],4,c); g.next().ball([8,3,6],1.5,GOLD); },
  miasma: g => { const c = M('#344926 #729832 #b5da4a #ebffad'); ring(g,6,7,p=>g.next().ball(p,3.6,c)); g.next().ball([0,2,1],5,c); },
  shadowstrike: g => { for (const [x,z] of [[-6,-3],[0,2],[6,7]]) g.next().limb([x-5,0,z-5],[x+5,0,z+4],0.5,2.5,DARK); g.next().ball([2,3,0],2.4,PINK); },
  venomshuriken: g => { const c=M('#365722 #6c9f2c #b6e657 #eaffac'); for (const [x,z] of [[-6,-4],[0,4],[6,-4]]) {g.next().limb([x-3,0,z],[x+3,0,z],0.5,2,c).limb([x,0,z-3],[x,0,z+3],0.5,2,c);} },
  elementaltempest: g => { for (let j=0;j<3;j++) ring(g,7+j,8,(p,a,i)=>g.next().limb(p,[Math.sin(a+0.35)*10,0,Math.cos(a+0.35)*10],1.35,0.4,[FIRE,ICE,GREEN][(i+j)%3])); },
  quickdrawburst: g => { for (const x of [-6,0,6]) g.next().limb([x,0,-8],[x,0,3],1.7,1.7,GOLD).limb([x,0,3],[x,0,9],1.7,0.25,FIRE); },
  piercinground: g => { g.next().limb([-8,0,-8],[8,0,8],2.5,0.8,GOLD); for (const x of [-6,0,6]) g.next().ball([x,0,-x],2.3,ICE); },
  executionshot: g => { ring(g,8,12,p=>g.next().ball(p,1.25,GOLD)); g.next().limb([-10,0,0],[10,0,0],0.65,0.65,GOLD).limb([0,0,-10],[0,0,10],0.65,0.65,GOLD).ball([0,3,0],2.7,FIRE); },
  sanctuary: g => {ring(g,8,10,p=>g.next().ball(p,1.7,GOLD));g.next().limb([0,0,-6],[0,0,6],1.5,1.5,GOLD).limb([-6,0,0],[6,0,0],1.5,1.5,GOLD);},
};
const pics = new Map<string, HTMLCanvasElement>(), memo = new Map<string, string>();
function picture(key: string, draw: (g: Sculpt) => void, N = 28): HTMLCanvasElement { let c = pics.get(key); if (c) return c; const g = new Sculpt(N, N, N / 2, N / 2, 0).face(Math.PI); g.face(0); draw(g); c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d')!.putImageData(new ImageData(g.render().color, N, N), 0, 0); pics.set(key, c); return c; }
const url = (key: string, c: () => HTMLCanvasElement) => { let u = memo.get(key); if (!u) memo.set(key, u = c().toDataURL()); return u; };
const canvas = (d: Uint8ClampedArray<ArrayBuffer>, N: number) => { const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d')!.putImageData(new ImageData(d, N, N), 0, 0); return c; };
const thing = (w: number, r: number) => { const key = `w${w}.${r}`; let c = pics.get(key); if (!c) pics.set(key, c = canvas(still(w, r), 40)); return c; };
/** A piece of armour as it is worn, with nobody in it: the very drawing the game shows, cut out and brought to size. */
const PART = [LAYER.head, LAYER.chest, LAYER.cloak, LAYER.hands, LAYER.feet], TURN = [0.45, 0.35, Math.PI - 0.4, 0.6, 0.5], sizes = new Map<number, number>();
function armour(slot: number, make: number, r: number): HTMLCanvasElement {
  const key = slot * 10 + make, SIZE = 40, draw = (px: number) => { const N = CELL * px, d = drawHero(MAN, 'idle', 0, TURN[slot], 0, 0, px, [0, 1, 2, 3, 4].map(i => i === slot ? { make, r } : { make: -1, r: 0 }), PART[slot]).render().color; let l = N, t = N, q = 0, b = 0; for (let y = 0; y < N; y++) for (let x = 0; x < (slot === 3 ? N / 2 : N); x++) if (d[(y * N + x) * 4 + 3]) { l = Math.min(l, x); q = Math.max(q, x); t = Math.min(t, y); b = y; } return { d, N, l, t, w: q - l + 1, h: b - t + 1 }; };
  let px = sizes.get(key); if (!px) { const o = draw(1); sizes.set(key, px = Math.max(1, Math.round((SIZE - 4) / Math.max(o.w, o.h) * 4) / 4)); } const o = draw(px), k = Math.ceil(Math.max(SIZE, o.w, o.h)), c = document.createElement('canvas'), im = new ImageData(o.N, o.N); im.data.set(o.d); c.width = c.height = k; c.getContext('2d')!.putImageData(im, Math.round((k - o.w) / 2) - o.l, Math.round((k - o.h) / 2) - o.t, o.l, o.t, o.w, o.h); return c;
}
/** base and r: as in an item. */
export const itemCanvas = (base: number, r: number) => { const B = BASES[base], key = 'a' + base + '.' + r; if (B.weapon >= 0) return thing(B.weapon, r); let c = pics.get(key); if (!c) pics.set(key, c = armour(B.slot, B.make, r)); return c; };
export const itemIcon = (base: number, r: number) => url(`i${base}.${r}`, () => itemCanvas(base, r));
const GEMS = [M('#8c1c2c #d8343c #ff7c5c #ffd0b0'), M('#24542c #3c8c44 #84cc64 #dcffb0'), M('#4858a8 #84a4ec #d0e4ff #ffffff'), M('#8c5410 #d8982c #ffd854 #fffcc8'), M('#383c50 #6c7490 #a8b4d0 #f0f4ff')];
/** Materials and gems, by their place in STUFF. */
export const stuffIcon = (i: number) => url('s' + i, () => picture('s' + i, g => {
  if (i === 0) { const m = M('#343c58 #64708c #9cacc4 #dce8f4'); g.next().limb([-8, 0, -5], [4, 0, -8], 3, 2.4, m); g.next().limb([-6, 3, 1], [7, 3, -1], 2.8, 3.2, m); g.next().limb([0, 5, 2], [4, 5, 9], 2.6, 1.4, GOLD); }
  else if (i === 1) { g.next().limb([0, 0, 9], [0, 0, -3], 1, 7.6, FIRE).ball([0, 0, -4], 7.8, FIRE); g.next().ball([2.6, 7, -2], 2, GOLD); }
  else if (i === 2) { const m = M('#4c3c8c #8c84d8 #d0d0ff #ffffff'); for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.next().limb([0, 0, 0], [Math.sin(a) * 11, 0, Math.cos(a) * 11], 4.6, 0.6, m); } g.next().ball([0, 4, 0], 3, M('#c8c0ff #ffffff')); }
  else if (i === 21) { const hide = M('#4c2420 #84422c #b8683c #e09a5c'), cloth = M('#7a2438 #c23a4c #f0685c'); g.next().limb([-9, 0, -4], [-7, 0, 2], 3, 3, cloth).limb([-7, 0, 2], [7, 0, 2], 3, 3, cloth).limb([7, 0, 2], [9, 0, -4], 3, 3, cloth); g.next().limb([-6, 3, 3], [5, 3, 3], 3.6, 3.4, hide).ball([-7, 3, 6.4], 3.4, hide).ball([7, 3, 6.4], 2.2, hide); g.next().limb([1, 6, 1], [1, 6, -7], 1.1, 1.1, hide); g.next().limb([-1.6, 6, -9.6], [3.6, 6, -9.6], 1.2, 1.2, GOLD).limb([-1.6, 6, -9.6], [1, 6, -6.6], 0.9, 0.9, GOLD).limb([3.6, 6, -9.6], [1, 6, -6.6], 0.9, 0.9, GOLD); }
  else if (i >= 18) { const t = i - 18, band = M(['#5a3428 #a06a40 #d8a870', '#383c50 #6c7490 #c0cce0', '#9c6428 #dca03c #fff0a8'][t]), heart = M(['#a83858 #f07090 #ffc0cc', '#b83048 #ff6474 #ffd0c0', '#c02858 #ff5c8c #ffe0ec'][t]); let was: V3 | null = null; g.next(); for (let k = 0; k <= 14; k++) { const a = 0.5 + k / 14 * 5.28, p: V3 = [Math.sin(a) * 7.5, 0, 5 + Math.cos(a) * 6.4]; if (was) g.limb(was, p, 1.3, 1.3, band); was = p; } g.next(); for (const s of [1, -1]) g.ball([s * 3, 3, -4], 3.9, heart).limb([s * 2.6, 3, -5], [0, 3, -11.4], 3.8, 0.9, heart); g.next().ball([-3, 6.6, -3], 1.1, M('#ffffff')); if (t) for (const s of [1, -1]) g.next().ball([s * 9.4, 2, -4], 1.5 + t * 0.4, band); }
  else { const q = i - 3, m = GEMS[Math.floor(q / 3)], k = q % 3, r = [5.4, 7, 8.4][k]; g.next().limb([0, 0, -r], [0, 0, 0], 0.8, r, m).limb([0, 0, 0], [0, 0, r * 0.55], r, r * 0.55, m); g.next().limb([-r * 0.3, r, 0], [r * 0.2, r, r * 0.5], 1.2, 0.8, M('#ffffff')); if (k === 2) for (const s of [1, -1]) g.next().ball([s * 10, 4, 8], 1.4, GOLD); }
}));
export const weaponIcon = (w: number, r = 0) => url(`w${w}.${r}`, () => thing(w, r)), skillIcon = (i: number) => url(SKILLS[i].id, () => picture(SKILLS[i].id, DRAW[SKILLS[i].id])), hasIcon = (i: number) => Boolean(SKILLS[i].spell);
