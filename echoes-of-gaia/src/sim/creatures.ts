// What each creature is and how it thinks. One small state machine shared by all four, driven by
// the numbers in SPEC. Decisions happen here; who gets hurt is decided by Sim.
import type { Biome } from './atlas.ts'; import { hash } from './noise.ts'; import { armour, growth, seasoned } from './progress.ts'; import { DT, HZ, type Player } from './player.ts'; import { KINDS, natural, type Nature } from './skills.ts'; import { CHUNK, type World } from './world.ts'; import { FOES, foeOf } from './quests.ts'; import { inDen, keeperOf, wetAt } from './ringworks.ts';
/** alert: noticed someone. wind: warning before an attack, already committed. flinch: brief stagger. stun: dazed and open to extra damage. */
export type Mood = 'idle' | 'alert' | 'chase' | 'wind' | 'lunge' | 'rest' | 'flinch' | 'stun';
export interface Spec {
  hp: number; atk: number; def: number; speed: number; poise: number;
  /** Heavy creatures cannot be interrupted during their warning. */ heavy: boolean;
  /** Distance at which it likes to start an attack, and where it waits for its turn. */ near: number; far: number; keep: number;
  /** Ticks: warning, how long before the attack the aim is fixed, attack, recovery. */ wind: number; lock: number; act: number; rest: number;
  /** Attack shape: a straight run, a leap onto a spot, or a thrown orb. */ shape: 'run' | 'leap' | 'orb'; reach: number; r: number;
}
export const SPEC: Record<Biome, Spec> = {
  // Sproutcap: the first creature anyone meets. A short, honest headbutt.
  meadow: { hp: 52, atk: 14, def: 4, speed: 2.9, poise: 6, heavy: false, near: 0, far: 1.9, keep: 3.4, wind: 34, lock: 8, act: 15, rest: 52, shape: 'run', reach: 2.1, r: 0.75 },
  // Cinderback: rolls a long way in a straight line. Dodge sideways, or lure it into a tree.
  amber: { hp: 80, atk: 20, def: 14, speed: 2.4, poise: 9, heavy: true, near: 2.4, far: 7, keep: 5, wind: 50, lock: 14, act: 48, rest: 64, shape: 'run', reach: 8, r: 0.85 },
  // Rimehare: circles, then leaps onto the spot where you stand.
  frost: { hp: 44, atk: 16, def: 4, speed: 4.2, poise: 5, heavy: false, near: 2.2, far: 5.5, keep: 4.5, wind: 38, lock: 6, act: 26, rest: 48, shape: 'leap', reach: 5.5, r: 1.45 },
  // Bogglow: keeps away and spits slow orbs that a parry sends back.
  fen: { hp: 54, atk: 15, def: 6, speed: 2.2, poise: 6, heavy: false, near: 3, far: 7, keep: 5.5, wind: 44, lock: 10, act: 12, rest: 74, shape: 'orb', reach: 7, r: 0.5 },
};
/** The same creatures grown old and huge. They cannot be interrupted, and reach much further. */
export const ELDER: Record<Biome, Spec> = {
  meadow: { ...SPEC.meadow, speed: 3.1, poise: 34, heavy: true, near: 2.2, far: 5.2, keep: 4.2, wind: 40, lock: 9, act: 22, rest: 50, reach: 6, r: 1.25 },
  amber: { ...SPEC.amber, speed: 2.6, poise: 46, near: 2.6, far: 8, keep: 5, wind: 52, lock: 12, act: 52, rest: 56, reach: 10.5, r: 1.3 },
  frost: { ...SPEC.frost, speed: 3.3, poise: 32, heavy: true, near: 2.4, far: 7, wind: 52, lock: 10, act: 28, rest: 62, reach: 7, r: 1.8 },
  fen: { ...SPEC.fen, poise: 36, heavy: true, near: 3, far: 8.5, wind: 46, lock: 10, rest: 58, reach: 8.5 },
};
/** What an elder does to whoever stays right beside it: a stamp all round. Someone in the air is out of its way. */
export const STAMP: Pick<Spec, 'near' | 'far' | 'wind' | 'lock' | 'act' | 'rest' | 'shape' | 'reach' | 'r'> = { near: 0, far: 2.8, wind: 48, lock: 48, act: 9, rest: 52, shape: 'leap', reach: 0, r: 2.7 };
const STAMPING = Object.fromEntries((Object.keys(ELDER) as Biome[]).map(k => [k, { ...ELDER[k], ...STAMP }])) as Record<Biome, Spec>;
/** The Quenchmother: a charge as long as her floor, a stamp, and once she is hurt, fire tipped over everyone. */
export const BOSS: Record<'run' | 'stamp' | 'pour', Spec> = {
  run: { ...SPEC.amber, speed: 2.7, poise: 1e9, near: 2.8, far: 11, keep: 6, wind: 58, lock: 12, act: 56, rest: 58, reach: 14, r: 1.55 },
  stamp: { ...SPEC.amber, speed: 2.7, poise: 1e9, ...STAMP, wind: 52, lock: 52, rest: 46, r: 3 },
  pour: { ...SPEC.amber, speed: 2.7, poise: 1e9, near: 0, far: 16, keep: 6, wind: 40, lock: 40, act: 60, rest: 60, shape: 'orb', reach: 0, r: 0.5 },
};
/** The numbers a creature goes by at this moment. */
export const specFor = (kind: Biome, elder: boolean, stamp: boolean): Spec => elder ? stamp ? STAMPING[kind] : ELDER[kind] : SPEC[kind];
export const isBoss = (e: Pick<Enemy, 'foe0'>) => e.foe0 >= 0 && Boolean(FOES[e.foe0].boss);
export const specOf = (e: Pick<Enemy, 'kind' | 'foe0' | 'stamp' | 'pour'>) => isBoss(e) ? BOSS[e.pour ? 'pour' : e.stamp ? 'stamp' : 'run'] : specFor(e.kind, e.foe0 >= 0, e.stamp);
/** How wide a creature is for a blade or an arrow. */
export const widthOf = (e: Enemy) => isBoss(e) ? 1.15 : e.foe0 >= 0 ? 0.95 : 0.35;
/** An elder has this many times the health of an ordinary creature, and more for every further player. */
export const VIGOUR = 9, PARTY_VIGOUR = 0.65;
export const ORB = { speed: 7, life: 78 }, DAZE = 90, CRASH = 115, FLINCH = 14, STEADY = 80, TRAIL = 32, BODY = 0.3;
const SIGHT = 7.5, LOSE = 12, LEASH = 17, PACK_SIGHT = 9;

