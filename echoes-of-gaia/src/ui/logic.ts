// Decisions about what a screen shows, kept free of React so they can be unit tested.
import { wayTo } from '../sim/ringworks.ts'; import { CHARMS, KEEP, charmFor, charmUsed, tameChance, type Pet } from '../sim/kin.ts'; import { CHARM0, BASES, FOUND_MAKES, MAKES, SETS_AT, wornOf } from '../sim/items.ts'; import { HERD, MOUNTS, charmOn, luckOf } from '../sim/mounts.ts'; import { HERDS, KIN } from './copy.ts';
import { awake, fitOf, growing, placeFor, points, practice, spentIn, statsOf, wear, type Build } from '../sim/progress.ts'; import { HANDS, SALVAGE, slotOf, type Item } from '../sim/items.ts'; import { damage } from '../sim/sim.ts'; import { REGIONS, TREE, keysFull, knows, canTake, nodeText, pathTo, whole, fightOf, type TreeNode } from '../sim/tree.ts'; import { WEAPONS } from '../sim/weapons.ts';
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
/** Mana matters with a spell at hand, with a magic weapon out, since its force field runs on it, and until it is full again. */
export const showMana = (b: Build, arm: 0 | 1 | 2 = 0, full = true) => b.s.some(i => i >= 0) || WEAPONS[b.w[arm]].way === 'magic' || !full;
/** Where the Hero menu opens: wherever there is something to spend. */
export type Page = 'gear' | 'tree' | 'magic' | 'weapons' | 'self';
export const firstPage = (b: Build): Page => growing(b) > 0 ? 'tree' : points(b) > 0 ? 'magic' : 'gear';
/** Extra damage a weapon gets from someone's attributes, as a share. */
export const helpFrom = (b: Build, w: number) => { const s = statsOf(b); return fitOf(s.at, w, s.rules.has('thinking')); };
/** What a node offers now. route: what would have to be taken, this node last. */
export interface Offer { state: 'taken' | 'free' | 'full' | 'open' | 'far'; route: number[]; /** Enough points for the whole way. */ can: boolean; /** Taken, and nothing beyond depends on it. */ loose: boolean }
export function offer(b: Build, id: number): Offer {
  const n = TREE[id], taken = b.n.includes(id); if (!taken && n.kind === 'gate' && knows(b.o, b.n, n.style!)) return { state: 'free', route: [], can: false, loose: false }; if (keysFull(b.n, id)) return { state: 'full', route: [], can: false, loose: false };
  const route = taken ? [] : pathTo(b.o, b.n, id); return { state: taken ? 'taken' : canTake(b.o, b.n, id) ? 'open' : 'far', route, can: route.length > 0 && (b.x[2] === 1 || route.length <= growing(b)), loose: taken && (b.x[2] === 1 || whole(b.o, b.n.filter(q => q !== id))) };
}
/** May the style of a gate be used? Only once it is learned. */
export const usable = (o: Offer) => o.state === 'taken' || o.state === 'free';
/** Nodes that do something for one weapon: its own corner, links to its way of fighting, its elements, and what helps every weapon of its kind. */
export const helps = (n: TreeNode, w: number) => n.w === w || n.link?.from === fightOf(w) || n.link?.to === fightOf(w) || ['w' + w, 'p' + w, 'x' + w].some(k => k in n.fx) || (Boolean(WEAPONS[w].shot) && n.fx.shot !== undefined);
/** Nodes whose name, words or weapon contain what was typed. */
export function findNodes(text: string): Set<number> { const q = text.trim().toLowerCase(); return new Set(q.length < 2 ? [] : TREE.filter(n => [n.name, n.at < 0 ? '' : REGIONS[n.at].name, ...nodeText(n)].some(t => t.toLowerCase().includes(q))).map(n => n.id)); }
/** The nearest node in a direction, for arrow keys and gamepads, or -1 at the edge. */
export function nodeTowards(from: number, dx: number, dy: number): number {
  const a = TREE[from], l = Math.hypot(dx, dy) || 1; let best = -1, bs = Infinity; for (const n of TREE) { const x = n.x - a.x, y = n.y - a.y, d = Math.hypot(x, y); if (!d) continue; const dot = (x * dx + y * dy) / (d * l); if (dot < 0.5) continue; const s = d * (1 + (1 - dot) * 2.2) * (a.links.includes(n.id) ? 0.7 : 1); if (s < bs) { bs = s; best = n.id; } } return bs < 420 ? best : -1;
}
// ---- gear
export type GearPage = 'bag' | 'forge' | 'work' | 'chest' | 'beasts';
/** What using a kneeling kindred would do. */
export interface Tame { ok: boolean; text: string }
export function tameAt(mats: readonly number[], pets: number, lv: number, rare: boolean, /** From the tree. */ more = 0): Tame {
  const charm = charmUsed(mats.slice(CHARM0), lv); if (pets >= KEEP) return { ok: false, text: KIN.fullStable }; if (charm < 0) return { ok: false, text: KIN.needs(CHARMS[charmFor(lv)].name) }; return { ok: true, text: KIN.use(CHARMS[charm].name, Math.round(Math.min(1, tameChance(charm, lv, rare) + more) * 100)) };
}
/** The same for a wild animal that could be ridden. m: index in MOUNTS. */
export function wildAt(mats: readonly number[], steeds: number, m: number, more = 0): Tame { const { name, charm } = MOUNTS[m], n = charmOn(m, mats); if (steeds >= HERD) return { ok: false, text: HERDS.full }; return n < 0 ? { ok: false, text: HERDS.needs(name, CHARMS[charm].name) } : { ok: true, text: HERDS.use(name, CHARMS[n].name, Math.round(Math.min(1, luckOf(m, n) + more) * 100)) }; }
/** Where a companion is, in a few words. */
export const petState = (q: Pet, side: number, fall: number) => q.i !== side ? 'in the stable' : fall ? 'needs help' : 'at your side';
/** Head to feet, then weapons; the best first. */
export const inOrder = (items: readonly Item[]) => [...items].sort((a, b) => slotOf(a) - slotOf(b) || b.r - a.r || b.lv - a.lv || a.b - b.b || a.i - b.i);
/** Share of a blow that gets through. */
const taken = (b: Build) => { const s = statsOf(b); return damage(1000, s.def, 0.5) / 1000 * s.hurt; };
/** What a weapon does over time: damage, speed and critical hits. */
export const weaponWorth = (b: Build, w: number) => { const s = statsOf(b); return s.dmg[w] / s.pace[w] * (1 + s.crit[w] * (s.critMul[w] - 1)) * (WEAPONS[w].way === 'magic' ? s.spell ** 0.4 : 1); };
/** Attacks in a second, with everything that speeds them up, and shots in a burst counted once. */
export const paceOf = (b: Build, w: number) => 180 / (WEAPONS[w].steps.reduce((n, m) => n + m.end, 0) * statsOf(b).pace[w]);
/** Which weapon makes learning this one faster, if any. */
export function mentor(b: Build, w: number): number { if (practice(b, w) <= 1) return -1; const kin = WEAPONS.map((_, i) => i).filter(i => WEAPONS[i].family === WEAPONS[w].family && b.m[i] > b.m[w]), all = WEAPONS.map((_, i) => i), top = (l: number[]) => l.reduce((a, i) => b.m[i] > b.m[a] ? i : a); return top(kin.length && b.m[top(kin)] === Math.max(...b.m) ? kin : all); }
export interface Diff { name: string; was: string; now: string; up: boolean; good: boolean }
/** Every number that would change by wearing something, from the same rules a fight uses. */
export function compare(b: Build, it: Item, hand?: number): Diff[] {
  const n = wear(b, it, hand).b, p = statsOf(b), q = statsOf(n), out: Diff[] = [], pc = (v: number) => `${Math.round(v * 1000) / 10}%`, row = (name: string, x: number, y: number, show: (v: number) => string, less = false) => { if (show(x) !== show(y)) out.push({ name, was: show(x), now: show(y), up: y > x, good: y > x !== less }); };
  row('Health', p.hp, q.hp, String); row('Damage taken', taken(b), taken(n), pc, true); row('Mana', p.mp, q.mp, v => String(Math.round(v))); row('Mana each second', p.regen, q.regen, v => v.toFixed(1));
  // Only the weapon in question when it is a weapon, else every weapon carried. A replaced weapon is compared with the new one.
  const at = placeFor(b, it, hand), hands = at >= HANDS ? [at - HANDS] : [0, 1, 2]; for (const h of hands) row(`${WEAPONS[n.w[h]].name} damage`, weaponWorth(b, b.w[h]), weaponWorth(n, n.w[h]), v => `${Math.round(v * 100)}%`); if (b.w.every((w, h) => w === n.w[h])) row('Critical hits', p.crit[b.w[hands[0]]], q.crit[b.w[hands[0]]], pc);
  row('Spell power', p.spell, q.spell, pc); for (let e = 0; e < 4; e++) row(`${['Verdant', 'Ember', 'Rime', 'Gloam'][e]} magic`, p.el[e], q.el[e], pc); row('Spell cost', p.cost, q.cost, pc, true); row('Spell wait', p.cd, q.cd, pc, true); row('Healing', p.heal, q.heal, pc); row('Running speed', p.run, q.run, pc); row('Stamina', p.sta, q.sta, pc); row('Dodge cost', p.dodge, q.dodge, pc, true); row('Block cost', p.block, q.block, pc, true); row('Staggering', p.poise, q.poise, pc); row('Reach of charged attacks', p.area, q.area, pc); row('Charging time', p.charge, q.charge, pc, true); row('Luck', p.luck, q.luck, pc); return out;
}
/** How much stronger someone would be overall, below 0 for weaker. */
export function gain(b: Build, it: Item): number { const n = wear(b, it).b, all = (q: Build) => Math.log(statsOf(q).hp / taken(q)) + q.w.reduce((s, w) => s + Math.log(weaponWorth(q, w)), 0) / 3 + Math.log(statsOf(q).spell) * 0.3 + statsOf(q).mp / 1200 + statsOf(q).regen / 60 + (statsOf(q).run - 1); return all(n) - all(b); }
/** What salvaging everything up to a rarity would take, and the scraps it gives. */
export const clearance = (bag: readonly Item[], most: number) => { const out = bag.filter(q => q.r <= most && !q.k); return { ids: out.map(q => q.i), scraps: out.reduce((n, q) => n + SALVAGE[q.r][0], 0) }; };
import { LINES } from '../tale/folk.ts'; import { aimOf, isNight, liveOf, stepOf, type Story } from '../sim/story.ts'; import { questOf, needOf } from '../sim/quests.ts'; import { taleOf } from '../tale/quests.ts'; import { hourAt } from '../sim/time.ts';
/** One step of a quest as it is shown: what to do, how much of it is done, and the way there. */
export interface Goal { id: number; name: string; text: string; n: number; need: number; x?: number; y?: number; far: number; way: string; /** It has to be dark first. */ wait: boolean }
export function goalOf(s: Story, mats: readonly number[], x: number, y: number, clock: number, id = s.track): Goal | null {
  const l = liveOf(s, id); if (!l) return null; const t = stepOf(l), goal = aimOf(t, clock), at = goal && wayTo({ x }, goal), far = at ? Math.hypot(at.x - x, at.y - y) : 0, need = t.k === 'bring' ? t.n : needOf(t);
  return { id, name: taleOf(id).name, text: taleOf(id).goals[l[1]], n: t.k === 'bring' ? Math.min(t.n, mats[t.at]) : l[2], need, ...(at ? { x: at.x, y: at.y } : {}), far, way: at ? far < 4 ? 'Right here' : `${Math.round(far)} paces ${bearing(at.x - x, at.y - y)}` : '', wait: 'night' in t && Boolean(t.night) && !isNight(hourAt(clock)) };
}
/** What someone opens with: an introduction the first time, then a greeting that changes with the day. */
export function greeting(who: number, s: Story, /** The style in use, or -1 to leave it unsaid. */ cls: number, day: number, hour: number): string[] {
  const L = LINES[who], own = cls >= 0 && L.cls ? [L.cls[cls]] : []; if (!(s.met >> who & 1)) return [...L.first, ...own]; if (hour >= 21 || hour < 5) return [L.night];
  const all = [...(afterOf(who, s).hello ?? L.hello), ...own]; return [all[(day * 2 + (hour >= 13 ? 1 : 0) + who) % all.length]];
}

