import type { Change, Ev, Mood } from '../sim/sim.ts'; import type { Build } from '../sim/progress.ts'; import type { Act, Player } from '../sim/player.ts';
export const SNAP_EVERY = 3, VIEW = 22, CAPACITY = 4;         // 20 snapshots a second; events and enemies within VIEW tiles
export const HOLD_SECONDS = 300;                              // a locked phone or lost connection keeps its seat this long
/** id, name, x, y, fx, fy, gait, act, t, combo, hp, max hp, aid, weapon, spell being cast, level, 1 when warded */
export type PeerRow = [number, string, number, number, number, number, 0 | 1 | 2, Act, number, number, number, number, number, number, number, number, 0 | 1];
/** id, x, y, dx, dy, mood, t, hp, hit, reach, level, conditions: 1 burning, 2 slowed, 4 held, 8 frozen */
export type EnemyRow = [string, number, number, number, number, Mood, number, number, number, number, number, number];
/** id, x, y, vx, vy, 1 when a player sent it back */
export type OrbRow = [number, number, number, number, number, 0 | 1];
/** id, kind (index in BOLTS), x, y, vx, vy */
export type BoltRow = [number, number, number, number, number, number];
/** Our own character. The build is left out while it has not changed. */
export type Me = Omit<Player, 'b'> & { b?: Build };
export interface Snap { t: 's'; tick: number; ack: number; clock: number; me: Me; ps: PeerRow[]; es: EnemyRow[]; os: OrbRow[]; bs: BoltRow[]; ev: Ev[]; /** Names of players who dropped but still hold a seat. */ aw: string[] }
export type Command = { c: 'travel'; to: number } | { c: 'recall' } | Change;
export type InputRow = [seq: number, mx: number, my: number, btn: number];
/** Client to server. */
export type Up = { t: 'join'; name: string; token?: string } | { t: 'i'; b: InputRow[]; /** Tick of the world on screen, so the server can judge hits by it. */ v: number } | { t: 'cmd'; cmd: Command } | { t: 'leave' };
/** Server to client. */
export type Down = Snap | { t: 'seat'; id: number; token: string; seed: number } | { t: 'gone'; why: 'full' | 'missing' | 'replaced' };
export const DAY = 720;                                       // seconds in one in-game day
export const START_CLOCK = DAY * 9 / 24;                      // journeys begin at nine in the morning
