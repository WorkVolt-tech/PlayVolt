// What one hero has lived through. It belongs to that hero alone, also in a room. Replaced, never changed in place.
import { steady, type Build } from './progress.ts';
import { LANDMARKS } from './atlas.ts'; import { FOLK, folkAt } from './folk.ts'; import { BOARDS, CHAPTERS, FOES, HEAR, JOBS, LAST, PLACE_JOBS, QUESTS, jobsAt, questOf, needOf, spotOf, type Quest, type Step } from './quests.ts'; import { DAY, hourAt } from './time.ts'; import { ANVIL, waystoneAt } from './world.ts';
/** A quest under way: which, the step it is at, and how much of that step is done. */
export type Live = readonly [id: number, step: number, n: number];
export interface Story {
  /** Villagers spoken to, as bits in the order of FOLK. */ met: number; /** Bought today: the day first, then the keys of wares. */ sold: number[];
  on: readonly Live[]; done: readonly number[]; /** Jobs from a board that were finished on the last day we did any. */ paid: readonly number[]; /** What we answered: quest, step, answer. */ picks: readonly (readonly [id: number, step: number, pick: number])[]; /** The quest we follow, or -1. */ track: number;
}
/** Nothing at all, as in practice. */
export const blankStory = (): Story => ({ met: 0, sold: [0], on: [], done: [], paid: [], picks: [], track: -1 });
export const newStory = (): Story => settle(blankStory());
export const stepOf = (l: Live): Step => questOf(l[0]).steps[l[1]], liveOf = (s: Story, id: number) => s.on.find(l => l[0] === id);
const ready = (s: Story, id: number) => !s.done.includes(id) && !liveOf(s, id) && questOf(id).needs.every(n => s.done.includes(n));
/** Main quests begin as soon as the ones before them are done. */
export function settle(s: Story): Story {
  for (const [id, q] of QUESTS.entries()) if (q.by === undefined && ready(s, id)) s = { ...s, on: [...s.on, [id, 0, 0]] };
  if (s.track >= 0 && liveOf(s, s.track)) return s; const next = s.on.find(l => questOf(l[0]).ch > 0) ?? s.on[0]; return { ...s, track: next ? next[0] : -1 };
}
/** Would this person offer this quest now? */
export const offered = (s: Story, id: number, lv: number) => { const q = questOf(id); return q.by !== undefined && ready(s, id) && lv >= q.lv; };
export const begin = (s: Story, id: number): Story => ({ ...s, on: [...s.on, [id, 0, 0]], track: s.track < 0 || questOf(s.track).ch <= 0 ? id : s.track });
/** Goes on to the next step, or finishes the quest. */
export function onward(s: Story, id: number, pick = -1): Story {
  const l = liveOf(s, id); if (!l) return s; if (pick >= 0) s = { ...s, picks: [...s.picks, [id, l[1], pick]] };
  if (l[1] + 1 < questOf(id).steps.length) return { ...s, on: s.on.map(q => q === l ? [id, l[1] + 1, 0] : q) };
  const on = s.on.filter(q => q !== l); return settle(id < JOBS ? { ...s, on, done: [...s.done, id] } : { ...s, on, paid: [...s.paid.filter(n => PLACE_JOBS(n).day === PLACE_JOBS(id).day), id] });
}
/** Counts towards a step. The step itself is finished by onward. */
export const counted = (s: Story, id: number, n: number): Story => ({ ...s, on: s.on.map(l => l[0] === id ? [id, l[1], Math.min(needOf(stepOf(l)), l[2] + n)] : l) });
export const pickOf = (s: Story, id: number, step: number) => s.picks.find(p => p[0] === id && p[1] === step)?.[2] ?? -1;
export const chapterDone = (s: Story, ch: number) => QUESTS.every((q, id) => q.ch !== ch || s.done.includes(id)) && QUESTS.some(q => q.ch === ch);
export const chaptersDone = (s: Story) => Array.from({ length: CHAPTERS }, (_, i) => chapterDone(s, i + 1)).filter(Boolean).length;
export const isNight = (hour: number) => hour >= 20 || hour < 5;
/** What a villager has to say about our quests. step -1: they offer it. Main quests first. */
export interface Matter { id: number; step: number }
export function mattersOf(s: Story, who: number, lv: number, mats: readonly number[]): Matter[] {
  const now = s.on.filter(l => { const t = stepOf(l); return t.k === 'talk' ? t.who === who : t.k === 'bring' && t.who === who && mats[t.at] >= t.n; }).map(l => ({ id: l[0], step: l[1] })).sort((a, b) => Number(questOf(b.id).ch > 0) - Number(questOf(a.id).ch > 0));
  return [...now, ...QUESTS.flatMap((q, id) => q.by === who && offered(s, id, lv) ? [{ id, step: -1 }] : [])];
}
/** The echo within reach that one of our quests is listening for, or -1. */
export const echoNear = (s: Story, x: number, y: number, hour: number) => s.on.find(l => { const t = stepOf(l); if (t.k !== 'look' || (t.night && !isNight(hour))) return false; const p = spotOf(t); return Math.hypot(p.x - x, p.y - y) < HEAR; })?.[0] ?? -1;
/** Every echo we are to listen to: where it is, and whether it can be heard at this hour. */
export const spotAhead = (s: Story, hour: number) => s.on.flatMap(l => { const t = stepOf(l); return t.k === 'look' ? [{ id: l[0], ...spotOf(t), now: !t.night || isNight(hour) }] : []; });
/** Where to go for a step, when there is one place for it. */
export function aimOf(t: Step, clock: number): { x: number; y: number } | null {
  switch (t.k) {
    case 'talk': case 'bring': return folkAt(t.who, clock); case 'go': return LANDMARKS[t.at]; case 'look': return spotOf(t); case 'foe': return FOES[t.foe]; case 'beat': return t.by === undefined ? null : LANDMARKS[t.by];
    case 'do': return t.what === 'forge' || t.what === 'improve' || t.what === 'saddle' || t.what === 'gem' ? ANVIL : t.by === undefined ? null : t.what === 'way' ? waystoneAt(t.by) : LANDMARKS[t.by];
  }
}
/** Level that rewards are measured by: old heroes do not get rich on early errands. */
export const worthOf = (q: Quest, lv: number) => Math.min(lv, q.lv + 2);