/** The first chapter that is not finished, as long as it has begun, otherwise 0. */
export const chapterNow = (s: Story) => { const live = s.on.map(q => questOf(q[0]).ch).filter(n => n > 0), own = s.track >= 0 ? questOf(s.track).ch : 0; return own > 0 ? own : live.length ? Math.min(...live) : 0; };
/** What we did so far in a quest, and the step we are at last. */
export const goalSteps = (s: Story, id: number) => taleOf(id).goals.slice(0, (liveOf(s, id)?.[1] ?? 0) + 1);
import type { Line, Scene } from '../tale/quests.ts'; import { mattersOf, type Matter } from '../sim/story.ts';
/** The words that belong to something a villager has to say about a quest. */
export const sceneOf = (m: Matter): Scene => (m.step < 0 ? taleOf(m.id).offer : taleOf(m.id).scenes[m.step]) ?? { says: [] };
/** How a talk begins: a quest that has come to this person goes first, after an introduction if we never met. */
export function opening(who: number, s: Story, lv: number, cls: number, knows: readonly number[], mats: readonly number[], day: number, hour: number): { says: readonly Line[]; now: Matter | null } {
  const now = mattersOf(s, who, lv, knows, mats).find(m => m.step >= 0) ?? null, hello = s.met >> who & 1 && now ? [] : greeting(who, s, now ? -1 : cls, day, hour); return { says: now ? [...hello, ...sceneOf(now).says] : hello, now };
}

