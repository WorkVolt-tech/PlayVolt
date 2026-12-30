// What happens in the Ringworks: its keepers, levers, lamps, chests, fires and the Quenchmother.
// The layout is in ringworks.ts; fighting is the same as everywhere else and stays in Sim.
import { BOSS, newElder, elderId, newEnemy, notice, packOf, setMood, daze, type Enemy } from './creatures.ts';
import { BIT, COFFERS, GONG_R, HATCH, KEEPER, LAMPS, LEVERS, LIFT, PACKS, PLATES, PLATE_R, POOLS, SPOUT, STAIR, VENT, arrive, dryBit, floorAt, inDen, keeperId, leaveTo, poolAt, under, ventAt } from './ringworks.ts';
import { DT, HZ, invulnerable, moveTo, type Player } from './player.ts'; import { natural } from './skills.ts'; import { petHp } from './kin.ts'; import { ORB } from './creatures.ts';
import { FOES } from './quests.ts'; import { piece, reward, ringwrought } from './items.ts'; import type { Sim } from './sim.ts';
/** The quest that puts the key in someone's hand. */
export const KEY_QUEST = 42;
export const hasKey = (p: Player) => p.story.done.includes(KEY_QUEST) || p.story.on.some(l => l[0] === KEY_QUEST && l[1] > 0);
/** Her place in FOES. */
export const MOTHER = FOES.findIndex(f => f.boss);
/** Seconds: how long her shell stays cracked, how long a used pool is dry, how long the place waits before it closes up. */
export const BARE = 12, DRY_FOR = [16, 14, 10], EMPTY = 5;
const REACH = 1.9, PARTY = 0.4, TOUGH = 1.4;
const near = (p: { x: number; y: number }, q: { x: number; y: number }, r = REACH) => Math.hypot(p.x - q.x, p.y - q.y) < r;

export class Works {
  private s: Sim; readonly beaten = new Set<number>(); private killed = new Set<string>(); private met = new Set<number>(); private due = new Map<number, number>(); private dry = [0, 0, 0, 0]; private empty = 0; private shot = 0;
  constructor(s: Sim) { this.s = s; }
  get gates() { return this.s.world.gates; } set gates(n: number) { this.s.world.gates = n; }
  has(bit: number) { return (this.gates & bit) === bit; }
  private here() { return [...this.s.players.values()].filter(p => under(p.x)); }
  /** May this hero go down? With the key, or behind someone who has it and is there already. */
  mayEnter(p: Player) { return this.s.practice > 0 || hasKey(p) || this.here().some(hasKey); }

