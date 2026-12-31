// The editor for the game's admin: anything about one hero, changed at once. The rules engine runs it, so solo and co-op cannot differ,
// and the Room only lets it through for a seat that was opened as an admin's.
import { LANDMARKS } from './atlas.ts'; import { COATS, KEEP, newPet } from './kin.ts'; import { BAG, BASES, HIGHEST, RARITIES, STUFF, make } from './items.ts';
import { HERD, MOUNTS, newSteed } from './mounts.ts'; import { become, type Player } from './player.ts';
import { EXTRA_MOST, MAX_LEVEL, MAX_RANK, combosOf, movesOf, openOf, readBuild, steady, type Build } from './progress.ts'; import { QUESTS } from './quests.ts'; import { ECHOES, KINDS, SKILLS, natural } from './skills.ts'; import { schooled, settle, type Story } from './story.ts'; import { COMBO_NODES, MOVE_NODES, TREE, pathTo } from './tree.ts'; import { WEAPONS } from './weapons.ts';
export type Edit =
  | { do: 'move' | 'combo' | 'level' | 'skillpoints' | 'treepoints' | 'master'; n: number } | { do: 'free' | 'god'; on: boolean } | { do: 'skill'; i: number; n: number } | { do: 'skills'; all: boolean } | { do: 'node'; id: number } | { do: 'untree' }
  | { do: 'rank'; w: number; n: number } | { do: 'item'; base: number; rarity: number; lv: number } | { do: 'drop'; id: number } | { do: 'emptybag' } | { do: 'stuff'; i: number; n: number }
  | { do: 'pet' | 'steed'; k: number; coat: number } | { do: 'petlevel'; id: number; n: number } | { do: 'quest'; id: number; done: boolean } | { do: 'story'; done: boolean } | { do: 'places' } | { do: 'go'; to: number } | { do: 'heal' } | { do: 'hour'; n: number } | { do: 'undo' };
