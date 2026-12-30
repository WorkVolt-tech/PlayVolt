// What a journey stores, and how untrusted or older data becomes a valid save.
import { LANDMARKS, WORLD_HALF, WORLD_SEED } from './atlas.ts';
import { MOVE, newPlayer, place, type Player } from './player.ts';
import type { World } from './world.ts';
export const SAVE_VERSION = 1;
export interface Save { v: number; seed: number; x: number; y: number; hp: number; found: number; ways: number; home: number; mastery: number; mxp: number; clock: number }
const ALL = (1 << LANDMARKS.length) - 1, WAYS = LANDMARKS.reduce((m, l, i) => l.way ? m | 1 << i : m, 0);
const num = (v: unknown, lo: number, hi: number, or: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;

export const toSave = (p: Player, clock: number): Save => ({ v: SAVE_VERSION, seed: WORLD_SEED, x: p.act === 'hop' ? p.hop![2] : p.x, y: p.act === 'hop' ? p.hop![3] : p.y, hp: p.hp, found: p.found, ways: p.ways, home: p.home, mastery: p.mastery, mxp: p.mxp, clock });
/** Returns null when the data is not a save at all. A save from a newer build is refused, never damaged. */
export function readSave(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object') return null; const s = raw as Record<string, unknown>;
  if (typeof s.v !== 'number' || s.v < 1 || s.v > SAVE_VERSION) return null;
  const ways = (num(s.ways, 0, ALL, 1) | 1) & WAYS, home = Math.floor(num(s.home, 0, LANDMARKS.length - 1, 0));
  return { v: SAVE_VERSION, seed: WORLD_SEED, x: num(s.x, -WORLD_HALF, WORLD_HALF, NaN), y: num(s.y, -WORLD_HALF, WORLD_HALF, NaN), hp: Math.round(num(s.hp, 1, 100, 100)), found: (num(s.found, 0, ALL, 1) | 1 | ways) & ALL, ways, home: ways & 1 << home ? home : 0, mastery: Math.floor(num(s.mastery, 1, 30, 1)), mxp: Math.floor(num(s.mxp, 0, 9999, 0)), clock: num(s.clock, 0, 1e9, 0) };
}
/** If the world changed and the old spot is now inside a wall or the sea, start at the last waystone. */
export function applySave(w: World, id: number, name: string, s: Save): Player {
  const p = newPlayer(id, name); Object.assign(p, { hp: s.hp, found: s.found, ways: s.ways, home: s.home, mastery: s.mastery, mxp: s.mxp });
  if (Number.isFinite(s.x) && Number.isFinite(s.y) && w.open(s.x, s.y, MOVE.radius, w.level(s.x, s.y))) { p.x = s.x; p.y = s.y; } else place(p, s.home);
  return p;
}
