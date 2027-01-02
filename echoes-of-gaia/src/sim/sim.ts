// Shared encounter state for one room: creatures, combat results, magic, discovery and waystones.
import { LANDMARKS } from './atlas.ts';
import { hash } from './noise.ts'; import { Works } from './works.ts'; import { inDen, under, wakeAt } from './ringworks.ts';
import { CLAD, CLAD_BOSS, DAZE, FLINCH, isBoss, ORB, STEADY, TRAIL, committed, daze, elderId, kindOf, newElder, packOf, specOf, widthOf, levelAt, natureOf, newEnemy, notice, packAt, recover, remember, rouse, setMood, stepEnemy, type Enemy, type Mind } from './creatures.ts';
import { BEAST, BIRD, GLIDE, HUNTER, COUNTER, FIELD, AFTER, AID, BACK, BASH, BTN, DT, HZ, PARRY, RELAY, SLIDE, WAKE, become, echoes, invulnerable, knows, moveOf, moveTo, place, rankOf, rageWeapon, stepPlayer, stir, weaponOf, type Input, type Player } from './player.ts';
import { UNDO_MOST, edit, keep, type AdminChange, type Edit, type Kept } from './admin.ts'; import { MASTERY, addEcho, addMastery, addXp, awake, PER_MINUTE, practice, born, dress, equip, grow, growth, killXp, practiceBuild, prune, pruneCost, resetCost, rank, fedOf, setSlot, statsOf, spend, strip, uproot, wear, xpFrom, type Build, useCombo, useMove } from './progress.ts';
import { POISON, VENOM, venomBolt, miasma, BLOOM, CAST, HEAT, HIDE, HOLD, KINDS, SKILLS, SPRING, WARD_TIME, affinity, bloom, briar, cinder, natural, ring, shard, tow, ward, wisp, wisps, echoesFor, gust, cyclone, spike, bulwark, surge, rain, beam, sanctuary, skillAt } from './skills.ts';
import { BLEED, LANTERN, ULT, WEAPONS, WEIGHTS, weaponAt, weightOf, type Charged, type Move, type Weapon } from './weapons.ts'; import { FEATS, everyArt, fightOf, type Feat, type Rule } from './tree.ts';
import { COMBOS, STYLES, STARTERS, ownerOf } from './styles.ts'; import { ARMOUR, BAG, BETTER, CHARM0, CHEST, HANDS, weaponElement, DRILL, DROP, FORGE, GEM0, GEMS, MOST, SADDLE, STUFF, affords, baseOfWeapon, canForge, find, forge, improveCost, make, pay, renewCost, reroll, rerollCost, salvaged, socketsMost, stuffFrom, type Cost, type Item } from './items.ts'; import { newBeast, stepBeast, type Beast, type Pack } from './beasts.ts'; import { CHARMS, COATS, FALL, FLEE, KEEP, KNEEL, STABLE, TAME_RANGE, charmUsed, isKin, isRare, learned, newPet, petAtk, petBond, petDef, petHp, petName, raise, tameChance, type Pet } from './kin.ts'; import { BOAR, HERD, MOUNTS, SADDLE_COST, charmOn, luckOf, newSteed } from './mounts.ts'; import { GRID, bolt, herdAt, newWild, stepWild, type Spot, type Wild } from './herds.ts'; import { CHUNK, inTown, waystoneAt, type World } from './world.ts'; import { FOLK, TALK, folkAt, waresOf } from './folk.ts'; import { DAY, START_CLOCK, dayAt, hourAt } from './time.ts'; import { schooled, lessons, begin, boardNear, bought, canTake, counted, dropped, echoNear, liveOf, offered, isNight, onward, soldOut, stepOf, worthOf } from './story.ts'; import { FOES, JOBS, QUESTS, needOf, questOf, type Deed, type Gain, type Step } from './quests.ts';
export type EvKind = /** Somebody taught us a move. */ 'lesson' | /** Underground. */ 'locked' | 'below' | 'lever' | 'lamp' | 'coffer' | 'open' | 'quench' | 'reheat' | 'mark' | 'spill' | 'spit' | 'climbs' | 'hit' | 'hurt' | 'block' | 'parry' | 'break' | /** A force field held, ran out of mana; a counter shot, at what it hit. */ 'field' | 'drained' | 'counter' | 'kill' | 'mastery' | 'level' | 'echo' | 'awake' | 'down' | 'up' | 'found' | 'way' | 'alert' | 'daze' | 'freeze' | 'crash' | 'land' | 'pop' | 'cast' | 'blast' | 'heal' | 'ward' | 'spring' | /** A power from the end of a path answered: n is its place in FEATS. */ 'feat' | 'loot' | 'stuff' | 'full' | 'made' | 'kneel' | 'tamed' | 'shy' | 'felled' | 'lost' | 'grown' | 'steed' | 'startle' | 'shove' | 'begun' | /** The story gave a tree point. */ 'point' | 'step' | 'quest' | 'aided' | 'rises' | 'calls' | 'elder';
/** n is an amount or an index, by the player who caused it, r a radius, el an element, weak: 1 when a creature minds that more, -1 when it minds it less, -2 when it does not mind at all. */
/** In ticks: what was cast last, how far Loud Heart has built, when each power can answer again, and until when it lasts. */
interface Feats { spell: number; el: number; heat: number; beat: number; drink: number; ready: number[]; until: number[]; grove: { x: number; y: number };
  /** When the next turret, beast and hunter can come. */ gear: number; tusk: number; chase: number; warrior: number; hellfire: number; chains: number; /** Energy, and when the last of it came. */ chi: number; chiT: number; /** Who was hit last, and how many times in a row. */ aim: string; row: number; rowT: number; /** Shots that hit. */ shots: number; /** Whom Nothing Personal is about. */ mark: string; smokeUntil: number; smokeReady: number; contractTarget: string; contractUntil: number; contractReady: number; /** Until when the marching and the quiet song sound. */ song: [number, number]; corpses: { x: number; y: number; kind: number; until: number }[] }
/** How the powers at the end of the paths work. In ticks, as shares, and in the order of FEATS. */
export const FEAT = { wait: [360, 5400, 600, 180, 900, 300, 1200, 900, 1200, 1200, 1440, 1800, 1080, 1080, 1080, 1440], last: [0, 360, 180, 0, 540, 0, 0, 360, 240, 300, 720, 0, 0, 0, 0, 360], grove: { r: 3.4, heal: 0.01, every: 30, more: 0.15 }, dawn: { r: 3.2, power: 2.5, heal: 0.08 }, hunt: 3, fury: 0.5, echo: 0.5, land: 2.5, note: { r: 3.6, power: 2, heal: 0.1, up: 0.3 } } as const;
/** What walks or stands beside a player for a while. In ticks, tiles and shares of their attack. */
export const SERVE = { shade: { time: 720, more: 360, most: 2, every: 50, power: 0.35, reach: 8, speed: 7.2 }, trap: { time: 900, most: 3, arm: 20, power: 1.2, r: 1.3, wide: 2.3 }, turret: { time: 600, wait: 720, every: 36, power: 0.35, reach: 7 }, helper: { every: 32, power: 0.45, reach: 7.5 } } as const;
export const UNDEAD_WARRIOR = KINDS.length;
export const SHAPE = { time: 360, tusk: 720, chase: 600, hide: 0.8, bite: 0.15 }, ENERGY = { most: 10, fade: 240, r: 2.8, power: 1.8 }, SONG = { time: 360, r: 6, far: 9, long: 540, more: 0.1, heal: 0.01, mana: 3, less: 0.92 };
export interface Ev { k: EvKind; x: number; y: number; n: number; by: number; crit?: boolean; r?: number; el?: number; weak?: 1 | -1 | -2 }
/** A thrown orb. own is the player who sent it back, or -1. */
export interface Orb { id: number; x: number; y: number; vx: number; vy: number; t: number; atk: number; from: string; own: number }
export type BoltKind = 'arrow' | 'wave' | 'cinder' | 'shard' | 'wisp' | 'quarrel' | 'bullet' | 'shell' | 'mote' | 'spark' | 'lantern' | 'card' | 'image' | 'spit' | 'shade' | 'trap' | 'turret' | 'helper' | 'shuriken' | 'flask';
export const BOLTS: readonly BoltKind[] = ['arrow', 'wave', 'cinder', 'shard', 'wisp', 'quarrel', 'bullet', 'shell', 'mote', 'spark', 'lantern', 'card', 'image', 'spit', 'shade', 'trap', 'turret', 'helper', 'shuriken', 'flask'];
/** How sharply each kind that seeks can turn in a tick. */
const SEEK: Partial<Record<BoltKind, number>> = { wisp: 0.13, mote: 0.1, spark: 0.08, card: 0.03, spit: 0.05 };
/** A beaten kindred, waiting to see whether anyone wants it. off: it is running away. */
export interface Kneel { id: string; kind: Enemy['kind']; nature: Enemy['nature']; lv: number; x: number; y: number; dx: number; dy: number; t: number; off: boolean }
/** Something left on the ground, for one player only. told: they know that their bag is full. */
export interface Drop { id: number; own: number; item: Item; x: number; y: number; t: number; told?: boolean }
/** Something a player sent flying. */
export interface Bolt { id: number; kind: BoltKind; own: number; x: number; y: number; vx: number; vy: number; life: number; r: number; power: number; /** Creatures it still passes through. */ pierce: number; done: Set<string>; how: How }
/** Everything about a hit besides its strength. weapon: index of the weapon that learns from it, or -1 for magic. */
export interface How { weapon?: number; el?: number; knock?: number; poise?: number; crit?: boolean; burn?: number; venom?: number; slow?: number; root?: number; chill?: boolean; leech?: number; /** Charged attack or ultimate. */ big?: boolean; /** A shell: how wide it bursts, and into how many more. */ burst?: number; split?: number; /** Damage beyond five tiles. */ far?: number; /** Doubled against the badly hurt. */ fell?: boolean; /** Radius of the bursts it leaves as it flies. */ wake?: number; /** A class projectile jumps to one more target at this share. */ chain?: number; /** A third blow or a charged attack. */ fin?: boolean; /** Set off by another hit, so it sets nothing off itself. */ extra?: boolean; /** Share it does on top, from the style's combo. */ more?: number }
/** Somewhere that hurts, during one tick. Kept for a while so that each player is judged by what they saw. */
interface Harm { tick: number; x: number; y: number; r: number; atk: number; heavy: boolean; /** Passes beneath someone in the air. */ low: boolean; from: string; key: string; orb: number }
export const LAG_MAX = 24;                 // ticks of delay we will compensate for, about 0.4 s
export const REVIVE_RANGE = 1.7;
/** What each defensive move looks like when quests count it. The parry is counted when it lands. */
const DEEDS: (Player['act'] | null)[] = ['dodge', null, 'glide', 'step', 'slide', 'bash', 'tumble'];
/** Looks of an area burst, sent as an index. */
export const BLASTS = ['slam', 'shock', 'fire', 'flame', 'briar', 'ice', 'dark', 'star', 'cut', 'arrows', 'crack', 'moon', 'fist', 'coil', 'lead', 'sun', 'spark', 'toll', 'spirit', 'card', 'burst', 'glass', 'bash', 'hellfire', 'hellgate', 'abysschains', 'miasma', 'smoke', 'contract', 'crimson'] as const; export type BlastLook = typeof BLASTS[number];
/** How much of a blow gets past what a creature wears. */
const shellOf = (e: Enemy) => e.clad ? isBoss(e) ? CLAD_BOSS : CLAD : 1;
const DEF_K = 60;                          // DEF / (DEF + 60): defence helps, but nobody becomes immune
const MATE_HURT = 0.6;
const MANA_PER_HIT = 3, SHARE = 20, BURN = 180;
export { type Enemy, type Mood } from './creatures.ts';
export { masteryNext } from './progress.ts';
export const damage = (atk: number, def: number, roll: number) => Math.max(1, Math.round(atk * DEF_K / (DEF_K + def) * (0.9 + roll * 0.2)));
export const USE_RANGE = 2.6;
/** Index of the waystone within reach of x,y, or -1. */
export const waystoneNear = (x: number, y: number) => LANDMARKS.findIndex((l, i) => { if (!l.way) return false; const w = waystoneAt(i); return Math.hypot(w.x - x, w.y - y) < USE_RANGE; });
const haven = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 4);
/** Companions. id names one of ours, 0 nobody. tier: index in CHARMS. */
export type PetChange = { c: 'charm'; tier: number } | { c: 'side' | 'free'; id: number } | { c: 'name'; id: number; name: string };
/** Animals to ride. id names one of ours. */
export type SteedChange = { c: 'saddle' } | { c: 'mount' | 'loose'; id: number } | { c: 'call'; id: number; name: string };
export type Change = { c: 'slot'; slot: number; i: number } | { c: 'equip'; hand: number; weapon: number } | { c: 'born'; first: number; look: readonly number[] } | { c: 'move' | 'combo'; n: number } | { c: 'dress'; look: readonly number[] } | { c: 'grow'; path: number[] } | { c: 'prune'; id: number } | { c: 'uproot' } | /** The player has read what a new version did to their hero. */ { c: 'read' } | GearChange | PetChange | SteedChange | FolkChange | QuestChange | AdminChange;
/** Villagers. n: place among today's wares. day: as the buyer saw it, since wares change overnight. */
export type FolkChange = { c: 'talk'; who: number } | { c: 'buy'; who: number; n: number; day: number };
/** Quests. step: the one that was heard out, so a late or repeated message does nothing; -1 takes an offer. */
export type QuestChange = { c: 'quest'; id: number; step: number; pick?: number } | { c: 'follow'; id: number } | /** Takes a job from the board one stands at, or gives one up. */ { c: 'job'; id: number; drop?: boolean };
/** Gear and crafting. id names an item, at a place it is worn or a socket. */
export type GearChange = { c: 'wear'; id: number; hand?: number } | { c: 'strip'; at: number } | { c: 'bare'; on: boolean } | { c: 'keep'; id: number } | { c: 'salvage'; ids: number[] } | { c: 'stash' | 'fetch' | 'improve' | 'renew' | 'reroll' | 'drill'; id: number } | { c: 'forge'; base: number; grade: number } | { c: 'set'; id: number; at: number; gem: number } | { c: 'fuse'; gem: number };

export class Sim implements Mind, Pack {
  readonly world: World; /** Seconds since the island's first midnight. */ clock = START_CLOCK; tick = 0; players = new Map<number, Player>(); enemies = new Map<string, Enemy>(); orbs = new Map<number, Orb>(); bolts = new Map<number, Bolt>(); drops = new Map<number, Drop>(); dead = new Map<string, number>(); events: Ev[] = [];
  /** How far in the past each player sees everyone else, in ticks. Set by the room. */ lag = new Map<number, number>();
  /** Practice: every creature has this level, and nothing is earned. */ practice = 0;
  /** Kindred on their knees, companions by whose they are, and which creatures are kindred at present. */ kneeling = new Map<string, Kneel>(); beasts = new Map<number, Beast>(); era = 0; /** Wild animals, where their herds belong, and those that are gone for a while. */ wilds = new Map<string, Wild>(); private herds = new Map<string, Spot[]>(); private away = new Map<string, number>(); private struckBy = new Map<number, [id: string, tick: number]>();
  private struck = new Map<number, Set<string>>(); private roll = 0; private harms: Harm[] = []; private taken = new Map<string, number>(); private judged = new Map<number, number>(); private turns = new Map<number, number>(); private nextOrb = 0; private later: { at: number; f: () => void }[] = []; private shots = new Map<number, number>(); /** Images left by back steps, by whose they are. */ private images = new Map<number, Bolt>(); /** What a spell gains from Rising Verse, and an attack from Held Breath. */ private verse = new Map<number, number>(); private breath = new Map<number, number>(); /** When Patter last grew: a handful of cards counts once. */ private beat = new Map<number, number>();
  /** What the paths of the tree remember about each player. */ private feats = new Map<number, Feats>();
  readonly works: Works;
  constructor(world: World) { this.world = world; this.works = new Works(this); }
  random() { return hash(this.world.seed, this.tick, ++this.roll & 1023, 77); }
  safe(p: Player) { return haven(p.x, p.y); }
  say(k: EvKind, at: { x: number; y: number }, n = 0, by = -1, more: Partial<Ev> = {}) { this.events.push({ k, x: at.x, y: at.y, n, by, ...more }); }
  after(ticks: number, f: () => void) { this.later.push({ at: this.tick + ticks, f }); }