export interface Enemy {
  id: string; kind: Biome; nature: Nature; lv: number; x: number; y: number; hx: number; hy: number; dx: number; dy: number; mood: Mood; t: number; /** Length of the current rest, stagger or notice. */ hold: number;
  hp: number; maxHp: number; atk: number; def: number; poise: number; hit: number; kx: number; ky: number;
  /** Its place in FOES when it is an elder, or -1. */ foe0: number; /** Its present attack is a stamp. */ stamp: boolean; /** Or fire tipped from above. Only the Quenchmother. */ pour: boolean; /** Wears hot iron, which turns most of every blow until cold water cracks it. bare: ticks until it has set again. */ clad: boolean; bare: number; /** How often it has called for help. */ called: number; /** Player it is after, or -1. */ foe: number; /** Counts attacks, so one attack hurts a player once. */ n: number; /** How far the current attack goes along dx,dy. */ reach: number; cd: number;
  /** Ticks left of each condition. */ burn: number; slow: number; root: number; ice: number; /** Fire damage each half second, and whose fire it is. */ burnBy: number; burnDmg: number; /** Poison duration, next tick, attack and owner. */ poison: number; poisonNext: number; poisonDmg: number; poisonBy: number; /** Ticks left of a bleeding wound, its damage each half second, and whose it is. */ cut: number; cutDmg: number; cutBy: number; /** Frost hits towards freezing, and tick until which it cannot freeze again. */ chill: number; thaw: number;
  /** Ticks for which a spirit lantern's light still marks it. */ mark: number; /** Hex cards that have hit it. */ cards: number; /** Whose companion hit it last, and when. */ prey?: [player: number, tick: number]; side: number; stuck: number; detour: number; tries: number; /** Tick until which small hits no longer stagger it. */ steady: number; home: boolean; /** Ticks for which a companion holds its attention. */ lure: number; /** Carries a glowing heart: it can be tamed. */ kin: boolean; /** Tick until which it ignores players it could not reach. */ bored: number; last: number; /** Positions over the last TRAIL ticks. */ trail: Float64Array;
}
/** The region a creature spawned in decides its kind. Its id holds its home chunk, so every player agrees without being told. */
export const kindOf = (w: World, id: string): Biome => { const keeper = keeperOf(id); if (keeper) return keeper.kind; const [i, j, n] = id.split(',').map(Number), f = FOES[foeOf(n)]; if (f?.boss) return n % 10 ? n % 2 ? 'meadow' : 'fen' : f.kind; if (f) return f.shifts && n % 10 ? KINDS[n % 4] : f.kind; return w.region(i * CHUNK + CHUNK / 2, j * CHUNK + CHUNK / 2).biome; };
/** Some creatures are pure: their own element cannot hurt them at all. Some have a thick hide: strikes and shots do half. Never both, and never the first ones anyone meets. */
export function natureOf(seed: number, id: string, kind: Biome, lv: number): Nature { const [i, j, n] = id.split(',').map(Number), r = hash(seed, i * 8 + n, j, 91), own = natural(kind); if (foeOf(n) >= 0) return own; return lv >= 4 && r < 0.26 ? { ...own, pure: true } : lv >= 3 && r > 0.74 ? { ...own, hide: true } : own; }
export const packOf = (id: string) => id.slice(0, id.lastIndexOf(','));
/** Creatures grow stronger with distance from Hearthhome. */
export const levelAt = (x: number, y: number) => Math.min(50, 1 + Math.floor(Math.hypot(x, y) / 25));
export const healthOf = (kind: Biome, lv: number) => Math.round(SPEC[kind].hp * growth(lv) * seasoned.hp(lv));
export function newEnemy(id: string, kind: Biome, x: number, y: number, lv = 1, nature = natural(kind)): Enemy {
  const s = SPEC[kind], g = growth(lv) * seasoned.atk(lv), e: Enemy = { id, kind, nature, lv, foe0: -1, stamp: false, pour: false, clad: false, bare: 0, called: 0, x, y, hx: x, hy: y, dx: 0, dy: 1, mood: 'idle', t: 0, hold: 0, hp: healthOf(kind, lv), maxHp: healthOf(kind, lv), atk: s.atk * g, def: s.def + armour(lv), burn: 0, slow: 0, root: 0, ice: 0, burnBy: -1, burnDmg: 0, poison: 0, poisonNext: 0, poisonDmg: 0, poisonBy: -1, cut: 0, cutDmg: 0, cutBy: -1, chill: 0, thaw: 0, poise: s.poise, hit: 0, kx: 0, ky: 0, foe: -1, n: 0, reach: 0, cd: 0, mark: 0, cards: 0, side: id.charCodeAt(id.length - 1) & 1 ? 1 : -1, stuck: 0, detour: 0, tries: 0, steady: 0, home: false, lure: 0, kin: false, bored: 0, last: 0, trail: new Float64Array(TRAIL * 2) };
  for (let k = 0; k < TRAIL; k++) remember(e, k); return e;
}
/** How much tougher each kind of elder is, and how hard it hits: the quick ones hit softer and last longer. */
const TOUGH: Record<Biome, number> = { meadow: 1, amber: 0.95, frost: 1.5, fen: 1.5 }, HURTS: Record<Biome, number> = { meadow: 1.15, amber: 1, frost: 0.66, fen: 1.1 };
/** Everything about an elder follows from its place in FOES. */
export const elderId = (f: number, helper = 0) => `${Math.floor(FOES[f].x / CHUNK)},${Math.floor(FOES[f].y / CHUNK)},${50 + f * 10 + helper}`;
/** How much of a blow gets through hot iron. */
export const CLAD = 0.3, CLAD_BOSS = 0.2, BOSS_VIGOUR = 30;
export function newElder(f: number, party: number): Enemy {
  const q = FOES[f], e = newEnemy(elderId(f), q.kind, q.x, q.y, q.lv); e.foe0 = f; e.maxHp = e.hp = Math.round(e.hp * (q.boss ? BOSS_VIGOUR : VIGOUR * (q.shifts ? 1.7 : TOUGH[q.kind])) * (1 + (q.boss ? 0.85 : PARTY_VIGOUR) * (party - 1))); e.atk *= q.shifts ? 1 : HURTS[q.kind]; e.poise = specOf(e).poise; return e;
}
export function remember(e: Enemy, tick: number) { const k = tick % TRAIL * 2; e.trail[k] = e.x; e.trail[k + 1] = e.y; }
export const committed = (e: Enemy) => e.mood === 'wind' || e.mood === 'lunge';
export function setMood(e: Enemy, m: Mood, hold = 0) { e.mood = m; e.t = 0; e.hold = hold; }
/** Dazed: helpless for a while, and poise starts afresh. */
export function daze(e: Enemy, ticks = DAZE) { setMood(e, 'stun', ticks); e.poise = specOf(e).poise; }

