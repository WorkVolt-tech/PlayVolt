// Soul / skill catalogue (data only, no imports, so other modules can read it at load time).

// ── soul definitions ──────────────────────────────
// ── skills (learned from souls) ─────────────────
// mp: mana per cast · cd: minimum gap between casts (ms) · dmg scales with spell power and the skill's rank.
// use(g, px, py, dir, k) returns false when there was nothing to affect (no mana is spent then); k = rank damage multiplier.
export const SOULS = [
  { id: 'bat',      name: 'Bat Swarm',       icon: '🦇', col: '#8844bb', mp: 16, cd: 500,  xp: 8,  desc: 'Bats strike every enemy on screen', },
  { id: 'bone',     name: 'Bone Spike',      icon: '🦴', col: '#ccaa77', mp: 8,  cd: 350,  xp: 5,  desc: '3 bone spikes fly forward', },
  { id: 'ghost',    name: 'Wraith Form',     icon: '👻', col: '#aaccff', mp: 30, cd: 2600, xp: 10, desc: 'Untouchable for 2.5 seconds', },
  { id: 'blood',    name: 'Blood Nova',      icon: '🩸', col: '#cc0033', mp: 24, cd: 600,  xp: 15, desc: 'A ring of blood bolts all around you', },
  { id: 'shadow',   name: 'Shadow Step',     icon: '🌑', col: '#334466', mp: 10, cd: 400,  xp: 6,  desc: 'Teleport behind the nearest enemy and strike', },
  { id: 'lightning',name: 'Chain Lightning', icon: '⚡', col: '#ffdd33', mp: 18, cd: 500,  xp: 12, desc: 'Arcs through the 5 nearest enemies', },
  { id: 'ice',      name: 'Frost Nova',      icon: '❄️', col: '#88ddff', mp: 16, cd: 600,  xp: 9,  desc: 'Freezes enemies on screen; frozen foes take 40% more damage', },
  { id: 'skull',    name: 'Skull Barrage',   icon: '💀', col: '#aaaaaa', mp: 20, cd: 600,  xp: 14, desc: '5 skulls fired forward', },
  { id: 'drain',    name: 'Life Drain',      icon: '💜', col: '#cc55cc', mp: 20, cd: 700,  xp: 11, desc: 'Drains enemies on screen and heals you for half the damage', },
  { id: 'fire',     name: 'Hellfire',        icon: '🔥', col: '#ff6600', mp: 22, cd: 600,  xp: 13, desc: 'A burst of fire bolts forward', },
];
export const SOUL = Object.fromEntries(SOULS.map(x => [x.id, x]));

// ── passive souls ─────────────────────────────────
// Any collected soul can also sit in a passive soul slot, where it gives a constant bonus that grows with its rank
// (more of that soul collected = stronger). Passive attribute points count toward your attribute totals.
export const PASSIVE = {
  bat:       { name: 'Night Wings',   stats: r => ({ as: 3 * r }),                 desc: r => `+${3 * r}% attack speed` },
  bone:      { name: 'Bone Marrow',   stats: r => ({ attr: { str: 2 * r } }),       desc: r => `+${2 * r} STR` },
  ghost:     { name: 'Ethereal',      stats: r => ({ attr: { luk: 2 * r }, dashPct: 3 * r }), desc: r => `+${2 * r} LUK, dash recovers ${3 * r}% faster` },
  blood:     { name: 'Bloodlust',     stats: r => ({ ls: r }),                      desc: r => `+${r}% life steal` },
  shadow:    { name: 'Umbral Grace',  stats: r => ({ attr: { dex: 2 * r } }),       desc: r => `+${2 * r} DEX` },
  lightning: { name: 'Static Charge', stats: r => ({ crit: 1.5 * r }),             desc: r => `+${1.5 * r}% critical chance` },
  ice:       { name: 'Frost Skin',    stats: r => ({ def: 2 * r }),                 desc: r => `+${2 * r} DEF` },
  skull:     { name: 'Grave Mind',    stats: r => ({ attr: { int: 2 * r } }),       desc: r => `+${2 * r} INT` },
  drain:     { name: 'Vital Siphon',  stats: r => ({ attr: { vit: 2 * r } }),       desc: r => `+${2 * r} VIT` },
  fire:      { name: 'Ember Soul',    stats: r => ({ elem: { fire: 3 * r } }),      desc: r => `+${3 * r} fire damage on your hits` },
};
export const PASSIVE_SLOTS_AT = [1, 8, 16];          // passive soul slots open at these levels