import { AFTER } from '../tale/after.ts'; import type { Topic } from '../tale/folk.ts'; import { endingOf, worthOf } from '../sim/story.ts'; import type { Quest } from '../sim/quests.ts'; import { STUFF as THINGS } from '../sim/items.ts'; import { PER_MINUTE, killXp } from '../sim/progress.ts';
/** How the story has changed what someone says. */
export function afterOf(who: number, s: Story): { hello?: readonly string[]; topics: readonly Topic[] } {
  const L = LINES[who], how = endingOf(s), seen = (AFTER[who] ?? []).filter(a => s.done.includes(a.after) && (a.how === undefined || a.how === how)), hello = seen.filter(a => a.hello).at(-1)?.hello; let topics: readonly Topic[] = L.topics;
  for (const a of seen) for (const t of a.topics ?? []) topics = topics.map(q => q.ask === t.ask ? t : q); return { ...(hello ? { hello } : {}), topics };
}
/** What a job pays, in words. */
export const payText = (q: Quest, lv: number) => [...(q.gain.stuff ?? []).map(([at, n]) => `${n} ${THINGS[at].toLowerCase()}`), `${Math.round(q.gain.min * PER_MINUTE * killXp(worthOf(q, lv)))} experience`].join(', ');
/** What wearing more of a found set gives: one line for each step, with whether it counts now. */
export function setOf(it: Item, cls: number, worn: readonly (Item | null)[]) { const make = BASES[it.b].make; if (make < MAKES.length) return []; const n = wornOf(worn, make); return SETS_AT.map((need, i) => { const node = TREE.find(t => t.style === Math.max(0, cls) && t.rule === (i ? 'deep' : 'deft')); return { need, on: n >= need, text: `${need} of ${FOUND_MAKES[make - MAKES.length]} (${Math.min(n, need)} worn): ${node?.text ?? ''}` }; }); }

