// What a journey stores, and how untrusted or older data becomes a valid save.
import { LANDMARKS, WORLD_HALF, WORLD_SEED } from './atlas.ts';
import { readBuild, statsOf, type Build } from './progress.ts';
import { MOVE, become, newPlayer, place, type Player } from './player.ts';
import type { World } from './world.ts';
export const SAVE_VERSION = 5;
export interface Save { v: number; seed: number; x: number; y: number; hp: number; found: number; ways: number; home: number; b: Build; arm: 0 | 1 | 2; clock: number }
const ALL = (1 << LANDMARKS.length) - 1, WAYS = LANDMARKS.reduce((m, l, i) => l.way ? m | 1 << i : m, 0);
const num = (v: unknown, lo: number, hi: number, or: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;

export const toSave = (p: Player, clock: number): Save => ({ v: SAVE_VERSION, seed: WORLD_SEED, x: p.act === 'hop' ? p.hop![2] : p.land ? p.land[0] : p.x, y: p.act === 'hop' ? p.hop![3] : p.land ? p.land[1] : p.y, hp: p.hp, found: p.found, ways: p.ways, home: p.home, b: p.b, arm: p.arm, clock });
/** Returns null when the data is not a save at all. A save from a newer build is refused, never damaged. */
export function readSave(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object') return null; const s = raw as Record<string, unknown>;
  if (typeof s.v !== 'number' || s.v < 1 || s.v > SAVE_VERSION) return null;
  // Version 1 knew only the sword. Version 2 had five weapons and no tree. Version 3 had peoples, not classes, and another tree:
  // that hero chooses a class, gets every tree point back and keeps the rest. Version 4 carried two weapons and shared one tree:
  // that hero keeps class, level and mastery, carries the class's three weapons, and gets the tree points back.
  const b = readBuild(s.v === 1 ? { m: [s.mastery], mx: [s.mxp] } : s.v < 5 && s.b && typeof s.b === 'object' ? { ...s.b, ...(s.v < 4 ? { k: -1 } : {}), n: [] } : s.b), full = statsOf(b).hp, ways = (num(s.ways, 0, ALL, 1) | 1) & WAYS, home = Math.floor(num(s.home, 0, LANDMARKS.length - 1, 0));
  return { v: SAVE_VERSION, seed: WORLD_SEED, x: num(s.x, -WORLD_HALF, WORLD_HALF, NaN), y: num(s.y, -WORLD_HALF, WORLD_HALF, NaN), hp: Math.round(num(s.hp, 1, full, full)), found: (num(s.found, 0, ALL, 1) | 1 | ways) & ALL, ways, home: ways & 1 << home ? home : 0, b, arm: s.arm === 1 || s.arm === 2 ? s.arm : 0, clock: num(s.clock, 0, 1e9, 0) };
}
/** If the world changed and the old spot is now inside a wall or the sea, start at the last waystone. */
export function applySave(w: World, id: number, name: string, s: Save): Player {
  const p = newPlayer(id, name); become(p, s.b); Object.assign(p, { hp: s.hp, mp: p.maxMp, arm: s.arm, found: s.found, ways: s.ways, home: s.home });
  if (Number.isFinite(s.x) && Number.isFinite(s.y) && w.open(s.x, s.y, MOVE.radius, w.level(s.x, s.y))) { p.x = s.x; p.y = s.y; } else place(p, s.home);
  return p;
}