const whole = (v: unknown, lo: number, hi: number, or: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? v as number : or, list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
export function readStory(raw: unknown): Story {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, sold = list(s.sold), top = QUESTS.length - 1, seen = new Set<number>(), once = (id: number) => id >= 0 && !seen.has(id) && Boolean(seen.add(id));
  const done = list(s.done).map(v => whole(v, 0, top, -1)).filter(once), known = (v: unknown) => whole(v, 0, 1e7, -1) >= JOBS ? v as number : whole(v, 0, top, -1), on = list(s.on).flatMap((v): Live[] => { const l = list(v), id = known(l[0]); if (!once(id)) return []; const step = whole(l[1], 0, questOf(id).steps.length - 1, 0); return [[id, step, whole(l[2], 0, needOf(questOf(id).steps[step]), 0)]]; });
  const picks = list(s.picks).slice(0, 200).flatMap((v): Story['picks'] => { const l = list(v), id = whole(l[0], 0, top, -1), step = id < 0 ? -1 : whole(l[1], 0, questOf(id).steps.length - 1, -1); if (step < 0) return []; const t = questOf(id).steps[step], most = 'picks' in t ? t.picks ?? 0 : 0, pick = whole(l[2], 0, most - 1, -1); return pick < 0 ? [] : [[id, step, pick]]; });
  return settle({ met: whole(s.met, 0, 2 ** FOLK.length - 1, 0), sold: [whole(sold[0], 0, 1e7, 0), ...sold.slice(1, 100).filter(k => whole(k, 1, FOLK.length * 16, 0))] as number[], on, done, paid: list(s.paid).slice(0, 18).map(v => whole(v, JOBS, 1e7, -1)).filter(v => v > 0), picks, track: known(s.track) });
}
/** Has this been bought today? */
export const soldOut = (s: Story, day: number, key: number) => key > 0 && s.sold[0] === day && s.sold.indexOf(key, 1) > 0;
export const bought = (s: Story, day: number, key: number): Story => ({ ...s, sold: s.sold[0] === day ? [...s.sold, key] : [day, key] });
/** Someone who has not met us yet, or knows about one of our quests, has something to say. */
export const hasNews = (s: Story, who: number, lv: number, mats: readonly number[]) => !(s.met >> who & 1) || mattersOf(s, who, lv, mats).length > 0;
/** Seconds until night falls, for an echo that waits for it. */
export const untilNight = (clock: number) => isNight(hourAt(clock)) ? 0 : (20 - hourAt(clock)) * DAY / 24;

/** Jobs one can carry at a time. */ export const JOBS_MOST = 3;
/** The board within reach, by its place in BOARDS, or -1. */
export const boardNear = (x: number, y: number) => BOARDS.findIndex(b => Math.hypot(b.x - x, b.y - y) < 1.9);
export const jobsLive = (s: Story) => s.on.filter(l => l[0] >= JOBS).length;
/** Can this job be taken at this board today? */
export const canTake = (s: Story, id: number, board: number, day: number) => board >= 0 && jobsAt(board, day).includes(id) && !liveOf(s, id) && !s.paid.includes(id) && jobsLive(s) < JOBS_MOST;
export const dropped = (s: Story, id: number): Story => settle({ ...s, on: s.on.filter(l => l[0] !== id) });
/** What became of the song on this hero's island: 0 she sings, 1 she rests, 2 everyone carries it, -1 not decided yet. */
export const endingOf = (s: Story) => pickOf(s, LAST, 0);

/** Quests whose end gives a tree point: the last of every chapter, and the way through the Ringworks. */
export const LESSONS = [4, 8, 12, 16, 20, 42] as const;
export const lessons = (s: Story) => LESSONS.reduce((n, q) => n + (s.done.includes(q) ? 1 : 0), 0);
/** Moves we have been taught, one bit each: from the moment somebody asks to see one. */
export const taught = (s: Story) => [...s.done, ...s.on.map(l => l[0])].reduce((m, id) => { const k = questOf(id).art; return k === undefined ? m : m | 1 << k; }, 0);
/** What the journal says we have earned: tree points, and moves we were taught. */
export const schooled = (b: Build, s: Story): Build => steady({ ...b, p: lessons(s), j: taught(s) });
