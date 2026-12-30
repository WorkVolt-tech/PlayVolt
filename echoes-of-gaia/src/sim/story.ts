// What one hero has lived through. It belongs to that hero alone, also in a room. Replaced, never changed in place.
import { FOLK } from './folk.ts';
export interface Story { /** Villagers spoken to, as bits in the order of FOLK. */ met: number; /** Bought today: the day first, then the keys of wares. */ sold: number[] }
export const newStory = (): Story => ({ met: 0, sold: [0] });
const whole = (v: unknown, lo: number, hi: number, or: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? v as number : or;
export function readStory(raw: unknown): Story {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, sold = Array.isArray(s.sold) ? s.sold : [];
  return { met: whole(s.met, 0, 2 ** FOLK.length - 1, 0), sold: [whole(sold[0], 0, 1e7, 0), ...sold.slice(1, 100).filter(k => whole(k, 1, FOLK.length * 16, 0))] as number[] };
}
/** Has this been bought today? */
export const soldOut = (s: Story, day: number, key: number) => key > 0 && s.sold[0] === day && s.sold.indexOf(key, 1) > 0;
export const bought = (s: Story, day: number, key: number): Story => ({ ...s, sold: s.sold[0] === day ? [...s.sold, key] : [day, key] });
/** Someone who has not met us yet has something to say. */
export const hasNews = (s: Story, who: number) => !(s.met >> who & 1);
