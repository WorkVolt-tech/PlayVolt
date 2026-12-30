// Weather is a pure function of the shared clock, so everyone in a room sees the same sky without
// any extra network traffic, and rules can depend on it later.
import type { Biome } from './atlas.ts'; import { hash, smooth } from './noise.ts';
export type WeatherKind = 'rain' | 'leaves' | 'snow' | 'mist';
export const WEATHER: Record<Biome, WeatherKind> = { meadow: 'rain', amber: 'leaves', frost: 'snow', fen: 'mist' };
const SPELL = 150, TURN = 25, SALT: Record<Biome, number> = { meadow: 61, amber: 62, frost: 63, fen: 64 };   // seconds
const spell = (n: number, b: Biome) => { const r = hash(SALT[b], n, 0); return n < 3 || r < 0.55 ? 0 : 0.45 + (r - 0.55) / 0.45 * 0.55; };
/** Strength from 0 (clear) to 1. The first morning is always clear. */
export function weatherAt(clock: number, b: Biome): number { const n = Math.floor(clock / SPELL), a = spell(n - 1, b), k = smooth(Math.min(1, (clock - n * SPELL) / TURN)); return a + (spell(n, b) - a) * k; }
