// How a hero looks: every choice on its own, and none of them changes what the hero can do. The rules only keep the
// choices, check them and pass them on; src/client/art/figure draws them.
// A choice is saved by its place in its list, and a look by the order of KEYS: only append to either.
import { readWorn } from './items.ts';
export interface Persona { /** 0 man, 1 woman. */ sex: number; build: number; skin: number; hair: number; tint: number; eyes: number; mark: number; beard: number; /** Clothes under whatever gear is worn. */ outfit: number; dye: number; /** Something small of one's own. */ extra: number }
export const SKINS = ['#fbdcc0', '#f2c19a', '#dca072', '#b97a50', '#8c5638', '#613a2a'] as const, TINTS = ['#2b2230', '#5a3524', '#9a5a2c', '#d8a94c', '#efe0b4', '#b4442c', '#c9ccd8', '#4c6c9c', '#7a4c94'] as const, EYES = ['#4c7cb4', '#4c8c5c', '#7c4c2c', '#b88430', '#8c6cc0'] as const;
export const DYES = [['Forest', '#3f6b48', '#c9983e', '#6e4630'], ['River', '#34619c', '#d8d0bc', '#5e4234'], ['Ember', '#9c3a34', '#dca24c', '#4e362e'], ['Dusk', '#5a4684', '#d58a4c', '#5a4038'], ['Sand', '#b08a54', '#4c7474', '#64422e'], ['Slate', '#4a5468', '#b84c44', '#463832']] as const;
export const HAIRS = ['Windswept', 'Side part', 'Tied back', 'Long and loose', 'Braided', 'Cropped', 'Curls', 'Topknot'] as const, BUILDS = ['Slim', 'Balanced', 'Strong'] as const, BODIES = ['Man', 'Woman'] as const, MARKS = ['None', 'Freckles', 'Scar', 'Painted'] as const, BEARDS = ['None', 'Goatee', 'Full'] as const;
export const OUTFITS = ['Fernstride', 'Oathward', 'Lorewoven', 'Duskrunner'] as const, EXTRAS = ['None', 'Earrings', 'Eye patch', 'Spectacles', 'Feather'] as const;
export const KEYS = ['sex', 'build', 'skin', 'hair', 'tint', 'eyes', 'mark', 'beard', 'outfit', 'dye', 'extra'] as const satisfies readonly (keyof Persona)[];
/** How many of each there are now, and how many a packed look has room for. */
export const CHOICES: Record<keyof Persona, number> = { sex: 2, build: BUILDS.length, skin: SKINS.length, hair: HAIRS.length, tint: TINTS.length, eyes: EYES.length, mark: MARKS.length, beard: BEARDS.length, outfit: OUTFITS.length, dye: DYES.length, extra: EXTRAS.length };
const ROOM: Record<keyof Persona, number> = { sex: 2, build: 4, skin: 10, hair: 16, tint: 16, eyes: 10, mark: 8, beard: 8, outfit: 8, dye: 16, extra: 10 };
export const MAN: Persona = { sex: 0, build: 1, skin: 1, hair: 0, tint: 1, eyes: 0, mark: 0, beard: 0, outfit: 0, dye: 0, extra: 0 }, WOMAN: Persona = { sex: 1, build: 1, skin: 1, hair: 2, tint: 5, eyes: 1, mark: 0, beard: 0, outfit: 0, dye: 1, extra: 0 };
export const listed = (p: Persona): number[] => KEYS.map(k => p[k]), PLAIN: readonly number[] = listed(MAN);
const fits = (k: keyof Persona, n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < CHOICES[k];
/** A look as a player sends it: all of it right, or null. */
export const sentLook = (v: unknown): number[] | null => Array.isArray(v) && v.length === KEYS.length && KEYS.every((k, i) => fits(k, v[i])) ? [...v] as number[] : null;
/** A stored look: whatever cannot be read takes its usual value, and choices added later start at the first. */
export function storedLook(v: unknown): number[] { const l = Array.isArray(v) ? v : [], base = l[0] === 1 ? WOMAN : MAN; return KEYS.map((k, i) => fits(k, l[i]) ? l[i] : base[k]); }
export const personaOf = (l: readonly number[]) => Object.fromEntries(KEYS.map((k, i) => [k, l[i]])) as unknown as Persona;
/** Any look at all, for whoever wants to be surprised. d: 0 up to 1. */
export function anyLook(d: () => number = Math.random): number[] { const p = personaOf(KEYS.map(k => Math.floor(d() * CHOICES[k]))); if (p.sex || d() < 0.45) p.beard = 0; if (d() < 0.5) p.mark = 0; if (d() < 0.5) p.extra = 0; if (d() < 0.7) p.tint %= 7; return listed(p); }
// ---- until version 10 a look was a class with one of three kinds of headgear and one of four sets of colours
/** For each class and set of colours: the closest skin, hair, eyes and cloth there are now. */
const OLD: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[1, 5, 0, 1], [3, 0, 1, 0], [4, 0, 2, 2], [0, 3, 0, 3]], [[1, 5, 2, 2], [1, 3, 0, 1], [4, 0, 2, 4], [3, 6, 1, 0]], [[1, 2, 1, 0], [4, 0, 2, 1], [0, 5, 1, 4], [2, 0, 0, 5]],
  [[0, 6, 4, 3], [3, 0, 2, 2], [1, 0, 0, 1], [5, 4, 3, 4]], [[1, 0, 2, 5], [3, 0, 1, 5], [0, 4, 4, 2], [4, 5, 3, 0]], [[1, 1, 0, 1], [4, 0, 2, 2], [0, 3, 1, 0], [3, 6, 4, 3]],
];
/** Hair closest to what each class had under or beside its three kinds of headgear. */
const OLD_HAIR = [[0, 2, 1], [0, 4, 0], [1, 1, 4], [3, 3, 3], [1, 5, 0], [1, 5, 1]];
export function oldLook(cls: number, style: number, tone: number): number[] { const k = OLD[cls] ? cls : 0, [skin, tint, eyes, dye] = OLD[k][tone] ?? OLD[k][0]; return listed({ sex: (k + style + tone) & 1, build: [1, 2, 0, 0, 1, 2][k], skin, hair: OLD_HAIR[k][style] ?? 0, tint, eyes, mark: 0, beard: 0, outfit: [0, 0, 0, 2, 1, 2][k], dye, extra: 0 }); }
// ---- everything others see, in a few letters: class, choices, gear worn
/** worn: from packWorn in items.ts. */
export const packLook = (cls: number, l: readonly number[], worn = 0) => cls < 0 ? '' : `${cls}.${KEYS.reduceRight((n, k, i) => n * ROOM[k] + l[i], 0).toString(36)}.${worn.toString(36)}`;
export interface Seen { /** -1 for someone who is still choosing. */ cls: number; who: Persona; /** Head, chest, cloak, hands and feet. make -1: nothing. */ worn: { make: number; r: number }[] }
const memo = new Map<string, Seen>();
/** A look as it is written now. Heroes remembered before version 11 of the save have a number. */
export const lookNow = (s: string | number | undefined): string => typeof s === 'number' ? s < 0 ? '' : packLook(Math.floor(s % 1000 / 100), oldLook(Math.floor(s % 1000 / 100), Math.floor(s / 10) % 10, s % 10), Math.floor(s / 1000)) : s ?? '';
/** Reads any look. Never fails. */
export function readLook(s: string): Seen {
  let v = memo.get(s); if (v) return v;
  const [c, f, g] = s.split('.'), cls = c && /^\d$/.test(c) ? Number(c) : -1, num = (t: string | undefined) => { const n = parseInt(t ?? '', 36); return Number.isSafeInteger(n) && n >= 0 ? n : 0; }; let n = num(f); const l = KEYS.map(k => { const q = n % ROOM[k]; n = Math.floor(n / ROOM[k]); return q; });
  v = { cls, who: personaOf(cls < 0 ? PLAIN : storedLook(l)), worn: readWorn(num(g)) }; if (memo.size > 400) memo.clear(); memo.set(s, v); return v;
}