/** What a creature may ask of the world around it. */
export interface Mind {
  world: World; tick: number; players: Map<number, Player>; enemies: Map<string, Enemy>;
  random(): number; safe(p: Player): boolean; /** Where a creature believes this player is: the image left by a back step can fool it. */ where(p: Player, e: Enemy): { x: number; y: number }; /** Asks for a turn to attack. */ turn(e: Enemy): boolean;
  /** Cannot be seen by ordinary creatures now. */ hidden(p: Player): boolean; harm(e: Enemy, r: number): void; orb(e: Enemy): void; /** Hot iron meets cold water. */ quench(e: Enemy): void; tell(k: 'alert' | 'crash' | 'land', e: Enemy): void;
}
const aim = (e: Enemy, x: number, y: number) => { const l = Math.hypot(x, y); if (l > 1e-6) { e.dx = x / l; e.dy = y / l; } };
/** Moves straight ahead, or not at all. Attacks use this, so a warning always matches the attack. */
function straight(w: World, b: { x: number; y: number }, dx: number, dy: number, d: number) { if (!w.open(b.x + dx * d, b.y + dy * d, BODY, w.level(b.x, b.y))) return false; b.x += dx * d; b.y += dy * d; return true; }
/** How far a straight attack gets before something solid stops it. */
export function clearRun(w: World, e: Pick<Enemy, 'x' | 'y' | 'dx' | 'dy'>, max: number, step: number): number { const b = { x: e.x, y: e.y }; let d = 0; while (d + step <= max + 1e-6 && straight(w, b, e.dx, e.dy, step)) d += step; return d; }
const stepOf = (s: Spec) => s.reach / s.act;
function measure(m: Mind, e: Enemy, s: Spec, foe: { x: number; y: number } | null) {
  if (s.shape === 'orb') { e.reach = s.reach; return; }
  if (!s.reach) { e.reach = 0; return; } e.reach = clearRun(m.world, e, s.shape === 'leap' && foe ? Math.min(s.reach, Math.hypot(foe.x - e.x, foe.y - e.y)) : s.reach, stepOf(s));
}
/** Would an attack from here get to the target, or stop at something solid first? */
function reaches(m: Mind, e: Enemy, s: Spec, d: number) { const need = d - (s.shape === 'orb' ? 0.6 : s.r); return need <= 0 || clearRun(m.world, e, need, 0.12) >= need - 0.13; }
/** Tries another angle: further each time, and from the other side. */
function seek(e: Enemy) { e.side = -e.side; e.detour = 35 * Math.min(4, ++e.tries); }
function giveUp(m: Mind, e: Enemy) { e.bored = m.tick + 20 * HZ; e.stuck = e.tries = e.detour = 0; e.home = true; e.foe = -1; setMood(e, 'idle'); }
/** Keeps the current target unless it is gone, or someone else is much closer. */
function look(m: Mind, e: Enemy) {
  const lvl = m.world.level(e.x, e.y), can = (p: Player) => p.act !== 'down' && (e.foe0 >= 0 || !m.hidden(p)) && (!isBoss(e) || inDen(p.x, p.y)) && !m.safe(p) && Math.abs(m.world.level(p.x, p.y) - lvl) <= 3; let best: Player | null = null, bd = SIGHT;
  for (const p of m.players.values()) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd && can(p)) { bd = d; best = p; } }
  const now = m.players.get(e.foe), nd = now && can(now) ? Math.hypot(now.x - e.x, now.y - e.y) : Infinity;
  if (nd > LOSE) e.foe = -1; if (best && (e.foe < 0 || bd < nd * 0.55)) e.foe = best.id;
}
export function notice(m: Mind, e: Enemy, foe: number) {
  if (e.mood !== 'idle') return; e.foe = foe; e.home = false; setMood(e, 'alert', 22 + Math.floor(m.random() * 16)); e.cd = Math.floor(m.random() * 30); m.tell('alert', e);
}
/** Wakes the rest of a pack. */
export function rouse(m: Mind, e: Enemy, foe: number) { for (const o of m.enemies.values()) if (o !== e && packOf(o.id) === packOf(e.id) && Math.hypot(o.x - e.x, o.y - e.y) < PACK_SIGHT) notice(m, o, foe); }

