// Browser storage. Every read can fail (private mode, blocked storage, damaged data), and none of those may stop the game.
import { readBinds, type Binds } from './binds.ts'; import { SAVE_VERSION, isNewer, readSave, type Save } from '../sim/save.ts';
const K = { save: 'wildreach-solo', backup: 'wildreach-solo-backup', map: 'wildreach-map-', seat: 'wildreach-last-room', trip: 'wildreach-last-visit', hero: 'wildreach-hero', active: 'wildreach-active', at: 'wildreach-hero-at-', opts: 'wildreach-options', name: 'wildreach-name' };
const get = (s: () => Storage, k: string): unknown => { try { return JSON.parse(s().getItem(k) ?? 'null'); } catch { return null; } };
const put = (s: () => Storage, k: string, v: unknown): boolean => { try { if (v === null) s().removeItem(k); else s().setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const L = () => localStorage, T = () => sessionStorage;
/** The room this browser last had a place in. */
export interface Seat { code: string; name: string; at: number; /** Which of our co-op heroes sits there. */ hero?: number }
export interface Trip { code: string; name: string; at: number; visit: number; token: string }
/** Our co-op hero lives on the server. This is the key to it, and what to show before connecting. */
export interface HeroKey { key: string; lv: number; home: number; /** From packLook. */ look?: string | number }
/** Heroes one browser can keep, for solo and for co-op each. */
export const HEROES = 6;
/** The first hero keeps the name it had before there could be more. */
const nth = (k: string, i: number) => i ? k + '-' + i : k, SLOTS = Array.from({ length: HEROES }, (_, i) => i);
export type Mode = 'solo' | 'coop';
export type Active = { kind: 'solo'; /** Everything unlocked, nothing kept. */ practice?: boolean; hero?: number; /** Class of a ready-made hero for looking at one place. Nothing kept. */ trial?: number } | { kind: 'room'; code: string; name: string; token?: string; hero?: number; /** Class of a ready-made hero, in a room made for a visit. Nothing kept. */ visit?: number };
export interface Options { quality: 'auto' | 0 | 1 | 2; stats: boolean; /** Keys and buttons the player chose. */ binds: Binds }
export const store = {
  /** Which hero was played last. */
  last: (m: Mode) => { const n = get(L, K.at + m); return typeof n === 'number' && SLOTS.includes(n) ? n : 0; }, setLast: (m: Mode, i: number) => put(L, K.at + m, i),
  /** The first free place for another hero, or -1. */
  free: (m: Mode) => SLOTS.findIndex(i => !(m === 'solo' ? get(L, nth(K.save, i)) : store.hero(i))),
  solos: () => SLOTS.flatMap(i => { const save = store.loadSolo(i); return save ? [{ i, save }] : []; }), heroes: () => SLOTS.flatMap(i => { const hero = store.hero(i); return hero ? [{ i, hero }] : []; }),
  loadSolo: (i = 0): Save | null => readSave(get(L, nth(K.save, i))),
  /** Heroes here that a newer version of the game saved. They are left alone until this page is that version too. */
  ahead: () => SLOTS.filter(i => isNewer(get(L, nth(K.save, i)))),
  /** A newer version's hero is never written over, and damaged data is kept aside. The last save of an older version stays beside the new one. */
  saveSolo(s: Save, i = 0): boolean { const at = nth(K.save, i), raw = get(L, at); if (isNewer(raw)) return false; if (raw && !readSave(raw)) put(L, nth(K.backup, i), raw); const v = (raw as Save | null)?.v; if (v && v < SAVE_VERSION) put(L, nth(`${K.save}-v${v}`, i), raw); return put(L, at, s); },
  clearSolo(i = 0) { put(L, nth(K.save, i), null); for (let v = 1; v < SAVE_VERSION; v++) put(L, nth(`${K.save}-v${v}`, i), null); put(L, K.map + nth('solo', i), null); },
  mapKey: (m: Mode, i = 0) => nth(m, i),
  loadMap: (id: string) => get(L, K.map + id), saveMap: (id: string, s: string | null) => put(L, K.map + id, s),
  seat(): Seat | null { const s = get(L, K.seat) as Seat | null; return s && /^[A-Z]{4}$/.test(s.code) && Date.now() - s.at < 6 * 3600e3 ? s : null; },
  setSeat: (s: Seat | null) => put(L, K.seat, s),
  /** The co-op visit this browser last had a place in. Kept apart, so a visit never touches our own heroes or rooms. */
  trip(): Trip | null { const s = get(L, K.trip) as Trip | null; return s && /^[A-Z]{4}$/.test(s.code) && typeof s.token === 'string' && Number.isInteger(s.visit) && Date.now() - s.at < 6 * 3600e3 ? s : null; },
  setTrip: (s: Trip | null) => put(L, K.trip, s),
  hero(i = 0): HeroKey | null { const h = get(L, nth(K.hero, i)) as HeroKey | null; return h && typeof h.key === 'string' ? h : null; },
  /** A new key means the server knows no older hero, so what that hero had explored goes too. */
  setHero(i: number, key: string, now: { lv?: number; home?: number; look?: string | number } = {}) { const old = store.hero(i), same = old?.key === key; if (!same) put(L, K.map + nth('coop', i), null); return put(L, nth(K.hero, i), { lv: 1, home: 0, ...(same ? old : {}), ...now, key }); },
  /** What this tab was doing, so a refresh goes straight back to it. */
  active: (): Active | null => { const a = get(T, K.active) as Active | null; return a?.kind === 'solo' && !a.practice && a.trial === undefined && store.ahead().includes(a.hero ?? 0) ? null : a; }, setActive: (a: Active | null) => put(T, K.active, a),
  options: (): Options => { const o = get(L, K.opts) as Partial<Options> | null; return { quality: 'auto', stats: false, ...(o ?? {}), binds: readBinds(o?.binds) }; }, setOptions: (o: Options) => put(L, K.opts, o),
  name: () => String(get(L, K.name) ?? ''), setName: (n: string) => put(L, K.name, n),
};
