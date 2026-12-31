// Which key or button does what. The player may change all of it, except the way into the menu.
import { BTN } from '../sim/player.ts';
export type Act = 'up' | 'left' | 'down' | 'right' | 'attack' | 'block' | 'dodge' | 'use' | 'swap' | 's1' | 's2' | 's3' | 'ride' | 'map' | 'hero' | 'notes' | 'shift';
export type Kind = 'keys' | 'pad';
/** Codes for each action. Keys by their place on the keyboard (KeyboardEvent.code) and mouse buttons as Mouse0. On a controller the button's number, with an m before it when the shift button is held too. */
export type Map1 = Record<Act, readonly string[]>;
export type Binds = Record<Kind, Map1>;
export const MASK: Partial<Record<Act, number>> = { attack: BTN.attack, block: BTN.block, dodge: BTN.dodge, use: BTN.use, swap: BTN.swap, s1: BTN.s1, s2: BTN.s2, s3: BTN.s3, ride: BTN.ride };
/** The order they are shown in. shift is only for controllers: held, it gives the other buttons a second use. */
export const ACTS: Record<Kind, readonly Act[]> = { keys: ['up', 'left', 'down', 'right', 'attack', 'block', 'dodge', 'use', 'swap', 's1', 's2', 's3', 'ride', 'map', 'hero', 'notes'], pad: ['attack', 'block', 'dodge', 'use', 'shift', 'swap', 's1', 's2', 's3', 'ride', 'map', 'hero', 'notes', 'up', 'left', 'down', 'right'] };
export const DEFAULTS: Binds = {
  keys: { up: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], down: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'], attack: ['KeyJ', 'Mouse0', 'KeyZ'], block: ['KeyK', 'Mouse2', 'ShiftLeft', 'KeyX'], dodge: ['Space', 'KeyL', 'KeyC'], use: ['KeyE', 'KeyF', 'Enter'], swap: ['KeyQ', 'KeyI'], s1: ['Digit1', 'KeyU'], s2: ['Digit2', 'KeyO'], s3: ['Digit3', 'KeyP'], ride: ['KeyR'], map: ['KeyM'], hero: ['KeyT'], notes: ['KeyN'], shift: [] },
  pad: { up: ['12'], left: ['14'], down: ['13'], right: ['15'], attack: ['2', '7'], block: ['4', '6'], dodge: ['0', '1'], use: ['3'], swap: ['m3'], s1: ['m2'], s2: ['m0'], s3: ['m1'], ride: ['10'], map: ['8'], hero: [], notes: [], shift: ['5'] },
};
export const MOST = 4;
/** These may go without: the menu leads to the same pages, and the stick always moves. */
const SPARE: Record<Kind, readonly Act[]> = { keys: ['map', 'hero', 'notes', 'shift'], pad: ['map', 'hero', 'notes', 'up', 'left', 'down', 'right'] };
export const PAD_MENU = 9;
/** Can this be chosen? Escape and the menu button always open the menu, and the browser needs some keys for itself. */
export const allowed = (kind: Kind, code: string) => kind === 'pad' ? /^m?([0-8]|1[0-5])$/.test(code) : /^Mouse[012]$/.test(code) || (/^[A-Z][A-Za-z0-9]+$/.test(code) && !/^(Mouse|Escape|Tab|CapsLock|Control|Alt|Meta|OS|F\d|PrintScreen|ScrollLock|Pause|NumLock|ContextMenu|Browser|Media|Audio|Launch|Power|Sleep|WakeUp|Fn|Unidentified)/.test(code));
export type Change = { binds: Binds; /** What happened, for the message. */ did: 'set' | 'removed' | 'same'; /** Who had it before, and what they got instead. */ from?: Act; got?: string } | { no: 'reserved' | 'last' | 'shift'; from?: Act };
/** Puts a key on an action, in the place of the one at `slot`, or as one more with -1. The same key again takes it off. Whoever had the key gets the old one in exchange. */
export function assign(b: Binds, kind: Kind, act: Act, slot: number, code: string): Change {
  if (!allowed(kind, code)) return { no: 'reserved' }; const m = b[kind], mine = m[act], old = mine[slot], put = (n: Partial<Map1>): Binds => ({ ...b, [kind]: { ...m, ...n } });
  if (mine.includes(code)) return code === old && (mine.length > 1 || SPARE[kind].includes(act)) ? { binds: put({ [act]: mine.filter(c => c !== code) }), did: 'removed' } : { binds: b, did: 'same' };
  if (act === 'shift') { // the two buttons trade places everywhere, or some pairs could no longer be pressed
    if (code[0] === 'm') return { no: 'shift' }; const was = mine[0], from = ACTS.pad.find(a => a !== 'shift' && m[a].includes(code)), n = Object.fromEntries(ACTS.pad.map(a => [a, a === 'shift' ? [code] : m[a].map(c => c === code ? was : c === 'm' + code ? 'm' + was : c)])) as Partial<Map1>;
    return { binds: put(n), did: 'set', ...(from ? { from, got: was } : {}) }; }
  if (kind === 'pad' && code.replace('m', '') === m.shift[0]) return { no: 'shift' };
  const from = ACTS[kind].find(a => a !== act && m[a].includes(code)); if (from && !old && m[from].length === 1 && !SPARE[kind].includes(from)) return { no: 'last', from };
  return { binds: put({ [act]: old ? mine.map(c => c === old ? code : c) : [...mine, code].slice(-MOST), ...(from ? { [from]: old ? m[from].map(c => c === code ? old : c) : m[from].filter(c => c !== code) } : {}) }), did: 'set', ...(from ? { from, ...(old ? { got: old } : {}) } : {}) };
}
/** Reads saved choices. Whatever is missing, twice or not possible falls back, so nobody ends up without a way to act. */
export function readBinds(raw: unknown): Binds {
  const one = (kind: Kind): Map1 => {
    const src = (raw as Record<string, Record<string, unknown>> | null | undefined)?.[kind]; if (!src || typeof src !== 'object') return DEFAULTS[kind]; const taken = new Set<string>(), out = { ...DEFAULTS[kind] } as Record<Act, readonly string[]>, take = (l: readonly unknown[]) => l.filter((c): c is string => typeof c === 'string' && allowed(kind, c) && !taken.has(c) && Boolean(taken.add(c))).slice(0, MOST);
    if (kind === 'pad') { const s = Array.isArray(src.shift) && typeof src.shift[0] === 'string' && src.shift[0][0] !== 'm' && allowed('pad', src.shift[0]) ? src.shift[0] : DEFAULTS.pad.shift[0]; out.shift = [s]; taken.add(s).add('m' + s); }
    const rest = ACTS[kind].filter(a => a !== 'shift'); for (const a of rest) if (Array.isArray(src[a])) out[a] = take(src[a] as unknown[]);
    for (const a of rest) if (!Array.isArray(src[a]) || (!out[a].length && !SPARE[kind].includes(a))) out[a] = take(DEFAULTS[kind][a]);
    return rest.some(a => !out[a].length && !SPARE[kind].includes(a)) ? DEFAULTS[kind] : out;
  };
  return { keys: one('keys'), pad: one('pad') };
}
export const changed = (b: Binds, kind: Kind) => ACTS[kind].some(a => b[kind][a].join() !== DEFAULTS[kind][a].join());

