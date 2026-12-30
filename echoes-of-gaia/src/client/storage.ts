// Browser storage. Every read can fail (private mode, blocked storage, damaged data), and none of those may stop the game.
import { readSave, type Save } from '../sim/save.ts';
const K = { save: 'wildreach-solo', backup: 'wildreach-solo-backup', map: 'wildreach-map-', seat: 'wildreach-last-room', hero: 'wildreach-hero', active: 'wildreach-active', opts: 'wildreach-options', name: 'wildreach-name' };
const get = (s: () => Storage, k: string): unknown => { try { return JSON.parse(s().getItem(k) ?? 'null'); } catch { return null; } };
const put = (s: () => Storage, k: string, v: unknown): boolean => { try { if (v === null) s().removeItem(k); else s().setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const L = () => localStorage, T = () => sessionStorage;
/** The room this browser last had a place in. */
export interface Seat { code: string; name: string; at: number }
/** Our co-op hero lives on the server. This is the key to it, and what to show before connecting. */
export interface HeroKey { key: string; lv: number; home: number }
export type Active = { kind: 'solo'; /** Everything unlocked, nothing kept. */ practice?: boolean } | { kind: 'room'; code: string; name: string; token?: string };
export interface Options { quality: 'auto' | 0 | 1 | 2; stats: boolean }
export const store = {
  loadSolo: (): Save | null => readSave(get(L, K.save)),
  /** Data we cannot read (for example from a newer version) is kept aside, never silently overwritten. */
  saveSolo(s: Save): boolean { const raw = get(L, K.save); if (raw && !readSave(raw)) put(L, K.backup, raw); return put(L, K.save, s); },
  clearSolo() { put(L, K.save, null); put(L, K.map + 'solo', null); },
  loadMap: (id: string) => get(L, K.map + id), saveMap: (id: string, s: string | null) => put(L, K.map + id, s),
  seat(): Seat | null { const s = get(L, K.seat) as Seat | null; return s && /^[A-Z]{4}$/.test(s.code) && Date.now() - s.at < 6 * 3600e3 ? s : null; },
  setSeat: (s: Seat | null) => put(L, K.seat, s),
  hero(): HeroKey | null { const h = get(L, K.hero) as HeroKey | null; return h && typeof h.key === 'string' ? h : null; },
  /** A new key means the server knows no older hero, so what that hero had explored goes too. */
  setHero(key: string, lv?: number, home?: number) { const old = this.hero(), same = old?.key === key; if (!same) put(L, K.map + 'coop', null); return put(L, K.hero, { key, lv: lv ?? (same ? old.lv : 1), home: home ?? (same ? old.home : 0) }); },
  /** What this tab was doing, so a refresh goes straight back to it. */
  active: () => get(T, K.active) as Active | null, setActive: (a: Active | null) => put(T, K.active, a),
  options: (): Options => ({ quality: 'auto', stats: false, ...(get(L, K.opts) as object ?? {}) }), setOptions: (o: Options) => put(L, K.opts, o),
  name: () => String(get(L, K.name) ?? ''), setName: (n: string) => put(L, K.name, n),
};
