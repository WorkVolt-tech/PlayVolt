// Cosmetic choices never change the code, colors, or Pin/Spin scoring.
export const ACCENTS = [
  { id: 'violet', name: 'Violet', hex: '#b789ff' },
  { id: 'teal', name: 'Teal', hex: '#2bd5bc', trophy: 'first_win' },
  { id: 'amber', name: 'Amber', hex: '#ffac3b', trophy: 'world_1' },
  { id: 'rose', name: 'Rose', hex: '#ff71aa', trophy: 'daily_first' },
  { id: 'blue', name: 'Blue', hex: '#648dff', trophy: 'hard_win' },
  { id: 'lime', name: 'Lime', hex: '#b2ec60', trophy: 'world_2' },
  { id: 'coral', name: 'Coral', hex: '#ff816e', trophy: 'big_room' },
  { id: 'ice', name: 'Ice', hex: '#a5edff', trophy: 'world_3' },
  { id: 'gold', name: 'Gold', hex: '#ffe181', trophy: 'wins_10' },
  { id: 'orchid', name: 'Orchid', hex: '#e9a7ff', trophy: 'world_4' },
  { id: 'laser-crimson', name: 'Laser Crimson', hex: '#ff4664', flare: '#ff7045', trophy: 'duel_five' },
  { id: 'chrome-pearl', name: 'Chrome Pearl', hex: '#e9edf8', flare: '#a6b4e2', trophy: 'rally_five' },
  { id: 'plasma-mint', name: 'Plasma Mint', hex: '#70ffc1', flare: '#00bf8a', trophy: 'relay_five' },
];

export const AVATARS = [
  { id: 'initial', name: 'Classic', icon: '●' },
  { id: 'bunny', name: 'Bunny', icon: '🐰' },
  { id: 'bear', name: 'Bear', icon: '🐻' },
  { id: 'fox', name: 'Rogue Fox', icon: '🦊', trophy: 'first_win' },
  { id: 'wolf', name: 'Silver Wolf', icon: '🐺', trophy: 'first_try' },
  { id: 'cat', name: 'Shadow Cat', icon: '🐱', trophy: 'hard_win' },
  { id: 'robot', name: 'Gear Bot', icon: '🤖', trophy: 'world_2' },
  { id: 'champion', name: 'Champion Lion', icon: '🦁', trophy: 'wins_10' },
  { id: 'royal', name: 'Royal Owl', icon: '🦉', trophy: 'wins_50' },
  { id: 'carrot', name: 'Carrot Keeper', icon: '🥕', trophy: 'world_1' },
  { id: 'crystal', name: 'Crystal Golem', icon: '💎', trophy: 'world_4' },
  { id: 'dragon', name: 'Desert Dragon', icon: '🐉', trophy: 'world_5' },
  { id: 'onyx-knight', name: 'Onyx Knight', icon: '⚔️', trophy: 'duel_five' },
  { id: 'nitro-pilot', name: 'Nitro Pilot', icon: '🏁', trophy: 'rally_five' },
  { id: 'circuit-falcon', name: 'Circuit Falcon', icon: '🤝', trophy: 'relay_five' },
];
export const BOARDS = [
  { id: 'nebula', name: 'Nebula' },
  { id: 'arcade', name: 'Arcade', trophy: 'first_win' },
  { id: 'waves', name: 'Waves', trophy: 'world_2' },
  { id: 'gold', name: 'Gold', trophy: 'wins_10' },
  { id: 'prism', name: 'Prism', trophy: 'all_modes' },
  { id: 'crystal', name: 'Crystal', trophy: 'world_4' },
  { id: 'obsidian-arena', name: 'Obsidian Arena', trophy: 'duel_first' },
  { id: 'overdrive', name: 'Overdrive', trophy: 'rally_first' },
  { id: 'night-circuit', name: 'Night Circuit', trophy: 'relay_first' },
  { id: 'magma-core', name: 'Magma Core', trophy: 'duel_five' },
  { id: 'aurora-alloy', name: 'Aurora Alloy', trophy: 'rally_five' },
  { id: 'jade-vault', name: 'Jade Vault', trophy: 'relay_five' },
];
export const PIECES = [
  { id: 'round', name: 'Round', icon: '●' },
  { id: 'square', name: 'Square', icon: '■', trophy: 'first_win' },
  { id: 'star', name: 'Star', icon: '★', trophy: 'world_1' },
  { id: 'gem', name: 'Gem', icon: '◆', trophy: 'world_3' },
  { id: 'hex', name: 'Hexagon', icon: '⬢', trophy: 'hard_win' },
  { id: 'crown', name: 'Crown', icon: '♛', trophy: 'wins_50' },
  { id: 'shield', name: 'Shield', icon: '⬟', trophy: 'duel_five' },
  { id: 'turbo-arrow', name: 'Turbo Arrow', icon: '➤', trophy: 'rally_five' },
  { id: 'wing', name: 'Wing', icon: '◥', trophy: 'relay_five' },
];
export const RESULT_PINS = [
  { id: 'round', name: 'Round', icon: '●' },
  { id: 'square', name: 'Square', icon: '■', trophy: 'world_2' },
  { id: 'star', name: 'Star', icon: '★', trophy: 'perfectionist' },
  { id: 'crosshair', name: 'Crosshair', icon: '⊕', trophy: 'duel_first' },
  { id: 'bolt', name: 'Bolt', icon: 'ϟ', trophy: 'rally_first' },
  { id: 'chevron', name: 'Chevron', icon: '❯', trophy: 'relay_first' },
];
export const DEFAULT_COSMETICS = { avatar: 'initial', board: 'nebula', piece: 'round', pin: 'round', accent: 'violet' };
export const GROUPS = { avatar: AVATARS, board: BOARDS, piece: PIECES, pin: RESULT_PINS, accent: ACCENTS };

export function unlockedCosmetics(value, earned = {}) {
  const normalized = normalizeCosmetics(value);
  return Object.fromEntries(Object.entries(GROUPS).map(([key, options]) => {
    const selected = options.find((option) => option.id === normalized[key]);
    return [key, selected?.trophy && !earned[selected.trophy] ? DEFAULT_COSMETICS[key] : normalized[key]];
  }));
}

export function normalizeCosmetics(value, seat = 1) {
  const raw = value && typeof value === 'object' ? value : {};
  return Object.fromEntries(Object.entries(GROUPS).map(([key, options]) => [
    key, options.some((option) => option.id === raw[key]) ? raw[key]
      : key === 'accent' ? ACCENTS[(Math.max(1, Number(seat) || 1) - 1) % ACCENTS.length].id : DEFAULT_COSMETICS[key],
  ]));
}

export function cosmeticStyle(value, seat) {
  const c = normalizeCosmetics(value, seat);
  const accent = ACCENTS.find((option) => option.id === c.accent);
  return {
    '--cosmetic-accent': accent.hex,
    ...(accent.flare && { '--cosmetic-flare': accent.flare }),
  };
}
