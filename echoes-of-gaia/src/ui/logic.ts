// Decisions about what a screen shows, kept free of React so they can be unit tested.
import { awake, points, spentIn, type Build } from '../sim/progress.ts';
import { LANDMARKS, ROADS, WORLD_HALF } from '../sim/atlas.ts';
export type Mark = 'home' | 'attuned' | 'found' | 'rumour' | 'hidden';
/** Places next along a road from somewhere you have been show as rumours, so there is always somewhere to head for. */
export function markOf(i: number, found: number, ways: number, home: number): Mark {
  if (ways & 1 << i) return home === i ? 'home' : 'attuned'; if (found & 1 << i) return 'found';
  return ROADS.some(([a, b]) => (a === i && found & 1 << b) || (b === i && found & 1 << a)) ? 'rumour' : 'hidden';
}
export const MARK_TEXT: Record<Mark, string> = { home: 'You wake here after a fall', attuned: 'Waystone ready', found: 'Discovered', rumour: '', hidden: '' };
export const markDetail = (i: number, m: Mark) => m === 'found' && LANDMARKS[i].way ? 'Discovered. Touch its waystone to travel here.' : MARK_TEXT[m];
export const canTravel = (i: number, m: Mark, at: number) => at >= 0 && at !== i && (m === 'home' || m === 'attuned');
/** Percent position on the square map. */
export const onMap = (x: number, y: number): [number, number] => [x, y].map(v => Math.min(100, Math.max(0, (v + WORLD_HALF) / (WORLD_HALF * 2) * 100))) as [number, number];
export const countFound = (found: number) => LANDMARKS.filter((_, i) => found & 1 << i).length;
const WINDS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
export const bearing = (dx: number, dy: number) => WINDS[Math.round(Math.atan2(dy, dx) / (Math.PI / 4) + 8) % 8];
export const clockText = (hour: number) => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 6) * 10).padStart(2, '0')}`;
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const showStamina = (sta: number) => sta < 99.5;
/** Element to open first: a newly woken one with nothing learned while there are points, otherwise the one most used. */
export const startElement = (b: Build) => { const fresh = points(b) > 0 ? [1, 2, 3].find(i => awake(b, i) && !spentIn(b, i)) : undefined; return fresh ?? [0, 1, 2, 3].reduce((a, i) => spentIn(b, i) > spentIn(b, a) ? i : a, 0); };
/** Mana is shown once there is something to spend it on. */
export const showMana = (b: Build) => b.s.some(i => i >= 0);