// ---- names
let letters: { get(code: string): string | undefined } | null = null, sony = false;
/** Browsers that know the keyboard's layout tell us what is printed on each key. The others show the American one. */
if (typeof navigator !== 'undefined') void (navigator as unknown as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then(m => { letters = m; }, () => {});
/** Remembers what the controller calls its buttons. */
export const meet = (id: string) => { sony = /054c|playstation|dualshock|dualsense/i.test(id); };
const NAMES: Record<string, [long: string, short: string]> = { Space: ['Space', 'Space'], Enter: ['Enter', 'Enter'], Backspace: ['Backspace', 'Back'], ArrowUp: ['Up arrow', '↑'], ArrowDown: ['Down arrow', '↓'], ArrowLeft: ['Left arrow', '←'], ArrowRight: ['Right arrow', '→'], ShiftLeft: ['Left Shift', 'Shift'], ShiftRight: ['Right Shift', 'Shift'], Mouse0: ['Left click', 'Click'], Mouse1: ['Middle click', 'M click'], Mouse2: ['Right click', 'R click'], PageUp: ['Page Up', 'PgUp'], PageDown: ['Page Down', 'PgDn'], Minus: ['-', '-'], Equal: ['=', '='], BracketLeft: ['[', '['], BracketRight: [']', ']'], Semicolon: [';', ';'], Quote: ["'", "'"], Backquote: ['`', '`'], Backslash: ['\\', '\\'], Comma: [',', ','], Period: ['.', '.'], Slash: ['/', '/'] };
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], SONY = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', ...XBOX.slice(10)];
export const padName = (n: number, short = false) => !short && (n === 10 || n === 11) ? `${n === 10 ? 'Left' : 'Right'} stick press` : (sony ? SONY : XBOX)[n] ?? `Button ${n}`;
export function nameOf(kind: Kind, code: string, short = false, b: Binds = binds): string {
  if (kind === 'pad') return code[0] === 'm' ? `${padName(Number(b.pad.shift[0]))}${short ? ' ' : ' + '}${padName(Number(code.slice(1)), short)}` : padName(Number(code), short);
  const q = NAMES[code], seen = /^(Key|Digit|Minus|Equal|Bracket|Semicolon|Quote|Back[qs]|Comma|Period|Slash|Intl)/.test(code) ? letters?.get(code) : undefined; if (seen) return seen.toUpperCase(); if (q) return q[short ? 1 : 0];
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/(\w)([A-Z])/g, '$1 $2');
}
/** The choices in force. */
export let binds: Binds = DEFAULTS;
export const setBinds = (b: Binds) => { binds = b; };
/** What to press for something, short enough for a prompt. */
export const press = (device: string, act: Act) => { const kind = device === 'pad' ? 'pad' : 'keys', c = binds[kind][act][0]; return c ? nameOf(kind, c, true) : ''; };
/** On while the controls page waits for a key or button, so nothing else reacts to it. */
export const waiting = { on: false };
/** Buttons down on any controller. */
export function padDown(): Set<number> { const s = new Set<number>(); for (const g of (typeof navigator === 'undefined' ? null : navigator.getGamepads?.()) ?? []) if (g?.connected) { meet(g.id ?? ''); g.buttons.forEach((q, i) => { if (q?.pressed) s.add(i); }); } return s; }
