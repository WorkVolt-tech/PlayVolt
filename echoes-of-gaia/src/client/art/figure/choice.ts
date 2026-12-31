// Which figure this browser shows, while the new look is being judged. Kept on this device only: nothing about it is
// sent to anyone or written into a hero's save.
import { CHOICES, MAN, WOMAN, type Persona } from './figure.ts'; import { readLook } from '../../../sim/classes.ts';
/** Off in every build that testers and players get. */
export const NEW_LOOK = Boolean(import.meta.env?.VITE_WILDREACH_FIGURES);
const KEY = 'wildreach-figure'; export interface Choice { on: boolean; who: Persona }
/** Damaged or older notes never break anything: whatever cannot be read takes its usual value. */
export function readChoice(v: unknown): Choice { const o = (v ?? {}) as { on?: unknown; who?: Partial<Record<keyof Persona, unknown>> }, base = o.who?.sex === 1 ? WOMAN : MAN, who = { ...base }; for (const k of Object.keys(CHOICES) as (keyof Persona)[]) { const n = o.who?.[k]; if (Number.isInteger(n) && (n as number) >= 0 && (n as number) < CHOICES[k]) who[k] = n as number; } return { on: o.on !== false, who }; }
let now: Choice | null = null;
export const choice = (): Choice => { if (!now) { let v: unknown = null; try { v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* blocked or damaged */ } now = readChoice(v); } return now; };
export const setChoice = (c: Choice) => { now = c; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* blocked: it lasts until the page closes */ } };
/** Someone else's figure, until looks are shared: made from their class and colours, and the same on every screen. */
export function guise(look: number): Persona { const [cls, style, tone] = look < 0 ? [0, 0, 0] : readLook(look), base = (cls + style + tone) & 1 ? WOMAN : MAN; return { ...base, build: [1, 2, 0, 0, 1, 2][cls] ?? 1, skin: [1, 3, 4, 0][tone] ?? 1, hair: (cls * 3 + style * 2 + tone) % CHOICES.hair, tint: (cls + tone * 2) % 7, eyes: (cls + tone) % CHOICES.eyes, outfit: [0, 1, 0, 2, 0, 1][cls] ?? 0, dye: (cls + tone) % CHOICES.dye }; }