  /** The use button. True when it did something, or when there was something here that would not budge. */
  use(p: Player): boolean {
    if (near(p, HATCH, 2.4)) { if (!this.mayEnter(p)) { this.s.say('locked', HATCH, 0, p.id); return true; } if (this.s.fighting(p)) return true; moveTo(p, arrive(p.id)); this.s.say('below', p, 1, p.id); return true; }
    if (!under(p.x)) return false;
    if (near(p, STAIR, 2.2) || (this.has(BIT.mother) && near(p, LIFT, 2.2))) { if (!this.s.fighting(p)) { moveTo(p, leaveTo(p.id)); this.s.say('below', p, 0, p.id); } return true; }
    const l = LEVERS.findIndex(l => near(p, l));
    if (l >= 0 && !this.has(LEVERS[l].bit)) { if (LEVERS[l].keepers.some(k => !this.beaten.has(k))) this.s.say('locked', LEVERS[l], 1, p.id); else { this.gates |= LEVERS[l].bit; this.s.say('lever', LEVERS[l], l, p.id); } return true; }
    const c = COFFERS.findIndex(c => near(p, c)); if (c >= 0 && !(p.coffers & 1 << c)) { this.open(p, c); return true; }
    const b = LAMPS.find(b => near(p, b, 2.2)); if (b && !this.s.fighting(p)) { p.hp = p.maxHp; p.mp = p.maxMp; const pet = this.s.pet(p); if (pet && !p.fall) p.vigor = petHp(pet); this.s.say('lamp', b, 1, p.id); return true; }
    return false;
  }
  private open(p: Player, c: number) {
    p.coffers |= 1 << c; const q = COFFERS[c], dice = () => this.s.random(), secret = q.secret >= 0; this.s.say('coffer', q, c, p.id); if (this.s.practice) return;
    this.s.stuff(p, secret ? [[0, 40], [1, 6], [2, 2]] : [[0, 24], [1, 4]]); this.s.leave(p, secret ? piece(p.b.k, c % 5, 17, dice) : reward(p.b.k, 17, dice), q.x, q.y + 1.1);
  }
  /** A creature of this place has been beaten. */
  fallen(e: Enemy) {
    if (e.foe0 === MOTHER) { this.gates |= BIT.mother; this.gates &= ~(dryBit(0) * 15); this.s.say('open', LIFT, 0); for (const p of this.here()) if (inDen(p.x, p.y) && !this.s.practice) { const dice = () => this.s.random(), worn = p.b.g.map(g => g?.b), slots = [0, 1, 2, 3, 4].filter(k => !worn.includes(ringwrought(k)) && !p.bag.some(q => q.b === ringwrought(k))), slot = slots.length ? slots[Math.floor(dice() * slots.length)] : Math.floor(dice() * 5); this.s.leave(p, piece(p.b.k, slot, 18, dice), e.x, e.y + 0.8); this.s.leave(p, reward(p.b.k, 18, dice), e.x + 0.9, e.y); this.s.stuff(p, [[0, 60], [1, 10], [2, 4]]); } return; }
    if (Number(e.id.split(',')[2]) < KEEPER) return; this.killed.add(e.id); const k = Number(e.id.split(',')[1]), pack = PACKS[k];
    if (pack.who.some((_, n) => !this.killed.has(keeperId(k, n)))) return; this.beaten.add(k); if (!pack.bit) return;
    if (PACKS.every((q, i) => q.bit !== pack.bit || this.beaten.has(i))) { this.gates |= pack.bit; this.s.say('open', e, 1); }
  }
  /** Cold water on hot iron: the shell cracks, and whoever wore it stands stunned. */
  quench(e: Enemy) {
    e.clad = false; const boss = e.foe0 === MOTHER; this.s.forget(e.id); daze(e, boss ? 150 : 110); this.s.say('quench', e, boss ? 1 : 0); if (!boss) return; e.bare = BARE * HZ; e.poise = 1e9;
    const k = poolAt(e.x, e.y); if (k >= 0) { this.gates |= dryBit(k); this.dry[k] = this.s.tick + DRY_FOR[Math.min(2, e.called)] * HZ; }
  }
  /** She tips her own fire over whoever is in the room: three times, each where they stand. */
  pour(e: Enemy) {
    for (const wait of [0, 24, 48]) this.s.after(wait, () => { if (!this.s.enemies.has(e.id) || e.mood === 'stun') return; for (const p of this.here()) if (p.act !== 'down' && inDen(p.x, p.y)) { const { x, y } = p, key = `pour${this.s.tick}/${p.id}`; this.s.say('mark', p, 54, -1, { r: 1.5 }); this.s.after(54, () => { this.s.hazard(x, y, 1.5, e.atk * 0.9, key); this.s.say('spill', { x, y }, 0, -1, { r: 1.5 }); }); } });
  }
  /** At two thirds and one third: helpers come, and in the end two of the four pools run dry for good. */
  worsen(e: Enemy) { if (e.called === 2) { const wet = [0, 1, 2, 3].sort((a, b) => Math.hypot(POOLS[a].x - e.x, POOLS[a].y - e.y) - Math.hypot(POOLS[b].x - e.x, POOLS[b].y - e.y)).slice(0, 2); for (const k of wet) { this.gates |= dryBit(k); this.dry[k] = Infinity; } } }

