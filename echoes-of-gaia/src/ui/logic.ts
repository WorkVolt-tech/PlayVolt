// Decisions about what a screen shows, kept free of React so they can be unit tested.
import { FIT, awake, fitOf, growing, points, spentIn, statsOf, type Build } from '../sim/progress.ts'; import { TREE, canTake, nodeText, pathTo, whole, type TreeNode } from '../sim/tree.ts'; import { SKILLS } from '../sim/skills.ts'; import { WEAPONS } from '../sim/weapons.ts';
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
/** Where the Hero menu opens: wherever there is something to spend. */
export type Page = 'tree' | 'magic' | 'weapons' | 'self';
export const firstPage = (b: Build): Page => growing(b) > 0 ? 'tree' : points(b) > 0 ? 'magic' : 'weapons';
/** How a weapon agrees with someone's attributes: 2 very well, 1 well, 0 no difference, -1 badly. */
export const suits = (b: Build, w: number): 2 | 1 | 0 | -1 => { const s = statsOf(b), f = fitOf(s.at, w, s.rules.has('thinking')); return f > FIT * 22 ? 2 : f > FIT * 4 ? 1 : f < -FIT * 1.5 ? -1 : 0; };
/** What a node offers now. route: what would have to be taken, this node last. */
export interface Offer { state: 'taken' | 'gate' | 'open' | 'far'; route: number[]; /** Enough points for the whole way. */ can: boolean; /** Taken, and nothing beyond depends on it. */ loose: boolean }
export function offer(b: Build, id: number): Offer {
  const n = TREE[id], taken = b.n.includes(id); if (n.kind === 'gate') return { state: 'gate', route: [], can: false, loose: false };
  const route = taken ? [] : pathTo(b.k, b.n, id); return { state: taken ? 'taken' : canTake(b.k, b.n, id) ? 'open' : 'far', route, can: route.length > 0 && route.length <= growing(b), loose: taken && whole(b.k, b.n.filter(q => q !== id)) };
}
/** Nodes about what someone already uses: the two weapons they carry and the elements they have spells in. */
export const helps = (b: Build, n: TreeNode) => (n.w !== undefined && b.w.includes(n.w as never)) || (n.el !== undefined && SKILLS.some((s, i) => s.el === n.el && b.t[i] > 0)) || (n.w === undefined && n.el === undefined && n.fx.shot !== undefined && b.w.some(w => WEAPONS[w].shot));
/** Nodes whose name, words or weapon contain what was typed. */
export function findNodes(text: string): Set<number> { const q = text.trim().toLowerCase(); return new Set(q.length < 2 ? [] : TREE.filter(n => n.kind !== 'gate' && [n.name, ...nodeText(n)].some(t => t.toLowerCase().includes(q))).map(n => n.id)); }
/** The nearest node in a direction, for arrow keys and gamepads, or -1 at the edge. */
export function nodeTowards(from: number, dx: number, dy: number): number {
  const a = TREE[from], l = Math.hypot(dx, dy) || 1; let best = -1, bs = Infinity; for (const n of TREE) { const x = n.x - a.x, y = n.y - a.y, d = Math.hypot(x, y); if (!d) continue; const dot = (x * dx + y * dy) / (d * l); if (dot < 0.5) continue; const s = d * (1 + (1 - dot) * 2.2) * (a.links.includes(n.id) ? 0.7 : 1); if (s < bs) { bs = s; best = n.id; } } return bs < 420 ? best : -1;
}
