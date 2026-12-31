// Draws figures away from the game's own thread, so a new pose never costs a frame.
import { drawFigure, type Persona } from './figure.ts'; import type { Anim } from '../hero.ts';
export interface Order { id: string; key: number; who: Persona; a: Anim; t: number; yaw: number; arm: number; cls: number; px: number } export interface Done { id: string; key: number; color: Uint8ClampedArray; normal: Uint8Array }
/** Normals need two numbers of three: they always face the viewer. */
export function paint(o: Order): Done { const r = drawFigure(o.who, o.a, o.t, o.yaw, o.arm, o.cls, o.px).render(), n = r.normal.length / 4, normal = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { normal[i * 2] = r.normal[i * 4]; normal[i * 2 + 1] = r.normal[i * 4 + 1]; } return { id: o.id, key: o.key, color: r.color, normal }; }
if (typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self) self.onmessage = (e: MessageEvent<Order>) => { const d = paint(e.data); (self as unknown as Worker).postMessage(d, [d.color.buffer, d.normal.buffer] as Transferable[]); };
