// Magic: four elements, one for each region, eight spells and twelve lasting skills.
// Every number a player reads is produced by the same functions the rules use.
import type { Biome } from './atlas.ts';
export const KINDS: readonly Biome[] = ['meadow', 'amber', 'frost', 'fen'];
export const ELEMENTS = [
  { name: 'Verdant', color: '#8fd66a', beats: 'Bogglows', region: 'Hearthmeadow' }, { name: 'Ember', color: '#ff9a4c', beats: 'Sproutcaps', region: 'Emberwold' },
  { name: 'Rime', color: '#8fdcff', beats: 'Cinderbacks', region: 'Palefrost' }, { name: 'Gloam', color: '#c39bff', beats: 'Rimehares', region: 'Gloamfen' },
] as const;
/** Echoes needed before an element answers. Each first weapon leans towards one from the start. */
export const ECHOES = 3;
/** What a creature is made of. el: its element. pure: nothing of that element can hurt it. hide: strikes and shots do half. */
export interface Nature { el: number; pure: boolean; hide: boolean }
export const natural = (kind: Biome): Nature => ({ el: KINDS.indexOf(kind), pure: false, hide: false });
/** The elements form a ring: each creature is weak to the next one round. Its own does less, or nothing at all. */
export const affinity = (el: number, n: Nature) => el < 0 ? 1 : el === n.el ? n.pure ? 0 : 0.6 : el === (n.el + 1) % 4 ? 1.5 : 1;
export const HIDE = 0.5;
export type SkillKind = 'spell' | 'lasting' | 'deepens' | 'crown';
export interface Spell { mp: number; /** Ticks before it can be cast again. */ cd: number; /** Strength at a rank, as a multiple of attack, or a share of full health for healing and wards. */ power: (r: number) => number }
export interface Skill { id: string; el: number; name: string; kind: SkillKind; max: number; /** Points already spent in this element. */ need: number; req?: string; text: (r: number) => string; spell?: Spell }
const pct = (n: number) => Math.round(n * 100) + '%', hits = (n: number) => `${pct(n)} of your attack`;
const S = (el: number, id: string, name: string, need: number, mp: number, cd: number, power: (r: number) => number, text: (r: number) => string): Skill => ({ id, el, name, kind: 'spell', max: 5, need, text, spell: { mp, cd, power } });
const L = (el: number, id: string, name: string, text: (r: number) => string): Skill => ({ id, el, name, kind: 'lasting', max: 5, need: 1, text });
const D = (el: number, id: string, name: string, req: string, text: (r: number) => string): Skill => ({ id, el, name, kind: 'deepens', max: 3, need: 5, req, text });
const C = (el: number, id: string, name: string, text: string): Skill => ({ id, el, name, kind: 'crown', max: 1, need: 9, text: () => text });
const lin = (a: number, b: number) => (r: number) => a + b * (r - 1);
export const HOLD = lin(60, 12), WARD_TIME = 480, BLOOM = { r: 3, pulses: 6, every: 30 }, HEAT = { time: 360, dmg: 0.2 }, SPRING = 120 * 60;
export const briar = lin(1.4, 0.2), bloom = lin(0.18, 0.04), cinder = lin(1.6, 0.25), ring = lin(2.1, 0.3), shard = lin(0.75, 0.1), ward = lin(0.2, 0.05), wisp = lin(0.95, 0.12), tow = lin(1.1, 0.18);
export const wisps = (r: number) => r >= 5 ? 3 : 2;
export const SKILLS: readonly Skill[] = [
  S(0, 'briar', 'Briar Line', 0, 20, 240, briar, r => `Roots burst out in a line ahead for ${hits(briar(r))} and hold creatures for ${(HOLD(r) / 60).toFixed(1)} seconds.`),
  L(0, 'roots', 'Deep Roots', r => `+${4 * r}% health.`),
  S(0, 'bloom', 'Bloom', 3, 30, 600, bloom, r => `A ring of flowers returns ${pct(bloom(r))} of full health to everyone standing in it over 3 seconds.`),
  D(0, 'growth', 'Old Growth', 'briar', r => `Creatures held by roots take ${10 * r}% more damage.`),
  C(0, 'spring', 'Second Spring', 'A blow that would fell you leaves you with 30% health instead. Once every 2 minutes.'),
  S(1, 'cinder', 'Cinder Shot', 0, 18, 60, cinder, r => `A ball of fire bursts for ${hits(cinder(r))} and sets creatures alight.`),
  L(1, 'kindling', 'Kindling', r => `+${3 * r}% weapon damage.`),
  S(1, 'ring', 'Flame Ring', 3, 28, 360, ring, r => `Fire rushes out around you for ${hits(ring(r))} and throws creatures back.`),
  D(1, 'wildfire', 'Wildfire', 'cinder', r => `Burning does ${25 * r}% more, and spreads when a burning creature falls.`),
  C(1, 'heat', 'White Heat', 'Casting any spell adds 20% weapon damage for 6 seconds.'),
  S(2, 'shard', 'Frost Shards', 0, 16, 50, shard, r => `Three shards, each ${hits(shard(r))}, slow what they hit. Three hits freeze a creature.`),
  L(2, 'mind', 'Clear Mind', r => `+${8 * r} mana.`),
  S(2, 'ward', 'Winter Ward', 3, 28, 720, ward, r => `Ice takes the next damage meant for you, up to ${pct(ward(r))} of full health, for 8 seconds.`),
  D(2, 'brittle', 'Brittle', 'shard', r => `Slowed and frozen creatures take ${8 * r}% more damage.`),
  C(2, 'winter', 'Deep Winter', 'Parrying, or a ward breaking, freezes creatures close to you.'),
  S(3, 'wisp', 'Seeking Wisps', 0, 16, 60, wisp, r => `${wisps(r)} wisps hunt nearby creatures for ${hits(wisp(r))} each.`),
  L(3, 'dusk', 'Long Dusk', r => `Mana returns ${15 * r}% faster.`),
  S(3, 'tow', 'Undertow', 3, 26, 420, tow, r => `Darkness drags creatures together, then closes for ${hits(tow(r))}.`),
  D(3, 'hunger', 'Hungry Dark', 'wisp', r => `Wisps return ${10 + 10 * r}% of their damage to you as health.`),
  C(3, 'echo', 'Echo', 'Every fourth spell costs nothing and is cast twice.'),
];
export const skillAt = (id: string) => SKILLS.findIndex(s => s.id === id);
export const CAST = { at: 8, end: 21 };
