// Magic: nine elements, eighteen spells and twenty-seven lasting skills. Each is a node in the tree (tree.ts) and is learned there.
// Every number a player reads is produced by the same functions the rules use.
import type { Weapon } from './weapons.ts';
import type { Biome } from './atlas.ts';
export const KINDS: readonly Biome[] = ['meadow', 'amber', 'frost', 'fen'];
export const ELEMENTS = [
  { name: 'Verdant', color: '#8fd66a', beats: 'Bogglows', region: 'Hearthmeadow' }, { name: 'Ember', color: '#ff9a4c', beats: 'Sproutcaps', region: 'Emberwold' },
  { name: 'Rime', color: '#8fdcff', beats: 'Cinderbacks', region: 'Palefrost' }, { name: 'Gloam', color: '#c39bff', beats: 'Rimehares', region: 'Gloamfen' },
  { name: 'Gale', color: '#92f3df', beats: 'Sproutcaps', region: 'Hearthmeadow' }, { name: 'Crag', color: '#d9ad78', beats: 'Rimehares', region: 'Emberwold' },
  { name: 'Tide', color: '#579dff', beats: 'Cinderbacks', region: 'Palefrost' }, { name: 'Radiance', color: '#fff2a1', beats: 'Bogglows', region: 'Gloamfen' },
  { name: 'Blight', color: '#b5e84e', beats: 'Sproutcaps', region: 'Hearthmeadow' },
] as const;
export const POISON = 8, VENOM = { time: 360, every: 30, tick: 0.14 };
/** Echoes needed before an element answers. Each first weapon leans towards one from the start. */
export const ECHOES = 3;
/** What a creature is made of. el: its element. pure: nothing of that element can hurt it. hide: strikes and shots do half. */
export interface Nature { el: number; pure: boolean; hide: boolean }
export const natural = (kind: Biome): Nature => ({ el: KINDS.indexOf(kind), pure: false, hide: false });
/** Preserve the four original affinities. Each region also has one alternate weakness. */
const WEAK = [[1,4,POISON], [2,6], [3,5], [0,7], [5], [6], [7], [4], [1,7]];
export const affinity = (el: number, n: Nature) => el < 0 ? 1 : el === n.el ? n.pure ? 0 : 0.6 : WEAK[n.el]?.includes(el) ? 1.5 : 1;
/** Both kinds of echoes can be earned in the same region; original element indices do not move. */
export const echoesFor = (kind: Biome) => { const i = KINDS.indexOf(kind); return i < 0 ? [] : i === 0 ? [i, i + 4, POISON] : [i, i + 4]; };
export const elementTurn = (el: number) => 22.5 + (el < 4 ? el * 2 : el < 8 ? (el - 4) * 2 + 1 : 8) * 40;
export const HIDE = 0.5;
export type SkillKind = 'spell' | 'lasting' | 'deepens' | 'crown';
export interface Spell { mp: number; /** Ticks before it can be cast again. */ cd: number; /** Strength at a rank, as a multiple of attack, or a share of full health for healing and wards. */ power: (r: number) => number }
export type ClassArt = 'ninja' | 'hitman';
export interface Skill { /** Class abilities share the quick slots, but are not elemental magic. */ art?: ClassArt; tint?: number; id: string; el: number; name: string; kind: SkillKind; max: number; /** Points that must lie in this element first. */ need: number; /** At a rank. k: how much other nodes strengthen it, 1 for not at all. */ text: (r: number, k?: number) => string; spell?: Spell }
const pct = (n: number) => Math.round(n * 100) + '%', few = (n: number) => +n.toFixed(1), hits = (n: number) => `${pct(n)} of your attack`;
const S = (el: number, id: string, name: string, mp: number, cd: number, power: (r: number) => number, text: (r: number, k: number) => string): Skill => ({ id, el, name, kind: 'spell', max: 5, need: 0, text: (r, k = 1) => text(r, k), spell: { mp, cd, power } });
const L = (el: number, id: string, name: string, text: (r: number, k: number) => string): Skill => ({ id, el, name, kind: 'lasting', max: 5, need: 0, text: (r, k = 1) => text(r, k) });
const D = (el: number, id: string, name: string, text: (r: number, k: number) => string): Skill => ({ id, el, name, kind: 'deepens', max: 3, need: 0, text: (r, k = 1) => text(r, k) });
const C = (el: number, id: string, name: string, text: string): Skill => ({ id, el, name, kind: 'crown', max: 1, need: 9, text: () => text });
const lin = (a: number, b: number) => (r: number) => a + b * (r - 1);
export const HOLD = lin(60, 12), WARD_TIME = 480, BLOOM = { r: 3, pulses: 6, every: 30 }, HEAT = { time: 360, dmg: 0.2 }, SPRING = 120 * 60;
export const briar = lin(1.4, 0.2), bloom = lin(0.18, 0.04), cinder = lin(1.6, 0.25), ring = lin(2.1, 0.3), shard = lin(0.75, 0.1), ward = lin(0.2, 0.05), wisp = lin(0.95, 0.12), tow = lin(1.1, 0.18);
export const wisps = (r: number) => r >= 5 ? 3 : 2;
export const gust = lin(1.35, 0.22), cyclone = lin(0.85, 0.13), spike = lin(1.8, 0.26), bulwark = lin(0.2, 0.04), surge = lin(1.45, 0.22), rain = lin(0.16, 0.04), beam = lin(1.45, 0.23), sanctuary = lin(0.12, 0.025);
export const venomBolt = lin(1.1, 0.17), miasma = lin(0.35, 0.07);
// Appended after all elemental skill IDs; these unlock only from their class nodes.
const art = (path: ClassArt, id: string, name: string, tint: number, mp: number, cd: number, power: number, text: (p: number) => string): Skill => ({
  ...S(-1, id, name, mp, cd, () => power, (_, k) => text(power * k)), art: path, tint, max: 1,
});
export const artWeapon = (s: Skill | undefined, w: Weapon) => !s?.art || (s.art === 'ninja' ? w.id === 'sword' || w.id === 'knives' : w.family === 'Firearms');
export const artRequirement = (s: Skill) => s.art === 'ninja' ? 'Requires a sword or dual knives' : 'Requires a firearm';
export const SKILLS: readonly Skill[] = [
  S(0, 'briar', 'Briar Line', 20, 240, briar, (r, k) => `Roots burst out in a line ahead for ${hits(briar(r) * k)} and hold creatures for ${(HOLD(r) / 60).toFixed(1)} seconds.`),
  L(0, 'roots', 'Deep Roots', (r, k) => `+${few(4 * r * k)}% health.`),
  S(0, 'bloom', 'Bloom', 30, 600, bloom, (r, k) => `A ring of flowers returns ${pct(bloom(r) * k)} of full health to everyone standing in it over 3 seconds.`),
  D(0, 'growth', 'Old Growth', (r, k) => `Creatures held by roots take ${few(10 * r * k)}% more damage.`),
  C(0, 'spring', 'Second Spring', 'A blow that would fell you leaves you with 30% health instead. Once every 2 minutes.'),
  S(1, 'cinder', 'Cinder Shot', 18, 60, cinder, (r, k) => `A ball of fire bursts for ${hits(cinder(r) * k)} and sets creatures alight.`),
  L(1, 'kindling', 'Kindling', (r, k) => `+${few(3 * r * k)}% weapon damage.`),
  S(1, 'ring', 'Flame Ring', 28, 360, ring, (r, k) => `Fire rushes out around you for ${hits(ring(r) * k)} and throws creatures back.`),
  D(1, 'wildfire', 'Wildfire', (r, k) => `Burning does ${few(25 * r * k)}% more, and spreads when a burning creature falls.`),
  C(1, 'heat', 'White Heat', 'Casting any spell adds 20% weapon damage for 6 seconds.'),
  S(2, 'shard', 'Frost Shards', 16, 50, shard, (r, k) => `Three shards, each ${hits(shard(r) * k)}, slow what they hit. Three hits freeze a creature.`),
  L(2, 'mind', 'Clear Mind', (r, k) => `+${few(8 * r * k)} mana.`),
  S(2, 'ward', 'Winter Ward', 28, 720, ward, (r, k) => `Ice takes the next damage meant for you, up to ${pct(ward(r) * k)} of full health, for 8 seconds.`),
  D(2, 'brittle', 'Brittle', (r, k) => `Slowed and frozen creatures take ${few(8 * r * k)}% more damage.`),
  C(2, 'winter', 'Deep Winter', 'Parrying, or a ward breaking, freezes creatures close to you.'),
  S(3, 'wisp', 'Seeking Wisps', 16, 60, wisp, (r, k) => `${wisps(r)} wisps hunt nearby creatures for ${hits(wisp(r) * k)} each.`),
  L(3, 'dusk', 'Long Dusk', (r, k) => `Mana returns ${few(15 * r * k)}% faster.`),
  S(3, 'tow', 'Undertow', 26, 420, tow, (r, k) => `Darkness drags creatures together, then closes for ${hits(tow(r) * k)}.`),
  D(3, 'hunger', 'Hungry Dark', (r, k) => `Wisps return ${few((10 + 10 * r) * k)}% of their damage to you as health.`),
  C(3, 'echo', 'Echo', 'Every fourth spell costs nothing and is cast twice.'),
  S(4, 'gust', 'Wind Cutter', 17, 65, gust, (r,k) => `A piercing gust strikes for ${hits(gust(r)*k)} and pushes enemies away.`),
  L(4, 'tailwind', 'Tailwind', (r,k) => `Run ${few(2*r*k)}% faster.`),
  S(4, 'cyclone', 'Cyclone', 27, 330, cyclone, (r,k) => `Three rotating pulses each deal ${hits(cyclone(r)*k)} around you.`),
  D(4, 'windforce', 'Wind Force', (r,k) => `Gale spells stagger enemies ${few(15*r*k)}% faster.`),
  C(4, 'freewind', 'Free Wind', 'Gale spells restore 20 stamina when cast.'),
  S(5, 'spike', 'Crag Spike', 22, 120, spike, (r,k) => `A stone eruption ahead deals ${hits(spike(r)*k)} and staggers enemies.`),
  L(5, 'bedrock', 'Bedrock', (r,k) => `+${few(3*r*k)}% defense.`),
  S(5, 'bulwark', 'Earthen Guard', 28, 660, bulwark, (r,k) => `Raise a protective ward worth ${pct(bulwark(r)*k)} of full health for 8 seconds.`),
  D(5, 'hardstone', 'Crag Fortitude', (r,k) => `Earthen Guard absorbs ${few(12*r*k)}% more damage.`),
  C(5, 'earthheart', 'Earth Heart', 'Crag Spike also restores 10% of full health as a ward.'),
  S(6, 'surge', 'Tidal Surge', 19, 90, surge, (r,k) => `A wide wave deals ${hits(surge(r)*k)} and slows enemies.`),
  L(6, 'renewal', 'Renewal', (r,k) => `+${few(3*r*k)}% healing received.`),
  S(6, 'rain', 'Healing Rain', 30, 600, rain, (r,k) => `Restore ${pct(rain(r)*k)} of full health to allies in a rain circle over 3 seconds.`),
  D(6, 'undertide', 'Undertide', (r,k) => `Tidal Surge slows enemies ${few(20*r*k)}% longer.`),
  C(6, 'wellwater', 'Wellwater', 'Tide spells return 6 mana when cast.'),
  S(7, 'beam', 'Sunbeam', 20, 100, beam, (r,k) => `A piercing ray deals ${hits(beam(r)*k)} to enemies in its path.`),
  L(7, 'daybreak', 'Daybreak', (r,k) => `Mana returns ${few(6*r*k)}% faster.`),
  S(7, 'sanctuary', 'Sanctuary', 32, 720, sanctuary, (r,k) => `Allies within 4 tiles gain a ward worth ${pct(sanctuary(r)*k)} of full health for 8 seconds.`),
  D(7, 'bright', 'Brilliance', (r,k) => `Sunbeam deals ${few(10*r*k)}% more damage.`),
  C(7, 'dawnlight', 'Dawnlight', 'Radiance spells heal you and nearby living allies for 5% of full health.'),
  S(POISON, 'venom', 'Venom Bolt', 18, 90, venomBolt, (r,k) => `A venomous projectile strikes for ${hits(venomBolt(r)*k)} and poisons its target for 6 seconds.`),
  L(POISON, 'toxicity', 'Toxic Affinity', (r,k) => `+${few(6*r*k)}% Blight damage.`),
  S(POISON, 'miasma', 'Miasma', 30, 420, miasma, (r,k) => `A toxic cloud at a point ahead pulses six times for ${hits(miasma(r)*k)} each over 3 seconds and refreshes poison.`),
  D(POISON, 'virulence', 'Virulence', (r,k) => `Blight damage over time is ${few(20*r*k)}% stronger.`),
  C(POISON, 'contagion', 'Contagion', 'Defeated poisoned enemies spread their remaining venom to nearby enemies.'),
  art('ninja', 'shadowstrike', 'Shadow Strike', 3, 18, 360, 1.75, p => `Dash up to 3 tiles through a trail of Gloam slashes, striking each enemy in your path once for ${hits(p)}. Obstacles stop the dash.`),
  art('ninja', 'venomshuriken', 'Venom Shuriken', 8, 22, 480, 0.8, p => `Throw three spectral blades in a fan, each for ${hits(p)} as Blight damage. Each hit poisons for 6 seconds.`),
  art('ninja', 'elementaltempest', 'Elemental Tempest', 4, 28, 660, 2.2, p => `A sweeping blade ring in your weapon’s element, or Gale if uninfused, deals ${hits(p)} to nearby enemies and applies that element’s combat effect where applicable.`),
  art('hitman', 'quickdrawburst', 'Quickdraw Burst', 7, 18, 360, 0.72, p => `Fire three rapid shots straight ahead, each for ${hits(p)}. The shots use the equipped firearm’s damage.`),
  art('hitman', 'piercinground', 'Piercing Round', 7, 22, 480, 1.65, p => `Fire a piercing energy round that can strike up to four enemies in a line for ${hits(p)} each.`),
  art('hitman', 'executionshot', 'Execution Shot', 7, 26, 660, 2.25, p => `Fire a precision shot for ${hits(p)}, doubled against enemies below half health. A surviving target can trigger your contract and Final Contract powers.`),
];
export const skillAt = (id: string) => SKILLS.findIndex(s => s.id === id);
export const CAST = { at: 8, end: 21 };
