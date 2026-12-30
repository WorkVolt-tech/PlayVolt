// What a character has become: level, weapon mastery, magic, and the numbers that follow from them.
// A Build is never changed in place. Every change makes a new one, so it can be shared, sent and compared.
import { ECHOES, KINDS, SKILLS, skillAt } from './skills.ts'; import { WEAPONS } from './weapons.ts';
export interface Build {
  lv: number; xp: number; /** The two weapons carried. */ w: [number, number]; /** Mastery rank and progress for each weapon. */ m: number[]; mx: number[];
  /** Rank of each skill, in SKILLS order. */ t: number[]; /** Skill in each quick slot, or -1. */ s: [number, number, number]; /** Echoes gathered for each element, up to what it needs. */ e: number[];
}
export const MAX_LEVEL = 50, MAX_RANK = 30, SLOTS = 3;
export const newBuild = (): Build => ({ lv: 1, xp: 0, w: [0, 4], m: WEAPONS.map(() => 1), mx: WEAPONS.map(() => 0), t: SKILLS.map(() => 0), s: [-1, -1, -1], e: [ECHOES, 0, 0, 0] });
/** Shared growth: creatures and players scale alike, so equal levels always feel the same. */
export const growth = (l: number) => 1 + (l - 1) * 0.055, armour = (l: number) => (l - 1) * 0.25;
// ---- pace. Targets: about 4 minutes a level at first, about an hour near the end, 24 hours in all.
export const PER_MINUTE = 3;                                  // creatures defeated in a minute of ordinary play, walking included
export const minutesFor = (l: number) => l <= 5 ? 4 : 4 + 56 * (l - 5) / 44;
export const killXp = (l: number) => 10 + 2 * l;
export const xpNext = (l: number) => Math.round(minutesFor(l) * PER_MINUTE * killXp(l));
/** Creatures far below you teach less; ones above you a little more. */
export const xpFrom = (creature: number, you: number) => Math.max(1, Math.round(killXp(creature) * Math.min(1.4, Math.max(0.15, 1 + (creature - you) * 0.08))));
export const masteryNext = (l: number) => Math.round(6 * Math.pow(l, 1.55));
export const MASTERY = { hit: 1, kill: 3 };
// ---- magic
export const awake = (b: Build, el: number) => b.e[el] >= ECHOES;
export const spentIn = (b: Build, el: number) => SKILLS.reduce((n, s, i) => s.el === el ? n + b.t[i] : n, 0);
export const spent = (b: Build) => b.t.reduce((n, r) => n + r, 0);
export const points = (b: Build) => b.lv - spent(b);
export type Refusal = 'full' | 'asleep' | 'depth' | 'first' | 'points';
/** Why a skill cannot be raised now, or null when it can. */
export function refusal(b: Build, i: number): Refusal | null {
  const s = SKILLS[i]; if (b.t[i] >= s.max) return 'full'; if (!awake(b, s.el)) return 'asleep'; if (spentIn(b, s.el) < s.need) return 'depth'; if (s.req && !b.t[skillAt(s.req)]) return 'first'; return points(b) < 1 ? 'points' : null;
}
export function learn(b: Build, i: number): Build | null {
  if (!Number.isInteger(i) || !SKILLS[i] || refusal(b, i)) return null; const t = [...b.t], s = [...b.s] as Build['s']; t[i]++;
  if (SKILLS[i].spell && !s.includes(i)) { const free = s.indexOf(-1); if (free >= 0) s[free] = i; } return { ...b, t, s };
}
export const respec = (b: Build): Build => ({ ...b, t: b.t.map(() => 0), s: [-1, -1, -1] });
/** Puts a learned spell in a quick slot, or empties it. A spell that is already in another slot changes places. */
export function setSlot(b: Build, slot: number, i: number): Build | null {
  if (![0, 1, 2].includes(slot) || !Number.isInteger(i) || (i !== -1 && (!SKILLS[i]?.spell || !b.t[i]))) return null; const s = [...b.s] as Build['s'], was = i < 0 ? -1 : s.indexOf(i); if (was >= 0) s[was] = s[slot]; s[slot] = i; return { ...b, s };
}
export function equip(b: Build, hand: number, weapon: number): Build | null {
  if (![0, 1].includes(hand) || !Number.isInteger(weapon) || !WEAPONS[weapon]) return null; const w = [...b.w] as Build['w']; if (w[1 - hand] === weapon) w[1 - hand] = w[hand]; w[hand] = weapon; return { ...b, w };
}
export function addXp(b: Build, n: number): Build { let { lv, xp } = b; if (lv >= MAX_LEVEL) return b; xp += n; while (lv < MAX_LEVEL && xp >= xpNext(lv)) xp -= xpNext(lv++); return { ...b, lv, xp: lv >= MAX_LEVEL ? 0 : xp }; }
export function addMastery(b: Build, w: number, n: number): Build { let r = b.m[w], x = b.mx[w] + n; if (r >= MAX_RANK) return b; while (r < MAX_RANK && x >= masteryNext(r)) x -= masteryNext(r++); const m = [...b.m], mx = [...b.mx]; m[w] = r; mx[w] = r >= MAX_RANK ? 0 : x; return { ...b, m, mx }; }
export function addEcho(b: Build, el: number): Build { if (b.e[el] >= ECHOES) return b; const e = [...b.e]; e[el]++; return { ...b, e }; }
// ---- what it adds up to
export interface Stats { hp: number; mp: number; atk: number; def: number; /** Mana a second. */ regen: number; /** Weapon damage for each weapon. */ dmg: number[]; crit: number[]; critMul: number[]; /** Swing length. */ pace: number[] }
const memo = new WeakMap<Build, Stats>();
export const rank = (b: Build, id: string) => b.t[skillAt(id)];
export function statsOf(b: Build): Stats {
  let s = memo.get(b); if (s) return s; const g = growth(b.lv);
  s = { hp: Math.round(100 * g * (1 + 0.04 * rank(b, 'roots'))), mp: 100 + 8 * rank(b, 'mind'), atk: 12 * g, def: 10 + armour(b.lv), regen: 4 * (1 + 0.15 * rank(b, 'dusk')),
    dmg: b.m.map(r => 1 + 0.01 * (r - 1) + (r >= 25 ? 0.1 : 0) + 0.03 * rank(b, 'kindling')), crit: b.m.map(r => 0.08 + (r >= 25 ? 0.05 : 0)), critMul: b.m.map(r => r >= 10 ? 1.75 : 1.6), pace: b.m.map(r => r >= 5 ? 0.92 : 1) };
  memo.set(b, s); return s;
}
export const TIERS: readonly [rank: number, name: (w: number) => string, text: (w: number) => string][] = [
  [1, w => WEAPONS[w].charged.name, w => `Hold attack, then let go. ${WEAPONS[w].charged.text}.`], [5, () => 'Quick Hands', () => 'Swings finish 8% sooner.'], [10, () => 'Honed', () => 'Critical hits do more damage.'],
  [15, w => WEAPONS[w].tech[0], w => WEAPONS[w].tech[1] + '.'], [20, w => WEAPONS[w].trait[0], w => WEAPONS[w].trait[1] + '.'], [25, () => 'Mastery', () => '+10% damage and +5% critical chance.'], [30, w => WEAPONS[w].ult[0], w => `Hold attack longer. ${WEAPONS[w].ult[1]}. Ready again after 20 seconds.`],
];
/** Turns unknown data into a build that the rules could really have produced. */
export function readBuild(raw: unknown): Build {
  const b = newBuild(), r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, int = (v: unknown, lo: number, hi: number, or: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : or, list = (v: unknown, i: number) => Array.isArray(v) ? v[i] : undefined;
  b.lv = int(r.lv, 1, MAX_LEVEL, 1); b.xp = b.lv >= MAX_LEVEL ? 0 : int(r.xp, 0, xpNext(b.lv) - 1, 0); b.m = b.m.map((_, i) => int(list(r.m, i), 1, MAX_RANK, 1)); b.mx = b.mx.map((_, i) => b.m[i] >= MAX_RANK ? 0 : int(list(r.mx, i), 0, masteryNext(b.m[i]) - 1, 0));
  const w0 = int(list(r.w, 0), 0, WEAPONS.length - 1, 0), w1 = int(list(r.w, 1), 0, WEAPONS.length - 1, 4); b.w = [w0, w1 === w0 ? (w0 + 1) % WEAPONS.length : w1]; b.e = b.e.map((n, i) => Math.max(n, int(list(r.e, i), 0, ECHOES, 0)));
  // Skills are learned again one point at a time, so a tampered tree ends up as a legal one.
  let out = b; for (let again = true; again;) { again = false; for (let i = 0; i < SKILLS.length; i++) if (out.t[i] < int(list(r.t, i), 0, SKILLS[i].max, 0)) { const n = learn(out, i); if (n) { out = n; again = true; } } }
  out = { ...out, s: [-1, -1, -1] }; for (const k of [0, 1, 2]) { const i = int(list(r.s, k), -1, SKILLS.length - 1, -1); if (i >= 0 && !out.s.includes(i)) out = setSlot(out, k, i) ?? out; } return out;
}
/** Everything open, for trying weapons and magic out. Never saved. */
export const practiceBuild = (): Build => ({ ...newBuild(), lv: 40, m: WEAPONS.map(() => MAX_RANK), e: KINDS.map(() => ECHOES) });
