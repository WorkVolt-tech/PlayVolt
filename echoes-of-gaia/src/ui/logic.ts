// Decisions about what a screen shows, kept free of React so they can be unit tested.
import { CHARMS, KEEP, charmFor, charmUsed, tameChance, type Pet } from '../sim/kin.ts'; import { CHARM0 } from '../sim/items.ts'; import { HERD, MOUNTS, charmOn, luckOf } from '../sim/mounts.ts'; import { HERDS, KIN } from './copy.ts';
import { awake, fitOf, growing, placeFor, points, spentIn, statsOf, wear, type Build } from '../sim/progress.ts'; import { HANDS, SALVAGE, canWear, slotOf, type Item } from '../sim/items.ts'; import { damage } from '../sim/sim.ts'; import { TREE, canTake, nodeText, pathTo, treeOf, whole, type TreeNode } from '../sim/tree.ts'; import { WEAPONS } from '../sim/weapons.ts';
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
export const countFound = (found: number, secret = false) => LANDMARKS.filter((l, i) => found & 1 << i && (l.kind === 'hollow') === secret).length;
export const PLACES_TOTAL = LANDMARKS.filter(l => l.kind !== 'hollow').length, SECRETS_TOTAL = LANDMARKS.length - PLACES_TOTAL;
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
export type Page = 'gear' | 'tree' | 'magic' | 'weapons' | 'self';
export const firstPage = (b: Build): Page => growing(b) > 0 ? 'tree' : points(b) > 0 ? 'magic' : 'gear';
/** Extra damage a weapon gets from someone's attributes, as a share. */
export const helpFrom = (b: Build, w: number) => { const s = statsOf(b); return fitOf(s.at, w, s.rules.has('thinking')); };
/** What a node offers now. route: what would have to be taken, this node last. */
export interface Offer { state: 'taken' | 'gate' | 'open' | 'far'; route: number[]; /** Enough points for the whole way. */ can: boolean; /** Taken, and nothing beyond depends on it. */ loose: boolean }
export function offer(b: Build, id: number): Offer {
  const n = TREE[id], taken = b.n.includes(id); if (n.kind === 'gate') return { state: 'gate', route: [], can: false, loose: false };
  const route = taken ? [] : pathTo(b.k, b.n, id); return { state: taken ? 'taken' : canTake(b.k, b.n, id) ? 'open' : 'far', route, can: route.length > 0 && route.length <= growing(b), loose: taken && whole(b.k, b.n.filter(q => q !== id)) };
}
/** Nodes that do something for one weapon: its own branch, links to and from it, and what helps every weapon of its kind. */
export const helps = (n: TreeNode, w: number) => n.w === w || n.link?.from === w || n.link?.to === w || ['w' + w, 'p' + w, 'x' + w].some(k => k in n.fx) || (Boolean(WEAPONS[w].shot) && n.fx.shot !== undefined);
/** Nodes whose name, words or weapon contain what was typed. */
export function findNodes(text: string, cls: number): Set<number> { const q = text.trim().toLowerCase(); return new Set(q.length < 2 ? [] : treeOf(cls).filter(n => n.kind !== 'gate' && [n.name, ...nodeText(n)].some(t => t.toLowerCase().includes(q))).map(n => n.id)); }
/** The nearest node in a direction, for arrow keys and gamepads, or -1 at the edge. */
export function nodeTowards(from: number, dx: number, dy: number): number {
  const a = TREE[from], l = Math.hypot(dx, dy) || 1; let best = -1, bs = Infinity; for (const n of treeOf(a.cls)) { const x = n.x - a.x, y = n.y - a.y, d = Math.hypot(x, y); if (!d) continue; const dot = (x * dx + y * dy) / (d * l); if (dot < 0.5) continue; const s = d * (1 + (1 - dot) * 2.2) * (a.links.includes(n.id) ? 0.7 : 1); if (s < bs) { bs = s; best = n.id; } } return bs < 420 ? best : -1;
}
// ---- gear
export type GearPage = 'bag' | 'forge' | 'work' | 'chest' | 'beasts';
/** What using a kneeling kindred would do. */
export interface Tame { ok: boolean; text: string }
export function tameAt(mats: readonly number[], pets: number, lv: number, rare: boolean): Tame {
  const charm = charmUsed(mats.slice(CHARM0), lv); if (pets >= KEEP) return { ok: false, text: KIN.fullStable }; if (charm < 0) return { ok: false, text: KIN.needs(CHARMS[charmFor(lv)].name) }; return { ok: true, text: KIN.use(CHARMS[charm].name, Math.round(tameChance(charm, lv, rare) * 100)) };
}
/** The same for a wild animal that could be ridden. m: index in MOUNTS. */
export function wildAt(mats: readonly number[], steeds: number, m: number): Tame { const { name, charm } = MOUNTS[m], n = charmOn(m, mats); if (steeds >= HERD) return { ok: false, text: HERDS.full }; return n < 0 ? { ok: false, text: HERDS.needs(name, CHARMS[charm].name) } : { ok: true, text: HERDS.use(name, CHARMS[n].name, Math.round(luckOf(m, n) * 100)) }; }
/** Where a companion is, in a few words. */
export const petState = (q: Pet, side: number, fall: number) => q.i !== side ? 'in the stable' : fall ? 'needs help' : 'at your side';
/** Head to feet, then weapons; the best first. */
export const inOrder = (items: readonly Item[]) => [...items].sort((a, b) => slotOf(a) - slotOf(b) || b.r - a.r || b.lv - a.lv || a.b - b.b || a.i - b.i);
/** Share of a blow that gets through. */
const taken = (b: Build) => { const s = statsOf(b); return damage(1000, s.def, 0.5) / 1000 * s.hurt; };
/** What a weapon does over time: damage, speed and critical hits. */
export const weaponWorth = (b: Build, w: number) => { const s = statsOf(b); return s.dmg[w] / s.pace[w] * (1 + s.crit[w] * (s.critMul[w] - 1)) * (WEAPONS[w].way === 'magic' ? s.spell ** 0.4 : 1); };
export interface Diff { name: string; was: string; now: string; up: boolean; good: boolean }
/** Every number that would change by wearing something, from the same rules a fight uses. */
export function compare(b: Build, it: Item): Diff[] {
  const n = wear(b, it)?.b; if (!n) return []; const p = statsOf(b), q = statsOf(n), out: Diff[] = [], pc = (v: number) => `${Math.round(v * 1000) / 10}%`, row = (name: string, x: number, y: number, show: (v: number) => string, less = false) => { if (show(x) !== show(y)) out.push({ name, was: show(x), now: show(y), up: y > x, good: y > x !== less }); };
  row('Health', p.hp, q.hp, String); row('Damage taken', taken(b), taken(n), pc, true); row('Mana', p.mp, q.mp, v => String(Math.round(v))); row('Mana each second', p.regen, q.regen, v => v.toFixed(1));
  // Only the weapon in question when it is a weapon, else every weapon carried. A replaced weapon is compared with the new one.
  const at = placeFor(b, it), hands = at >= HANDS ? [at - HANDS] : [0, 1, 2]; for (const h of hands) row(`${WEAPONS[n.w[h]].name} damage`, weaponWorth(b, b.w[h]), weaponWorth(n, n.w[h]), v => `${Math.round(v * 100)}%`); if (b.w.every((w, h) => w === n.w[h])) row('Critical hits', p.crit[b.w[hands[0]]], q.crit[b.w[hands[0]]], pc);
  row('Spell power', p.spell, q.spell, pc); for (let e = 0; e < 4; e++) row(`${['Verdant', 'Ember', 'Rime', 'Gloam'][e]} magic`, p.el[e], q.el[e], pc); row('Spell cost', p.cost, q.cost, pc, true); row('Spell wait', p.cd, q.cd, pc, true); row('Healing', p.heal, q.heal, pc); row('Running speed', p.run, q.run, pc); row('Stamina', p.sta, q.sta, pc); row('Dodge cost', p.dodge, q.dodge, pc, true); row('Block cost', p.block, q.block, pc, true); row('Staggering', p.poise, q.poise, pc); row('Reach of charged attacks', p.area, q.area, pc); row('Charging time', p.charge, q.charge, pc, true); row('Luck', p.luck, q.luck, pc); return out;
}
/** How much stronger someone would be overall, below 0 for weaker. */
export function gain(b: Build, it: Item): number { if (!canWear(b.k, it)) return -1; const n = wear(b, it)?.b; if (!n) return -1; const all = (q: Build) => Math.log(statsOf(q).hp / taken(q)) + q.w.reduce((s, w) => s + Math.log(weaponWorth(q, w)), 0) / 3 + Math.log(statsOf(q).spell) * 0.3 + statsOf(q).mp / 1200 + statsOf(q).regen / 60 + (statsOf(q).run - 1); return all(n) - all(b); }
/** What salvaging everything up to a rarity would take, and the scraps it gives. */
export const clearance = (bag: readonly Item[], most: number) => { const out = bag.filter(q => q.r <= most && !q.k); return { ids: out.map(q => q.i), scraps: out.reduce((n, q) => n + SALVAGE[q.r][0], 0) }; };
import { LINES } from '../tale/folk.ts'; import type { Story } from '../sim/story.ts';
/** What someone opens with: an introduction the first time, then a greeting that changes with the day. */
export function greeting(who: number, s: Story, cls: number, day: number, hour: number): string[] {
  const L = LINES[who], own = cls >= 0 && L.cls ? [L.cls[cls]] : []; if (!(s.met >> who & 1)) return [...L.first, ...own]; if (hour >= 21 || hour < 5) return [L.night];
  const all = [...L.hello, ...own]; return [all[(day * 2 + (hour >= 13 ? 1 : 0) + who) % all.length]];
}
