// Draws people away from the game's own thread, so a new pose never costs a frame.
import { drawHero } from '../heroic/hero.ts'; import { drawVillager, type Doing } from './people.ts'; import { readLook } from '../../../sim/looks.ts'; import type { Anim } from '../hero.ts'; import { picture } from '../picture.ts';
/** of: a hero's look from lookOf, or a villager's place in FOLK. */
export interface Order { id: string; key: number; of: string | number; a: Anim | 'work'; t: number; yaw: number; arm: number; px: number } export interface Done { id: string; key: number; color: Uint8ClampedArray; normal: Uint8Array }
/** Anyone, in one pose. */
export const easelOf = (o: Pick<Order, 'of' | 'a' | 't' | 'yaw' | 'arm' | 'px'>) => { if (typeof o.of === 'number') return drawVillager(o.of, o.a as Doing, o.t, o.yaw, o.px); const { who, cls, worn } = readLook(o.of); return drawHero(who, o.a as Anim, o.t, o.yaw, o.arm, Math.max(0, cls), o.px, worn); };
/** A pose for the world, or a drawing for a menu (no id), which counts its rows from the top and shows no light. */
export function paint(o: Order): Done { const e = easelOf(o), r = e.render(); return { id: o.id, key: o.key, ...(o.id ? picture(r, e.w) : { color: r.color, normal: new Uint8Array(0) }) }; }
if (typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self) self.onmessage = (e: MessageEvent<Order>) => { const d = paint(e.data); (self as unknown as Worker).postMessage(d, [d.color.buffer, d.normal.buffer] as Transferable[]); };
