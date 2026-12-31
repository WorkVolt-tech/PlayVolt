import { BEARDS, BODIES, BUILDS, DYES, EXTRAS, EYES, HAIRS, KEYS, MARKS, OUTFITS, SKINS, TINTS, anyLook, type Persona } from '../sim/looks.ts'; import { LOOKS } from './copy.ts'; import { sameLook } from './logic.ts';
type Key = keyof Persona; const dye = (d: readonly string[]) => `linear-gradient(135deg,${d[1]} 55%,${d[2]} 55%)`;
/** The words, or the colours, to choose from. */
const ROWS: Record<Key, { words: readonly string[]; dabs?: readonly string[] }> = { sex: { words: BODIES }, build: { words: BUILDS }, skin: { words: LOOKS.skins, dabs: SKINS }, hair: { words: HAIRS }, tint: { words: LOOKS.tints, dabs: TINTS }, eyes: { words: LOOKS.eyes, dabs: EYES }, mark: { words: MARKS }, beard: { words: BEARDS }, outfit: { words: OUTFITS }, dye: { words: DYES.map(d => d[0]), dabs: DYES.map(dye) }, extra: { words: EXTRAS } };
const PARTS: readonly (readonly [name: string, rows: readonly Key[]])[] = [[LOOKS.parts[0], ['sex', 'build', 'skin']], [LOOKS.parts[1], ['hair', 'tint', 'beard']], [LOOKS.parts[2], ['eyes', 'mark', 'extra']], [LOOKS.parts[3], ['outfit', 'dye']]];
/** Which group of choices is open, and whether it is best judged from close by. */
export interface Part { part: number; setPart: (n: number) => void } export const upClose = (part: number) => part === 1 || part === 2;
/** Every choice about how a hero looks. None of them changes what the hero can do. */
export function Choices({ l, set, part, setPart }: { l: readonly number[]; set: (l: readonly number[]) => void } & Part) {
  return <div className="mirror"><div className="tabs" role="tablist" aria-label={LOOKS.label}>{PARTS.map(([n], i) => <button key={n} role="tab" aria-selected={part === i} onClick={() => setPart(i)}>{n}</button>)}</div>
    {PARTS[part][1].map(k => { const at = KEYS.indexOf(k), { words, dabs } = ROWS[k]; return <div key={k} className="choice"><h3>{LOOKS.rows[k]}</h3><div className="chips" role="group" aria-label={LOOKS.rows[k]}>{words.map((n, i) => <button key={n} className={dabs ? 'dab' : undefined} style={dabs ? { background: dabs[i] } : undefined} aria-label={dabs ? n : undefined} title={dabs ? n : undefined} aria-pressed={l[at] === i} onClick={() => set(l.map((v, j) => j === at ? i : v))}>{dabs ? null : n}</button>)}</div></div>; })}
    <button className="quiet" onClick={() => set(anyLook())}>{LOOKS.any}</button></div>;
}
/** Changing the look of a hero who already has one: try things on, then keep them. */
export function Mirror({ now, draft, set, keep, once, part, setPart }: { now: readonly number[]; draft: readonly number[]; set: (l: readonly number[]) => void; keep: () => void; /** The one free visit. */ once: boolean } & Part) {
  const same = sameLook(now, draft); return <div className="trying">{once && <p>{LOOKS.once}</p>}<Choices l={draft} set={set} part={part} setPart={setPart} /><div className="pair"><button disabled={same} onClick={() => set(now)}>{LOOKS.undo}</button><button className="primary" disabled={same} onClick={keep}>{LOOKS.keep}</button></div></div>;
}
