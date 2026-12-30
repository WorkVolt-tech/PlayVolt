// The five animals that can be ridden: how fast they are, where they live and what taming one takes.
// Riding itself is part of the movement rules in player.ts, and wild herds are in herds.ts.
import type { Biome } from './atlas.ts'; import { CHARM0, SADDLE, type Cost } from './items.ts'; import { petName } from './kin.ts';
/** A tame animal as it is kept and saved: its own number (never 0), index in MOUNTS, name, and coat from 0 to 2. */
export interface Steed { i: number; m: number; n: string; c: number }
export interface Mount { name: string; /** Speed at a gallop, compared with sprinting. */ run: number; /** How often it is met in each region. */ home: Partial<Record<Biome, number>>; /** Most that graze together. */ herd: number; /** Plainest charm that works, an index in CHARMS, and how often that one does. */ charm: 0 | 1 | 2; luck: number; /** Tiles from which it hears a player who runs or fights. */ wary: number; trick: string }
export const MOUNTS: readonly Mount[] = [
  { name: 'Horse', run: 1.4, home: { meadow: 5, amber: 3 }, herd: 3, charm: 1, luck: 0.65, wary: 6.5, trick: 'Fast on any open ground' },
  { name: 'Giant Hare', run: 1.3, home: { meadow: 3, frost: 8 }, herd: 3, charm: 0, luck: 0.75, wary: 6.5, trick: 'Leaps up ledges when you push against them' },
  { name: 'Tusked Boar', run: 1.2, home: { amber: 5, fen: 3 }, herd: 2, charm: 0, luck: 0.75, wary: 6, trick: 'Knocks smaller creatures aside at a gallop' },
  { name: 'Marsh Toad', run: 1.1, home: { fen: 6 }, herd: 2, charm: 1, luck: 0.65, wary: 6, trick: 'Swims across water' },
  { name: 'Great Stag', run: 1.6, home: { meadow: 1, amber: 1, frost: 2 }, herd: 1, charm: 2, luck: 0.35, wary: 9.5, trick: 'The fastest of all, rare and very shy' },
];
export const HARE = 1, BOAR = 2, TOAD = 3;
/** How many tame animals one hero can keep. */
export const HERD = 6;
export const SADDLE_COST: Cost = [30, 6, 0];
const NAMES = [['Bramble', 'Juniper', 'Sorrel', 'Dapple', 'Willow'], ['Thistle', 'Clover', 'Burdock', 'Pip', 'Hopkin'], ['Truffle', 'Rufus', 'Acorn', 'Hazel', 'Grub'], ['Puddle', 'Lilypad', 'Croaker', 'Mudge', 'Bubble'], ['Aurora', 'Solstice', 'Rowan', 'Evermore', 'Starling']];
/** Of the charms carried, the one that would be used on this animal, or -1. */
export const charmOn = (m: number, mats: readonly number[]) => { for (let i: number = MOUNTS[m].charm; i < 3; i++) if (mats[CHARM0 + i] > 0) return i; return -1; };
export const luckOf = (m: number, charm: number) => Math.min(0.95, MOUNTS[m].luck + 0.15 * (charm - MOUNTS[m].charm));
export const newSteed = (m: number, c: number, i: number, dice: () => number): Steed => ({ i, m, c, n: NAMES[m][Math.floor(dice() * NAMES[m].length)] });
export const hasSaddle = (mats: readonly number[]) => mats[SADDLE] > 0;
export function readSteed(raw: unknown): Steed | null {
  if (!raw || typeof raw !== 'object') return null; const s = raw as Record<string, unknown>, int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  return int(s.i, 1, 1e9) && int(s.m, 0, MOUNTS.length - 1) && int(s.c, 0, 2) ? { i: s.i as number, m: s.m as number, c: s.c as number, n: petName(s.n, MOUNTS[s.m as number].name) } : null;
}