  step() {
    const ps = this.here(), s = this.s;
    if (!ps.length) { if ((this.gates || this.beaten.size || this.killed.size || this.met.size) && ++this.empty > EMPTY * HZ) this.reset(); return; } this.empty = 0;
    for (const p of ps) {
      for (const l of LAMPS) if (!this.has(l.bit) && near(p, l, 3.5) && p.act !== 'down') { this.gates |= l.bit; s.say('lamp', l, 0, p.id); }
      if (floorAt(p.x, p.y) !== 'grate' || invulnerable(p) || p.air) continue; const t = s.tick - (s.lag.get(p.id) ?? 0);
      if (ventAt(p.x, p.y, t) === 2) s.scald(p, `vent${Math.floor((t + 1e6) / (VENT.turn / 2))}`, 15);
    }
    if (!this.has(BIT.plates)) { const down = (q: { x: number; y: number }) => ps.some(p => p.act !== 'down' && !p.air && near(p, q, PLATE_R)) || [...s.bolts.values()].some(b => b.kind === 'image' && near(b, q, PLATE_R)); if (PLATES.every(down)) { this.gates |= BIT.plates; s.say('open', PLATES[1], 2); } }
    if (!this.has(BIT.gong) && s.tick - this.shot >= SPOUT.every && LEVERS[3].keepers.every(k => this.beaten.has(k)) && ps.some(p => Math.abs(p.x - SPOUT.x) < SPOUT.lane && p.y > SPOUT.from && p.y < SPOUT.to)) { this.shot = s.tick; s.launch(SPOUT.x, SPOUT.y + 0.8, 0, ORB.speed, 'spout', 16); s.say('spit', SPOUT); }
    for (const o of s.orbs.values()) if (o.own >= 0 && !this.has(BIT.gong) && Math.hypot(o.x - SPOUT.x, o.y - SPOUT.y) < GONG_R + 0.4) { this.gates |= BIT.gong; s.orbs.delete(o.id); s.say('open', SPOUT, 3, o.own); }
    this.dry.forEach((t, k) => { if (t && s.tick >= t) { this.dry[k] = 0; this.gates &= ~dryBit(k); } });
    this.mother(ps); if (s.tick % 15 === 2) this.populate(ps);
  }
  /** A hard shove at the cracked wall. */
  shove(x: number, y: number, by: number) { const at = { x: 2074.5, y: 81 }; if (this.has(BIT.cracked) || !near({ x, y }, at, 2)) return; this.gates |= BIT.cracked; this.s.say('open', at, 4, by); }
  private mother(ps: Player[]) {
    const s = this.s, id = elderId(MOTHER), e = s.enemies.get(id), inside = ps.filter(p => inDen(p.x, p.y) && p.act !== 'down');
    if (!e) { if (!this.has(BIT.mother) && inside.length) { const m = newElder(MOTHER, ps.length); m.clad = true; s.enemies.set(id, m); s.say('rises', m, MOTHER); this.calm(); } return; }
    if (e.bare && !--e.bare) { if (e.mood === 'stun') e.bare = 1; else { e.clad = true; e.poise = 1e9; s.say('reheat', e); } }
    if (e.poise < 1e8) e.poise = 1e9;                                                         // only water stops her
    if (!inside.length && e.mood !== 'idle' && e.mood !== 'lunge') { s.forget(e.id); e.foe = -1; e.home = true; setMood(e, 'idle'); }
    if (e.mood === 'idle' && e.hp === e.maxHp && (!e.clad || this.dry.some(Boolean))) { e.clad = true; e.bare = 0; this.calm(); } if (e.mood === 'idle' && inside.length && e.t > 40) { e.home = false; notice(s, e, inside[0].id); }
  }
  private calm() { this.dry = [0, 0, 0, 0]; this.gates &= ~(dryBit(0) * 15); }
  private populate(ps: Player[]) {
    PACKS.forEach((pack, k) => {
      if (this.beaten.has(k)) return; if (pack.after !== undefined) { if (!this.beaten.has(pack.after)) return; if (!this.due.has(k)) this.due.set(k, this.s.tick + 50); if (this.s.tick < this.due.get(k)!) return; }
      const heart = pack.who[0]; if (!ps.some(p => near(p, heart, 26))) return; const first = !this.met.has(k); this.met.add(k);
      pack.who.forEach((q, n) => { const id = keeperId(k, n); if (this.killed.has(id) || this.s.enemies.has(id)) return; const e = newEnemy(id, q.kind, q.x, q.y, this.s.practice || pack.lv, natural(q.kind)); e.clad = Boolean(q.clad); e.maxHp = e.hp = Math.round(e.hp * TOUGH * (1 + PARTY * (ps.length - 1))); this.s.enemies.set(id, e); if (first && pack.after !== undefined) { this.s.say('climbs', e); const foe = ps.filter(p => p.act !== 'down').sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (foe && near(foe, e, 14)) notice(this.s, e, foe.id); } });
    });
  }
  /** Nobody is left: the place closes up behind them. */
  reset() { this.gates = 0; this.beaten.clear(); this.killed.clear(); this.met.clear(); this.due.clear(); this.dry = [0, 0, 0, 0]; this.empty = this.shot = 0; for (const e of [...this.s.enemies.values()]) if (under(e.x)) { this.s.forget(e.id); this.s.enemies.delete(e.id); } }
}
export { BOSS, packOf, DT };
