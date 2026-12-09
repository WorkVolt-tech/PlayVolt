// Soul Harvest — rebindable actions. Bindings use KeyboardEvent.code so they work on any keyboard layout.

export const ACTIONS = [
  { id: 'left', name: 'Move left' },
  { id: 'right', name: 'Move right' },
  { id: 'jump', name: 'Jump' },
  { id: 'down', name: 'Crouch / drop down' },
  { id: 'attack', name: 'Attack' },
  { id: 'dash', name: 'Dash (dodge)' },
  { id: 'skill1', name: 'Skill 1' },
  { id: 'skill2', name: 'Skill 2' },
  { id: 'skill3', name: 'Skill 3' },
  { id: 'skill4', name: 'Skill 4' },
  { id: 'skill5', name: 'Skill 5' },
  { id: 'hpPotion', name: 'Health potion' },
  { id: 'mpPotion', name: 'Mana potion' },
  { id: 'armory', name: 'Armory / menu' },
  { id: 'restart', name: 'Restart after death' },
];

export const DEFAULT_BINDS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['Space', 'KeyW'], down: ['KeyS', 'ArrowDown'],
  attack: ['KeyJ', ''], dash: ['KeyK', ''],   // no Shift: pressing it 5 times opens Windows' Sticky Keys prompt, which steals focus
  skill1: ['Digit1', ''], skill2: ['Digit2', ''], skill3: ['Digit3', ''], skill4: ['Digit4', ''], skill5: ['Digit5', ''],
  hpPotion: ['KeyH', ''], mpPotion: ['KeyG', ''], armory: ['KeyI', ''], restart: ['KeyR', ''],
};

const NAMES = { Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt', Enter: 'Enter', Tab: 'Tab', Backquote: '`',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps' };

export function keyLabel(code) {
  if (!code) return '—';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

const KEY = 'soulHarvest.binds.v1';
export function loadBinds() {
  const b = structuredClone(DEFAULT_BINDS);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) for (const a of ACTIONS) if (Array.isArray(saved[a.id])) b[a.id] = [saved[a.id][0] || '', saved[a.id][1] || ''];
    if (saved && saved.dash && saved.dash[0] === 'KeyK' && saved.dash[1] === 'ShiftLeft') b.dash = ['KeyK', ''];   // old default had Shift
  } catch (e) { /* storage unavailable */ }
  return b;
}
export function saveBinds(b) {
  try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) { /* storage unavailable */ }
}

// Assign `code` to action/slot; removes it from wherever else it was bound.
export function rebind(binds, action, slot, code) {
  const b = structuredClone(binds);
  if (code) for (const a of ACTIONS) b[a.id] = b[a.id].map(c => (c === code ? '' : c));
  b[action][slot] = code;
  return b;
}

export function codeMap(binds) {
  const m = {};
  for (const [action, codes] of Object.entries(binds)) for (const c of codes) if (c) (m[c] = m[c] || []).push(action);
  return m;
}

export function primaryLabel(binds, action) {
  return keyLabel(binds[action] && (binds[action][0] || binds[action][1]));
}
