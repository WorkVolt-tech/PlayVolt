import type { Change, Ev, Mood } from '../sim/sim.ts'; import type { Act, Player } from '../sim/player.ts'; import type { Build } from '../sim/progress.ts'; import type { BeastMood } from '../sim/beasts.ts'; import type { WildMood } from '../sim/herds.ts';
export const SNAP_EVERY = 3, VIEW = 22, CAPACITY = 4;         // 20 snapshots a second; events and enemies within VIEW tiles
/** Raise this whenever a message or a rule both sides run changes. An older client is asked to reload. */
export const PROTOCOL = 29;
export const HOLD_SECONDS = 300;                              // a locked phone or lost connection keeps its seat this long
/** id, name, x, y, fx, fy, gait, act, t, combo, hp, max hp, aid, weapon in hand (armOf), spell being cast, level, 1 warded, 2 in the air and 4 a master of that weapon, and from 8 up the shape they wear, class, colours and gear (lookOf), what they ride (rideLook) */
export type PeerRow = [number, string, number, number, number, number, 0 | 1 | 2, Act, number, number, number, number, number, number, number, number, number, string, number];
/** id, x, y, dx, dy, mood, t, hp, hit, reach, level, conditions: 1 burning, 2 slowed, 4 held, 8 frozen, 16 bleeding, 32 marked by a spirit lantern, 64 kindred, 128 an elder, 256 about to stamp, and from 512 up an elder's kind, 2048 clad in hot iron, 4096 about to tip fire, 8192 poisoned. Elders also send their full health. */
export type EnemyRow = [string, number, number, number, number, Mood, number, number, number, number, number, number, number?];
/** id, x, y, vx, vy, 1 when a player sent it back */
export type OrbRow = [number, number, number, number, number, 0 | 1];
/** id, kind (index in BOLTS), x, y, vx, vy, element or -1. For the image a back step leaves: vx, vy is where it faces, and the last number whose it is. For a spirit that serves someone: vx, vy is where it faces, twice as long while it strikes, and the last number its creature kind or UNDEAD_WARRIOR */
export type BoltRow = [number, number, number, number, number, number, number];
/** A beaten kindred: id, kind (index in KINDS), coat, x, y, dx, dy, ticks it has knelt, level, 1 when it runs away */
export type KneelRow = [string, number, number, number, number, number, number, number, number, 0 | 1];
/** A companion: whose, kind (index in KINDS), colours (index in COATS), x, y, dx, dy, mood, t, health, full health, level, seconds left when it has fallen, progress in helping it, name */
export type MateRow = [number, number, number, number, number, number, number, BeastMood, number, number, number, number, number, number, string];
/** A wild animal: id, index in MOUNTS, coat, x, y, dx, dy, mood */
export type WildRow = [string, number, number, number, number, number, number, WildMood];
/** Something on the ground that only we can see: id, x, y, base, rarity */
export type DropRow = [number, number, number, number, number];
/** Our own character: only the parts that changed since the last snapshot sent to us, and within the build again only what changed. */
export type Me = Partial<Omit<Player, 'b'>> & { b?: Partial<Build> };
export interface Snap { t: 's'; tick: number; ack: number; clock: number; me: Me; ps: PeerRow[]; es: EnemyRow[]; os: OrbRow[]; bs: BoltRow[]; dr: DropRow[]; ks: KneelRow[]; ms: MateRow[]; ws: WildRow[]; ev: Ev[]; /** Shared state of the Ringworks. */ g: number; /** Names of players who dropped but still hold a seat. */ aw: string[] }
export type Command = { c: 'travel'; to: number } | { c: 'recall' } | { c: 'meet'; to: number } | Change;
export type InputRow = [seq: number, mx: number, my: number, btn: number];
/** Client to server. */
export type Up = { t: 'join'; v: number; name: string; /** Our hero's key, from an earlier seat. */ token?: string; /** Comes as the adventurer made ready for a visit. Always 0: it was once a choice of six. */ visit?: number } | { t: 'i'; b: InputRow[]; /** Tick of the world on screen, so the server can judge hits by it. */ v: number } | { t: 'cmd'; cmd: Command } | { t: 'leave' };
/** Why the server let us go for good. */
export type Gone = 'full' | 'missing' | 'replaced' | 'idle' | 'old' | /** Saved by a newer build than this server runs, so it stays untouched. */ 'newer' | /** This room is for ready-made heroes: choose one first. */ 'visit';
/** Server to client. */
export type Down = Snap | { t: 'seat'; id: number; /** Names our hero on the server. Whoever holds it plays that hero, so it is never shown to others. */ token: string; seed: number } | { t: 'gone'; why: Gone; /** What the server speaks. Servers before 19 do not say. */ v?: number };
export { DAY, START_CLOCK } from '../sim/time.ts';