export type AdminChange = { c: 'admin' } & Edit;
export const STUFF_MOST = 9999, UNDO_MOST = 30;
const whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
/** Everything an edit can touch, so that it can be taken back. Lists on a player are replaced and never changed in place, so holding them is enough. */
const KEPT = ['b', 'bag', 'mats', 'pets', 'side', 'vigor', 'fall', 'steeds', 'mount', 'story', 'found', 'ways', 'hp', 'mp'] as const;
export type Kept = Pick<Player, typeof KEPT[number]>;
export const keep = (p: Player): Kept => Object.fromEntries(KEPT.map(k => [k, p[k]])) as unknown as Kept;
const same = (a: Build, b: Build) => JSON.stringify([a.t, a.n]) === JSON.stringify([b.t, b.n]);
/** A build the ordinary rules would not allow is marked as free, or the next load would tidy it away. */
const settled = (b: Build): Build => b.x[2] || same(readBuild(b), b) ? steady(b) : { ...b, x: [b.x[0], b.x[1], 1] };
const withSkill = (b: Build, i: number, n: number): Build => { const t = [...b.t], s = [...b.s] as Build['s'], e = [...b.e]; t[i] = n; if (n) e[SKILLS[i].el] = ECHOES; const at = s.indexOf(i), free = s.indexOf(-1); if (!n && at >= 0) s[at] = -1; if (n && SKILLS[i].spell && at < 0 && free >= 0) s[free] = i; return { ...b, t, s, e }; };
/** Finished quests, with everything a quest needs finished too, or this quest and all that need it not begun. */
function questTo(s: Story, id: number, done: boolean): Story {
  const set = new Set([id]); for (let more = true; more;) { more = false; QUESTS.forEach((q, i) => { const pull = done ? !set.has(i) && [...set].some(k => QUESTS[k].needs.includes(i)) : !set.has(i) && q.needs.some(n => set.has(n)); if (pull) { set.add(i); more = true; } }); }
  const d = done ? [...s.done, ...[...set].filter(i => !s.done.includes(i)).sort((a, b) => a - b)] : s.done.filter(i => !set.has(i));
  return settle({ ...s, done: d, on: s.on.filter(l => !set.has(l[0])), picks: done ? s.picks : s.picks.filter(q => !set.has(q[0])), track: -1 });
}
export interface Hands { random: () => number; /** Moves the hero to a landmark. */ go: (to: number) => boolean; /** Sets the time of day, 0 to 24. */ hour: (n: number) => void }
/** One edit. False when it makes no sense, and then nothing has changed. */
export function edit(p: Player, c: Edit, h: Hands): boolean {
  const b = p.b, put = (n: Build) => { become(p, settled(n)); return true; }, full = () => { p.hp = p.maxHp; p.mp = p.maxMp; };
  switch (c.do) {
    case 'move': case 'combo': { const nodes = c.do === 'move' ? MOVE_NODES : COMBO_NODES, known = c.do === 'move' ? movesOf(b) : combosOf(b), now = c.do === 'move' ? { k: c.n } : { c: c.n }; if (!whole(c.n, 0, nodes.length - 1) || c.n === (c.do === 'move' ? b.k : b.c) || b.k < 0) return false; if (known.includes(c.n)) return put({ ...b, ...now });
      /* Learned like anyone would, with the points given for it, so nothing already taken hangs in the air. */ const way = pathTo(openOf(b), b.n, nodes[c.n]); return put({ ...b, ...now, n: [...b.n, ...way], x: [b.x[0], Math.min(EXTRA_MOST, b.x[1] + way.length), b.x[2]] }); }
    case 'level': if (!whole(c.n, 1, MAX_LEVEL)) return false; put({ ...b, lv: c.n, xp: 0 }); full(); return true;
    case 'skillpoints': return whole(c.n, 0, EXTRA_MOST) && put({ ...b, x: [c.n, b.x[1], b.x[2]] });
    case 'treepoints': return whole(c.n, 0, EXTRA_MOST) && put({ ...b, x: [b.x[0], c.n, b.x[2]] });
    case 'free': become(p, c.on === true ? { ...b, x: [b.x[0], b.x[1], 1] } : readBuild({ ...b, x: [b.x[0], b.x[1], 0] })); return true;
    case 'god': p.god = c.on === true; if (p.god) full(); return true;
    case 'skill': return whole(c.i, 0, SKILLS.length - 1) && whole(c.n, 0, SKILLS[c.i].max) && put(withSkill(b, c.i, c.n));
    case 'skills': return put(SKILLS.reduce((n, s, i) => withSkill(n, i, c.all === true ? s.max : 0), b));
    case 'node': { const n = TREE[c.id]; if (b.k < 0 || !n) return false; return put({ ...b, n: b.n.includes(c.id) ? b.n.filter(q => q !== c.id) : [...b.n, c.id] }); }
    case 'untree': return put({ ...b, n: [] });
    case 'master': return whole(c.n, 1, MAX_RANK) && put({ ...b, m: b.m.map(() => c.n), mx: b.mx.map(() => 0) });
    case 'rank': return whole(c.w, 0, WEAPONS.length - 1) && whole(c.n, 1, MAX_RANK) && put({ ...b, m: b.m.map((r, i) => i === c.w ? c.n : r), mx: b.mx.map((r, i) => i === c.w ? 0 : r) });
    case 'item': if (!whole(c.base, 0, BASES.length - 1) || !whole(c.rarity, 0, RARITIES.length - 1) || !whole(c.lv, 1, HIGHEST) || p.bag.length >= BAG) return false; p.bag = [...p.bag, { ...make(c.base, c.rarity, c.lv, h.random), i: p.nid++ }]; return true;
    case 'drop': { const n = p.bag.filter(q => q.i !== c.id); if (n.length === p.bag.length) return false; p.bag = n; return true; }
    case 'emptybag': p.bag = []; return true;
    case 'stuff': if (!whole(c.i, 0, STUFF.length - 1) || !whole(c.n, 0, STUFF_MOST)) return false; p.mats = p.mats.map((n, i) => i !== c.i ? n : STUFF[i] === 'Saddle' ? Math.min(1, c.n) : c.n); return true;
    case 'pet': if (!whole(c.k, 0, KINDS.length - 1) || !whole(c.coat, 0, COATS.length - 1) || p.pets.length >= KEEP) return false; p.pets = [...p.pets, newPet({ kind: KINDS[c.k], nature: natural(KINDS[c.k]), lv: b.lv }, 1 + Math.max(0, ...p.pets.map(q => q.i)), c.coat, b.lv, h.random)]; return true;
    case 'petlevel': if (!whole(c.n, 1, MAX_LEVEL) || !p.pets.some(q => q.i === c.id)) return false; p.pets = p.pets.map(q => q.i === c.id ? { ...q, lv: c.n, xp: 0 } : q); return true;
    case 'steed': { if (!whole(c.k, 0, MOUNTS.length - 1) || !whole(c.coat, 0, 2) || p.steeds.length >= HERD) return false; const i = 1 + Math.max(0, ...p.steeds.map(q => q.i)); p.steeds = [...p.steeds, newSteed(c.k, c.coat, i, h.random)]; if (!p.mount) p.mount = i; const at = STUFF.indexOf('Saddle'); if (!p.mats[at]) p.mats = p.mats.map((n, j) => j === at ? 1 : n); return true; }
    case 'quest': if (!QUESTS[c.id]) return false; p.story = questTo(p.story, c.id, c.done === true); return put(schooled(p.b, p.story));
    case 'story': p.story = c.done === true ? QUESTS.reduce((s, q, i) => q.ch > 0 ? questTo(s, i, true) : s, p.story) : settle({ ...p.story, on: [], done: [], picks: [], track: -1 }); return put(schooled(p.b, p.story));
    case 'places': p.found = LANDMARKS.reduce((m, _, i) => m | 1 << i, 0); p.ways = LANDMARKS.reduce((m, l, i) => l.way ? m | 1 << i : m, 0); return true;
    case 'go': return whole(c.to, 0, LANDMARKS.length - 1) && h.go(c.to);
    case 'heal': full(); p.sta = 100; p.cds = p.cds.map(() => 0); p.ult = 0; p.spring = 0; return true;
    case 'hour': if (typeof c.n !== 'number' || !(c.n >= 0 && c.n < 24)) return false; h.hour(c.n); return true;
    default: return false;
  }
}