export function stepEnemy(m: Mind, e: Enemy) {
  if (e.clad && wetAt(e.x, e.y, m.world.gates)) m.quench(e);
  const s = specOf(e), w = m.world, boss = isBoss(e); e.t++; if (e.hit) e.hit--; if (e.cd > -600) e.cd--;
  if (e.slow) { if (!--e.slow) e.chill = 0; } if (e.root) e.root = Math.max(0, e.root - 1); if (e.ice) e.ice--; if (e.mark) e.mark--; if (e.lure) e.lure--;
  if (e.poise < s.poise && m.tick - e.last > 3 * HZ) e.poise = s.poise;
  if (e.root) e.kx = e.ky = 0; if (e.kx || e.ky) { w.move(e, e.kx * DT, e.ky * DT, BODY); e.kx *= 0.86; e.ky *= 0.86; if (Math.abs(e.kx) + Math.abs(e.ky) < 0.2) e.kx = e.ky = 0; }
  if (!committed(e) && !e.home && (m.tick + e.n) % 6 === 0) look(m, e);
  const prey = m.players.get(e.foe), foe = prey ? m.where(prey, e) : null, fx = foe ? foe.x - e.x : 0, fy = foe ? foe.y - e.y : 0, d = Math.hypot(fx, fy), out = Math.hypot(e.x - e.hx, e.y - e.hy);
  switch (e.mood) {
    case 'idle':
      if (foe && !e.home && m.tick >= e.bored) { const id = e.foe; notice(m, e, id); rouse(m, e, id); break; }
      if (out > 5 || (e.home && out > 1.5)) { aim(e, e.hx - e.x, e.hy - e.y); w.move(e, e.dx * s.speed * 0.8 * DT, e.dy * s.speed * 0.8 * DT, BODY); if (e.t > 12 * HZ) { e.hx = e.x; e.hy = e.y; } break; }   // cannot get back: settle here
      if (e.home || e.t > 5 * HZ) { e.home = false; e.hp = e.maxHp; e.called = 0; }
      if (e.t % 120 === 0) { const a = m.random() * 6.283; if (out > 3) aim(e, e.hx - e.x, e.hy - e.y); else aim(e, Math.cos(a), Math.sin(a)); }
      if (e.t % 120 < 40) w.move(e, e.dx * DT, e.dy * DT, BODY);
      break;
    case 'alert': if (foe) aim(e, fx, fy); if (e.t >= e.hold) setMood(e, 'chase'); break;
    case 'chase':
      if (!foe || out > (boss ? 99 : e.foe0 < 0 ? LEASH : 22)) { if (out > LEASH) e.home = true; e.foe = -1; setMood(e, 'idle'); break; }
      aim(e, fx, fy); if (boss) { const pour = e.called > 0 && e.n % 4 === 3, stamp = !pour && d < 2.8 && e.n % 3 !== 2; if (pour !== e.pour || stamp !== e.stamp) { e.pour = pour; e.stamp = stamp; break; } } else if (e.foe0 >= 0 && e.stamp !== (d < 2.6 && e.n % 3 !== 2)) { e.stamp = !e.stamp; break; }
      // After waiting a while it attacks even from too close, so hugging it is not a safe spot.
      if (d <= s.far && (d >= s.near || e.cd < -70) && e.cd <= 0 && !e.detour && (m.tick + e.n) % 4 === 0) {
        if (!reaches(m, e, s, d)) { seek(e); if (e.tries > 6) giveUp(m, e); } else if (m.turn(e)) { e.n++; e.tries = 0; setMood(e, 'wind'); measure(m, e, s, foe); break; } }
      approach(m, e, s, d); break;
    case 'wind':
      if (foe && e.t < s.wind - s.lock) { aim(e, fx, fy); if (e.t % 4 === 0) measure(m, e, s, foe); } else if (e.t === s.wind - s.lock) measure(m, e, s, foe);
      if (e.t >= s.wind) { setMood(e, 'lunge'); if (s.shape === 'orb') m.orb(e); } break;
    case 'lunge':
      if (s.shape === 'run') {
        const ok = e.root > 0 || straight(w, e, e.dx, e.dy, stepOf(s));   // held by roots: it strikes where it stands
        m.harm(e, s.r);
        if (!ok && e.clad) { m.tell('crash', e); recover(m, e, s); break; }                    // hot iron does not mind a wall
        // Badly hurt, she turns round and comes straight back.
        if (boss && e.called > 1 && (!ok || e.t >= s.act) && e.n % 2 === 0 && foe) { e.n++; aim(e, fx, fy); setMood(e, 'wind'); e.t = 22; measure(m, e, s, foe); break; }
        if (!ok && s.heavy && !boss) { daze(e, CRASH); m.tell('crash', e); break; } if (!ok || e.t >= s.act) recover(m, e, s);
      } else if (s.shape === 'leap') {
        if (e.t <= s.act && !e.root) straight(w, e, e.dx, e.dy, e.reach / s.act); if (e.t === s.act) m.tell('land', e); if (e.t >= s.act) m.harm(e, s.r); if (e.t >= s.act + 2) recover(m, e, s);
      } else if (e.t >= s.act) recover(m, e, s);
      break;
    case 'rest': case 'flinch': case 'stun': if (e.t >= e.hold) setMood(e, 'chase'); break;
  }
}
/** The weaker an elder gets, the less it rests. */
export function recover(m: Mind, e: Enemy, s = specOf(e)) { setMood(e, 'rest', Math.round(s.rest * (1 - 0.18 * e.called))); e.cd = s.rest + 20 + Math.floor(m.random() * 50); }
/** Walks to where it wants to stand: in range when it may attack soon, otherwise circling at a distance. */
function approach(m: Mind, e: Enemy, s: Spec, d: number) {
  if (e.root) return; const ready = e.cd < 20, want = ready ? Math.max(s.near + 0.3, s.far - 0.4) : s.keep, gap = d - want, radial = (Math.abs(gap) < 0.35 ? 0 : Math.sign(gap)) * (e.detour > 0 ? 0.25 : 1); let vx = e.dx * radial, vy = e.dy * radial;
  if (!radial || !ready || e.detour > 0) { const k = e.side * (e.detour > 0 ? 1.4 : 0.6); vx += -e.dy * k; vy += e.dx * k; }
  if (e.detour > 0) e.detour--; else if (m.random() < 0.006) e.side = -e.side;
  for (const o of m.enemies.values()) if (o !== e) { const ox = e.x - o.x, oy = e.y - o.y, l = Math.hypot(ox, oy); if (l < 1.15) { vx += (l > 1e-3 ? ox / l : e.side) * (1.15 - l) * 2.5; vy += (l > 1e-3 ? oy / l : 0) * (1.15 - l) * 2.5; } }
  const l = Math.hypot(vx, vy); if (l < 0.05) return; const v = s.speed * (e.slow ? 0.45 : 1) * Math.min(1, l) * (radial < 0 ? 0.75 : 1) * DT, x = e.x, y = e.y; m.world.move(e, vx / l * v, vy / l * v, BODY); if (e.clad && wetAt(e.x, e.y, m.world.gates)) { e.x = x; e.y = y; }   // it knows better than to walk in
  // Blocked: walk round it, further each time and from the other side, and give up if that keeps failing.
  if (Math.hypot(e.x - x, e.y - y) < v * 0.3) { if (++e.stuck % 10 === 0 && !e.detour) seek(e); if (e.tries > 6 && d > s.far) giveUp(m, e); } else if (e.stuck && m.tick % 4 === 0) e.stuck--;
}
/** Packs live at fixed spots. Bigger parties meet bigger packs, up to five. */
export function packAt(seed: number, cx: number, cy: number, party: number): { x: number; y: number }[] {
  if (hash(seed, cx, cy, 30) < 0.5) return []; const near = Math.hypot(cx, cy) < 4, size = Math.min(5, 1 + Math.floor(hash(seed, cx, cy, 31) * (near ? 2 : 3)) + party - 1), x = (cx + 0.2 + hash(seed, cx, cy, 40) * 0.6) * CHUNK, y = (cy + 0.2 + hash(seed, cx, cy, 50) * 0.6) * CHUNK, a = hash(seed, cx, cy, 60) * 6.283;
  return Array.from({ length: size }, (_, n) => n ? { x: x + Math.cos(a + n * 1.7) * 1.9, y: y + Math.sin(a + n * 1.7) * 1.9 } : { x, y });
}
