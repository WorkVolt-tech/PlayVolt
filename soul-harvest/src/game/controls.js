// Soul Harvest — rebindable actions. Bindings use KeyboardEvent.code so they work on any keyboard layout.

export const ACTIONS = [
  { id: 'left', name: 'Move left' },
  { id: 'right', name: 'Move right' },
  { id: 'up', name: 'Up (aim up / up attack / twice: reload gun)' },
  { id: 'jump', name: 'Jump' },
  { id: 'down', name: 'Crouch / drop down' },
  { id: 'attack', name: 'Attack' },
  { id: 'dash', name: 'Defense (Dash / Guard / Slide…)' },
  { id: 'skill1', name: 'Skill 1' },
  { id: 'skill2', name: 'Skill 2' },
  { id: 'hpPotion', name: 'Health potion' },
  { id: 'mpPotion', name: 'Mana potion' },
  { id: 'armory', name: 'Armory / menu' },
  { id: 'map', name: 'World map' },
  { id: 'equipmentSet', name: 'Switch equipment set (Lv 50)' },
  { id: 'restart', name: 'Restart after death' },
];

export const DEFAULT_BINDS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], jump: ['Space', ''], down: ['KeyS', 'ArrowDown'],
  attack: ['KeyJ', ''], dash: ['KeyK', ''],   // no Shift: pressing it 5 times opens Windows' Sticky Keys prompt, which steals focus
  skill1: ['Digit1', 'KeyU'], skill2: ['Digit2', 'KeyL'],
  hpPotion: ['KeyH', ''], mpPotion: ['KeyG', ''], armory: ['KeyI', ''], map: ['KeyM', ''], equipmentSet: ['KeyX', ''], restart: ['KeyR', ''],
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
    // Existing custom controls take precedence over the newly introduced default.
    if(saved&&!Array.isArray(saved.equipmentSet)&&ACTIONS.some(a=>a.id!=='equipmentSet'&&b[a.id].includes('KeyX')))b.equipmentSet=['',''];
    if (saved && saved.dash && saved.dash[0] === 'KeyK' && saved.dash[1] === 'ShiftLeft') b.dash = ['KeyK', ''];   // old default had Shift
    if (saved && !saved.up) {                       // before Up existed, W was a second jump key: it becomes Up
      b.jump = b.jump.map(c => (c === 'KeyW' || c === 'ArrowUp' ? '' : c)); if (!b.jump[0]) b.jump = [b.jump[1] || 'Space', ''];
      b.up = ['KeyW', 'ArrowUp'];
      for (const a of ACTIONS) if (a.id !== 'up') b[a.id] = b[a.id].map(c => (b.up.includes(c) ? '' : c));
    }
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
