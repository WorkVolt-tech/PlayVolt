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
export const CLASS_ART_NAMES = { ninja: 'Ninja', hitman: 'Hitman', undead: 'Undead Commander', underworld: 'Underworld Caster', spellblade: 'Spellblade', bloodreaver: 'Blood Reaver', juggernaut: 'Juggernaut', hunter: 'Beast Hunter', druid: 'Druid', paladin: 'Paladin', deadeye: 'Deadeye', wildskin: 'Wildskin', monk: 'Monk', artillerist: 'Artillerist', chanter: 'Chanter', alchemist: 'Alchemist' } as const;
export type ClassArt = keyof typeof CLASS_ART_NAMES;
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
export const artWeapon = (s: Skill | undefined, w: Weapon) => {
  switch (s?.art) {
    case 'ninja': return w.id === 'sword' || w.id === 'knives';
    case 'hitman': return w.family === 'Firearms';
    case 'deadeye': return w.way === 'shot';
    case 'bloodreaver': case 'juggernaut': return w.way === 'strike' || w.id === 'gauntlets';
    default: return true;
  }
};
export const artRequirement = (s: Skill) => s.art === 'ninja' ? 'Requires a sword or dual knives' : s.art === 'hitman' ? 'Requires a firearm' : s.art === 'deadeye' ? 'Requires a ranged weapon' : (s.art === 'bloodreaver' || s.art === 'juggernaut') ? 'Requires a melee weapon or gauntlet' : 'Any weapon';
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
  art('undead', 'raisedead', 'Raise the Dead', 3, 20, 480, 1, p => `Raise up to two nearby foes you defeated within the last 20 seconds as fighting spirits for ${few(12*p)} seconds. Undead Legion increases the cap to three and extends their life.`),
  art('undead', 'raisewarrior', 'Raise Undead Warrior', 3, 24, 600, 1, p => `Summon an undead sword warrior for ${few(12*p)} seconds without a corpse. Undead Legion extends its life.`),
  art('undead', 'armydead', 'Army of the Dead', 3, 36, 1200, 1, p => `Call three undead sword warriors for ${few(12*p)} seconds, no corpses required. Undead Legion extends their life.`),
  art('underworld', 'helleruption', 'Hellfire Eruption', 1, 20, 420, 1.65, p => `Erupt hellfire beneath a nearby foe or ahead for ${hits(p)} as Ember damage and burn. No summons.`),
  art('underworld', 'abyssbind', 'Abyssal Chains', 3, 22, 480, 1.05, p => `Bind nearby foes for 2 seconds and deal ${hits(p)} as Gloam damage. No summons.`),
  art('underworld', 'hellportal', 'Hellgate', 3, 36, 1080, 1.35, p => `Open a portal under a nearby foe or ahead: three eruptions each deal ${hits(p)} as Gloam damage. No summons.`),
  art('spellblade', 'runeblade', 'Runic Blade', 4, 18, 360, 1.6, p => `Send a blade wave of your weapon’s element (Gale if uninfused) through up to three enemies for ${hits(p)}.`),
  art('spellblade', 'arcaneedge', 'Arcane Edge', 3, 22, 480, 1.9, p => `Unleash an elemental blade ring for ${hits(p)} and briefly empower weapon attacks.`),
  art('spellblade', 'spellburst', 'Spellblade Cascade', 7, 28, 660, 0.9, p => `Release three arcs of your weapon element (Gale if uninfused), each for ${hits(p)}.`),
  art('bloodreaver', 'bloodcleave', 'Blood Cleave', 1, 18, 360, 1.8, p => `Cleave nearby enemies for ${hits(p)}, doubled below half your health.`),
  art('bloodreaver', 'ragecrash', 'Crimson Frenzy', 1, 22, 720, 1, p => `Enter a fury for ${few(6*p)} seconds: melee and gauntlet attacks deal 25% more damage, recover 12% of damage as health and have 20% shorter attack recovery.`),
  art('bloodreaver', 'bloodreap', 'Blood Reap', 1, 26, 660, 1.65, p => `Sweep around you for ${hits(p)} and recover 15% of the damage dealt.`),
  art('hunter', 'huntersmark', 'Hunter’s Mark', 7, 16, 360, 0.9, p => `Shoot or strike a nearby foe for ${hits(p)} and mark it for bonus damage.`),
  art('hunter', 'beastpounce', 'Beast Pounce', 0, 22, 480, 2.5, p => `Command your living companion to leap at a nearby enemy for ${pct(p)} of its bite damage. Without one, throw a hunting strike for ${hits(p / 2)}.`),
  art('hunter', 'rallybeast', 'Rally Companion', 0, 24, 660, 0.2, p => `Restore ${pct(p)} of your living companion’s full health and half that share to you.`),
  art('druid', 'thornburst', 'Thorn Burst', 0, 18, 360, 1.45, p => `Raise thorns around a point ahead for ${hits(p)} and root enemies.`),
  art('druid', 'wildrenewal', 'Wild Renewal', 0, 24, 600, 0.18, p => `Restore ${pct(p)} of nearby living allies’ full health.`),
  art('druid', 'forestwrath', 'Forest Wrath', 0, 32, 720, 0.75, p => `Summon no creatures: three waves of roots each deal ${hits(p)} and slow enemies.`),
  art('paladin', 'holyward', 'Holy Ward', 7, 20, 480, 0.2, p => `Protect nearby allies for 8 seconds with a ward worth ${pct(p)} of their full health.`),
  art('paladin', 'radiantsmite', 'Radiant Smite', 7, 22, 420, 2.05, p => `Strike ahead for ${hits(p)} as Radiance damage and stagger nearby foes.`),
  art('paladin', 'mercywave', 'Wave of Mercy', 7, 30, 720, 0.15, p => `Heal nearby living allies for ${pct(p)} of their full health and repel foes with a radiant shockwave.`),
  art('deadeye', 'focusshot', 'Focus Shot', 7, 18, 360, 1.65, p => `Fire a precise critical projectile for ${hits(p)}.`),
  art('deadeye', 'ricochetshot', 'Ricochet Shot', 4, 22, 480, 1.3, p => `Fire a shot that jumps to a second nearby enemy for ${hits(p * .65)} after its first hit for ${hits(p)}.`),
  art('deadeye', 'explosiveround', 'Explosive Shot', 1, 28, 660, 1.8, p => `Fire an explosive projectile that bursts for ${hits(p)} around the first target.`),
  art('wildskin', 'beastform', 'Ironhide Form', 5, 18, 720, 1, p => `Transform into a heavy beast for ${few(6*p)} seconds: tougher and stronger at staggering.`),
  art('wildskin', 'hunterform', 'Wild Hunter Form', 0, 20, 600, 1, p => `Transform into a swift hunter for ${few(6*p)} seconds: faster running and stronger weapon hits.`),
  art('wildskin', 'talonsweep', 'Talons of the Wild', 0, 22, 420, 1.8, p => `Slash nearby foes for ${hits(p)} and recover 10% of damage dealt.`),
  art('monk', 'palmstrike', 'Spirit Palm', 7, 16, 300, 1.65, p => `Release a focused palm shockwave for ${hits(p)} and gather three energy.`),
  art('monk', 'centerbreath', 'Centering Breath', 4, 22, 480, 0.1, p => `Restore ${pct(p)} health, 20 stamina and gather three energy.`),
  art('monk', 'chiburst', 'Chi Burst', 7, 26, 660, 1.6, p => `Release an energy burst for ${hits(p)}, plus 10% per energy spent.`),
  art('artillerist', 'deploytrap', 'Deploy Trap', 5, 16, 360, 1, p => `Set a trap ahead that roots foes and deals ${hits(1.2*p)}; Bigger Springs widens it.`),
  art('artillerist', 'deployturret', 'Deploy Turret', 7, 24, 720, 1, p => `Place a turret for 10 seconds, each shot dealing ${hits(.35*p)}; A Pair of Them allows two and halves the base cooldown.`),
  art('artillerist', 'overload', 'Machine Overload', 1, 28, 660, 1.9, p => `Discharge an electric blast around your nearest machine within 8 tiles, or around yourself if none are deployed, for ${hits(p)}.`),
  art('chanter', 'battleanthem', 'Battle Anthem', 7, 18, 480, 1, p => `Sing for ${few(6*p)} seconds; nearby allies deal 10% more damage. Carries Far increases range and duration.`),
  art('chanter', 'healingchorus', 'Healing Chorus', 0, 24, 600, 1, p => `Sing for ${few(6*p)} seconds, restoring 1% health per second to nearby allies. Carries Far increases range and duration.`),
  art('chanter', 'resonantnote', 'Resonant Note', 4, 30, 720, 1.8, p => `Release a shockwave for ${hits(p)} and ward nearby living allies for 10% of their full health.`),
  art('alchemist', 'corrosiveflask', 'Corrosive Flask', 8, 20, 360, 1.45, p => `Hurl a corrosive flask at a nearby foe or ahead; its 2.5-tile splash deals ${hits(p)} as Blight damage and poisons enemies for 6 seconds.`),
  art('alchemist', 'restorativeelixir', 'Restorative Elixir', 6, 26, 600, 0.18, p => `Break a restorative elixir to heal you and living allies within 5 tiles for ${pct(p)} of full health and restore 15 stamina each.`),
  art('alchemist', 'grandtransmutation', 'Grand Transmutation', 1, 36, 1080, 1.1, p => `Uncork a cascade of three reactions at a nearby foe or ahead: Blight poison, Rime chill and Ember flames. Each eruption deals ${hits(p)} in a 3.1-tile radius. No machines or summons.`),
  art('juggernaut', 'seismicslam', 'Seismic Slam', 5, 20, 360, 2.1, p => `Smash ahead for ${hits(p)} within 2.4 tiles, with powerful stagger and knockback.`),
  art('juggernaut', 'unstoppablecharge', 'Unstoppable Charge', 5, 24, 540, 1.65, p => `Rush up to four tiles, stopping at obstacles, hitting each foe in your path once for ${hits(p)} and knocking it back.`),
  art('juggernaut', 'titansfury', 'Titan’s Fury', 5, 30, 720, .85, p => `Release three shockwaves from your position when cast, each dealing ${hits(p)} to nearby foes with stagger and a final knockback.`),
];
/** Existing node anchors; never append or renumber tree nodes for class skills. */
export const CLASS_ART_ANCHORS: readonly [ClassArt, string, string][] = [
  ['undead', 'Raise the Dead', 'raisedead'],
  ['undead', 'Raise Undead Warrior', 'raisewarrior'],
  ['undead', 'Army of the Dead', 'armydead'],
  ['underworld', 'Hellfire Eruption', 'helleruption'],
  ['underworld', 'Abyssal Chains', 'abyssbind'],
  ['underworld', 'Hellgate', 'hellportal'],
  ['spellblade', 'Blade and Breath', 'runeblade'],
  ['spellblade', 'Ink on Steel', 'arcaneedge'],
  ['spellblade', 'Thinking Blade', 'spellburst'],
  ['bloodreaver', 'Red Weather', 'bloodcleave'],
  ['bloodreaver', 'Loud Heart', 'ragecrash'],
  ['bloodreaver', 'Taken Back', 'bloodreap'],
  ['hunter', 'Same Prey', 'huntersmark'],
  ['hunter', 'Both Ends of the Path', 'beastpounce'],
  ['hunter', 'Shared Kill', 'rallybeast'],
  ['druid', 'Turning Weather', 'thornburst'],
  ['druid', 'Rising Sap', 'wildrenewal'],
  ['druid', 'Deep Shade', 'forestwrath'],
  ['paladin', 'Answering Shell', 'holyward'],
  ['paladin', 'Bright Edge', 'radiantsmite'],
  ['paladin', 'Stand Behind Me', 'mercywave'],
  ['deadeye', 'Same Hole Twice', 'focusshot'],
  ['deadeye', 'Off the Wall', 'ricochetshot'],
  ['deadeye', 'Too Much Powder', 'explosiveround'],
  ['wildskin', 'Tusks', 'beastform'],
  ['wildskin', 'Four Good Legs', 'hunterform'],
  ['wildskin', 'Warm Blood', 'talonsweep'],
  ['monk', 'Open Hand', 'palmstrike'],
  ['monk', 'Breathe Out', 'centerbreath'],
  ['monk', 'Everything Moves', 'chiburst'],
  ['artillerist', 'Mind the Step', 'deploytrap'],
  ['artillerist', 'Wind It Up', 'deployturret'],
  ['artillerist', 'Behind the Works', 'overload'],
  ['chanter', 'Marching Song', 'battleanthem'],
  ['chanter', 'Quiet Song', 'healingchorus'],
  ['chanter', 'Arm in Arm', 'resonantnote'],
  ['alchemist', 'Corrosive Flask', 'corrosiveflask'],
  ['alchemist', 'Restorative Elixir', 'restorativeelixir'],
  ['alchemist', 'Grand Transmutation', 'grandtransmutation'],
  ['juggernaut', 'Seismic Slam', 'seismicslam'],
  ['juggernaut', 'Unstoppable Charge', 'unstoppablecharge'],
  ['juggernaut', 'Titan’s Fury', 'titansfury'],
];
export const CLASS_ART_ICONS: Readonly<Record<string,string>> = {
  raisedead: 'wisp',
  raisewarrior: 'shadowstrike',
  armydead: 'tow',
  helleruption: 'cinder',
  abyssbind: 'briar',
  hellportal: 'tow',
  runeblade: 'gust',
  arcaneedge: 'elementaltempest',
  spellburst: 'beam',
  bloodcleave: 'bloodcleave',
  ragecrash: 'crimsonfrenzy',
  seismicslam: 'seismicslam',
  unstoppablecharge: 'unstoppablecharge',
  titansfury: 'titansfury',
  bloodreap: 'bloodreap',
  huntersmark: 'executionshot',
  beastpounce: 'shadowstrike',
  rallybeast: 'bloom',
  thornburst: 'briar',
  wildrenewal: 'bloom',
  forestwrath: 'cyclone',
  holyward: 'ward',
  radiantsmite: 'beam',
  mercywave: 'sanctuary',
  focusshot: 'executionshot',
  ricochetshot: 'piercinground',
  explosiveround: 'cinder',
  beastform: 'bulwark',
  hunterform: 'gust',
  talonsweep: 'shadowstrike',
  palmstrike: 'beam',
  centerbreath: 'bloom',
  chiburst: 'sanctuary',
  deploytrap: 'spike',
  deployturret: 'quickdrawburst',
  overload: 'cyclone',
  battleanthem: 'beam',
  healingchorus: 'bloom',
  resonantnote: 'sanctuary',
};
export const skillAt = (id: string) => SKILLS.findIndex(s => s.id === id);
export const CAST = { at: 8, end: 21 };