import { HALLS, hallAt, under as below } from '../sim/ringworks.ts';
/** Is this a secret place that only some ways of moving lead out of? Someone can still land here beside a friend. */
export function sealed(x: number, y: number, cls: number): boolean {
  if (!below(x)) return cls !== 2 && cls !== 4 && LANDMARKS.some(l => l.kind === 'hollow' && Math.hypot(l.x - x, l.y - y) < 3.4);
  const way = HALLS[hallAt(x, y)]?.secret; return way !== undefined && way % 2 === 0 && way !== cls;
}
/** Notices someone who keeps pushing and gets nowhere: four seconds of it without leaving a small area. */
export class Lost {
  private x = NaN; private y = 0; private px = 0; private py = 0; private span = 0; private pushed = 0; private left = 0;
  look(x: number, y: number, moving: boolean, dt: number): boolean {
    if (!(Math.hypot(x - this.x, y - this.y) < 6)) { this.x = this.px = x; this.y = this.py = y; this.span = this.pushed = this.left = 0; }
    this.left = Math.max(0, this.left - dt); if (!moving) { this.span = 0; this.px = x; this.py = y; return this.left > 0; }
    if ((this.span += dt) >= 0.2) { if (Math.hypot(x - this.px, y - this.py) < this.span * 1.5) this.pushed += this.span; this.span = 0; this.px = x; this.py = y; }
    if (this.pushed >= 4) { this.pushed = 0; this.left = 20; } return this.left > 0;
  }
}
/** Why an update has to wait, or nothing. Loading the page again must never cost anyone something. */
export type Hold = '' | 'visit' | 'unsaved' | 'delve' | 'fight';
export const updateHold = (s: { fleeting: boolean; saved: boolean; under: boolean; fight: boolean; act: string }): Hold => s.fleeting ? 'visit' : !s.saved ? 'unsaved' : s.under ? 'delve' : s.fight || s.act === 'down' ? 'fight' : '';
/** Whether two looks are the same in every choice. */
export const sameLook = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((n, i) => n === b[i]);