  stepInput(id: number, i: Input) {
    const p = this.players.get(id); if (!p) return;
    const { act, combo, t, prev, x, y, foot, flow, air, shape } = p; stepPlayer(this.world, p, i);
    if (shape === BIRD && air && !p.air && p.act !== 'down') this.blast(p, p, 2.8, FEAT.land, { weapon: p.b.w[p.arm], knock: 10, poise: 4, extra: true }, 'slam'); if (p.act !== act && !air && p.act !== 'hop' && DEEDS.includes(p.act) && this.fighting(p)) this.evaded(p, x, y);
    if (p.act !== act || p.combo !== combo || p.t < t) this.struck.set(id, new Set());
    if (p.act === 'step' && act !== 'step' && p.mirror === BACK.mirror) this.image(p, x, y); if (p.act === 'slide' && p.t <= SLIDE.i1) this.trip(p); if (p.act === 'bash' && p.t === BASH.a) this.bash(p); if (p.ride === BOAR + 1 && p.gait === 2) this.shove(p);
    if (p.act !== act && p.act === DEEDS[p.b.k] && this.fighting(p)) this.did(p, 'move'); if (p.ride && p.gait === 2 && this.tick % 60 === 0) this.did(p, 'gallop');
    if (p.foot !== foot && p.flow > flow && statsOf(p.b).rules.has('deep')) this.hasten(p, 30);
    if (i.btn & ~prev & BTN.use) this.use(p); if (i.btn & BTN.use && p.act === 'idle') this.help(p);
    if (p.act === 'cast' && p.t === CAST.at) this.cast(p, { x, y }); this.strike(p);
  }
  // ---- the powers at the end of the paths
  private feat(p: Player): Feats { let f = this.feats.get(p.id); if (!f) this.feats.set(p.id, f = { spell: -1, el: -1, heat: 0, beat: -999, drink: -99, ready: FEATS.map(() => 0), until: FEATS.map(() => 0), grove: { x: 0, y: 0 }, gear: 0, tusk: 0, chase: 0, warrior: 0, hellfire: 0, chains: 0, chi: 0, chiT: -999, aim: '', row: 0, rowT: -99, shots: 0, mark: '', smokeUntil: 0, smokeReady: 0, contractTarget: '', contractUntil: 0, contractReady: 0, song: [0, 0], corpses: [] }); return f; }
  /** Does this power last right now? */
  private lasts(p: Player, k: Feat) { const f = this.feats.get(p.id); return f !== undefined && this.tick < f.until[FEATS.indexOf(k)] && (k !== 'unbreakable' || statsOf(p.b).rules.has(k)); }
  /** Calls a power, if this player has it and it is ready again. */
  private call(p: Player, k: Feat) { if (!statsOf(p.b).rules.has(k)) return false; const f = this.feat(p), i = FEATS.indexOf(k); if (this.tick < f.ready[i]) return false; f.ready[i] = this.tick + FEAT.wait[i]; f.until[i] = this.tick + FEAT.last[i]; this.say('feat', p, i, p.id); /* While it lasts, everybody can see that it does. */ if (k === 'undying' || k === 'unseen' || k === 'hundred' || k === 'unbreakable') for (let t = 30; t < FEAT.last[i]; t += 30) this.after(t, () => { if (this.lasts(p, k)) this.say('feat', p, i, p.id, { r: 1 }); }); return true; }
  hidden(p: Player) { return this.lasts(p, 'unseen') || (statsOf(p.b).rules.has('smokestep') && this.tick < (this.feats.get(p.id)?.smokeUntil ?? 0)); }
  /** Creatures lose someone they were after. Elders and the Quenchmother are not fooled. */
  private vanish(p: Player) { for (const e of this.enemies.values()) if (e.foe === p.id && e.foe0 < 0 && !committed(e) && e.mood !== 'stun') { e.foe = -1; setMood(e, 'idle'); } }
  private grow(p: Player) {
    const at = { x: p.x, y: p.y }, { r, every, heal } = FEAT.grove, n = FEAT.last[4] / every; this.feat(p).grove = at;
    for (let k = 0; k < n; k++) this.after(1 + k * every, () => { if (k % 6 === 0) this.say('blast', at, -1, p.id, { r }); for (const q of this.players.values()) if (q.act !== 'down' && Math.hypot(q.x - at.x, q.y - at.y) < r) this.heal(q, q.maxHp * heal, true); for (const e of this.near(p, at, r)) e.slow = Math.max(e.slow, every + 5); });
  }
  private dawn(p: Player) { if (!this.call(p, 'dawn')) return; const { r, power, heal } = FEAT.dawn; this.after(1, () => { if (p.act === 'down') return; this.blast(p, p, r, power, { el: -1, knock: 12, poise: 4, extra: true }, 'shock'); for (const q of this.players.values()) if (Math.hypot(q.x - p.x, q.y - p.y) < 6) this.heal(q, q.maxHp * heal, true); }); }
  /** The companion leaps at what we have just hit. */
  private pounce(p: Player, e: Enemy) { const b = this.beasts.get(p.id); if (!b || b.mood === 'down' || !this.pet(p) || Math.hypot(b.x - p.x, b.y - p.y) > 12 || !this.call(p, 'onehunt')) return; this.after(8, () => { const q = this.pet(p); if (!q || !this.enemies.has(e.id) || b.mood === 'down') return; const at = { x: e.x - p.fx * 0.8, y: e.y - p.fy * 0.8 }; if (this.world.open(at.x, at.y, 0.28, this.world.level(e.x, e.y))) { this.say('blast', b, -2, p.id, { r: 0.5 }); b.x = at.x; b.y = at.y; } this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 1 }); this.bite(b, q, p, e, FEAT.hunt); }); }
  // ---- what the classes do at a finishing blow, and at a defensive move
  // An assigned version of a Necromancer ability is controlled exclusively by its slot.
  private manual(p: Player, id: string) { const i = skillAt(id); return i >= 0 && p.b.t[i] > 0 && p.b.s.includes(i); }
  private finisher(p: Player) {
    const { rules } = statsOf(p.b), f = this.feat(p); if (!this.fighting(p)) return;
    if (rules.has('inner') && this.energy(p) >= ENERGY.most) { f.chi = 0; this.after(2, () => { if (p.act === 'down') return; this.blast(p, p, ENERGY.r, ENERGY.power, { weapon: p.b.w[p.arm], knock: 9, poise: 4, extra: true }, 'shock'); if (rules.has('mend')) { this.heal(p, p.maxHp * 0.06); p.sta = Math.min(100, p.sta + 20); } }); }
    if (rules.has('turret') && !this.manual(p, 'deployturret') && this.tick >= f.gear) { const two = rules.has('pair'); f.gear = this.tick + SERVE.turret.wait / (two ? 2 : 1); this.serve(p, 'turret', { x: p.x - p.fy * 0.9, y: p.y + p.fx * 0.9 }, SERVE.turret.time, two ? 2 : 1); }
    if (rules.has('tusks') && this.tick >= f.tusk && p.shape !== BIRD) { f.tusk = this.tick + SHAPE.tusk; this.shift(p, BEAST, SHAPE.time); }
    if (rules.has('march')) this.sing(p, 0);
    if (rules.has('warrior') && !this.manual(p, 'raisewarrior') && this.tick >= f.warrior) { f.warrior = this.tick + 480; this.rise(p, { x: p.x - p.fy, y: p.y + p.fx }, UNDEAD_WARRIOR); }
    if (!this.manual(p, 'armydead') && this.call(p, 'gravecall')) { for (const k of [0, 1, 2]) this.after(1 + k * 6, () => { if (p.act === 'down' || !statsOf(p.b).rules.has('gravecall') || this.players.get(p.id) !== p) return; const a = Math.atan2(p.fy, p.fx) + (k - 1) * 1.1; this.rise(p, { x: p.x + Math.cos(a) * 1.3, y: p.y + Math.sin(a) * 1.3 }, UNDEAD_WARRIOR, 5); }); }
    const target = this.near(p, p, 10).find(e => e.mood !== 'idle');
    if (target && rules.has('hellfire') && !this.manual(p, 'helleruption') && this.tick >= f.hellfire) { f.hellfire = this.tick + 360; this.blast(p, target, 2.3, 1.55, { el: 1, poise: 3, extra: true }, 'hellfire'); }
    if (target && !this.manual(p, 'hellportal') && this.call(p, 'hellgate')) { const at = { x: target.x, y: target.y }; for (const t of [1, 30, 60]) this.after(t, () => { if (p.act !== 'down' && this.players.get(p.id) === p && statsOf(p.b).rules.has('hellgate')) this.blast(p, at, 3.5, 1.35, { el: 3, poise: 2, extra: true }, 'hellgate'); }); }
    this.call(p, 'hundred'); if (this.call(p, 'clockwork')) this.serve(p, 'helper', { x: p.x - p.fx, y: p.y - p.fy }, FEAT.last[10], 1);
    if (this.call(p, 'finale')) { const { r, power, heal, up } = FEAT.note; this.after(4, () => { if (p.act === 'down') return; this.blast(p, p, r, power, { weapon: p.b.w[p.arm], knock: 10, poise: 5, extra: true }, 'toll'); for (const q of this.players.values()) if (Math.hypot(q.x - p.x, q.y - p.y) < SONG.r) { if (q.act === 'down') { Object.assign(q, { act: 'idle', t: 0, aid: 0, hp: Math.round(q.maxHp * up), safe: 90 }); this.say('up', q, q.id, p.id); } else this.heal(q, q.maxHp * heal, true); } }); }
  }
  private evaded(p: Player, x: number, y: number) {
    const { rules } = statsOf(p.b); const f = this.feat(p); if (rules.has('smokestep') && this.tick >= f.smokeReady) { f.smokeReady = this.tick + 480; f.smokeUntil = this.tick + 90; this.vanish(p); this.say('blast', { x, y }, BLASTS.indexOf('smoke'), p.id, { r: 2 }); } if (rules.has('abysschains') && !this.manual(p, 'abyssbind') && this.tick >= this.feat(p).chains) { this.feat(p).chains = this.tick + 480; this.blast(p, { x, y }, 2.8, 0.9, { el: 3, root: 120, poise: 2, extra: true }, 'abysschains'); } if (rules.has('halfstep')) this.gather1(p, 3); if (rules.has('snare') && !this.manual(p, 'deploytrap')) this.serve(p, 'trap', { x, y }, SERVE.trap.time, SERVE.trap.most);
    if (p.act !== 'bash' && this.call(p, 'skyborn')) { this.shift(p, BIRD, FEAT.last[8]); p.air = p.shapeT; p.act = 'glide'; p.t = GLIDE.rise + 1; p.land = [x, y, this.world.level(x, y)]; }
  }
  /** Energy fades when nothing has been hit for a while. */
  private energy(p: Player) { const f = this.feat(p); if (this.tick - f.chiT > ENERGY.fade) f.chi = 0; return f.chi; }
  private gather1(p: Player, n: number) { const f = this.feat(p), was = this.energy(p); f.chi = Math.min(ENERGY.most, was + n); f.chiT = this.tick; if (f.chi === ENERGY.most && was < ENERGY.most) this.say('feat', p, FEATS.indexOf('hundred'), p.id, { r: 1 }); }
  /** Wears another body for a while. */
  private shift(p: Player, shape: number, time: number) { const { rules } = statsOf(p.b); p.shape = shape; p.shapeT = Math.round(time * (rules.has('longskin') ? 1.5 : 1)); this.say('blast', p, BLASTS.indexOf('spirit'), p.id, { r: 1.3, el: 0 }); if (rules.has('molt')) { this.hasten(p, 120); p.sta = Math.min(100, p.sta + 20); } }
  /** Starts a song, or keeps it going. */
  private sing(p: Player, which: 0 | 1, scale = 1) { const f = this.feat(p), was = f.song[which] > this.tick; f.song[which] = Math.max(f.song[which], this.tick + Math.round((statsOf(p.b).rules.has('carry') ? SONG.long : SONG.time) * scale)); if (!was) this.say('feat', p, FEATS.indexOf('finale'), p.id, { r: 1 }); }
  /** Whoever sings near enough for this player to hear. */
  private heard(p: Player, which?: 0 | 1) { return [...this.players.values()].filter(q => { const f = this.feats.get(q.id); return f && q.act !== 'down' && (which === undefined ? f.song.some(t => t > this.tick) : f.song[which] > this.tick) && Math.hypot(q.x - p.x, q.y - p.y) < (statsOf(q.b).rules.has('carry') ? SONG.far : SONG.r); }); }
  private songs() {
    if (this.tick % 30) return; for (const p of this.players.values()) { if (p.act === 'down') continue; const f = this.feats.get(p.id); if (f?.song.some(t => t > this.tick)) this.say('feat', p, FEATS.indexOf('finale'), p.id, { r: 1 }); if (this.heard(p, 1).length) this.heal(p, p.maxHp * SONG.heal / 2, true); if (this.heard(p).some(q => statsOf(q.b).rules.has('refill'))) p.mp = Math.min(p.maxMp, p.mp + SONG.mana / 2); }
  }
  // ---- spirits and machines
  private mine(p: Player, ...kinds: BoltKind[]) { return [...this.bolts.values()].filter(b => b.own === p.id && kinds.includes(b.kind)); }
  /** Sets one up. The oldest goes when there are too many. */
  private serve(p: Player, kind: BoltKind, at: { x: number; y: number }, life: number, most: number, el?: number) {
    for (const b of this.mine(p, kind).slice(0, -(most - 1) || undefined)) this.bolts.delete(b.id);
    if (!this.world.open(at.x, at.y, 0.25, this.world.level(p.x, p.y))) at = { x: p.x, y: p.y }; const id = this.nextOrb++, b: Bolt = { id, kind, own: p.id, x: at.x, y: at.y, vx: p.fx, vy: p.fy, life, r: 0, power: 0, pierce: 0, done: new Set(), how: el === undefined ? {} : { el } };
    this.bolts.set(id, b); this.say('blast', b, -2, p.id, { r: 0.5 }); return b;
  }
  private rise(p: Player, at: { x: number; y: number }, kind: number, most?: number, scale = 1) { const big = statsOf(p.b).rules.has('legion'), T = SERVE.shade; this.serve(p, 'shade', at, Math.round(T.time * scale) + (big ? T.more : 0), most ?? T.most + (big ? 1 : 0), Math.max(0, kind)); this.say('blast', at, BLASTS.indexOf('spirit'), p.id, { r: 1 }); }
  /** One tick of a spirit or a machine. */
  private servant(b: Bolt, p: Player) {
    const { rules } = statsOf(p.b), weapon = p.b.w[p.arm], gone = () => { this.bolts.delete(b.id); this.say('blast', b, -2, p.id, { r: 0.4 }); }, at = (r: number) => { let t: Enemy | null = null; for (const e of this.enemies.values()) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < r && this.level(e, b) <= 2 && (e.mood !== 'idle' || b.kind !== 'shade')) { r = d; t = e; } } return t as Enemy | null; };
    if (b.kind === 'shade' && !['risen', 'warrior', 'gravecall'].some(r => rules.has(r as Rule))) { gone(); return; }
    if (--b.life <= 0 || p.act === 'down') { gone(); if (b.kind === 'shade' && rules.has('lament') && p.act !== 'down') this.blast(p, b, 1.9, 1.2, { weapon, knock: 5, poise: 2, extra: true }, 'spirit'); return; }
    if (b.kind === 'trap') {
      const T = SERVE.trap, wide = rules.has('springs'); if (T.time - b.life < T.arm || ![...this.enemies.values()].some(e => e.mood !== 'idle' && Math.hypot(e.x - b.x, e.y - b.y) < 0.55 + widthOf(e) && this.level(e, b) <= 2)) return;
      this.bolts.delete(b.id); this.blast(p, b, wide ? T.wide : T.r, T.power * (b.power || 1), { weapon, knock: 0, poise: 3, root: 60, extra: true, ...(wide ? { slow: 180 } : {}) }, 'crack'); return;
    }
    const far = Math.hypot(p.x - b.x, p.y - b.y), go = (x: number, y: number, v: number) => { const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(v * DT, d) / d; this.world.move(b, dx * k, dy * k, 0.25); };
    if (b.kind !== 'turret' && (far > 11 || this.level(p, b) > 2)) { b.x = p.x; b.y = p.y; }   // never left behind on a ledge
    if (b.kind === 'shade') {
      const T = SERVE.shade, e = at(T.reach); if (b.pierce) b.pierce--; if (!e) { const o = [...this.mine(p, 'shade')].indexOf(b), a = o * 2.1 + 2.4, x = p.x + Math.cos(a) * 1.4, y = p.y + Math.sin(a) * 1.4; if (Math.hypot(x - b.x, y - b.y) > 0.5) { const l = Math.hypot(x - b.x, y - b.y); b.vx = (x - b.x) / l; b.vy = (y - b.y) / l; go(x, y, T.speed); } return; }
      const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy) || 1, k = b.pierce > T.every - 12 ? 2 : 1; b.vx = dx / d * k; b.vy = dy / d * k; if (d > 0.5 + widthOf(e)) { go(e.x, e.y, T.speed); return; }
      if (b.pierce) return; b.pierce = T.every; this.wound(e, p, T.power, dx / d, dy / d, { weapon, knock: 1, poise: 0.8, extra: true }); this.say('blast', e, BLASTS.indexOf(b.how.el === UNDEAD_WARRIOR ? 'cut' : 'fist'), p.id, { r: 0.5 }); if (rules.has('tithe')) this.heal(p, p.maxHp * 0.01); return;
    }
    const T = b.kind === 'helper' ? SERVE.helper : SERVE.turret; if (b.kind === 'helper') go(p.x + 1, p.y - 0.5, 3 + far * 2.6); /* beside the head, never in front of the face */ if (b.life % T.every) return; const e = at(T.reach); if (!e) return;
    const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy) || 1; b.vx = dx / d; b.vy = dy / d; Object.assign(this.bolt(p, 'bullet', b.vx, b.vy, 15, 40, T.power * (b.power || 1), { weapon, knock: 1, poise: 0.6, extra: true }, 0, 0.45), { x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 });
  }
  // ---- the defensive moves
  private image(p: Player, x: number, y: number) { const id = this.nextOrb++, b: Bolt = { id, kind: 'image', own: p.id, x, y, vx: p.fx, vy: p.fy, life: 96, r: 0, power: 0, pierce: 0, done: new Set(), how: { el: p.id } }; this.bolts.set(id, b); this.images.set(p.id, b); }
  where(p: Player, e: Enemy) { const pet = e.lure ? this.beasts.get(p.id) : undefined; if (pet && pet.mood !== 'down' && Math.hypot(pet.x - e.x, pet.y - e.y) < 9) return pet; const b = this.images.get(p.id); return b && Math.hypot(b.x - e.x, b.y - e.y) < 9 ? b : p; }
  /** Sliding through creatures takes their feet away. */
  private trip(p: Player) {
    const done = this.struck.get(p.id) ?? new Set<string>(), deft = statsOf(p.b).rules.has('deft'); this.struck.set(p.id, done);
    for (const e of this.near(p, p, 0.95)) if (!done.has(e.id)) { done.add(e.id); this.wound(e, p, 0.3, p.fx, p.fy, { weapon: p.b.w[p.arm], el: -1, knock: 3, poise: deft ? 4.5 : 2.5, extra: true, ...(deft ? { slow: 180 } : {}) }); }
  }
  private bash(p: Player) { this.works.shove(p.x + p.fx, p.y + p.fy, p.id); const deft = statsOf(p.b).rules.has('deft'), held = this.exhale(p); this.blast(p, { x: p.x + p.fx * 1.1, y: p.y + p.fy * 1.1 }, 1.4, deft ? 2 : 1.35, { weapon: p.b.w[p.arm], el: -1, knock: 13, poise: 4, more: held, ...(deft ? { slow: 180, chill: true } : {}) }, 'bash', true); }
  /** Held Breath: what the blocked hits add to the next attack. */
  private exhale(p: Player) { if (p.b.c !== 5 || !p.flow) return 0; const n = p.flow; p.flow = p.flowT = 0; return n * 0.35; }
  private use(p: Player) {
    if (p.act !== 'idle' || this.tame(p) || this.charm(p) || this.works.use(p)) return; const own = this.beasts.get(p.id); if (own?.mood === 'down' && Math.hypot(own.x - p.x, own.y - p.y) < REVIVE_RANGE) return;
    const w = waystoneNear(p.x, p.y); if (w < 0) return; const pet = this.pet(p); if (pet && !p.fall) p.vigor = petHp(pet);
    p.ways |= 1 << w; p.home = w; p.hp = p.maxHp; p.mp = p.maxMp; p.loads = COUNTER.loads; this.say('way', p, w, p.id); this.did(p, 'way');
  }
  /** Holding use beside a fallen friend brings them back. Two helpers are twice as fast. */
  private help(p: Player) {
    for (const q of this.players.values()) if (q.act === 'down' && Math.hypot(q.x - p.x, q.y - p.y) < REVIVE_RANGE) {
      q.aid += 1; if (q.aid < AID) return;
      q.act = 'idle'; q.t = 0; q.aid = 0; q.hp = Math.round(q.maxHp * 0.4); q.safe = 90; this.say('up', q, q.id, p.id); return;
    }
    for (const b of this.beasts.values()) if (b.mood === 'down' && Math.hypot(b.x - p.x, b.y - p.y) < REVIVE_RANGE) {
      const o = this.players.get(b.own), q = o && this.pet(o); if (!o || !q) continue; if (++b.aid < AID) return;
      Object.assign(b, { mood: 'idle', t: 0, aid: 0, safe: 90 }); o.fall = 0; o.vigor = Math.round(petHp(q) * 0.4); this.say('up', b, -1, p.id); return;
    }
  }
  /** Fast travel. The player must stand at a waystone and have attuned the target. */
  travel(id: number, to: number): boolean {
    const p = this.players.get(id); if (!p || p.act !== 'idle' || !Number.isInteger(to) || !LANDMARKS[to]?.way || !(p.ways & 1 << to) || waystoneNear(p.x, p.y) < 0) return false;
    place(p, to); p.home = to; return true;
  }
  /** Is something hunting nearby? */
  fighting(p: Player) { for (const e of this.enemies.values()) if (e.mood !== 'idle' && Math.hypot(e.x - p.x, e.y - p.y) < 10) return true; return false; }
  /** Way out for anyone who is stuck: back to the last waystone, but never as an escape from a fight. */
  recall(id: number): boolean { const p = this.players.get(id); if (!p || p.act !== 'idle' || this.fighting(p)) return false; if (under(p.x)) moveTo(p, wakeAt(this.works.gates, p.id)); else place(p, p.home); return true; }
  /** Join a friend anywhere on the island. Not out of or into a fight, so it is no escape and no ambush. */
  meet(id: number, to: number): boolean {
    const p = this.players.get(id), q = this.players.get(to); if (!p || !q || p === q || p.act !== 'idle' || q.act === 'down' || q.act === 'hop' || q.land || q.dry || this.fighting(p) || this.fighting(q)) return false;
    place(p, p.home); p.x = q.x; p.y = q.y; p.fx = q.fx; p.fy = q.fy; return true;
  }
  private before = new Map<number, Kept[]>();
  /** An admin's edit. The Room decides who may ask for one. */
  edit(id: number, c: Edit): boolean {
    const p = this.players.get(id); if (!p) return false; const old = this.before.get(id) ?? [];
    if (c.do === 'undo') { const k = old.pop(); if (!k) return false; const { b, ...rest } = k; become(p, b); Object.assign(p, rest); return true; }
    const was = keep(p); if (p.act === 'down') { p.act = 'idle'; p.t = 0; p.hp = p.maxHp; }
    if (!edit(p, c, { random: () => this.random(), go: to => { place(p, to); return true; }, hour: n => { this.clock = (dayAt(this.clock) + n / 24) * DAY; } })) return false;
    if (c.do !== 'god' && c.do !== 'heal' && c.do !== 'go' && c.do !== 'hour') this.before.set(id, [...old, was].slice(-UNDO_MOST)); return true;
  }
  undoable(id: number) { return this.before.get(id)?.length ?? 0; }
  forgetEdits(id: number) { this.before.delete(id); }
  /** Learning, quick slots, weapons and starting the skills over. Every request is checked against the rules here. */
  change(id: number, c: Change): boolean {
    const p = this.players.get(id); if (!p || p.act === 'down') return false; if (c.c === 'read') { p.past = 0; return true; } const g = this.gear(p, c) ?? this.kennel(p, c) ?? this.stall(p, c) ?? this.speak(p, c) ?? this.errand(p, c); if (g !== null) return g; let b: Build | null = null;
    if (c.c === 'slot') b = setSlot(p.b, c.slot, c.i); else if (c.c === 'equip') { if (this.fighting(p)) return false; b = equip(p.b, c.hand, c.weapon); } else if (c.c === 'grow') b = grow(p.b, c.path);
    else if (c.c === 'born') { b = born(this.practice ? { ...p.b, k: -1, n: [] } : p.b, c.first, c.look); /* Practice opens every move and combo, and gives back the points they cost. */ if (b && this.practice) { const all = everyArt(); b = spend({ ...b, x: [0, all.length, 0] }, all); } if (b) { become(p, b); p.hp = p.maxHp; p.mp = p.maxMp; if (this.practice) this.stock(p); } }
    else if (c.c === 'move' || c.c === 'combo') { if (p.act !== 'idle' || p.air || p.land || this.fighting(p)) return false; b = c.c === 'move' ? useMove(p.b, c.n) : useCombo(p.b, c.n); if (b) { p.flow = p.flowT = p.foot = p.after = p.mirror = 0; } }
    else if (c.c === 'dress' && p.b.y) b = dress(p.b, c.look); else if (this.practice || p.b.x[2] || waystoneNear(p.x, p.y) >= 0) b = c.c === 'uproot' || c.c === 'prune' ? this.undo(p, c.c === 'uproot' ? p.b.n.length ? uproot(p.b) : null : prune(p.b, c.id), c.c === 'uproot' ? resetCost(p.b) : pruneCost(p.b)) : c.c === 'dress' ? dress(p.b, c.look) : null;
    if (!b) return false; become(p, b); if (c.c === 'equip' && p.act !== 'idle') { p.act = 'idle'; p.t = 0; } return true;
  }
  /** Tree points come back for a price in Scraps, except in practice. */
  private undo(p: Player, b: Build | null, scraps: number): Build | null { const cost: Cost = [this.practice ? 0 : scraps, 0, 0]; if (!b || !affords(p.mats, cost)) return null; p.mats = pay(p.mats, cost); return b; }
  // ---- gear and crafting
  /** Puts something in the bag, with a number of its own. False when there is no room. */
  private give(p: Player, it: Item) { if (p.bag.length >= BAG) return false; p.bag = [...p.bag, { ...it, i: p.nid++ }]; return true; }
  stuff(p: Player, list: [at: number, n: number][]) { if (!list.length) return; const m = [...p.mats]; for (const [at, n] of list) { m[at] = Math.min(9999, m[at] + n); this.say('stuff', p, at * 1000 + n, p.id); } p.mats = m; }
  leave(p: Player, item: Item, x: number, y: number) { const id = this.nextOrb++, mine = [...this.drops.values()].filter(d => d.own === p.id); if (mine.length >= 30) this.drops.delete(mine[0].id); this.drops.set(id, { id, own: p.id, item, x, y, t: 0 }); }
  /** A bag with some of everything, for trying gear on in practice. */
  stock(p: Player) { const d = () => this.random(); p.bag = []; p.mats = STUFF.map((_, i) => i < GEM0 ? 500 : i === SADDLE ? 1 : 9); WEAPONS.forEach((_, w) => { if (!(STARTERS as readonly number[]).includes(w)) this.give(p, make(baseOfWeapon(w), 2 + w % 4, 40, d)); }); for (let b = 0; b < ARMOUR; b++) { const it = make(b, 1 + (b * 3 + (b >> 2)) % 5, 40, d); if (!this.give(p, it) && p.box.length < CHEST) p.box = [...p.box, { ...it, i: p.nid++ }]; } p.pets = KINDS.map((kind, i) => ({ ...newPet({ kind, nature: natural(kind), lv: 40 }, i + 1, i % COATS.length, 40, d), n: ['Pippin', 'Ember', 'Nimbus', 'Moss'][i] })); p.side = p.vigor = p.fall = 0; p.steeds = MOUNTS.map((_, m) => newSteed(m, m % 3, m + 1, d)); p.mount = 1; p.ride = 0; p.dry = null; }
  /** Changes one item wherever it is carried: worn or in the bag. */
  private alter(p: Player, id: number, f: (it: Item) => Item) { if (p.bag.some(q => q.i === id)) p.bag = p.bag.map(q => q.i === id ? f(q) : q); else become(p, { ...p.b, g: p.b.g.map(q => q?.i === id ? f(q) : q) }); }
  /** Null when this is not about gear at all. Every request is checked here, so a client can only ask. */
  private gear(p: Player, c: Change): boolean | null {
    const d = () => this.random(), held = (id: unknown) => p.bag.find(q => q.i === id), any = (id: unknown) => held(id) ?? p.b.g.find(q => q?.i === id) ?? undefined, town = this.practice > 0 || inTown(p.x, p.y), without = (it: Item) => p.bag.filter(q => q !== it), again = () => { if (p.act !== 'idle') { p.act = 'idle'; p.t = 0; } };
    const work = (it: Item | undefined, cost: (it: Item) => Cost, ok: (it: Item) => boolean, f: (it: Item) => Item) => { if (!town || !it || !ok(it) || !affords(p.mats, cost(it))) return false; p.mats = pay(p.mats, cost(it)); this.alter(p, it.i, f); return true; };
    switch (c.c) {
      case 'wear': { const it = held(c.id), n = it && !this.fighting(p) ? wear(p.b, it, c.hand) : null; if (!it || !n) return false; p.bag = p.bag.flatMap(q => q !== it ? [q] : n.off ? [n.off] : []); become(p, n.b); again(); return true; }
      case 'strip': { const n = p.bag.length < BAG && !this.fighting(p) ? strip(p.b, c.at) : null; if (!n) return false; p.bag = [...p.bag, n.off]; become(p, n.b); again(); return true; }
      case 'bare': become(p, { ...p.b, h: c.on === true ? 1 : 0 }); return true;
      case 'keep': { const it = any(c.id); if (!it) return false; this.alter(p, it.i, ({ k, ...q }) => k ? q : { ...q, k: 1 }); return true; }
      case 'salvage': { if (!Array.isArray(c.ids) || c.ids.length > BAG) return false; const gone = p.bag.filter(q => !q.k && c.ids.includes(q.i)); if (!gone.length) return false; const was = p.mats; for (const q of gone) p.mats = salvaged(p.mats, q); p.bag = p.bag.filter(q => !gone.includes(q)); this.say('stuff', p, p.mats[0] - was[0], p.id); return true; }
      case 'stash': { const it = held(c.id); if (!town || !it || p.box.length >= CHEST) return false; p.bag = without(it); p.box = [...p.box, it]; return true; }
      case 'fetch': { const it = p.box.find(q => q.i === c.id); if (!town || !it || p.bag.length >= BAG) return false; p.box = p.box.filter(q => q !== it); p.bag = [...p.bag, it]; return true; }
      case 'forge': { const f = Number.isInteger(c.grade) ? FORGE[c.grade] : undefined; if (!town || !f || !canForge(c.base) || p.bag.length >= BAG || !affords(p.mats, f.cost)) return false; p.mats = pay(p.mats, f.cost); const it = forge(c.base, c.grade, p.b.lv, d); this.give(p, it); this.say('made', p, it.r * 100 + it.b, p.id); this.did(p, 'forge'); return true; }
      case 'improve': { const ok = work(any(c.id), improveCost, it => it.u < BETTER, it => ({ ...it, u: it.u + 1 })); if (ok) this.did(p, 'improve'); return ok; }
      case 'renew': return work(any(c.id), it => renewCost(it, p.b.lv), it => it.lv < p.b.lv, it => ({ ...it, lv: p.b.lv }));
      case 'reroll': return work(any(c.id), rerollCost, it => it.a.length > 0, it => reroll(it, d));
      case 'drill': return work(any(c.id), () => DRILL, it => it.g.length < socketsMost(it), it => ({ ...it, g: [...it.g, -1] }));
      case 'set': { // gem: which one goes in, or -1 to take out what is there. Gems always come back whole.
        const it = any(c.id); if (!town || !it || !Number.isInteger(c.at) || it.g[c.at] === undefined || !Number.isInteger(c.gem) || c.gem < -1 || c.gem >= GEMS.length * 3 || c.gem === it.g[c.at] || (c.gem >= 0 && p.mats[GEM0 + c.gem] < 1)) return false;
        const m = [...p.mats], was = it.g[c.at]; if (was >= 0) m[GEM0 + was]++; if (c.gem >= 0) m[GEM0 + c.gem]--; p.mats = m; this.alter(p, it.i, q => ({ ...q, g: q.g.map((v, i) => i === c.at ? c.gem : v) })); if (c.gem >= 0) this.did(p, 'gem'); return true; }
      case 'fuse': { if (!town || !Number.isInteger(c.gem) || c.gem < 0 || c.gem >= GEMS.length * 3 || c.gem % 3 === 2 || p.mats[GEM0 + c.gem] < 3) return false; const m = [...p.mats]; m[GEM0 + c.gem] -= 3; m[GEM0 + c.gem + 1]++; p.mats = m; return true; }
    }
    return null;
  }
  /** Everyone finds their own things, so nobody has to be quick or fair about it. */
  private spoils(q: Player, e: Enemy) {
    const d = () => this.random(), rich = Boolean(e.nature.pure || e.nature.hide), k = rich ? DROP.rich : 1; this.stuff(q, stuffFrom(d, rich, 1 + statsOf(q.b).find));
    if (d() < (q.nid === 1 ? 0.5 : DROP.item * k)) { const a = d() * 6.283, x = e.x + Math.cos(a) * 0.5, y = e.y + Math.sin(a) * 0.5, ok = this.world.open(x, y, 0.3, this.world.level(e.x, e.y)); this.leave(q, find(q.b.w, Math.min(e.lv, q.b.lv + 2), d, statsOf(q.b).luck + (rich ? 0.5 : 0)), ok ? x : e.x, ok ? y : e.y); }
  }
  private gather() {
    for (const o of this.drops.values()) {
      if (++o.t > 180 * HZ) { this.drops.delete(o.id); continue; } const p = this.players.get(o.own); if (!p || o.t < 24 || p.act === 'down' || Math.hypot(p.x - o.x, p.y - o.y) > 1.2) continue;
      if (this.give(p, o.item)) { this.drops.delete(o.id); this.say('loot', o, o.item.r * 100 + o.item.b, p.id); } else if (!o.told) { o.told = true; this.say('full', p, 0, p.id); }
    }
  }
  // ---- players hitting creatures
  /** Where this player saw a creature when they acted. */
  private seen(p: Player, e: Enemy): { x: number; y: number } { const lag = this.lag.get(p.id) ?? 0; if (!lag) return e; const k = (this.tick - lag + TRAIL) % TRAIL * 2; return { x: e.trail[k], y: e.trail[k + 1] }; }
  private level(a: { x: number; y: number }, b: { x: number; y: number }) { return Math.abs(this.world.level(a.x, a.y) - this.world.level(b.x, b.y)); }
  /** What a blow with this weapon carries besides damage. big: the third blow, a charged attack or an ultimate. */
  private edge(p: Player, weapon: number, knock: number, poise: number, big: boolean): How {
    const st = statsOf(p.b), spirit = WEAPONS[weapon].way === 'magic', el = spirit ? this.element(p, weapon) : big ? (st.imbue[weapon] >= 0 ? st.imbue[weapon] : weaponElement(p.b.g[HANDS + p.b.w.indexOf(weapon)])) : -1, how: How = { weapon, knock, poise, big: p.act === 'spin', fin: big, ...(el >= 0 ? { el } : {}) };
    return { ...how, ...(el >= 0 && (big || !spirit) ? this.gift(p, el) : {}), ...(p.after && st.wake[weapon] >= 0 ? this.gift(p, st.wake[weapon]) : {}) };
  }
  /** What a magic weapon carries: the element of the last spell, or the element of the weapon itself until there is one. */
  private element(p: Player, weapon = p.b.w[p.arm]) { const innate = weaponElement(p.b.g[HANDS + p.b.w.indexOf(weapon)]); return p.last >= 0 ? p.last : innate >= 0 ? innate : STYLES[ownerOf(weapon)]?.el ?? 0; }
  private gift(p: Player, el: number): Partial<How> {
    if (el === 0) return { root: 40 }; if (el === 1) return { burn: this.fire(p) }; if (el === 2) return { slow: 120, chill: true }; if (el === 3) return { leech: 0.08 };
    if (el === 4) return { knock: 9 }; if (el === 5) return { poise: 4 }; if (el === 6) return { slow: 150 }; if (el === 7) return { leech: 0.06 }; if (el === POISON) return { venom: this.venomPower(p) }; return {};
  }
  private strike(p: Player) {
    if (p.act !== 'swing' && p.act !== 'spin') return; const wp = weaponOf(p), weapon = p.b.w[p.arm], spin = p.act === 'spin', big = spin || (p.combo === 2 && !wp.auto) || (Boolean(wp.auto) && p.held > 60 && p.combo === 2), st = statsOf(p.b);
    if (spin && p.combo === 1) { if (p.t === ULT.a) this.ultimate(p, weapon); return; }
    const s = spin ? wp.charged : moveOf(p), t = p.t; if (t < s.a || t > s.b) return; const how = this.edge(p, weapon, s.knock, s.poise, big), at = { x: p.x + p.fx * 1.1, y: p.y + p.fy * 1.1 }, r15 = rankOf(p) >= 15, first = t === s.a;
    if (first) {
      if (p.b.c === 5 && wp.auto && !spin) { this.breath.set(p.id, p.flow ? 1 : 0); if (p.flow && !--p.flow) p.flowT = 0; } else this.breath.set(p.id, this.exhale(p));
      // Stoking: four blows of heat, and the next big one lets it out.
      if (big && p.b.c === 1 && p.flow >= COMBOS[1].flow[0]) { const deep = st.rules.has('deep'); p.flow = p.flowT = 0; if (wp.shot) this.breath.set(p.id, deep ? 0.6 : 0.4); else this.after(3, () => this.blast(p, { x: p.x + p.fx * 1.3, y: p.y + p.fy * 1.3 }, deep ? 3 : 2, deep ? 2.1 : 1.4, { weapon, el: 1, burn: this.fire(p), knock: 6, poise: 3, extra: true }, 'burst')); if (wp.shot) how.burn = this.fire(p); }
    }
    if (first && big) this.finisher(p);
    if (first && big && st.rules.has('refrain')) { const f = this.feat(p), i = f.spell; if (i >= 0 && p.b.t[i] && this.call(p, 'refrain')) this.after(4, () => { if (p.act === 'down') return; this.verse.set(p.id, 0); this.say('cast', p, i, p.id, { el: SKILLS[i].el }); this.work(p, SKILLS[i].id, p.b.t[i], SKILLS[i].el); }); }
    how.more = this.breath.get(p.id) ?? 0;
    if (wp.shot) { this.shoot(p, wp, s, how, spin, t - s.a); return; }
    if (spin && first) {
      if (wp.id === 'sword' && r15) this.bolt(p, 'wave', p.fx, p.fy, 13, 34, 1.6, { ...how, knock: 6, poise: 2 }, 99, 0.95);
      if (wp.id === 'bell') { this.blast(p, p, s.reach, s.mul, this.numb(p, how), 'toll', true); if (r15) this.after(20, () => { if (p.act !== 'down') this.blast(p, p, s.reach + 1.1, 1.5, this.numb(p, { ...how, knock: 7, poise: 2, more: 0 }), 'toll'); }); return; }
      if (wp.id === 'lantern') { const n = r15 ? 8 : 5; for (let k = 0; k < n; k++) this.after(1 + k * 2, () => { const a = Math.atan2(p.fy, p.fx) + (k - (n - 1) / 2) * 0.7; this.bolt(p, 'mote', Math.cos(a), Math.sin(a), 8.5, 90, 0.72, { ...how, knock: 2, poise: 1 }, 0, 0.5); }); }
      if (wp.id === 'hammer') { this.blast(p, at, s.reach, s.mul, how, 'slam', true); if (r15) this.after(22, () => this.blast(p, at, 3.6, 1.7, { ...how, knock: 9, poise: 4 }, 'shock')); return; }
      if (wp.id === 'greatsword') { this.blast(p, at, s.reach, s.mul, how, 'slam', true); this.crack(p, Math.atan2(p.fy, p.fx), r15 ? 9 : 5, 1.5, how); return; }
      if (wp.id === 'scythe' && r15) this.after(20, () => { if (p.act !== 'down') this.blast(p, p, s.reach, 1.4, { ...how, knock: 4 }, 'moon'); });
      if (wp.id === 'trident' && r15) this.after(13, () => { if (p.act !== 'down') this.blast(p, { x: p.x + p.fx * 2, y: p.y + p.fy * 2 }, 1.15, 1.15, { ...how, root: 42, extra: true }, 'cut'); });
      if (wp.id === 'warshield' && r15) this.after(16, () => { if (p.act !== 'down') this.blast(p, { x: p.x + p.fx, y: p.y + p.fy }, 1.7, 1.25, { ...how, knock: 12, poise: 4, extra: true }, 'bash'); });
      if (wp.id === 'gauntlets' && r15) this.after(3, () => this.blast(p, p, 2.4, 1.2, { ...how, knock: 9, poise: 3 }, 'shock'));
    } else if (spin && (wp.id === 'hammer' || wp.id === 'greatsword' || wp.id === 'bell')) return;
    if (wp.id === 'bell') { Object.assign(how, this.numb(p, how)); if (first) { this.say('blast', p.combo === 2 ? p : at, BLASTS.indexOf('toll'), p.id, { r: p.combo === 2 ? s.reach : 1.5, ...(how.el === undefined ? {} : { el: how.el }) }); if (big && st.rules.has('peal')) this.after(28, () => { if (p.act !== 'down') this.blast(p, p, s.reach + 0.4, s.mul * 0.6, { ...how, more: 0, extra: true }, 'toll'); }); } }
    const turns = !spin ? 1 : wp.id === 'whip' || (wp.id === 'axe' && r15) ? 3 : wp.id === 'axe' || wp.id === 'quarterstaff' && r15 ? 2 : 1, lap = Math.floor((s.b - s.a + 1) / turns); if (turns > 1 && (t - s.a) % lap === 0 && (t - s.a) / lap < turns) this.struck.set(p.id, new Set());
    if (wp.id === 'trident' && spin) how.root = Math.max(how.root ?? 0, 42);
    if (wp.id === 'whip') { if (spin) { how.slow = 90; if (r15) how.knock = -5; } else if (p.combo === 2) { if (rankOf(p) >= 20) how.root = Math.max(how.root ?? 0, 42); if (st.rules.has('coils')) how.knock = -9; } }
    const done = this.struck.get(p.id) ?? new Set<string>(), lag = this.lag.get(p.id) ?? 0, reach = s.reach * (spin ? st.area : 1); this.struck.set(p.id, done);
    const inside = (x: number, y: number, body: number) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1e-6; return d <= reach + body && (d <= 0.6 || (dx * p.fx + dy * p.fy) / d >= s.arc); };
    for (const e of [...this.enemies.values()]) {
      const { x, y } = this.seen(p, e); if (done.has(e.id) || this.level(e, p) > 2 || !inside(x, y, widthOf(e))) continue;
      done.add(e.id); const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, behind = dx * e.dx + dy * e.dy > 0.35 * d, k = knows(p, 'spear', 20) && d > s.reach * 0.68 ? 1.25 : knows(p, 'knives', 20) && behind ? 1.4 : 1;
      this.wound(e, p, s.mul * k, dx / d, dy / d, how);
      if (wp.id === 'trident' && rankOf(p) >= 20 && d > s.reach * 0.68) this.heal(p, p.maxHp * 0.02);
      if (rankOf(p) >= 20 && (wp.id === 'quarterstaff' || wp.id === 'warshield')) p.sta = Math.min(100, p.sta + (wp.id === 'warshield' ? 5 : 4));
      if (wp.id === 'lantern') { if (rankOf(p) >= 20) e.mark = 240; const o = st.rules.has('moths') && this.near(p, e, 5, 3).find(q => q !== e && !done.has(q.id)); if (o) { const mx = o.x - e.x, my = o.y - e.y, l = Math.hypot(mx, my) || 1, b = this.bolt(p, 'mote', mx / l, my / l, 9, 60, 0.4, { ...how, knock: 1, poise: 0.5, extra: true }, 0, 0.5); b.x = e.x; b.y = e.y; b.done.add(e.id); } }
      if (wp.id === 'gauntlets') { if (st.rules.has('flurry')) this.hasten(p, 9); if (rankOf(p) >= 20 && this.count(p) % 10 === 0) this.after(1, () => this.blast(p, p, 2.1, 0.9, { weapon, knock: 7, poise: 3, extra: true }, 'shock')); }
      if (spin && wp.id === 'knives' && r15) this.after(16, () => { if (this.enemies.has(e.id)) { this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 0.9 }); this.wound(e, p, 1.3, 0, 0, { weapon, poise: 1, big: true }); } });
    }
    for (const o of this.orbs.values()) if (o.own < 0 && inside(o.x - o.vx * DT * lag, o.y - o.vy * DT * lag, 0.4)) this.pop(o);   // a blade can cut an orb out of the air
  }
  /** Numbing: whatever hears the bell is slowed. */
  private numb(p: Player, how: How): How { return rankOf(p) >= 20 ? { ...how, slow: Math.max(how.slow ?? 0, 90) } : how; }
  /** Counts a player's shots or punches, for whatever happens every so many of them. */
  private count(p: Player) { const n = (this.shots.get(p.id) ?? 0) + 1; this.shots.set(p.id, n); return n; }
  private hasten(p: Player, ticks: number) { if (p.cds.some(Boolean)) p.cds = p.cds.map(n => Math.max(0, n - ticks)); }
  /** Everything that fires. k counts ticks since the first shot of this attack. */
  private shoot(p: Player, wp: Weapon, s: Move | Charged, how: How, spin: boolean, k: number) {
    const st = statsOf(p.b), shot = wp.shot!, r = rankOf(p), tech = r >= 15, trait = r >= 20, face = Math.atan2(p.fy, p.fx), speed = shot.speed, life = Math.round(s.reach * st.fly / speed * HZ), base = (shot.pierce ?? 0) + (st.rules.has('through') && ['arrow', 'quarrel', 'bullet'].includes(shot.kind) ? 1 : 0), size = shot.kind === 'shell' ? 0.35 : shot.kind === 'mote' ? 0.5 : 0.45;
    const fire = (turn: number, more: Partial<How> = {}, pierce = base, mul = s.mul) => this.bolt(p, shot.kind, Math.cos(face + turn), Math.sin(face + turn), speed, life, mul, { ...how, ...more }, pierce, size);
    if (!spin) {
      const [n, gap] = shot.burst ?? [1, 1]; if (k % gap || k / gap >= n) return; const c = this.count(p);
      if (wp.id === 'bow') fire(0, { crit: trait && c % 4 === 0 }); else if (wp.id === 'pistol') fire(0, { crit: trait && c % 6 === 0 }); else if (wp.id === 'revolver') { const ghost = trait && c % 3 === 0; fire(0, {}, ghost ? 99 : base, s.mul * (ghost ? 1.3 : 1)); }
      else if (wp.id === 'repeater') fire((this.random() - 0.5) * 0.12, {}, base, s.mul * (trait && p.held > 60 ? 1.2 : 1)); else if (wp.id === 'rifle') fire(0, { crit: trait && k / gap === n - 1 }); else if (wp.id === 'cards') { const n = p.combo === 2 ? 5 : 2; for (let i = 0; i < n; i++) fire((i - (n - 1) / 2) * 0.13); } else if (wp.id === 'cannon') fire(0, { burst: shot.blast, ...(trait ? { burn: this.fire(p) } : {}) }); else fire(0);
      return;
    }
    if (wp.id === 'pistol') { if (k === 0 || k === 7) fire(0, { crit: true }); if (k === 7 && tech) this.after(7, () => fire(0, { crit: true })); return; }
    if (wp.id === 'revolver') { if (k % 4 === 0 && k / 4 < 6) fire(tech ? 0 : (k / 4 % 2 ? 1 : -1) * 0.07, {}, base + (tech ? 1 : 0)); return; }
    if (wp.id === 'repeater') { if (tech || k % 2 === 0) fire((this.random() - 0.5) * 0.6); return; }
    if (k) return;
    if (wp.id === 'cards') for (const late of tech ? [0, 1] : [0]) this.after(late * 13, () => { for (let i = 0; i < 10; i++) fire((i + late / 2) / 10 * 6.283, {}, 1); });
    if (wp.id === 'bow') for (const f of tech ? [-0.22, 0, 0.22] : [0]) fire(f, {}, 99);
    if (wp.id === 'crossbow') for (const f of [-0.14, 0, 0.14]) fire(f, {}, tech ? 99 : base);
    if (wp.id === 'rifle') fire(0, { far: tech ? 1.4 : 1 }, 4 + base);
    if (wp.id === 'cannon') fire(0, { burst: shot.blast, split: tech ? 5 : 3, ...(trait ? { burn: this.fire(p) } : {}) });
    if (wp.id === 'wand') { const n = tech ? 9 : 6; for (let i = 0; i < n; i++) fire((i - (n - 1) / 2) * 0.24); }
    if (wp.id === 'staff') {
      for (const b of this.bolts.values()) if (b.kind === 'lantern' && b.own === p.id) b.life = Math.min(b.life, 2); this.blast(p, p, 1.6, s.mul, how, 'spark');
      for (const side of tech ? [-0.8, 0.8] : [0]) { const id = this.nextOrb++, x = p.x + p.fx * 1.1 - p.fy * side, y = p.y + p.fy * 1.1 + p.fx * side; this.bolts.set(id, { id, kind: 'lantern', own: p.id, x, y, vx: 0, vy: 0, life: Math.round(LANTERN.time * (st.rules.has('vigil') ? 1.5 : 1)), r: 0, power: LANTERN.mul, pierce: 0, done: new Set(), how: { ...how, knock: 1, poise: 0.6, big: false } }); }
    }
  }
  /** A crack that runs along the ground and strikes each creature once. */
  private crack(p: Player, a: number, n: number, power: number, how: How) {
    const x = p.x, y = p.y, dx = Math.cos(a), dy = Math.sin(a), done = new Set<string>(); let open = true;
    for (let k = 2; k <= n + 1; k++) this.after(k * 2, () => { const at = { x: x + dx * k * 0.95, y: y + dy * k * 0.95 }; if (!open || this.level(at, { x, y }) > 2) { open = false; return; } this.say('blast', at, BLASTS.indexOf('crack'), p.id, { r: 0.9, ...(how.el === undefined ? {} : { el: how.el }) }); for (const e of [...this.enemies.values()]) if (!done.has(e.id) && this.level(e, at) <= 2 && Math.hypot(e.x - at.x, e.y - at.y) < 1.15 * statsOf(p.b).area) { done.add(e.id); this.wound(e, p, power, dx, dy, how); } });
  }
  /** Creatures around a point, nearest first. */
  private near(p: Player, at: { x: number; y: number }, r: number, max = 99) { return [...this.enemies.values()].map(e => { const q = this.seen(p, e); return { e, d: Math.hypot(q.x - at.x, q.y - at.y) }; }).filter(o => o.d <= r && this.level(o.e, at) <= 2).sort((a, b) => a.d - b.d).slice(0, max).map(o => o.e); }
  private ultimate(p: Player, weapon: number) {
    const id = WEAPONS[weapon].id, blow = (knock: number, poise: number): How => this.edge(p, weapon, knock, poise, true), up = () => p.act !== 'down' && this.players.has(p.id), ahead = (d: number) => ({ x: p.x + p.fx * d, y: p.y + p.fy * d }), here = () => ({ x: p.x, y: p.y });
    if (id === 'sword') { for (const k of [0, 13, 26]) this.after(k + 1, () => this.blast(p, p, 2.7, 2.4, blow(3, 3), 'cut')); this.after(38, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; this.bolt(p, 'wave', Math.cos(a), Math.sin(a), 13, 36, 2, blow(8, 3), 99, 0.95); } }); }
    if (id === 'spear') { const es = this.near(p, p, 9, 8); for (let k = 0; k < 8; k++) this.after(4 + k * 5, () => { const alive = es.filter(e => this.enemies.has(e.id)), e = alive[k % (alive.length || 1)], a = k * 2.4, at = e ? { x: e.x, y: e.y } : { x: p.x + Math.cos(a) * 3, y: p.y + Math.sin(a) * 3 }; this.blast(p, at, 1.2, 2, blow(4, 3), 'star'); }); }
    if (id === 'hammer') this.after(10, () => { const at = here(); this.blast(p, at, 4.8, 13, blow(14, 99), 'slam'); this.after(10, () => this.say('blast', at, BLASTS.indexOf('shock'), p.id, { r: 5.4 })); });
    if (id === 'knives') { const es = this.near(p, p, 7, 6); for (let k = 0; k < 9 && es.length; k++) this.after(1 + k * 5, () => { const alive = es.filter(e => this.enemies.has(e.id)), e = alive[k % (alive.length || 1)]; if (!e) return; this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 1 }); this.wound(e, p, 1.9, 0, 0, blow(0, 2)); }); }
    if (id === 'bow') { const at = this.spot(p); for (let k = 0; k < 8; k++) this.after(4 + k * 10, () => this.blast(p, at, 2.8, 1.05, blow(1, 1.5), 'arrows')); }
    if (id === 'greatsword') { const a = Math.atan2(p.fy, p.fx); this.after(6, () => { this.blast(p, ahead(1), 2.4, 3.6, blow(12, 6), 'slam'); for (const f of [-0.7, -0.35, 0, 0.35, 0.7]) this.crack(p, a + f, 8, 2.8, blow(8, 4)); }); }
    if (id === 'axe') this.after(12, () => { const at = ahead(1.4); this.blast(p, at, 3.4, 9.2, { ...blow(13, 8), fell: true }, 'slam'); });
    if (id === 'scythe') for (const k of [4, 24]) this.after(k, () => { if (up()) this.blast(p, p, 4.4, 3.6, blow(k > 9 ? 9 : -7, 4), 'moon'); });
    if (id === 'gauntlets') { for (let k = 0; k < 16; k++) this.after(1 + k * 2, () => { if (up()) this.blast(p, ahead(1), 1.6, 0.42, blow(0, 0.6), 'fist'); }); this.after(38, () => { if (up()) this.blast(p, ahead(0.8), 2.6, 3, blow(15, 8), 'slam'); }); }
    if (id === 'whip') { const es = this.near(p, p, 7.5, 6); for (let k = 1; k <= 22; k++) this.after(k, () => { for (const e of es) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy); if (d > 1.1 && this.enemies.has(e.id)) this.world.move(e, dx / d * 0.24, dy / d * 0.24, 0.3); } }); this.say('blast', p, BLASTS.indexOf('coil'), p.id, { r: 5 }); this.after(26, () => this.blast(p, p, 2.6, 8.4, blow(2, 99), 'coil')); }
    if (id === 'crossbow') this.after(4, () => { if (up()) this.bolt(p, 'quarrel', p.fx, p.fy, 13, 54, 3.4, { ...blow(9, 4), wake: 1.9 }, 99, 0.9); });
    if (id === 'pistol') { const a = Math.atan2(p.fy, p.fx); for (let k = 0; k < 30; k++) this.after(1 + Math.floor(k * 1.5), () => { if (!up()) return; const es = k & 1 ? this.near(p, p, 7, 4) : [], e = es[(k >> 1) % (es.length || 1)], b = e ? Math.atan2(e.y - p.y, e.x - p.x) : a + k / 30 * 12.566; this.bolt(p, 'bullet', Math.cos(b), Math.sin(b), 24, 20, 0.8, blow(2, 0.8), 1, 0.6); }); }
    if (id === 'revolver' || id === 'rifle') { const n = id === 'rifle' ? 5 : 6; for (let k = 0; k < n; k++) this.after(2 + k * 7, () => { if (!up()) return; const es = this.near(p, p, id === 'rifle' ? 13 : 9, id === 'rifle' ? 5 : 1), e = es[k % (es.length || 1)], dx = e ? e.x - p.x : p.fx, dy = e ? e.y - p.y : p.fy, d = Math.hypot(dx, dy) || 1; this.bolt(p, 'bullet', dx / d, dy / d, 28, 28, id === 'rifle' ? 2.3 : 1.5, { ...blow(6, 2), crit: id === 'revolver' }, id === 'rifle' ? 5 : 1, 0.5); }); }
    if (id === 'repeater') { const at = this.spot(p); for (let k = 0; k < 14; k++) this.after(3 + k * 4, () => this.blast(p, at, 2.8, 0.72, blow(1, 0.9), 'lead')); }
    if (id === 'cannon') { const at = this.spot(p), a = Math.atan2(p.fy, p.fx); [[0, 0], [1.6, 0.8], [1.6, -0.8], [-1.4, 1.2], [-1.4, -1.2]].forEach(([f, s], k) => this.after(4 + k * 8, () => this.blast(p, { x: at.x + Math.cos(a) * f - Math.sin(a) * s, y: at.y + Math.sin(a) * f + Math.cos(a) * s }, 2.3, 2.3, { ...blow(8, 4), burn: this.fire(p) }, 'sun'))); }
    if (id === 'staff') { const a = Math.atan2(p.fy, p.fx); for (let k = 0; k < 14; k++) this.after(1 + k * 4, () => { const b = a + k * 2.4; if (up()) this.bolt(p, 'mote', Math.cos(b), Math.sin(b), 9, 100, 1.1, blow(3, 1.2), 0, 0.5); }); for (let k = 0; k < 4; k++) this.after(2 + k * 14, () => { for (const q of this.players.values()) if (Math.hypot(q.x - p.x, q.y - p.y) < 8) this.heal(q, q.maxHp * 0.05); }); }
    if (id === 'lantern') for (let k = 0; k < 20; k++) this.after(1 + k * 2, () => { const b = Math.atan2(p.fy, p.fx) + k * 2.4; if (up()) this.bolt(p, 'mote', Math.cos(b), Math.sin(b), 9.5, 110, 1.3, blow(2, 1), 0, 0.5); });
    if (id === 'cards') { for (let k = 0; k < 52; k++) this.after(1 + (k >> 1), () => { if (!up()) return; const es = this.near(p, p, 8, 5), e = es[k % (es.length || 1)], b = e ? Math.atan2(e.y - p.y, e.x - p.x) + Math.sin(k * 1.9) * 0.35 : k * 2.4; this.bolt(p, 'card', Math.cos(b), Math.sin(b), 17, 32, 0.34, blow(0.5, 0.4), 0, 0.5); }); }
    if (id === 'bell') for (let k = 0; k < 4; k++) this.after(8 + k * 13, () => { if (up()) this.blast(p, p, 2.4 + k * 0.9, 2.3 + k * 0.5, k === 3 ? { ...blow(9, 99), slow: 120 } : { ...blow(1, 3), slow: 120 }, 'toll');  });
    if (id === 'trident') for (let k = 0; k < 3; k++) this.after(6 + k * 12, () => { if (up()) this.blast(p, p, 2.1 + k * 0.8, 2.35, { ...blow(4, 3), root: 36 }, 'cut'); });
    if (id === 'quarterstaff') for (let k = 0; k < 4; k++) this.after(4 + k * 10, () => { if (up()) this.blast(p, p, 2.8 + k * 0.2, 1.75, blow(5 + k, 2), 'moon'); });
    if (id === 'warshield') this.after(12, () => { if (up()) { this.blast(p, ahead(1), 3.5, 6.5, blow(13, 12), 'bash'); p.ward = Math.max(p.ward, Math.round(p.maxHp * 0.25)); p.wardT = WARD_TIME; this.say('ward', p, 1, p.id); } });
    if (id === 'wand') { for (let k = 0; k < 32; k++) this.after(1 + Math.floor(k * 1.8), () => { const b = Math.atan2(p.fy, p.fx) + Math.sin(k * 1.7) * 0.5; if (up()) this.bolt(p, 'spark', Math.cos(b), Math.sin(b), 14, 40, 0.42, blow(1, 0.5), 0, 0.5); }); }
  }
  /** Where something falling from the sky should land: the nearest creature ahead, or the ground there. */
  private spot(p: Player) { const at = { x: p.x + p.fx * 5, y: p.y + p.fy * 5 }, t = this.near(p, at, 4, 1)[0]; return t ? { x: t.x, y: t.y } : at; }
  private bolt(p: Player, kind: BoltKind, dx: number, dy: number, speed: number, life: number, power: number, how: How, pierce = 0, r = 0.5): Bolt { const id = this.nextOrb++, b: Bolt = { id, kind, own: p.id, x: p.x + dx * 0.5, y: p.y + dy * 0.5, vx: dx * speed, vy: dy * speed, life, r, power, pierce, done: new Set(), how }; this.bolts.set(id, b); return b; }
  /** Strikes every creature in a circle at once. now: aimed by eye, so it is judged by what the player saw. */
  private blast(p: Player, at: { x: number; y: number }, r: number, power: number, how: How, look: BlastLook, now = false, skip?: Enemy) {
    r *= statsOf(p.b).area;
    this.say('blast', at, BLASTS.indexOf(look), p.id, { r, ...(how.el === undefined ? {} : { el: how.el }) }); if (!power) return;
    for (const e of [...this.enemies.values()]) { if (e === skip) continue; const q = now ? this.seen(p, e) : e, dx = q.x - at.x, dy = q.y - at.y, d = Math.hypot(dx, dy) || 1; if (d <= r + 0.3 && this.level(e, at) <= 2) this.wound(e, p, power, dx / d, dy / d, how); }
    for (const o of this.orbs.values()) if (o.own < 0 && Math.hypot(o.x - at.x, o.y - at.y) < r) this.pop(o);
  }
  // ---- magic
  private cast(p: Player, origin: { x: number; y: number }) {
    const i = p.spell, s = SKILLS[i];
    if (s.art) { this.classArt(p, origin); return; }
    const twice = echoes(p); p.casts++; p.calm = Math.max(p.calm, 0); this.say('cast', p, i, p.id, { el: s.el }); const st = statsOf(p.b), f = this.feat(p), turned = st.rules.has('weather') && f.el >= 0 && f.el !== s.el; f.spell = i; f.el = s.el; this.verse.set(p.id, (p.b.c === 3 ? 0.08 * p.flow : 0) + (turned ? 0.2 : 0)); if (p.b.c === 3) p.flow = p.flowT = 0; if (st.rules.has('sap')) this.heal(p, p.maxHp * 0.03); if (this.call(p, 'grove')) this.grow(p); if (st.rules.has('lull')) this.sing(p, 1); this.work(p, s.id, p.b.t[i], s.el); if (twice) this.after(16, () => { if (p.act !== 'down') { this.say('cast', p, i, p.id, { el: s.el }); this.work(p, s.id, p.b.t[i], s.el); } });
  }
  /** Class arts use weapon damage and their own cooldowns, not elemental spell echoes. */
  private classArt(p: Player, origin: { x: number; y: number }) {
    const i = p.spell, s = SKILLS[i], w = p.b.w[p.arm], fx = p.fx, fy = p.fy, power = s.spell!.power(p.b.t[i]) * fedOf(p.b, s.id);
    p.calm = 0; this.say('cast', p, i, p.id, { el: s.tint });
    const how: How = { weapon: w, el: -1 };
    const gearEl = weaponElement(p.b.g[HANDS + p.arm]), el = gearEl >= 0 ? gearEl : 4;
    if (s.id === 'shadowstrike' || s.id === 'unstoppablecharge') {
      // stepPlayer already moved the hero along a collidable path, including on predicted clients.
      const dx = p.x - origin.x, dy = p.y - origin.y, length = Math.hypot(dx, dy);
      const charge = s.id === 'unstoppablecharge', radius = charge ? 1.35 : 1.15;
      const done = new Set<string>(), count = Math.max(1, Math.ceil(length / 0.55));
      for (let j = 0; j <= count; j++) {
        const at = { x: origin.x + dx * j / count, y: origin.y + dy * j / count };
        this.say('blast', at, BLASTS.indexOf(charge ? 'shock' : 'cut'), p.id, { r: radius, ...(charge ? {} : { el: 3 }) });
        for (const e of this.near(p, at, radius)) if (!done.has(e.id)) { done.add(e.id); this.wound(e, p, power, fx, fy, { ...how, ...(charge ? { poise: 5, knock: 10, big: true, extra: true } : { el: 3, poise: 2 }) }); }
      }
    } else if (s.id === 'venomshuriken') {
      const a = Math.atan2(fy, fx);
      for (const d of [-0.24, 0, 0.24]) this.bolt(p, 'shuriken', Math.cos(a+d), Math.sin(a+d), 18, 36, power, { ...how, el: POISON, venom: this.venomPower(p), poise: 0.7 }, 0, 0.4);
    } else if (s.id === 'elementaltempest') {
      this.blast(p, p, 2.9, power, { ...how, el, poise: 3, knock: 7, ...(el === 0 ? { root: 60 } : el === 1 ? { burn: this.fire(p) } : el === 2 ? { slow: 150, chill: true } : el === 3 ? { leech: 0.08 } : el === 6 ? { slow: 120 } : el === POISON ? { venom: this.venomPower(p) } : {}) }, 'cut', true);
    } else if (s.id === 'quickdrawburst') {
      const fire = () => { if (this.players.get(p.id) !== p || p.act === 'down' || p.b.w[p.arm] !== w || !p.b.t[i]) return; this.say('blast', p, BLASTS.indexOf('lead'), p.id, { r: 0.65 }); this.bolt(p, 'bullet', fx, fy, 27, 35, power, { ...how, poise: 0.7 }, 0, 0.42); };
      fire(); this.after(5, fire); this.after(10, fire);
    } else if (s.id === 'piercinground') {
      this.say('blast', p, BLASTS.indexOf('lead'), p.id, { r: 0.8 });
      this.bolt(p, 'bullet', fx, fy, 34, 38, power, { ...how, poise: 2 }, 3, 0.52);
    } else if (s.id === 'executionshot') {
      this.say('blast', p, BLASTS.indexOf('contract'), p.id, { r: 0.75 });
      this.bolt(p, 'bullet', fx, fy, 35, 42, power, { ...how, crit: true, fell: true, fin: true, poise: 2.5 }, 0, 0.45);
    } else {
      const st = statsOf(p.b), f = this.feat(p), up = () => this.players.get(p.id) === p && p.act !== 'down' && p.b.t[i] > 0;
      const ahead = { x: p.x + fx * 2.3, y: p.y + fy * 2.3 }, aimed = this.near(p, ahead, 3.1, 1)[0] ?? ahead;
      const magic = (element: number): How => ({ el: element, extra: true });
      const weapon = { ...how, extra: true };
      const pulse = (at: { x: number; y: number }, r: number, amount: number, h: How, look: BlastLook) => this.blast(p, at, r, amount, h, look, true);
      const allies = (r: number) => [...this.players.values()].filter(q => q.act !== 'down' && Math.hypot(q.x - p.x, q.y - p.y) <= r && this.level(q, p) <= 2);
      const protect = (q: Player, share: number) => { q.ward = Math.max(q.ward, Math.round(q.maxHp * share)); q.wardT = WARD_TIME; this.say('ward', q, 1, p.id); };
      const infused = { ...weapon, el, poise: 2, ...(el === 0 ? { root: 60 } : el === 1 ? { burn: this.fire(p) } : el === 2 ? { slow: 150, chill: true } : el === POISON ? { venom: this.venomPower(p) } : {}) };
      switch (s.id) {
        case 'raisedead': {
          const most = st.rules.has('legion') ? 3 : 2;
          const corpses = f.corpses.filter(c => c.until > this.tick && Math.hypot(c.x - p.x, c.y - p.y) <= 8 && this.level(c, p) <= 2).slice(-most);
          for (const c of corpses) this.rise(p, c, c.kind, undefined, power);
          f.corpses = f.corpses.filter(c => c.until > this.tick && !corpses.includes(c));
          break;
        }
        case 'raisewarrior': f.warrior = this.tick + 600; this.rise(p, ahead, UNDEAD_WARRIOR, undefined, power); break;
        case 'armydead': {
          f.ready[FEATS.indexOf('gravecall')] = this.tick + 1200;
          for (let j = 0; j < 3; j++) this.after(1 + j * 6, () => { if (!up()) return; const a = Math.atan2(fy, fx) + (j - 1) * 1.1; this.rise(p, { x: p.x + Math.cos(a) * 1.3, y: p.y + Math.sin(a) * 1.3 }, UNDEAD_WARRIOR, 5, power); }); break;
        }
        case 'helleruption': f.hellfire = this.tick + 420; pulse(aimed, 2.3, power, { ...magic(1), burn: this.fire(p), poise: 3 }, 'hellfire'); break;
        case 'abyssbind': f.chains = this.tick + 480; pulse(p, 2.8, power, { ...magic(3), root: 120, poise: 2 }, 'abysschains'); break;
        case 'hellportal': {
          f.ready[FEATS.indexOf('hellgate')] = this.tick + 1080; const at = { x: aimed.x, y: aimed.y };
          for (const t of [1, 30, 60]) this.after(t, () => { if (up()) pulse(at, 3.5, power, { ...magic(3), poise: 2 }, 'hellgate'); }); break;
        }
        case 'runeblade': this.bolt(p, 'wave', fx, fy, 15, 34, power, infused, 2, 0.65); break;
        case 'arcaneedge': p.lift = Math.max(p.lift, 240); pulse(p, 2.6, power, infused, 'cut'); break;
        case 'spellburst': for (let j = 0; j < 3; j++) this.after(j*12+1, () => { if (up()) pulse(p, 2.8, power, infused, 'spark'); }); break;
        case 'bloodcleave': pulse(p, 2.8, power * (p.hp < p.maxHp / 2 ? 2 : 1), { ...weapon, knock: 5, poise: 3 }, 'cut'); break;
        case 'ragecrash': {
          // The shared player step sets the timed buff; this announces it to all nearby clients.
          this.say('blast', p, BLASTS.indexOf('crimson'), p.id, { r: 1.5 });
          for (let t = 30; t < Math.round(360*power); t += 30) this.after(t, () => { if (up() && p.rageT > 0 && rageWeapon(weaponOf(p))) this.say('blast', p, BLASTS.indexOf('crimson'), p.id, { r: 1 }); });
          break;
        }
        case 'seismicslam': pulse(ahead, 2.4, power, { ...weapon, knock: 13, poise: 6, big: true }, 'slam'); break;
        case 'titansfury': {
          const at = { x: p.x, y: p.y };
          for (let j = 0; j < 3; j++) this.after(1+j*24, () => { if (up()) pulse(at, 3.2, power, { ...weapon, poise: 3, knock: j===2 ? 10 : 0, big: true }, j===2 ? 'slam' : 'shock'); });
          break;
        }
        case 'bloodreap': pulse(p, 2.8, power, { ...weapon, leech: 0.15, poise: 2 }, 'cut'); break;
        case 'huntersmark': {
          const e = this.near(p, ahead, 6, 1)[0]; if (e) { e.mark = Math.max(e.mark, 240); this.say('blast', e, BLASTS.indexOf('contract'), p.id, { r: 1 }); this.wound(e, p, power, fx, fy, weapon); } break;
        }
        case 'beastpounce': {
          const e = this.near(p, ahead, 6, 1)[0], b = this.beasts.get(p.id), pet = this.pet(p);
          if (e && b && pet && b.mood !== 'down' && p.vigor > 0 && Math.hypot(b.x - p.x, b.y - p.y) <= 12) {
            const at = { x: e.x - fx*.8, y: e.y - fy*.8 };
            if (this.world.open(at.x, at.y, .28, this.world.level(e.x,e.y))) { b.x=at.x; b.y=at.y; }
            this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 1 }); this.bite(b, pet, p, e, power);
          } else pulse(aimed, 1.5, power / 2, { ...weapon, poise: 2 }, 'cut'); break;
        }
        case 'rallybeast': {
          const b=this.beasts.get(p.id), pet=this.pet(p); if (b && pet && b.mood !== 'down' && p.vigor > 0) { p.vigor = Math.min(petHp(pet), p.vigor + Math.round(petHp(pet) * power)); this.say('blast', b, -1, p.id, { r: 1.3, el: 0 }); }
          this.heal(p, p.maxHp*power*.5); break;
        }
        case 'thornburst': pulse(aimed, 2.4, power, { ...magic(0), root: 100, poise: 2 }, 'briar'); break;
        case 'wildrenewal': this.say('blast', p, -1, p.id, { r: 4, el: 0 }); for (const q of allies(4)) this.heal(q, q.maxHp*power*st.spell); break;
        case 'forestwrath': { const at={x:aimed.x,y:aimed.y}; for (let j=0;j<3;j++) this.after(1+j*24,()=>{ if(up())pulse(at,3,power,{...magic(0),slow:120,poise:1},'briar'); }); break; }
        case 'holyward': for (const q of allies(4)) protect(q, power*st.spell); break;
        case 'radiantsmite': pulse(ahead, 2.1, power, { ...magic(7), poise: 5, knock: 6 }, 'sun'); break;
        case 'mercywave': for (const q of allies(5)) this.heal(q,q.maxHp*power*st.spell); pulse(p, 3.2, .85, { ...magic(7), knock: 10, poise: 2 }, 'sun'); break;
        case 'focusshot': this.bolt(p, WEAPONS[w].shot!.kind as BoltKind, fx, fy, 30, 39, power, { ...weapon, crit: true, poise: 2 }, 0, .45); break;
        case 'ricochetshot': this.bolt(p, WEAPONS[w].shot!.kind as BoltKind, fx, fy, 26, 37, power, { ...weapon, chain: .65 }, 0, .45); break;
        case 'explosiveround': this.bolt(p, 'shell', fx, fy, 19, 40, power, { ...weapon, burst: 2.3, poise: 3, knock: 5 }, 0, .5); break;
        case 'beastform': f.tusk = this.tick + SHAPE.tusk; this.shift(p, BEAST, SHAPE.time*power); break;
        case 'hunterform': f.chase = this.tick + SHAPE.chase; this.shift(p, HUNTER, SHAPE.time*power); break;
        case 'talonsweep': pulse(p, 2.6, power, { ...weapon, leech: .1, poise: 3 }, 'cut'); break;
        case 'palmstrike': this.bolt(p, 'wave', fx, fy, 13, 32, power, {...weapon, poise: 3, knock: 6}, 2, .7); this.gather1(p,3); break;
        case 'centerbreath': this.heal(p,p.maxHp*power); p.sta=Math.min(100,p.sta+20); this.gather1(p,3); this.say('blast',p,-1,p.id,{r:1.8,el:4}); break;
        case 'chiburst': { const chi=this.energy(p); f.chi=0; pulse(p,2.8,power*(1+.1*chi),{...weapon,poise:4,knock:8},'shock'); break; }
        case 'deploytrap': this.serve(p,'trap',ahead,SERVE.trap.time,SERVE.trap.most).power=power; break;
        case 'deployturret': { const two=st.rules.has('pair'); f.gear=this.tick+SERVE.turret.wait/(two?2:1); this.serve(p,'turret',ahead,SERVE.turret.time,two?2:1).power=power; break; }
        case 'overload': { const machines=this.mine(p,'trap','turret','helper').filter(b=>Math.hypot(b.x-p.x,b.y-p.y)<=8); const at=machines.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]??p; pulse(at,3,power,{...weapon,poise:4},'spark'); break; }
        case 'corrosiveflask': { const dx=aimed.x-p.x, dy=aimed.y-p.y, d=Math.hypot(dx,dy)||1; this.bolt(p,'flask',dx/d,dy/d,12,Math.max(8,Math.ceil(d/12*60)),power,{...magic(POISON),venom:this.venomPower(p),poise:1,burst:2.5},0,.45); break; }
        case 'restorativeelixir': for (const q of allies(5)) { this.heal(q,q.maxHp*power); q.sta=Math.min(100,q.sta+15); } this.say('blast',p,-1,p.id,{r:5,el:6}); break;
        case 'grandtransmutation': {
          this.say('feat',p,FEATS.indexOf('transmutation'),p.id);
          const at={x:aimed.x,y:aimed.y};
          const stages: [number,How,BlastLook][] = [[1,{...magic(POISON),venom:this.venomPower(p)},'miasma'],[30,{...magic(2),slow:150,chill:true},'ice'],[60,{...magic(1),burn:this.fire(p),poise:3},'fire']];
          for (const [t,h,look] of stages) this.after(t,()=>{if(up()) pulse(at,3.1,power,h,look);}); break;
        }
        case 'battleanthem': this.sing(p,0,power); break;
        case 'healingchorus': this.sing(p,1,power); break;
        case 'resonantnote': pulse(p,3.4,power,{...weapon,knock:7,poise:3},'toll'); for (const q of allies(6)) protect(q,.1); break;
      }
    }
  }
  private work(p: Player, id: string, r: number, el: number) {
    const fx = p.fx, fy = p.fy, x = p.x, y = p.y, a = Math.atan2(fy, fx), /* what other nodes add */ k0 = fedOf(p.b, id), verse = this.verse.get(p.id) ?? 0;
    const strength = (key: string) => (rank(p.b,key) || 0) * (fedOf(p.b,key) || 1);
    const protect = (q: Player, amount: number) => { if (q.act === 'down') return; q.ward = Math.max(q.ward, Math.round(amount)); q.wardT = WARD_TIME; this.say('ward',q,1,p.id); };
    const galePoise = 1 + 0.15 * strength('windforce');
    if (id === 'venom') this.bolt(p, 'wave', fx, fy, 13, 40, venomBolt(r) * k0, { el, poise: 1, venom: this.venomPower(p) * k0 }, 0, 0.55);
    if (id === 'miasma') { const at = { x: x + fx * 2.5, y: y + fy * 2.5 }; for (let j = 0; j < 6; j++) this.after(1 + j * 30, () => { if (p.act !== 'down' && this.players.has(p.id) && this.level(at, { x, y }) <= 2) this.blast(p, at, 2.6, miasma(r) * k0, { el, poise: 0.35, venom: this.venomPower(p) * k0 }, 'miasma'); }); }
    if (id === 'gust') this.bolt(p,'wave',fx,fy,14,34,gust(r)*k0,{el,knock:9,poise:2*galePoise},2,0.65);
    if (id === 'cyclone') for (let j=0;j<3;j++) this.after(1+j*12,()=>{ if(p.act!=='down') this.blast(p,p,2.8,cyclone(r)*k0,{el,knock:5,poise:1.3*galePoise},'spark'); });
    if (id === 'spike') { this.blast(p,{x:x+fx*2.5,y:y+fy*2.5},1.8,spike(r)*k0,{el,knock:6,poise:5},'crack',true); if(strength('earthheart')) protect(p,p.maxHp*0.1); }
    if (id === 'bulwark') protect(p,p.maxHp*bulwark(r)*k0*(1+0.12*strength('hardstone'))*(1+verse)*statsOf(p.b).spell);
    if (id === 'surge') this.bolt(p,'wave',fx,fy,11,38,surge(r)*k0,{el,knock:4,poise:2,slow:Math.round(120*(1+0.2*strength('undertide')))},5,1.2);
    if (id === 'rain') for(let j=0;j<BLOOM.pulses;j++) this.after(1+j*BLOOM.every,()=>{ if(!j) this.say('blast',{x,y},-1,p.id,{r:BLOOM.r,el}); for(const q of this.players.values()) if(q.act!=='down'&&Math.hypot(q.x-x,q.y-y)<BLOOM.r+0.3) this.heal(q,q.maxHp*rain(r)*k0*(1+verse)*statsOf(p.b).spell/BLOOM.pulses); });
    if (id === 'beam') this.bolt(p,'wave',fx,fy,20,32,beam(r)*k0*(1+0.1*strength('bright')),{el,knock:3,poise:2},7,0.55);
    if (id === 'sanctuary') for(const q of this.players.values()) if(Math.hypot(q.x-x,q.y-y)<=4) protect(q,q.maxHp*sanctuary(r)*k0*(1+verse)*statsOf(p.b).spell);
    if (el===4 && strength('freewind')) p.sta=Math.min(100,p.sta+20);
    if (el===6 && strength('wellwater')) p.mp=Math.min(p.maxMp,p.mp+6);
    if (el===7 && strength('dawnlight')) for(const q of this.players.values()) if(Math.hypot(q.x-x,q.y-y)<=4) this.heal(q,q.maxHp*0.05,true);
    if (id === 'briar') { const done = new Set<string>(); for (let k = 1; k <= 6; k++) this.after(k * 3, () => { const at = { x: x + fx * k * 0.95, y: y + fy * k * 0.95 }; if (this.level(at, { x, y }) > 2) return; this.say('blast', at, BLASTS.indexOf('briar'), p.id, { r: 0.8, el }); for (const e of [...this.enemies.values()]) if (!done.has(e.id) && this.level(e, at) <= 2 && Math.hypot(e.x - at.x, e.y - at.y) < 1.15) { done.add(e.id); this.wound(e, p, briar(r) * k0, fx, fy, { el, poise: 2, root: HOLD(r) }); } }); }
    if (id === 'bloom') for (let k = 0; k < BLOOM.pulses; k++) this.after(1 + k * BLOOM.every, () => { if (!k) this.say('blast', { x, y }, -1, p.id, { r: BLOOM.r, el }); for (const q of this.players.values()) if (q.act !== 'down' && Math.hypot(q.x - x, q.y - y) < BLOOM.r + 0.3) this.heal(q, q.maxHp * bloom(r) * k0 * (1 + verse) * statsOf(p.b).spell / BLOOM.pulses); });
    if (id === 'cinder') this.bolt(p, 'cinder', fx, fy, 11, 44, cinder(r) * k0, { el, knock: 6, poise: 2, burn: this.fire(p) }, 0, 0.5);
    if (id === 'ring') this.blast(p, p, 2.9, ring(r) * k0, { el, knock: 13, poise: 3, burn: this.fire(p) }, 'flame', true);
    if (id === 'shard') for (const f of [-0.2, 0, 0.2]) this.bolt(p, 'shard', Math.cos(a + f), Math.sin(a + f), 14, 34, shard(r) * k0, { el, knock: 2, poise: 0.6, slow: 150, chill: true }, 0, 0.45);
    if (id === 'ward') { p.ward = Math.round(p.maxHp * ward(r) * k0 * (1 + verse) * statsOf(p.b).spell); p.wardT = WARD_TIME; this.say('ward', p, 1, p.id); }
    if (id === 'wisp') for (let k = 0; k < wisps(r); k++) { const b = a + (k - (wisps(r) - 1) / 2) * 0.9; this.bolt(p, 'wisp', Math.cos(b), Math.sin(b), 8.5, 90, wisp(r) * k0, { el, knock: 2, poise: 1, leech: rank(p.b, 'hunger') ? (0.1 + 0.1 * rank(p.b, 'hunger')) * fedOf(p.b, 'hunger') : 0 }, 0, 0.5); }
    if (id === 'tow') { const t = this.near(p, { x: x + fx * 3.5, y: y + fy * 3.5 }, 3.2, 1)[0], at = t ? { x: t.x, y: t.y } : { x: x + fx * 3.5, y: y + fy * 3.5 }; this.say('blast', at, BLASTS.indexOf('dark'), p.id, { r: 3.6, el });
      for (let k = 1; k <= 30; k++) this.after(k, () => { for (const e of this.enemies.values()) { const dx = at.x - e.x, dy = at.y - e.y, d = Math.hypot(dx, dy); if (d > 3.8 || d < 0.4 || this.level(e, at) > 2 || e.mood === 'lunge' || e.foe0 >= 0) continue; const v = 5 * (specOf(e).heavy ? 0.5 : 1) * DT; this.world.move(e, dx / d * v, dy / d * v, 0.3); e.slow = Math.max(e.slow, 20); } });
      this.after(34, () => this.blast(p, at, 2.2, tow(r) * k0, { el, knock: 0, poise: 3 }, 'dark')); }
  }
  /** Burn damage each half second, before a creature's defence. */
  private fire(p: Player) { const st = statsOf(p.b); return p.atk * 0.28 * st.spell * st.el[1] * (1 + 0.25 * rank(p.b, 'wildfire') * fedOf(p.b, 'wildfire')); }
  /** Poison is one non-stacking condition, independent of fire and bleed. Refreshes keep its tick cadence. */
  private venomPower(p: Player) { const st = statsOf(p.b); return p.atk * VENOM.tick * st.spell * st.el[POISON] * (1 + 0.2 * rank(p.b, 'virulence') * fedOf(p.b, 'virulence')); }
  private envenom(e: Enemy, p: Player, dmg: number, time = VENOM.time) { if (!affinity(POISON, e.nature) || !time) return; if (!e.poison) e.poisonNext = this.tick + VENOM.every; if (!e.poison || dmg >= e.poisonDmg) { e.poisonDmg = dmg; e.poisonBy = p.id; } e.poison = Math.max(e.poison, time); }
  /** Sets a creature alight, unless it is made of nothing else. */
  private ignite(e: Enemy, p: Player, dmg: number) { if (!affinity(1, e.nature)) return; e.burn = BURN; e.burnBy = p.id; e.burnDmg = Math.max(e.burnDmg, dmg); }
  private heal(p: Player, n: number, passed = false) { if (p.act === 'down') return; const st = statsOf(p.b); if (!passed) { n *= st.heal; if (st.rules.has('shared')) for (const q of this.players.values()) if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 6) this.heal(q, n, true); } if (p.hp >= p.maxHp) return; const was = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round(n))); this.say('heal', p, p.hp - was, p.id); }
  private freeze(e: Enemy, by: number) { if (this.tick < e.thaw) return; this.forget(e.id); daze(e, 75); e.ice = 75; e.chill = 0; e.thaw = this.tick + 360; this.say('freeze', e, 0, by); }

  /** power is a multiple of the player's attack. */
  private wound(e: Enemy, p: Player, power: number, dx: number, dy: number, how: How) {
    if (!this.enemies.has(e.id)) return; const w = how.weapon ?? -1, wp = w < 0 ? null : WEAPONS[w], id = wp?.id ?? '', el = how.el ?? (wp?.way === 'magic' ? this.element(p, w) : -1), st = statsOf(p.b), rule = (r: Rule) => st.rules.has(r), dazed = e.mood === 'stun', heavy = specOf(e).heavy, knock = how.knock ?? 0, life = e.hp / e.maxHp, gap = Math.hypot(e.x - p.x, e.y - p.y), flows = p.b.c;
    // Magic works through the elements alone. A strike or a shot meets the hide, and an element it carries can only help it.
    const full = !wp || (wp.way === 'magic' && el >= 0) ? affinity(el, e.nature) : Math.max(e.nature.hide ? HIDE : 1, el < 0 ? 0 : affinity(el, e.nature)), open = !isBoss(e) || inDen(p.x, p.y), bond = !open ? 0 : (e.foe0 >= 0 && full > 1 ? 1 + (full - 1) * 0.4 : full) * shellOf(e);
    if (!bond) { if (e.hit < 4) this.say('hit', e, 0, p.id, { el, weak: -2 }); e.hit = 4; p.calm = 0; if (e.mood === 'idle') { notice(this, e, p.id); rouse(this, e, p.id); } return; }
    // A link in the tree: a finishing blow with another weapon has prepared this one.
    const tie = wp && !how.extra && p.relay >= 0 ? st.links.find(l => l.from === p.relay && l.to === fightOf(w)) : undefined; if (tie) { p.relay = -1; p.relayT = 0; }
    let k = power * p.atk * bond * (1 + (how.more ?? 0)) * (tie?.gift === 'hard' ? 1.5 : 1) * (el < 0 ? 1 : wp ? 1 + (st.el[el] - 1) / 2 : st.el[el]) * (dazed ? 1.5 * (rule('open') ? 1.2 : 1) : 1); if (e.root) k *= 1 + 0.1 * rank(p.b, 'growth') * fedOf(p.b, 'growth'); if (e.slow || e.ice) k *= 1 + 0.08 * rank(p.b, 'brittle') * fedOf(p.b, 'brittle');
    const f = this.feat(p), contracted = rule('contract') && f.contractTarget === e.id && this.tick < f.contractUntil; if (this.lasts(p, 'grove') && Math.hypot(e.x - f.grove.x, e.y - f.grove.y) < FEAT.grove.r + 0.3) k *= 1 + FEAT.grove.more; if (rule('company') && this.mine(p, 'shade').length) k *= 1.12; if (this.heard(p, 0).length) k *= 1 + SONG.more;
    if (w < 0) k *= st.spell * (1 + (this.verse.get(p.id) ?? 0)) * (knows(p, 'staff', 20) ? 1.15 : 1);
    else {
      let more = st.dmg[w] + (p.heat ? HEAT.dmg : 0) + (p.lift ? 0.15 : 0); if (p.fresh) { more += 0.4; p.fresh = 0; } if (p.primed && WEAPONS[w].way === 'shot' && !how.extra) { k *= 2; p.primed = 0; } if (rule('kindled') && e.burn) more += 0.15; if (p.after) more += st.after[w]; if (e.mark && id !== 'lantern') more += 0.12;
      if (flows === 0 || flows === 2) more += 0.08 * p.flow; if (flows === 4) more += 0.04 * p.flow + ((knock < 0 ? -1 : 1) * (dx * e.dx + dy * e.dy) > 0.35 ? 0.2 : 0);
      if (rule('red') && p.hp < p.maxHp / 2) more += 0.25; if (rule('prey') && e.prey && e.prey[0] === p.id && this.tick - e.prey[1] < 180) more += 0.15;
      if (rule('opening') && life === 1) more += 0.5; if (rule('finish') && life < 0.3) more += 0.25; if (rule('shine') && p.ward > 0) more += 0.2; if (this.lasts(p, 'undying')) more += FEAT.fury; if (rule('longeye') && gap > 5) more += 0.2; if (p.shape === HUNTER) more += SHAPE.bite; if (rule('flowing')) more += 0.02 * this.energy(p);
      if (rule('sighted') && !how.extra) { if (f.aim !== e.id) f.row = 0; more += 0.04 * Math.min(6, f.row); if (f.aim !== e.id || this.tick - f.rowT > 4) { f.row++; f.rowT = this.tick; } f.aim = e.id; }
      if (rule('frenzy')) { if (this.tick - f.beat > 180) f.heat = 0; more += 0.03 * f.heat; if (this.tick - f.beat > 4) { f.heat = Math.min(8, f.heat + 1); f.beat = this.tick; } }
      if (rule('hex') && (e.burn || e.cut || e.slow || e.root || e.ice || e.poison)) more += 0.18;
      if (rule('venomedge') && e.poison) more += 0.15;
      if (wp!.way === 'shot' && !how.extra) { if (rule('pointblank') && gap <= 4) more += 0.25; if (contracted) { more += 0.2; if (rule('execution') && life < 0.3) more += 0.3; } }
      if (id === 'greatsword' && p.b.m[w] >= 20 && life > 0.7) more += 0.25; if (id === 'revolver' && rule('lastword') && life < 0.35) more += 0.3; if (id === 'crossbow' && rule('heavydraw') && dazed) more += 0.2;
      k *= more * (rule('avalanche') ? how.big ? 1.4 : 0.85 : 1) * (how.far && gap > 5 ? how.far : 1) * (how.fell && life < 0.5 ? 2 : 1);
    }
    if (!how.extra) f.smokeUntil = 0; const shade = w >= 0 && !how.extra && this.lasts(p, 'unseen'); if (shade) { k *= 2; f.until[FEATS.indexOf('unseen')] = 0; }
    const answer = id === 'sword' && p.answer > 0; if (answer) p.answer = 0; const picked = f.mark === e.id && this.lasts(p, 'quarry'), crit = !(w >= 0 && rule('sure')) && (how.crit || picked || shade || answer || tie?.gift === 'sure' || (w >= 0 && e.ice > 0 && rule('snap')) || this.random() < (w >= 0 ? st.crit[w] + (flows === 4 && rule('deep') && p.flow >= COMBOS[4].flow[0] ? 0.12 : 0) : 0.05)); if (!crit && rule('gambler')) k *= 0.75;
    const raging = wp !== null && rageWeapon(wp) && p.rageT > 0 && rank(p.b,'ragecrash') > 0; if (raging) k *= 1.25;
    const n = damage(k * (crit ? w >= 0 ? st.critMul[w] : 1.5 : 1), e.def, this.random());
    p.calm = 0; this.struckBy.set(p.id, [e.id, this.tick]); e.hit = 8; e.last = this.tick; e.poise -= (how.poise ?? 1) * st.poise * (p.shape === BEAST ? 1.5 : 1) * (id === 'crossbow' && rule('heavydraw') ? 1.4 : 1); const drained = Math.min(e.hp, n); e.hp -= n; this.say('hit', e, n, p.id, { ...(crit || dazed ? { crit: true } : {}), ...(el >= 0 ? { el } : {}), ...(bond > 1 ? { weak: 1 } : bond < 1 ? { weak: -1 } : {}) });
    if (w >= 0) { p.mp = Math.min(p.maxMp, p.mp + MANA_PER_HIT + (id === 'wand' && rule('overflow') ? 2 : 0)); if (!this.practice) this.master(p, w, MASTERY.hit); if (crit && rule('hungry')) this.hasten(p, 24); if (crit && id === 'cards' && rule('marked')) p.mp = Math.min(p.maxMp, p.mp + 3); if (e.root && rule('green')) this.heal(p, p.maxHp * 0.01); 
      if (!how.extra) {
        if (wp!.way === 'shot' && (how.fin || how.big) && e.hp > 0) {
          if (rule('contract') && this.tick >= f.contractReady) { f.contractTarget = e.id; f.contractUntil = this.tick + 360; f.contractReady = this.tick + 600; for (let t = 1; t < 360; t += 30) this.after(t, () => { if (f.contractTarget === e.id && this.tick < f.contractUntil && this.enemies.has(e.id) && this.players.has(p.id) && statsOf(p.b).rules.has('contract')) this.say('blast', e, BLASTS.indexOf('contract'), p.id, { r: 1.15 }); }); }
          if (this.call(p, 'finalcontract')) this.after(18, () => { if (this.players.get(p.id) !== p || p.act === 'down' || !this.enemies.has(e.id) || !statsOf(p.b).rules.has('finalcontract')) return; this.say('blast', e, BLASTS.indexOf('contract'), p.id, { r: 1.2 }); this.wound(e, p, 2.2, dx, dy, { weapon: w, poise: 2, extra: true }); });
        }
        if (rule('quill')) this.hasten(p, 6); if (rule('reckless') && p.hp < p.maxHp / 2 && this.tick - f.drink > 4) { f.drink = this.tick; this.heal(p, p.maxHp * 0.02); } if (how.fin) { this.pounce(p, e); if (e.hp > 0 && this.call(p, 'quarry')) { f.mark = e.id; for (let t = 1; t < FEAT.last[7]; t += 30) this.after(t, () => { if (f.mark === e.id && this.enemies.has(e.id)) this.say('feat', e, FEATS.indexOf('quarry'), p.id, { r: 1 }); }); } }
        if ((rule('inner') || rule('supple') || rule('flowing')) && this.tick - f.chiT > 4) this.gather1(p, 1); if (p.shape && rule('feral') && this.tick - f.drink > 4) { f.drink = this.tick; this.heal(p, p.maxHp * 0.01); }
        if (this.lasts(p, 'hundred')) this.after(5, () => { if (!this.enemies.has(e.id)) return; this.say('blast', e, BLASTS.indexOf('fist'), p.id, { r: 0.5 }); this.wound(e, p, power * FEAT.echo, dx, dy, { weapon: w, knock: 1, poise: 0.5, extra: true, ...(how.el === undefined ? {} : { el: how.el }) }); });
        if (wp!.way === 'shot' && (rule('ricochet') || rule('powder'))) { f.shots++; if (rule('powder') && f.shots % 6 === 0) this.after(1, () => this.blast(p, e, 1.8, 0.8, { weapon: w, knock: 5, poise: 2, extra: true }, 'fire')); const o = rule('ricochet') && f.shots % 3 === 0 && this.near(p, e, 5, 3).find(q => q !== e); if (o) { const ox = o.x - e.x, oy = o.y - e.y, l = Math.hypot(ox, oy) || 1, b = this.bolt(p, 'bullet', ox / l, oy / l, 16, 30, power * 0.6, { weapon: w, knock: 2, poise: 1, extra: true }); b.x = e.x; b.y = e.y; b.done.add(e.id); this.say('blast', e, BLASTS.indexOf('spark'), p.id, { r: 0.6 }); } }
        if (flows === 1 || flows === 3 || (flows === 4 && this.tick - (this.beat.get(p.id) ?? -99) > 4)) { stir(p); this.beat.set(p.id, this.tick); } if (how.fin && st.links.some(l => l.from === fightOf(w))) { p.relay = fightOf(w); p.relayT = RELAY; }
        if (id === 'cards' && p.b.m[w] >= 20 && ++e.cards % 3 === 0) this.after(1, () => this.blast(p, e, 1.3, 0.4, { weapon: w, el, knock: 3, poise: 1, extra: true }, 'card'));
      } } if (how.leech) this.heal(p, n * how.leech); if (raging && drained > 0) this.heal(p, drained * 0.12);
    if (how.burn) this.ignite(e, p, how.burn * bond); if (how.venom) this.envenom(e, p, how.venom); if (how.slow) e.slow = Math.max(e.slow, how.slow); if (how.root) e.root = Math.max(e.root, Math.round(how.root * (heavy ? 0.6 : 1)));
    if (id === 'axe' && p.b.m[w] >= 20) { e.cut = BLEED.time; e.cutBy = p.id; e.cutDmg = Math.max(e.cutDmg, p.atk * st.dmg[w] * BLEED.mul); }
    if (e.hp <= 0) { this.defeat(e, p, w); return; } if (e.foe0 >= 0) this.weaken(e);
    if (e.mood === 'idle') { notice(this, e, p.id); rouse(this, e, p.id); } e.foe = p.id; e.home = false;
    if (how.chill && ++e.chill >= 3 && !dazed) this.freeze(e, p.id);
    // A committed attack keeps its promise: only breaking its poise, or a big hit on something light, stops it.
    if (!dazed && e.mood !== 'stun' && e.poise <= 0) { this.forget(e.id); daze(e); this.say('daze', e, 0, p.id); } else if (e.mood !== 'stun' && (knock > 5 ? !heavy || !committed(e) : this.tick >= e.steady && !committed(e)) && e.mood !== 'lunge' && e.foe0 < 0) { if (this.tick >= e.steady) e.steady = this.tick + STEADY; setMood(e, 'flinch', FLINCH); }
    if (!dazed) e.cd = Math.min(e.cd, 14);                                                    // being hit makes it answer, so mashing is risky
    if (!committed(e) && knock && !e.root) { const v = knock * (e.foe0 >= 0 ? 0.12 : heavy ? 0.45 : 1); e.kx = dx * v; e.ky = dy * v; }
  }
  private master(p: Player, w: number, n: number) { const was = p.b.m[w], k = statsOf(p.b).mastery * practice(p.b, w), b = addMastery(p.b, w, Math.floor(n * k + this.random() * (k > 1 ? 1 : 0))); if (b === p.b) return; become(p, b); if (b.m[w] > was) this.say('mastery', p, w * 100 + b.m[w], p.id); }
  private learnFrom(p: Player, xp: number) { const was = p.b.lv, b = addXp(p.b, xp); if (b === p.b) return; become(p, b); if (b.lv > was) { p.hp = p.maxHp; p.mp = p.maxMp; this.say('level', p, b.lv, p.id); } }
  private defeat(e: Enemy, by: Player, w: number) {
    this.forget(e.id); this.enemies.delete(e.id); this.dead.set(e.id, this.tick + (e.kin ? 600 : e.foe0 >= 0 ? 20 : 60) * HZ); this.say(e.kin ? 'kneel' : 'kill', e, KINDS.indexOf(e.kind), by.id);
    if (e.kin) this.kneeling.set(e.id, { id: e.id, kind: e.kind, nature: e.nature, lv: e.lv, x: e.x, y: e.y, dx: e.dx, dy: e.dy, t: 0, off: false });
    if (e.burn && rank(by.b, 'wildfire')) for (const o of this.near(by, e, 3, 2)) { this.ignite(o, by, e.burnDmg); this.say('blast', o, BLASTS.indexOf('fire'), by.id, { r: 0.8, el: 1 }); }
    const poisoner = this.players.get(e.poisonBy); if (e.poison && poisoner && rank(poisoner.b, 'contagion')) for (const o of this.near(poisoner, e, 3, 2)) { this.envenom(o, poisoner, e.poisonDmg, e.poison); this.say('blast', o, BLASTS.indexOf('miasma'), poisoner.id, { r: 0.8, el: POISON }); }
    if (w === weaponAt('scythe')) { if (by.b.m[w] >= 20) this.heal(by, by.maxHp * 0.04); if (statsOf(by.b).rules.has('glean')) by.mp = Math.min(by.maxMp, by.mp + 12); }
    const tree = statsOf(by.b).rules; if (tree.has('gorge')) this.heal(by, by.maxHp * 0.05); if (tree.has('ledger')) { this.hasten(by, 120); by.sta = Math.min(100, by.sta + 20); } if (tree.has('feast')) { const q = this.pet(by); this.heal(by, by.maxHp * 0.03); if (q && !by.fall) by.vigor = Math.min(petHp(q), by.vigor + Math.ceil(petHp(q) * 0.15)); } if (this.call(by, 'unseen')) this.vanish(by);
    const f = this.feat(by); if (w >= 0 && WEAPONS[w].way === 'shot' && tree.has('cleanexit')) { by.sta = Math.min(100, by.sta + 25); f.contractReady = this.tick; } if (f.contractTarget === e.id) { f.contractTarget = ''; f.contractUntil = 0; } if (f.mark === e.id) { f.mark = ''; f.ready[7] = f.until[7] = this.tick; } if (!e.kin && tree.has('risen')) {
      if (this.manual(by, 'raisedead')) f.corpses = [...f.corpses.filter(c => c.until > this.tick), { x: e.x, y: e.y, kind: KINDS.indexOf(e.kind), until: this.tick + 1200 }].slice(-12);
      else this.rise(by, e, KINDS.indexOf(e.kind));
    } if (!e.kin && tree.has('soulreap')) { this.heal(by, by.maxHp * 0.04); by.mp = Math.min(by.maxMp, by.mp + 8); this.say('blast', e, BLASTS.indexOf('spirit'), by.id, { r: 0.9, el: 3 }); } if (tree.has('round')) { by.loads = Math.min(COUNTER.loads, by.loads + 1); by.primed = COUNTER.primed; } if (tree.has('chase') && this.tick >= f.chase && !by.shape && by.act !== 'down') { f.chase = this.tick + SHAPE.chase; this.shift(by, HUNTER, SHAPE.time); }
    this.works.fallen(e); if (this.practice) return; if (e.foe0 >= 0) this.fell(e);
    for (const q of this.players.values()) if (Math.hypot(q.x - e.x, q.y - e.y) < SHARE) {     // nearby friends learn from it too
      if (q !== by || w >= 0) this.master(q, q === by ? w : q.b.w[q.arm], MASTERY.kill); this.learnFrom(q, xpFrom(e.lv, q.b.lv)); this.spoils(q, e); this.teach(q, e.lv); this.slain(q, e);
      for (const el of echoesFor(e.kind)) { const b = addEcho(q.b, el); if (b !== q.b) { become(q, b); this.say(awake(b, el) ? 'awake' : 'echo', q, b.e[el], q.id, { el }); } }
    }
  }
  // ---- kindred and companions
  /** The companion at someone's side. */
  pet(p: Player): Pet | null { return p.side ? p.pets.find(q => q.i === p.side) ?? null : null; }
  /** Uses a charm on a kneeling kindred within reach. True when there was one, whatever came of it. */
  private tame(p: Player): boolean {
    let k: Kneel | null = null, bd = TAME_RANGE; for (const q of this.kneeling.values()) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (!q.off && d < bd) { bd = d; k = q; } } if (!k) return false;
    const charm = charmUsed(p.mats.slice(CHARM0), k.lv); if (charm < 0 || p.pets.length >= KEEP) return true; const m = [...p.mats]; m[CHARM0 + charm]--; p.mats = m;
    if (this.random() >= tameChance(charm, k.lv, isRare(k.nature)) + statsOf(p.b).tame) { k.off = true; k.t = 0; this.say('shy', k, 0, p.id); return true; }
    this.kneeling.delete(k.id); const q = newPet(k, 1 + Math.max(0, ...p.pets.map(q => q.i)), Math.floor(this.random() * COATS.length), p.b.lv, () => this.random()); p.pets = [...p.pets, q]; this.say('tamed', k, p.side ? 0 : 1, p.id); this.did(p, 'pet');
    if (!p.side) { p.side = q.i; p.vigor = petHp(q); p.fall = 0; const b = newBeast(p, q.i); Object.assign(b, { x: k.x, y: k.y, dx: k.dx, dy: k.dy }); this.beasts.set(p.id, b); } return true;
  }
  private kneelers() {
    for (const k of this.kneeling.values()) {
      if (++k.t > (k.off ? FLEE : KNEEL)) { if (k.off) this.kneeling.delete(k.id); else { k.off = true; k.t = 0; } continue; } if (!k.off) continue;
      let x = k.dx, y = k.dy, bd = 99; for (const p of this.players.values()) { const d = Math.hypot(k.x - p.x, k.y - p.y); if (d < bd && d > 0.01) { bd = d; x = (k.x - p.x) / d; y = (k.y - p.y) / d; } } k.dx = x; k.dy = y; this.world.move(k, x * 7 * DT, y * 7 * DT, 0.3);
    }
  }
  /** Null when this is not about companions. */
  private kennel(p: Player, c: Change): boolean | null {
    if (c.c !== 'charm' && c.c !== 'side' && c.c !== 'free' && c.c !== 'name') return null; const town = this.practice > 0 || inTown(p.x, p.y);
    if (c.c === 'charm') { const f = Number.isInteger(c.tier) ? CHARMS[c.tier] : undefined; if (!town || !f || !affords(p.mats, f.cost)) return false; p.mats = pay(p.mats, f.cost).map((n, i) => i === CHARM0 + c.tier ? Math.min(MOST, n + 1) : n); return true; }
    const q = p.pets.find(q => q.i === c.id); if (!q && (c.c !== 'side' || c.id !== 0)) return false;
    if (c.c === 'name') { p.pets = p.pets.map(o => o === q ? { ...o, n: petName(c.name, o.n) } : o); return true; }
    if (!town || p.fall || this.fighting(p)) return false;
    if (c.c === 'free') { p.pets = p.pets.filter(o => o !== q); if (p.side === q!.i) p.side = p.vigor = 0; return true; }
    if (p.side === c.id || (!c.id && p.pets.length > STABLE)) return false; p.side = c.id; p.vigor = q ? petHp(q) : 0; return true;
  }
  // ---- villagers
  /** Who each player is talking to, and where they stood when it began. The villager may have to walk on for others, so that spot is what counts. */ private chats = new Map<number, { who: number; x: number; y: number }>();
  /** Null when this is not about villagers. */
  private speak(p: Player, c: Change): boolean | null {
    if (c.c === 'talk') { if (!Number.isInteger(c.who) || !FOLK[c.who] || p.act !== 'idle') return false; const q = folkAt(c.who, this.clock); if (Math.hypot(q.x - p.x, q.y - p.y) > TALK + 0.8) return false; this.chats.set(p.id, { who: c.who, x: p.x, y: p.y }); if (!(p.story.met & 1 << c.who)) p.story = { ...p.story, met: p.story.met | 1 << c.who }; return true; }
    if (c.c !== 'buy') return null; const day = dayAt(this.clock), at = this.chats.get(p.id); if (!at || at.who !== c.who || c.day !== day || Math.hypot(at.x - p.x, at.y - p.y) > 2) return false;
    const w = waresOf(c.who, day, p.b.lv)[c.n]; if (!w || soldOut(p.story, day, w.key) || !affords(p.mats, w.cost)) return false;
    if ('item' in w) { if (!this.give(p, w.item)) return false; p.mats = pay(p.mats, w.cost); } else { if (p.mats[w.at] + w.n > MOST) return false; p.mats = pay(p.mats, w.cost).map((n, i) => i === w.at ? n + w.n : n); }
    if (w.key) p.story = bought(p.story, day, w.key); return true;
  }
  // ---- quests
  /** Null when this is not about quests. */
  private errand(p: Player, c: Change): boolean | null {
    if (c.c === 'follow') { if (!liveOf(p.story, c.id)) return false; p.story = { ...p.story, track: c.id }; return true; }
    if (c.c === 'job') { if (this.practice || !Number.isInteger(c.id) || c.id < JOBS) return false; if (c.drop) { if (!liveOf(p.story, c.id)) return false; p.story = dropped(p.story, c.id); return true; } if (!canTake(p.story, c.id, boardNear(p.x, p.y), dayAt(this.clock))) return false; p.story = begin(p.story, c.id); this.say('begun', p, c.id, p.id); return true; }
    if (c.c !== 'quest') return null; if (this.practice || !Number.isInteger(c.id) || !QUESTS[c.id] && !liveOf(p.story, c.id)) return false; const q = questOf(c.id), at = this.chats.get(p.id), near = (who: number) => at !== undefined && at.who === who && Math.hypot(at.x - p.x, at.y - p.y) <= 2;
    if (c.step === -1) { if (!offered(p.story, c.id, p.b.lv) || !near(q.by!)) return false; p.story = begin(p.story, c.id); this.say('begun', p, c.id, p.id); this.taught(p, q.art); this.already(p); return true; }
    const l = liveOf(p.story, c.id); if (!l || l[1] !== c.step) return false; const t = stepOf(l), picks = 'picks' in t ? t.picks ?? 0 : 0; if (picks && !(Number.isInteger(c.pick) && c.pick! >= 0 && c.pick! < picks)) return false;
    if (t.k === 'talk' || t.k === 'bring' ? !near(t.who) : t.k !== 'look' || echoNear({ ...p.story, on: [l] }, p.x, p.y, hourAt(this.clock)) < 0) return false;
    if (t.k === 'bring') { if (p.mats[t.at] < t.n) return false; p.mats = p.mats.map((n, i) => i === t.at ? n - t.n : n); } this.advance(p, c.id, picks ? c.pick! : -1); return true;
  }
  /** Whoever asks us to use a move shows us how. It is ours from then on, and in use at once, because that is what they want to see. */
  private taught(p: Player, k?: number) { if (k === undefined) return; become(p, { ...schooled(p.b, p.story), k }); p.after = p.mirror = 0; this.say('lesson', p, k, p.id); }
  /** One step further. The last one brings the reward. */
  private advance(p: Player, id: number, pick = -1) {
    const was = p.story, now = onward(was, id, pick); p.story = now; const more = lessons(now); if (more !== p.b.p) { become(p, schooled(p.b, now)); this.say('point', p, 1, p.id); }
    if (liveOf(now, id)) this.say('step', p, id, p.id); else { this.say('quest', p, id, p.id); this.reward(p, questOf(id).gain, worthOf(questOf(id), p.b.lv)); for (const [n] of now.on) if (!liveOf(was, n)) this.say('begun', p, n, p.id); }
    this.already(p);
  }
  private reward(p: Player, g: Gain, lv: number) { this.learnFrom(p, Math.round(g.min * PER_MINUTE * killXp(lv))); if (g.stuff) this.stuff(p, g.stuff.map(([at, n]) => [at, n])); if (g.find !== undefined) { const it = find(p.b.w, p.b.lv, () => this.random(), statsOf(p.b).luck, g.find); if (this.give(p, it)) this.say('loot', p, it.r * 100 + it.b, p.id); else this.leave(p, it, p.x, p.y + 0.6); } }
  /** Counts something towards every quest that waits for it. */
  private count1(p: Player, fits: (t: Step, id: number) => boolean, n = 1) { if (this.practice) return; for (const l of p.story.on) { const t = stepOf(l); if (!fits(t, l[0])) continue; p.story = counted(p.story, l[0], n); if (liveOf(p.story, l[0])![2] >= needOf(t)) this.advance(p, l[0]); } }
  private did(p: Player, what: Deed) { /* A lesson wants the move it is about. */ this.count1(p, (t, id) => t.k === 'do' && t.what === what && (what !== 'move' || questOf(id).art === p.b.k)); }
  /** Some things may have been done long ago. */
  private already(p: Player) { this.count1(p, t => t.k === 'do' && ((t.what === 'saddle' && p.mats[SADDLE] > 0) || (t.what === 'steed' && p.steeds.length > 0) || (t.what === 'pet' && p.pets.length > 0))); }
  /** A creature fell near this player. Being there is enough, whoever struck last. Someone further along helps, and gets a little for it. */
  private slain(p: Player, e: Enemy) {
    const hour = hourAt(this.clock), fits = (t: Step) => t.k === 'foe' ? t.foe === e.foe0 : t.k === 'beat' && (!t.kind || t.kind === e.kind) && (!t.night || isNight(hour)) && (!t.rare || Boolean(e.nature.pure || e.nature.hide));
    if (e.foe0 >= 0 && !p.story.on.some(l => fits(stepOf(l))) && [...this.players.values()].some(q => q !== p && q.story.on.some(l => fits(stepOf(l))) && Math.hypot(q.x - e.x, q.y - e.y) < SHARE)) { this.say('aided', p, e.foe0, p.id); this.stuff(p, [[0, 10], [1, 2]]); this.learnFrom(p, killXp(Math.min(p.b.lv, e.lv)) * 5); }
    this.later.push({ at: this.tick, f: () => this.count1(p, fits) });
  }
  /** Places reached, and elders that wait for someone. Looked at six times a second. */
  private quests(p: Player) {
    if (this.practice || !p.story.on.length) return; this.count1(p, t => t.k === 'go' && Math.hypot(LANDMARKS[t.at].x - p.x, LANDMARKS[t.at].y - p.y) < LANDMARKS[t.at].r + 2);
    for (const l of p.story.on) { const t = stepOf(l); if (t.k !== 'foe') continue; const f = FOES[t.foe], id = elderId(t.foe); if (f.boss || this.enemies.has(id) || this.dead.has(id) || Math.hypot(f.x - p.x, f.y - p.y) > 15) continue; const party = [...this.players.values()].filter(q => Math.hypot(q.x - f.x, q.y - f.y) < 30).length; this.enemies.set(id, newElder(t.foe, party)); this.say('rises', f, t.foe); }
  }
  /** Ground an elder keeps for itself while someone is looking for it. */
  private held(x: number, y: number) { for (const p of this.players.values()) for (const l of p.story.on) { const t = stepOf(l); if (t.k === 'foe' && Math.hypot(FOES[t.foe].x - x, FOES[t.foe].y - y) < 13) return true; } return false; }
  /** At two thirds and one third of its health an elder calls others. */
  private weaken(e: Enemy) {
    if (e.called > 1 || e.hp > e.maxHp * (e.called ? 1 / 3 : 2 / 3)) return; const f = FOES[e.foe0], party = [...this.players.values()].filter(q => Math.hypot(q.x - e.x, q.y - e.y) < 30).length; e.called++; this.say('calls', e, e.foe0); if (f.boss) this.works.worsen(e); if (f.shifts) { e.kind = KINDS[(KINDS.indexOf(e.kind) + 1) % KINDS.length]; e.nature = natural(e.kind); e.stamp = false; }
    for (let k = 0; k < Math.min(4, 1 + party); k++) { const id = elderId(e.foe0, 1 + (e.called - 1) * 4 + k), a = k * 2.4 + e.called, x = e.x + Math.cos(a) * 3.4, y = e.y + Math.sin(a) * 3.4; if (this.enemies.has(id) || !this.world.open(x, y, 0.4, this.world.level(e.x, e.y))) continue; const h = newEnemy(id, kindOf(this.world, id), x, y, Math.max(1, e.lv - 1)); h.hp = h.maxHp; this.enemies.set(id, h); notice(this, h, e.foe); }
  }
  /** When an elder falls, those it called run off. */
  private fell(e: Enemy) { const mine = packOf(e.id) + ','; for (const h of [...this.enemies.values()]) if (h.id.startsWith(mine) && Number(h.id.slice(mine.length)) > 50 + e.foe0 * 10) { this.forget(h.id); this.enemies.delete(h.id); this.say('shy', h); } this.say('elder', e, e.foe0); }
  // ---- animals to ride
  /** A boar at a gallop throws ordinary creatures aside. It does no harm, and big ones stand firm. */
  private shove(p: Player) {
    for (const e of this.near(p, p, 1.25)) { if (specOf(e).heavy || e.mood === 'stun' || e.mood === 'flinch' || this.tick < e.steady) continue; const x = e.x - p.x, y = e.y - p.y, side = Math.sign(x * -p.fy + y * p.fx) || 1; e.kx = (-p.fy * side + p.fx * 0.6) * 11; e.ky = (p.fx * side + p.fy * 0.6) * 11; this.forget(e.id); setMood(e, 'flinch', 40); e.foe = p.id; e.steady = this.tick + STEADY; this.say('shove', e, 0, p.id); }
  }
  /** Uses a charm on a wild animal within reach. True when there was one, whatever came of it. */
  private charm(p: Player): boolean {
    let b: Wild | null = null, bd = TAME_RANGE; for (const q of this.wilds.values()) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (q.mood !== 'flee' && d < bd) { bd = d; b = q; } } if (!b) return false;
    const n = charmOn(b.m, p.mats); if (n < 0 || p.steeds.length >= HERD) return true; const m = [...p.mats]; m[CHARM0 + n]--; p.mats = m; this.away.set(b.id, this.tick + 600 * HZ);
    if (this.random() >= luckOf(b.m, n) + statsOf(p.b).tame) { b.off = true; bolt(b, p, () => this.random()); this.say('shy', b, 0, p.id); return true; }
    this.wilds.delete(b.id); const q = newSteed(b.m, b.c, 1 + Math.max(0, ...p.steeds.map(q => q.i)), () => this.random()); p.steeds = [...p.steeds, q]; if (!p.mount) p.mount = q.i; this.say('steed', b, b.m, p.id); this.did(p, 'steed'); return true;
  }
  /** Null when this is not about animals to ride. */
  private stall(p: Player, c: Change): boolean | null {
    if (c.c === 'saddle') { if (!(this.practice > 0 || inTown(p.x, p.y)) || p.mats[SADDLE] || !affords(p.mats, SADDLE_COST)) return false; p.mats = pay(p.mats, SADDLE_COST).map((n, i) => i === SADDLE ? 1 : n); this.did(p, 'saddle'); return true; }
    if (c.c !== 'mount' && c.c !== 'loose' && c.c !== 'call') return null; const q = p.steeds.find(q => q.i === c.id); if (!q) return false;
    if (c.c === 'call') { p.steeds = p.steeds.map(o => o === q ? { ...o, n: petName(c.name, o.n) } : o); return true; }
    if (p.dry || this.fighting(p) || (c.c === 'mount' && p.mount === q.i)) return false; if (p.mount === q.i || c.c === 'mount') { p.ride = 0; if (p.act === 'mount') { p.act = 'idle'; p.t = 0; } }
    if (c.c === 'mount') p.mount = q.i; else { p.steeds = p.steeds.filter(o => o !== q); if (p.mount === q.i) p.mount = p.steeds[0]?.i ?? 0; } return true;
  }
  private graze() {
    const ps = [...this.players.values()], dice = () => this.random(); for (const b of [...this.wilds.values()]) { if (stepWild(this.world, b, ps, dice)) this.say('startle', b, b.m); if (b.off && b.t >= b.hold) this.wilds.delete(b.id); }
    if (this.tick % 30 !== 2) return; for (const [k, t] of this.away) if (t <= this.tick) this.away.delete(k); const far = (q: { x: number; y: number }, d: number) => !ps.some(p => Math.hypot(p.x - q.x, p.y - q.y) < d);
    for (const b of this.wilds.values()) if (far(b, 46)) this.wilds.delete(b.id);
    for (const p of ps) { const ci = Math.floor(p.x / GRID), cj = Math.floor(p.y / GRID); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const key = i + ',' + j; let herd = this.herds.get(key); if (!herd) { this.herds.set(key, herd = herdAt(this.world, this.era, i, j)); if (this.herds.size > 400) this.herds.delete(this.herds.keys().next().value!); }
      for (const s of herd) if (!this.wilds.has(s.id) && !this.away.has(s.id) && !haven(s.x, s.y) && !far(s, 40) && far(s, 20)) this.wilds.set(s.id, newWild(s, dice)); } }
  }
  /** What a companion learns from a fight. It catches up quickly, but never outgrows its owner. */
  private teach(p: Player, creature: number) { const q = this.pet(p); if (!q || p.fall) return; const n = raise(q, xpFrom(creature, q.lv), p.b.lv); if (n === q) return; p.pets = p.pets.map(o => o === q ? n : o); if (n.lv > q.lv) { p.vigor = Math.min(petHp(n), p.vigor + petHp(n) - petHp(q)); this.say('grown', this.beasts.get(p.id) ?? p, n.lv, p.id); } }
  prey(p: Player) { const s = this.struckBy.get(p.id); return s && this.tick - s[1] < 240 ? this.enemies.get(s[0]) ?? null : null; }
  /** A companion's hit. It has numbers of its own, and from its owner only what the tree says about companions. */
  bite(b: Beast, q: Pet, p: Player, e: Enemy, k = 1) {
    if (!this.enemies.has(e.id) || (e.mood === 'idle' && e.id !== b.foe)) return; const heavy = specOf(e).heavy, knows = (kind: number, n: number) => q.k === kind && learned(q, n), bond = petBond(q, affinity(q.k, e.nature), e.nature); b.calm = p.calm = 0;
    if (!bond) { this.say('hit', e, 0, -1, { el: q.k, weak: -2 }); return; }
    e.prey = [p.id, this.tick]; const st = statsOf(p.b), n = damage(petAtk(q) * k * st.pet * (st.rules.has('corner') && this.prey(p) === e ? 1.3 : 1) * bond * (e.mood === 'stun' ? 1.3 : 1), e.def, this.random()); e.hp -= n; e.hit = 8; e.last = this.tick; this.say('hit', e, n, -1, { el: q.k, ...(bond > 1 ? { weak: 1 } : bond < 1 ? { weak: -1 } : {}) });
    if (knows(3, 1)) this.heal(p, p.maxHp * 0.01, true); if (knows(3, 3)) p.mp = Math.min(p.maxMp, p.mp + 4); if (e.hp <= 0) { this.defeat(e, p, -1); return; }
    if (this.random() < (knows(1, 2) ? 0.65 : 0.3)) e.lure = 150; e.poise -= knows(1, 3) ? 3 : 1;
    if (knows(0, 2)) e.root = Math.max(e.root, heavy ? 30 : 50); if (knows(1, 1)) this.ignite(e, p, petAtk(q) * 0.16); if (knows(2, 1)) e.slow = Math.max(e.slow, 90); if (knows(2, 3) && ++e.chill >= 3 && e.mood !== 'stun') this.freeze(e, p.id);
    if (e.mood !== 'stun' && e.poise <= 0) { this.forget(e.id); daze(e); this.say('daze', e, 0, p.id); }
  }
  spit(b: Beast, q: Pet, p: Player) { const id = this.nextOrb++; this.bolts.set(id, { id, kind: 'spit', own: p.id, x: b.x + b.dx * 0.4, y: b.y + b.dy * 0.4, vx: b.dx * 10, vy: b.dy * 10, life: 48, r: 0.45, power: 0, pierce: 0, done: new Set(), how: { el: q.k } }); }
  spores(b: Beast, q: Pet, p: Player) { const k = learned(q, 3) ? 0.08 : 0.05; this.say('blast', b, BLASTS.indexOf('briar'), -1, { r: 1.6, el: 0 }); for (const o of this.players.values()) if (Math.hypot(o.x - b.x, o.y - b.y) < 7) this.heal(o, o.maxHp * k, true); p.vigor = Math.min(petHp(q), p.vigor + Math.round(petHp(q) * k)); }
  private mates() {
    for (const [id] of this.beasts) if (!this.players.has(id)) this.beasts.delete(id);
    for (const p of this.players.values()) {
      const q = this.pet(p); if (!q) { this.beasts.delete(p.id); continue; } let b = this.beasts.get(p.id); if (!b || b.id !== q.i) { b = newBeast(p, q.i); if (p.fall) b.mood = 'down'; this.beasts.set(p.id, b); }
      stepBeast(this, b, q, p);
      if (p.fall) { // The time to save it runs only while its owner is here and on their feet.
        if (this.tick % 10 === 0) b.aid = Math.max(0, b.aid - 2); if (p.act !== 'down' && !b.aid && !--p.fall) { p.pets = p.pets.filter(o => o !== q); p.side = p.vigor = 0; this.beasts.delete(p.id); this.say('lost', b, 0, p.id); } continue; }
      if (this.tick % 30 === 0 && b.calm > 300 && !b.foe && p.vigor < petHp(q)) p.vigor = Math.min(petHp(q), p.vigor + Math.ceil(petHp(q) * 0.02));
      if (b.safe || haven(b.x, b.y)) continue;
      for (const h of this.harms) if (h.tick === this.tick && Math.hypot(b.x - h.x, b.y - h.y) < h.r + 0.1 && this.level(b, h) <= 2) {
        // It cannot dodge, so it is hurt less than a hero would be.
        const key = h.key + '/b' + p.id; if (this.taken.has(key)) continue; this.taken.set(key, this.tick); const n = Math.max(1, Math.round(damage(h.atk, petDef(q), this.random()) * MATE_HURT * statsOf(p.b).petHurt * (q.k === 1 && learned(q, 2) ? 0.75 : 1))); p.vigor = Math.max(0, p.vigor - n); b.safe = 40; b.calm = 0; this.say('hurt', b, n, -1);
        if (!p.vigor) { Object.assign(b, { mood: 'down', t: 0, aid: 0, foe: null }); p.fall = FALL; this.say('felled', b, 0, p.id); } break;
      }
    }
  }
  // ---- creatures hitting players
  /** A player is never swarmed: at most two attackers at once, and never two starting together. */
  turn(e: Enemy) {
    let busy = 0; for (const o of this.enemies.values()) if (o.foe === e.foe && committed(o)) busy++;
    if (busy >= 2 || this.tick - (this.turns.get(e.foe) ?? -99) < 34) return false; this.turns.set(e.foe, this.tick); return true;
  }
  harm(e: Enemy, r: number) { this.harms.push({ tick: this.tick, x: e.x, y: e.y, r, low: specOf(e).shape === 'run' || e.stamp, atk: e.atk, heavy: specOf(e).heavy, from: e.id, key: e.id + '#' + e.n, orb: -1 }); }
  tell(k: 'alert' | 'crash' | 'land', e: Enemy) { this.say(k, e); }
  quench(e: Enemy) { this.works.quench(e); }
  /** Something that shoots by itself. */
  launch(x: number, y: number, vx: number, vy: number, from: string, atk: number) { const id = this.nextOrb++; this.orbs.set(id, { id, x, y, vx, vy, t: 0, atk, from, own: -1 }); }
  /** A spot that hurts, for one tick, everyone who is still on it. */
  hazard(x: number, y: number, r: number, atk: number, key: string) { this.harms.push({ tick: this.tick, x, y, r, atk, heavy: true, low: false, from: key, key, orb: -1 }); }
  /** Fire from below, on one player. Once for each key. */
  scald(p: Player, key: string, atk: number) { const k = key + '/' + p.id; if (this.taken.has(k)) return; this.taken.set(k, this.tick); this.contact({ tick: this.tick, x: p.x - p.fx * 0.1, y: p.y - p.fy * 0.1, r: 1, atk: atk * growth(16) * 0.9, heavy: true, low: true, from: key, key, orb: -1 }, p); }
  orb(e: Enemy) { if (e.pour) { this.works.pour(e); return; } for (const turn of e.foe0 < 0 ? [0] : e.called ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35]) { const id = this.nextOrb++, a = Math.atan2(e.dy, e.dx) + turn, x = Math.cos(a), y = Math.sin(a); this.orbs.set(id, { id, x: e.x + x * 0.6, y: e.y + y * 0.6, vx: x * ORB.speed, vy: y * ORB.speed, t: 0, atk: e.atk, from: e.id, own: -1 }); } }
  private pop(o: Orb) { this.orbs.delete(o.id); this.harms = this.harms.filter(h => h.orb !== o.id); this.say('pop', o, 0, o.own); }
  /** Cancels an attack that was stopped, including parts a delayed player has not seen yet. */
  forget(id: string) { this.harms = this.harms.filter(h => h.from !== id || h.orb >= 0); }
  /** Moves something through the air. False when it hits a wall. */
  private fly(o: { x: number; y: number; vx: number; vy: number }) { const lvl = this.world.level(o.x, o.y), x = o.x + o.vx * DT, y = o.y + o.vy * DT; if (this.world.level(x, y) - lvl >= 2 || !this.world.clear(x, y, 0.1)) return false; o.x = x; o.y = y; return true; }
  private stepOrbs() {
    for (const o of [...this.orbs.values()]) {
      if (++o.t > ORB.life || !this.fly(o)) { this.orbs.delete(o.id); this.say('pop', o); continue; } const { x, y } = o;
      if (o.own < 0) { this.harms.push({ tick: this.tick, x, y, r: 0.65, atk: o.atk, heavy: false, low: false, from: o.from, key: 'o' + o.id, orb: o.id }); continue; }
      const p = this.players.get(o.own), v = Math.hypot(o.vx, o.vy); for (const e of this.enemies.values()) if (Math.hypot(e.x - x, e.y - y) < 0.45 + widthOf(e)) { if (p) this.wound(e, p, o.atk * 1.6 / p.atk, o.vx / v, o.vy / v, { knock: 9, poise: 4 }); this.pop(o); break; }
    }
  }
  private stepBolts() {
    for (const b of [...this.bolts.values()]) {
      const p = this.players.get(b.own); if (!p) { this.bolts.delete(b.id); this.images.delete(b.own); continue; } const v = Math.hypot(b.vx, b.vy);
      if (b.kind === 'image') { if (--b.life > 0) continue; this.bolts.delete(b.id); if (this.images.get(b.own) === b) this.images.delete(b.own); if (statsOf(p.b).rules.has('deft')) { const el = this.element(p); this.blast(p, b, 2.2, 1.7, { el, knock: 7, poise: 3, ...this.gift(p, el) }, 'glass'); } else this.say('blast', b, -2, b.own, { r: 0.5 }); continue; }
      if (b.kind === 'shade' || b.kind === 'trap' || b.kind === 'turret' || b.kind === 'helper') { this.servant(b, p); continue; }
      if (b.kind === 'lantern') { if (--b.life <= 0 || p.act === 'down') { this.bolts.delete(b.id); this.say('blast', b, -2, b.own, { r: 0.4 }); continue; } if (b.life % (statsOf(p.b).rules.has('vigil') ? 26 : LANTERN.every) === 0) { const e = [...this.enemies.values()].filter(e => this.level(e, b) <= 2).map(e => ({ e, d: Math.hypot(e.x - b.x, e.y - b.y) })).filter(o => o.d < LANTERN.reach).sort((a, c) => a.d - c.d)[0]; if (e) { const id = this.nextOrb++, dx = (e.e.x - b.x) / (e.d || 1), dy = (e.e.y - b.y) / (e.d || 1); this.bolts.set(id, { id, kind: 'mote', own: b.own, x: b.x, y: b.y, vx: dx * 9, vy: dy * 9, life: 60, r: 0.5, power: b.power, pierce: 0, done: new Set(), how: { ...b.how, ...(p.last >= 0 ? { el: p.last } : {}) } }); } } continue; }
      const end = () => {
        this.bolts.delete(b.id); const { burst, split, ...rest } = b.how;
        if (b.kind === 'cinder') this.blast(p, b, 1.5, b.power, b.how, 'fire');
        else if (burst) { this.blast(p, b, burst * (b.kind !== 'flask' && statsOf(p.b).rules.has('wideshell') ? 1.25 : 1), b.power, rest, b.kind === 'flask' ? 'miasma' : 'fire'); if (split) for (let k = 0; k < split; k++) { const a = Math.atan2(b.vy, b.vx) + k / split * 6.283; this.after(9 + k * 2, () => this.blast(p, { x: b.x + Math.cos(a) * 1.5, y: b.y + Math.sin(a) * 1.5 }, burst * 0.8, b.power * 0.45, { ...rest, knock: 4, poise: 1.5 }, 'fire')); } }
        else this.say('blast', b, b.kind === 'shard' ? BLASTS.indexOf('ice') : -2, b.own, { r: 0.4 });
      };
      const turn = SEEK[b.kind]; if (turn) { let t: Enemy | null = null, bd = 7; for (const e of this.enemies.values()) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd && !b.done.has(e.id)) { bd = d; t = e; } } if (t) { const a = Math.atan2(b.vy, b.vx); let d = Math.atan2(t.y - b.y, t.x - b.x) - a; d -= Math.round(d / 6.2832) * 6.2832; const n = a + Math.max(-turn, Math.min(turn, d)); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; } }
      if (--b.life <= 0 || !this.fly(b)) { end(); continue; }
      if (b.how.wake && b.life % 6 === 0) this.blast(p, b, b.how.wake, 1.3, { weapon: b.how.weapon, knock: 5, poise: 2, big: true }, 'shock');
      for (const o of this.orbs.values()) if (o.own < 0 && Math.hypot(o.x - b.x, o.y - b.y) < b.r + 0.3) this.pop(o);
      if (b.kind === 'spit') { const e = [...this.enemies.values()].find(e => Math.hypot(e.x - b.x, e.y - b.y) < b.r + widthOf(e) - 0.05), m = this.beasts.get(b.own), q = this.pet(p); if (e) { end(); if (m && q) this.bite(m, q, p, e); } continue; }
      for (const e of [...this.enemies.values()]) if (!b.done.has(e.id) && Math.hypot(e.x - b.x, e.y - b.y) < b.r + widthOf(e) - 0.05) {
        b.done.add(e.id); if (b.kind === 'cinder' || b.how.burst) { end(); break; } this.wound(e, p, b.power, b.vx / v, b.vy / v, b.how); const w = b.how.weapon ?? -1, trait = w >= 0 && p.b.m[w] >= 20;
        if (b.how.chain) { const o = this.near(p, e, 5, 3).find(q => q !== e && !b.done.has(q.id)); if (o) { b.done.add(o.id); this.say('blast', o, BLASTS.indexOf('spark'), p.id, { r: .8 }); this.wound(o, p, b.power*b.how.chain, 0, 0, { ...b.how, chain: 0, extra: true }); } }
        if (b.kind === 'quarrel' && trait && !b.how.wake) this.blast(p, e, 1.4, b.power * 0.35, { weapon: w, knock: 3, poise: 1 }, 'spark', false, e);
        if (b.kind === 'spark' && trait) { const o = this.near(p, e, 3.6, 3).find(q => !b.done.has(q.id)); if (o) { this.say('blast', o, BLASTS.indexOf('spark'), p.id, { r: 0.6, ...(b.how.el === undefined ? {} : { el: b.how.el }) }); this.wound(o, p, b.power * 0.6, 0, 0, b.how); } }
        if (b.pierce-- <= 0) { end(); break; }
      }
    }
  }
  private stepBurns() {
    for (const e of [...this.enemies.values()]) if (e.cut) { e.cut--; if (e.cut % 30) continue; const p = this.players.get(e.cutBy); if (!p) { e.cut = 0; continue; } const n = damage(e.cutDmg * shellOf(e), e.def, 0.5); e.hp -= n; this.say('hit', e, n, -1); if (e.hp <= 0) this.defeat(e, p, weaponAt('axe')); else if (!e.cut) e.cutDmg = 0; }
    for (const e of [...this.enemies.values()]) if (e.burn) { e.burn--; if (e.burn % 30) continue; const p = this.players.get(e.burnBy); if (!p) { e.burn = 0; continue; } const n = damage(e.burnDmg * shellOf(e), e.def, 0.5); e.hp -= n; this.say('hit', e, n, -1, { el: 1 }); if (e.hp <= 0) this.defeat(e, p, -1); else if (!e.burn) e.burnDmg = 0; }
    for (const e of [...this.enemies.values()]) if (e.poison) { e.poison--; const p = this.players.get(e.poisonBy); if (!p) { e.poison = e.poisonDmg = 0; continue; } if (this.tick >= e.poisonNext) { e.poisonNext += VENOM.every; const n = damage(e.poisonDmg * affinity(POISON, e.nature) * shellOf(e), e.def, 0.5); e.hp -= n; this.say('hit', e, n, -1, { el: POISON }); if (e.hp <= 0) this.defeat(e, p, -1); } if (!e.poison) e.poisonDmg = 0; }
  }
  /** Each player is tested against what was dangerous at the moment they were looking at. */
  private judge() {
    const oldest = this.tick - LAG_MAX - 4; if (this.harms.length && this.harms[0].tick < oldest) this.harms = this.harms.filter(h => h.tick >= oldest);
    for (const p of this.players.values()) {
      const upto = this.tick - (this.lag.get(p.id) ?? 0), from = Math.max(this.judged.get(p.id) ?? upto - 1, upto - 6); if (upto <= from) continue; this.judged.set(p.id, upto);
      if (invulnerable(p) || haven(p.x, p.y)) continue;
      for (const h of [...this.harms]) {
        if (h.tick <= from || h.tick > upto || (h.low && p.air > 0) || Math.hypot(p.x - h.x, p.y - h.y) >= h.r || Math.abs(this.world.level(p.x, p.y) - this.world.level(h.x, h.y)) > 2) continue;
        const key = h.key + '/' + p.id; if (this.taken.has(key) || !this.harms.includes(h)) continue; this.taken.set(key, this.tick); this.contact(h, p); break;
      }
    }
    if (this.tick % 120 === 0) for (const [k, t] of this.taken) if (this.tick - t > 180) this.taken.delete(k);
  }
  /** Deep Winter: ice bursts from the player. */
  private winter(p: Player) { if (!rank(p.b, 'winter')) return; this.say('blast', p, BLASTS.indexOf('ice'), p.id, { r: 2.6, el: 2 }); for (const e of this.near(p, p, 2.8)) this.freeze(e, p.id); }
  private contact(h: Harm, p: Player) {
    if (p.god) { const o = this.orbs.get(h.orb); if (o) this.pop(o); return; }
    const e = this.enemies.get(h.from), o = this.orbs.get(h.orb), dx = h.x - p.x, dy = h.y - p.y, l = Math.hypot(dx, dy) || 1, ax = o ? -o.vx / ORB.speed : dx / l, ay = o ? -o.vy / ORB.speed : dy / l; p.calm = 0;
    const stop = (k: number) => { if (h.orb >= 0) { if (o) this.pop(o); } else if (e && e.mood !== 'stun') { this.forget(e.id); recover(this, e); e.kx = ax * k; e.ky = ay * k; } };
    const st = statsOf(p.b), rule = (r: Rule) => st.rules.has(r), busy = p.act === 'swing' || p.act === 'charge' || p.act === 'spin', way = weaponOf(p).way, weapon = p.b.w[p.arm]; let field = false;
    if (p.act === 'block' && (way === 'magic' || ax * p.fx + ay * p.fy > (p.b.k === 5 ? -0.8 : -0.1))) {
      if (rule('vesper')) this.hasten(p, 30); this.dawn(p); if (rule('guard')) p.answer = 90; if (p.b.k === 5) p.after = AFTER; if (p.b.c === 5) { stir(p); if (rule('deep')) this.heal(p, p.maxHp * 0.03); }
      if (p.t <= PARRY + (rule('unbroken') ? 3 : 0) + (p.b.k === 1 ? 4 : 0)) {
        this.say('parry', p, 0, p.id); if (p.b.k === 1) this.did(p, 'move'); if (rule('cold') && p.ward < p.maxHp * 0.12) { p.ward = Math.round(p.maxHp * 0.12); p.wardT = WARD_TIME; this.say('ward', p, 1, p.id); }
        if (h.orb >= 0) { if (o) { this.harms = this.harms.filter(q => q.orb !== o.id); Object.assign(o, { x: p.x + p.fx * 0.5, y: p.y + p.fy * 0.5, vx: p.fx * ORB.speed * 1.6, vy: p.fy * ORB.speed * 1.6, t: 0, own: p.id }); } if (way === 'shot' && e && e.foe0 < 0) { this.forget(e.id); daze(e, DAZE); this.say('daze', e, 0, p.id); } }
        else if (way === 'magic') stop(8);
        else if (e) { this.forget(e.id); daze(e, DAZE); e.kx = ax * 8; e.ky = ay * 8; this.say('daze', e, 0, p.id); }
        if (p.b.k === 1) { p.after = AFTER; this.say('blast', p, BLASTS.indexOf('shock'), p.id, { r: 3 }); for (const o of this.near(p, p, 3)) { const l = Math.hypot(o.x - p.x, o.y - p.y) || 1; if (o !== e || way === 'magic') this.wound(o, p, 0.4, (o.x - p.x) / l, (o.y - p.y) / l, { weapon: p.b.w[p.arm], el: -1, knock: 9, poise: 5, extra: true }); if (rule('deft')) this.ignite(o, p, this.fire(p)); } }
        else if (way === 'magic') this.blast(p, p, 2.6, 0.6, { weapon, el: this.element(p), knock: 9, poise: 5, extra: true }, 'shock', true);
        if (way === 'shot') p.primed = COUNTER.primed;
        this.winter(p); return;
      }
      if (way === 'magic') { stop(4); field = true; }
      else if (way === 'shot') {
        const enough = p.loads >= (h.heavy ? COUNTER.heavy : 1); p.loads = Math.max(0, p.loads - (h.heavy ? COUNTER.heavy : 1)); this.say('counter', o ?? e ?? h, 0, p.id); stop(9);
        if (enough) { if (h.orb < 0 && e) this.wound(e, p, 0.4, ax, ay, { weapon, el: -1, knock: 9, poise: 2, extra: true }); if (h.heavy) { const n = Math.max(1, Math.round(p.maxHp * COUNTER.chip)); p.hp = Math.max(1, p.hp - n); this.say('block', p, n, p.id); } return; }
      } else { p.sta = Math.max(0, p.sta - (h.heavy ? 42 : 26) * st.block * WEIGHTS[weightOf(weapon)].guard); stop(4); }
      if (way === 'strike' && p.sta > 0) { const n = Math.max(1, Math.round(p.maxHp * 0.03)); p.hp = Math.max(1, p.hp - n); this.say('block', p, n, p.id); return; }
      if (!field) this.say('break', p, 0, p.id);                                              // out of stamina or shots: the guard gives way
    } else if (!h.heavy) stop(0);                                                             // heavy rolls carry on through
    if (h.heavy || p.hp < p.maxHp * 0.6) this.call(p, 'unbreakable');
    const unbreakable = this.lasts(p, 'unbreakable');
    let n = Math.max(1, Math.round(damage(h.atk, p.def, this.random()) * st.hurt * (busy && rule('stone') ? 0.85 : 1) * (rule('rally') && p.hp < p.maxHp * 0.3 ? 0.8 : 1) * (rule('beside') && this.beasts.has(p.id) && this.beasts.get(p.id)!.mood !== 'down' ? 0.9 : 1) * ([...this.players.values()].some(q => q.act !== 'down' && Math.hypot(q.x - p.x, q.y - p.y) < 6 && statsOf(q.b).rules.has('oath')) ? 0.92 : 1)
      * (unbreakable ? 0.55 : 1) * (p.shape === BEAST ? SHAPE.hide : 1) * (rule('supple') ? 1 - 0.015 * this.energy(p) : 1) * (rule('works') && this.mine(p, 'trap', 'turret', 'helper').some(b => Math.hypot(b.x - p.x, b.y - p.y) < 5) ? 0.88 : 1) * (this.heard(p).some(q => statsOf(q.b).rules.has('chorus')) ? SONG.less : 1)));
    if (field) { const cost = FIELD.mana * n / p.maxHp * st.block, k = Math.min(1, p.mp / cost), had = p.mp >= 1; p.mp = Math.max(0, p.mp - cost); if (had && p.mp < 1) this.say('drained', p, 0, p.id); n = Math.max(1, Math.round(n * (FIELD.through * k + FIELD.bare * (1 - k)))); }
    else if (rule('keeper')) { const took = Math.min(Math.floor(p.mp), Math.round(n / 3)); p.mp -= took; n -= took; }
    if (p.ward > 0) { const took = Math.min(p.ward, n); p.ward -= took; n -= took; this.say('ward', p, p.ward > 0 ? 2 : 0, p.id); if (p.ward <= 0) { p.wardT = 0; this.winter(p); } if (n <= 0) { p.safe = 20; return; } }
    p.hp -= n; if (field) this.say('field', p, n, p.id); else { p.safe = 50; this.say('hurt', p, n, p.id); }
    if (rule('thorn') && h.orb < 0 && e) this.after(1, () => this.wound(e, p, 0.6, ax, ay, { el: -1, knock: 2, poise: 1, extra: true }));
    if (p.hp <= 0 && (this.lasts(p, 'undying') || this.call(p, 'undying'))) p.hp = 1;
    if (p.hp <= 0 && rank(p.b, 'spring') && !p.spring) { p.hp = Math.round(p.maxHp * 0.3); p.spring = SPRING; p.safe = 90; this.say('spring', p, 0, p.id); }
    if (p.hp > 0 && (unbreakable || field || p.shape === BEAST || rule('rooted') || (p.ride && !h.heavy) || (busy && knows(p, 'hammer', 20)))) return;
    p.act = 'hurt'; p.t = 0; p.ride = 0; p.queued = false; p.fx = ax; p.fy = ay;
    if (p.hp <= 0) { if (p.land) { p.x = p.land[0]; p.y = p.land[1]; p.land = null; p.air = 0; } p.hp = 0; p.rageT = 0; p.shape = p.shapeT = 0; p.act = 'down'; p.t = 0; p.aid = 0; p.wake = this.friend(p) ? WAKE.party : WAKE.alone; this.say('down', p, 0, p.id); }
  }
  /** Is anyone still standing who could come and help? */
  private friend(p: Player) { for (const q of this.players.values()) if (q !== p && q.act !== 'down' && Math.hypot(q.x - p.x, q.y - p.y) < 30) return true; return false; }
  /** World step: discovery, spawning, creatures, damage. Call once a tick, after player inputs. */
  step() {
    this.tick++; this.roll = 0;
    for (const p of this.players.values()) if (p.god && p.act !== 'down') { p.hp = p.maxHp; p.mp = p.maxMp; if (p.cds.some(Boolean)) p.cds = p.cds.map(() => 0); }
    if (this.tick % 10 === 0) for (const p of this.players.values()) {
      LANDMARKS.forEach((l, i) => { if (!(p.found & 1 << i) && Math.hypot(l.x - p.x, l.y - p.y) < (l.kind === 'hollow' ? 2.4 : l.r + 3)) { p.found |= 1 << i; this.say('found', p, i, p.id); if (l.kind === 'hollow') this.did(p, 'hollow'); if (l.kind === 'hollow') { p.hp = p.maxHp; p.mp = p.maxMp; } if (!this.practice) this.learnFrom(p, killXp(levelAt(l.x, l.y)) * (l.kind === 'hollow' ? 8 : 3)); if (!this.practice && i) { const d = () => this.random(), deep = l.kind === 'hollow'; this.stuff(p, deep ? [[0, 12], [1, 4]] : [[0, 6], [1, 1]]); if (deep) this.leave(p, find(p.b.w, levelAt(l.x, l.y), d, 0.5, 2), l.x, l.y + 0.8); } } });
      this.quests(p);
      if (p.act === 'down') { if (!this.friend(p)) p.wake = Math.min(p.wake, Math.max(WAKE.alone, p.t + 60)); p.aid = Math.max(0, p.aid - 2); }
    }
    if (this.tick % 15 === 1) this.population(); this.works.step();
    if (this.later.length) { const due = this.later.filter(l => l.at <= this.tick); if (due.length) { this.later = this.later.filter(l => l.at > this.tick); for (const l of due) l.f(); } }
    for (const e of [...this.enemies.values()]) { stepEnemy(this, e); remember(e, this.tick); }
    this.stepBurns(); this.songs(); this.stepBolts(); this.stepOrbs(); this.judge(); this.mates(); this.kneelers(); this.graze(); this.gather();
  }
  private population() {
    for (const [k, t] of this.dead) if (t <= this.tick) this.dead.delete(k);
    const ps = [...this.players.values()], s = this.world.seed;
    for (const e of this.enemies.values()) if (!ps.some(p => Math.hypot(p.x - e.x, p.y - e.y) < 40)) this.enemies.delete(e.id);
    for (const p of ps) { if (under(p.x)) continue; const cx = Math.floor(p.x / CHUNK), cy = Math.floor(p.y / CHUNK), party = ps.filter(q => Math.hypot(q.x - p.x, q.y - p.y) < 30).length;
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) packAt(s, i, j, party).forEach(({ x, y }, n) => {
        const id = i + ',' + j + ',' + n; if (this.enemies.has(id) || this.dead.has(id) || this.kneeling.has(id) || haven(x, y) || this.held(x, y) || ps.some(q => Math.hypot(q.x - x, q.y - y) < 11) || !this.world.open(x, y, 0.4, this.world.level(x, y))) return;
        const kind = kindOf(this.world, id), lv = this.practice || levelAt(x, y); const e = newEnemy(id, kind, x, y, lv, natureOf(s, id, kind, lv)); e.kin = isKin(s, id, this.era + Math.floor(this.tick / (600 * HZ))); this.enemies.set(id, e);
      }); }
  }
}
export { practiceBuild, growth };
