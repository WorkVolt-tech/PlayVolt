// Soul / skill catalogue (data only, no imports, so other modules can read it at load time).

// ── soul definitions ──────────────────────────────
// ── skills (learned from souls) ─────────────────
// mp: mana per cast · cd: minimum gap between casts (ms) · dmg scales with spell power and the skill's rank.
// use(g, px, py, dir, k) returns false when there was nothing to affect (no mana is spent then); k = rank damage multiplier.
export const SOULS = [
  { id: 'bat',      name: 'Bat Swarm',       icon: '🦇', col: '#8844bb', mp: 16, cd: 500,  xp: 8,  desc: 'Bats strike every enemy on screen', },
  { id: 'bone',     name: 'Bone Spike',      icon: '🦴', col: '#ccaa77', mp: 8,  cd: 350,  xp: 5,  desc: '3 bone spikes fly forward', },
  { id: 'ghost',    name: 'Wraith Form',     icon: '👻', col: '#aaccff', mp: 30, cd: 2600, xp: 10, desc: 'Untouchable for 2.5 seconds', },
  { id: 'blood',    name: 'Blood Nova',      icon: '🩸', col: '#cc0033', mp: 24, cd: 600,  xp: 15, desc: 'A ring of blood bolts all around you (VIT strengthens blood)', },
  { id: 'shadow',   name: 'Shadow Step',     icon: '🌑', col: '#334466', mp: 10, cd: 400,  xp: 6,  desc: 'Teleport behind the nearest enemy and strike', },
  { id: 'lightning',name: 'Chain Lightning', icon: '⚡', col: '#ffdd33', mp: 18, cd: 500,  xp: 12, desc: 'Arcs through the 5 nearest enemies', },
  { id: 'ice',      name: 'Frost Nova',      icon: '❄️', col: '#88ddff', mp: 16, cd: 600,  xp: 9,  desc: 'Freezes enemies on screen; frozen foes take 40% more damage', },
  { id: 'skull',    name: 'Skull Barrage',   icon: '💀', col: '#aaaaaa', mp: 20, cd: 600,  xp: 14, desc: '5 skulls fired forward', },
  { id: 'drain',    name: 'Life Drain',      icon: '💜', col: '#cc55cc', mp: 20, cd: 700,  xp: 11, desc: 'Drains enemies on screen and heals you for half the damage', },
  { id: 'fire',     name: 'Hellfire',        icon: '🔥', col: '#ff6600', mp: 22, cd: 600,  xp: 13, desc: 'A burst of fire bolts forward', },
  // regional souls (appended: enemy types refer to the ones above by index)
  { id: 'venom',    name: 'Venom Spit',      icon: '🐍', col: '#7acc2a', mp: 14, cd: 600,  xp: 12, desc: 'Spits 3 globs that leave poison pools', },
  { id: 'thorn',    name: 'Briar Burst',     icon: '🌿', col: '#5aaa3a', mp: 16, cd: 700,  xp: 12, desc: 'Thorns erupt along the ground ahead and root foes', },
  { id: 'gear',     name: 'Cog Storm',       icon: '⚙️', col: '#d8a040', mp: 18, cd: 600,  xp: 14, desc: 'Spinning cogs bounce forward through foes', },
  { id: 'holy',     name: 'Radiant Lance',   icon: '✨', col: '#ffe08a', mp: 20, cd: 600,  xp: 15, desc: 'A beam of light pierces every foe ahead (+60% vs undead)', },
  { id: 'void',     name: 'Void Rift',       icon: '🌀', col: '#8a2aff', mp: 24, cd: 900,  xp: 18, desc: 'A rift drags nearby foes in, then bursts', },
  // creature souls: every regional creature has its own soul (its own skill and passive); its marble and weapon
  // effects combine the two souls it is made of (`parents`).
  { id: 'bramble',   name: 'Bramble Guard',    icon: '🌵', col: '#6a9a3a', mp: 18, cd: 4000, xp: 14, from: 'Bramble Husk',     parents: ['bone', 'thorn'],    desc: 'Thorns wrap you for 4 s: foes that touch you are cut and rooted' },
  { id: 'wisp',      name: "Will-o'-Wisps",    icon: '🍃', col: '#9aff8a', mp: 16, cd: 700,  xp: 13, from: 'Forest Wisp',      parents: ['ghost', 'thorn'],   desc: '3 seeking wisps that root what they touch' },
  { id: 'briar',     name: 'Briar Swarm',      icon: '🌱', col: '#7acc4a', mp: 16, cd: 600,  xp: 12, from: 'Briar Bat',        parents: ['bat', 'thorn'],     desc: 'Bats fly to 4 foes and burst into thorns around each' },
  { id: 'ghoul',     name: 'Ghoul Rake',       icon: '🧟', col: '#b8c890', mp: 14, cd: 900,  xp: 13, from: 'Crypt Ghoul',      parents: ['bone', 'drain'],    desc: 'Lunge forward raking 3 times; each rake heals you' },
  { id: 'rot',       name: 'Rot Bomb',         icon: '🦠', col: '#9acc33', mp: 18, cd: 800,  xp: 13, from: 'Rot Walker',       parents: ['bone', 'venom'],    desc: 'Lob a rotting glob that bursts into a large poison cloud' },
  { id: 'plague',    name: 'Plague Swarm',     icon: '🪰', col: '#aacc44', mp: 20, cd: 5000, xp: 13, from: 'Plague Bat',       parents: ['bat', 'venom'],     desc: 'A fly swarm follows you for 5 s, poisoning foes near you' },
  { id: 'hex',       name: 'Bog Hex',          icon: '🧪', col: '#88cc44', mp: 18, cd: 3000, xp: 15, from: 'Bog Witch',        parents: ['skull', 'venom'],   desc: 'Curse the 3 nearest foes: +25% damage taken and poisoned for 6 s' },
  { id: 'miasma',    name: 'Miasma Bubbles',   icon: '🫧', col: '#c8ff88', mp: 14, cd: 600,  xp: 12, from: 'Bog Wisp',         parents: ['ghost', 'venom'],   desc: '5 bubbles drift ahead and pop in poison' },
  { id: 'brass',     name: 'Brass Bulwark',    icon: '🔩', col: '#d8a850', mp: 18, cd: 6000, xp: 15, from: 'Brass Sentinel',   parents: ['gear', 'gear'],     desc: 'A cog shield blocks the next 3 hits and fires a cog back at each attacker' },
  { id: 'tesla',     name: 'Tesla Coil',       icon: '📡', col: '#88ddff', mp: 22, cd: 6000, xp: 15, from: 'Tesla Drone',      parents: ['gear', 'lightning'], desc: 'Plant a coil that zaps the nearest foe every 0.6 s for 6 s' },
  { id: 'spark',     name: 'Spark Ring',       icon: '💫', col: '#fff080', mp: 18, cd: 5000, xp: 14, from: 'Spark Wisp',       parents: ['ghost', 'lightning'], desc: '4 sparks circle you for 6 s, shocking foes they touch' },
  { id: 'tinker',    name: 'Spring Traps',     icon: '🪤', col: '#d8b070', mp: 14, cd: 900,  xp: 13, from: 'Tinker Bones',     parents: ['bone', 'gear'],     desc: 'Drop 3 traps ahead that launch and hurt foes that step on them' },
  { id: 'gyro',      name: 'Gyro Bats',        icon: '🪽', col: '#e8c070', mp: 16, cd: 600,  xp: 13, from: 'Brass Bat',        parents: ['bat', 'gear'],      desc: 'A clockwork bat ricochets between foes 6 times' },
  { id: 'rimespear', name: 'Rime Spears',      icon: '🧊', col: '#bfeaff', mp: 14, cd: 500,  xp: 13, from: 'Frost Skeleton',   parents: ['bone', 'ice'],      desc: '3 ice spears pierce forward and freeze the first foe each hits' },
  { id: 'frostwing', name: 'Frostwing Dive',   icon: '🌨️', col: '#9fd8ff', mp: 16, cd: 600,  xp: 13, from: 'Frost Bat',        parents: ['bat', 'ice'],       desc: 'Icy bats dive onto 4 foes, chilling them' },
  { id: 'rimeshroud', name: 'Rime Shroud',     icon: '🥶', col: '#dff4ff', mp: 26, cd: 3000, xp: 15, from: 'Rime Wraith',      parents: ['ghost', 'ice'],     desc: 'Untouchable for 2 s; foes you pass through are frozen' },
  { id: 'glacier',   name: 'Glacier Charge',   icon: '🏔️', col: '#a8d8f0', mp: 20, cd: 1200, xp: 15, from: 'Frostbound Knight', parents: ['ice', 'blood'],    desc: 'Charge forward behind an ice shield, freezing and knocking foes aside' },
  { id: 'avalanche', name: 'Avalanche',        icon: '⛰️', col: '#c8e0f0', mp: 22, cd: 1000, xp: 15, from: 'Frost Gargoyle',   parents: ['ice', 'ice'],       desc: 'Leap and crash down: a frozen shockwave on both sides' },
  { id: 'aegis',     name: 'Radiant Aegis',    icon: '🔆', col: '#ffe8a0', mp: 24, cd: 8000, xp: 16, from: 'Radiant Sentinel', parents: ['holy', 'holy'],     desc: 'For 4 s: heal 4% HP a second, and foes that hit you are smitten' },
  { id: 'seraph',    name: 'Seraph Feathers',  icon: '🪶', col: '#fff4d0', mp: 16, cd: 600,  xp: 14, from: 'Seraph Wisp',      parents: ['ghost', 'holy'],    desc: 'A fan of 7 seeking feathers of light (+60% vs undead)' },
  { id: 'statue',    name: 'Stone Saint',      icon: '🗿', col: '#e0dcd4', mp: 22, cd: 2500, xp: 15, from: 'Marble Gargoyle',  parents: ['holy', 'holy'],     desc: 'Turn to stone for 1.2 s (no damage), then a holy quake' },
  { id: 'voidphase', name: 'Void Phase',       icon: '🕳️', col: '#c080ff', mp: 16, cd: 800,  xp: 16, from: 'Void Wraith',      parents: ['ghost', 'void'],    desc: 'Blink to the farthest foe ahead and tear a small rift there' },
  { id: 'abyssal',   name: 'Abyssal Cleave',   icon: '🌘', col: '#9a3aff', mp: 22, cd: 900,  xp: 17, from: 'Abyssal Knight',   parents: ['blood', 'void'],    desc: 'A huge void wave rolls forward, dragging foes along' },
  { id: 'voidbat',   name: 'Void Swarm',       icon: '🌌', col: '#a050ff', mp: 18, cd: 700,  xp: 16, from: 'Void Bat',         parents: ['bat', 'void'],      desc: 'Bats open tiny rifts on 4 foes that pull in and burst' },
  { id: 'caller',    name: 'Abyssal Eye',      icon: '👁️', col: '#d080ff', mp: 24, cd: 7000, xp: 17, from: 'Abyss Caller',     parents: ['skull', 'void'],    desc: 'An eye floats beside you for 6 s, firing void bolts at foes' },
  { id: 'husk',      name: 'Hollow Spikes',    icon: '☠️', col: '#8a6aaa', mp: 16, cd: 600,  xp: 15, from: 'Void Husk',        parents: ['bone', 'void'],     desc: '5 void spikes erupt in a line and pull foes to the middle' },
];
SOULS.push(...[{"id":"legendary_soul_ash","name":"Cinder Rupture","icon":"✦","col":"#ef9b61","mp":30,"cd":2800,"xp":25,"from":"Ashen Huntsman","legendary":true,"baseSkill":"fire","desc":"Fires five staggered cinder bolts that share a damage budget and refresh a non-stacking three-second burn."},{"id":"legendary_soul_blood","name":"Sable Flurry","icon":"✦","col":"#e75b79","mp":30,"cd":2800,"xp":25,"from":"The Sable Duelist","legendary":true,"baseSkill":"blood","desc":"Unleashes four rapid directional blood slashes, sharing a damage budget. Vitality strengthens the attack."},{"id":"legendary_soul_thorn","name":"Ancient Rootburst","icon":"✦","col":"#9eda72","mp":30,"cd":2800,"xp":25,"from":"Rootbound Leviathan","legendary":true,"baseSkill":"thorn","desc":"Five sequential thorn eruptions travel along the ground ahead, damaging and immobilizing foes."},{"id":"legendary_soul_grave","name":"Pallbearer's Requiem","icon":"✦","col":"#b5b2df","mp":30,"cd":2800,"xp":25,"from":"The Nameless Pallbearer","legendary":true,"baseSkill":"drain","desc":"Three spectral drain pulses follow you, striking nearby foes and restoring half of the HP removed."},{"id":"legendary_soul_rot","name":"Tyrant's Blight","icon":"✦","col":"#b4db56","mp":30,"cd":2800,"xp":25,"from":"The Mire Tyrant","legendary":true,"baseSkill":"venom","desc":"Marks a ground position, then expands a poison cloud that pulses five times and refreshes a non-stacking poison."},{"id":"legendary_soul_storm","name":"Thunderlock Surge","icon":"✦","col":"#6edbff","mp":30,"cd":2800,"xp":25,"from":"The Broken Automaton","legendary":true,"baseSkill":"lightning","desc":"Telegraphs three fixed lightning columns, each striking once from sky to ground."},{"id":"legendary_soul_rime","name":"Winter's Collapse","icon":"✦","col":"#b6e9ff","mp":30,"cd":2800,"xp":25,"from":"The White Colossus","legendary":true,"baseSkill":"ice","desc":"A targeted frost burst freezes foes, then a wider ice field shatters frozen enemies for increased damage."},{"id":"legendary_soul_sun","name":"Fallen Judgment","icon":"✦","col":"#ffe0a0","mp":30,"cd":2800,"xp":25,"from":"The Fallen Inquisitor","legendary":true,"baseSkill":"holy","desc":"Two delayed holy beams strike from the original casting position; the second is wider and stronger. Deals extra damage to undead."},{"id":"legendary_soul_void","name":"Emperor's Eclipse","icon":"✦","col":"#c0a0ff","mp":30,"cd":2800,"xp":25,"from":"The Hollow Emperor","legendary":true,"baseSkill":"void","desc":"Creates a fixed singularity that draws foes inward with increasing force, then collapses in a powerful void burst."}]);
SOULS.push(...[{"id":"fusion_eclipse","name":"Eclipse Nova","icon":"☯","col":"#d7a5ff","mp":42,"cd":4500,"xp":0,"recipe":["holy","void"],"desc":"Open a gravity singularity that pulls enemies for 950 ms, then explodes with holy and void energy."},{"id":"fusion_tempest","name":"Frostfire Tempest","icon":"✧","col":"#a7deff","mp":38,"cd":3800,"xp":0,"recipe":["fire","ice"],"desc":"Fire six alternating flame and frost bolts that burn or freeze enemies on contact."},{"id":"fusion_storm","name":"Storm Bloom","icon":"✦","col":"#d1f49b","mp":36,"cd":3800,"xp":0,"recipe":["lightning","thorn"],"desc":"Create three delayed lightning-and-thorn zones that damage and root enemies."}]);
SOULS.push(
{id:'echo_retainer',name:'Royal Breaker',icon:'⚔',col:'#e4be79',mp:24,cd:1300,xp:24,from:'Hollow Retainer',parents:['blood','void'],desc:'A golden shockwave strikes foes in front and staggers them.'},
{id:'echo_memory',name:'Memory Fragments',icon:'✧',col:'#f1ddb0',mp:22,cd:1100,xp:22,from:'Memory Shade',parents:['ghost','holy'],desc:'Five seeking fragments pierce the darkness.'},
{id:'echo_scribe',name:'Final Inscription',icon:'▤',col:'#d6b8ee',mp:30,cd:1800,xp:26,from:'Ash Scribe',parents:['skull','void'],desc:'Three delayed seals erupt beneath nearby enemies.'}
);
export const CREATURE_SOULS = SOULS.filter(s => s.parents);
export const SOUL = Object.fromEntries(SOULS.map(x => [x.id, x]));

// ── passive souls ─────────────────────────────────
// Any collected soul can also sit in a passive soul slot, where it gives a constant bonus that grows with its rank
// (more of that soul collected = stronger). Passive attribute points count toward your attribute totals.
export const PASSIVE = {
 echo_retainer:{name:'Royal Resolve',stats:r=>({def:2*r,dmgPct:2*r}),desc:r=>`+${2*r} DEF and +${2*r}% physical damage`},
 echo_memory:{name:'Remembered Light',stats:r=>({mp:6*r,crit:r}),desc:r=>`+${6*r} max MP and +${r}% critical chance`},
 echo_scribe:{name:'Forbidden Lore',stats:r=>({spell:3*r,critDmg:2*r}),desc:r=>`+${3*r} spell power and +${2*r}% critical damage`},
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
  venom:     { name: 'Toxic Blood',   stats: r => ({ elem: { poison: 2 * r } }),    desc: r => `+${2 * r} poison damage on your hits` },
  thorn:     { name: 'Barkskin',      stats: r => ({ hp: 8 * r }),                  desc: r => `+${8 * r} max HP` },
  gear:      { name: 'Clockwork Heart', stats: r => ({ dmgPct: 2 * r }),            desc: r => `+${2 * r}% physical damage` },
  holy:      { name: 'Blessed',       stats: r => ({ elem: { holy: 3 * r } }),      desc: r => `+${3 * r} holy damage on your hits` },
  void:      { name: 'Abyssal Gaze',  stats: r => ({ critDmg: 4 * r }),             desc: r => `+${4 * r}% critical damage` },
  bramble:   { name: 'Thornhide',     stats: r => ({ def: r, hp: 5 * r }),                        desc: r => `+${r} DEF and +${5 * r} max HP` },
  wisp:      { name: 'Wisplight',     stats: r => ({ attr: { luk: r }, hp: 4 * r }),              desc: r => `+${r} LUK and +${4 * r} max HP` },
  briar:     { name: 'Bramblewing',   stats: r => ({ as: 2 * r, hp: 4 * r }),                     desc: r => `+${2 * r}% attack speed and +${4 * r} max HP` },
  ghoul:     { name: 'Ghoul Hunger',  stats: r => ({ ls: .5 * r, attr: { str: r } }),            desc: r => `+${.5 * r}% life steal and +${r} STR` },
  rot:       { name: 'Rotting Bulk',  stats: r => ({ hp: 6 * r, elem: { poison: r } }),           desc: r => `+${6 * r} max HP and +${r} poison damage` },
  plague:    { name: 'Carrier',       stats: r => ({ as: 2 * r, elem: { poison: r } }),           desc: r => `+${2 * r}% attack speed and +${r} poison damage` },
  hex:       { name: 'Witchcraft',    stats: r => ({ attr: { int: r }, spellPct: 2 * r }),        desc: r => `+${r} INT and +${2 * r}% skill damage` },
  miasma:    { name: 'Foul Air',      stats: r => ({ attr: { luk: r }, elem: { poison: r } }),    desc: r => `+${r} LUK and +${r} poison damage` },
  brass:     { name: 'Brass Plating', stats: r => ({ def: 2 * r, dmgPct: r }),                    desc: r => `+${2 * r} DEF and +${r}% physical damage` },
  tesla:     { name: 'Capacitor',     stats: r => ({ crit: r, mp: 5 * r }),                       desc: r => `+${r}% critical chance and +${5 * r} max MP` },
  spark:     { name: 'Live Wire',     stats: r => ({ crit: r, attr: { luk: r } }),                desc: r => `+${r}% critical chance and +${r} LUK` },
  tinker:    { name: 'Tinkerer',      stats: r => ({ attr: { str: r }, dmgPct: r }),              desc: r => `+${r} STR and +${r}% physical damage` },
  gyro:      { name: 'Gyroscope',     stats: r => ({ as: 2 * r, dmgPct: r }),                     desc: r => `+${2 * r}% attack speed and +${r}% physical damage` },
  rimespear: { name: 'Frozen Marrow', stats: r => ({ attr: { str: r }, def: r }),                 desc: r => `+${r} STR and +${r} DEF` },
  frostwing: { name: 'Cold Wings',    stats: r => ({ as: 2 * r, def: r }),                        desc: r => `+${2 * r}% attack speed and +${r} DEF` },
  rimeshroud:{ name: 'Rime Veil',     stats: r => ({ attr: { luk: r }, def: r }),                 desc: r => `+${r} LUK and +${r} DEF` },
  glacier:   { name: 'Glacial Will',  stats: r => ({ attr: { vit: r }, def: r }),                 desc: r => `+${r} VIT and +${r} DEF` },
  avalanche: { name: 'Mountain',      stats: r => ({ attr: { str: r }, hp: 6 * r }),              desc: r => `+${r} STR and +${6 * r} max HP` },
  aegis:     { name: 'Sanctified',    stats: r => ({ def: r, elem: { holy: 2 * r } }),            desc: r => `+${r} DEF and +${2 * r} holy damage` },
  seraph:    { name: 'Halo',          stats: r => ({ attr: { luk: r }, elem: { holy: 2 * r } }),  desc: r => `+${r} LUK and +${2 * r} holy damage` },
  statue:    { name: 'Marble Skin',   stats: r => ({ def: 2 * r, attr: { vit: r } }),             desc: r => `+${2 * r} DEF and +${r} VIT` },
  voidphase: { name: 'Unmoored',      stats: r => ({ critDmg: 2 * r, dashPct: 2 * r }),           desc: r => `+${2 * r}% critical damage and dash recovers ${2 * r}% faster` },
  abyssal:   { name: 'Abyssal Might', stats: r => ({ attr: { str: r }, critDmg: 2 * r }),         desc: r => `+${r} STR and +${2 * r}% critical damage` },
  voidbat:   { name: 'Starless Wings', stats: r => ({ as: 2 * r, critDmg: r }),                   desc: r => `+${2 * r}% attack speed and +${r}% critical damage` },
  caller:    { name: 'Abyss Sight',   stats: r => ({ attr: { int: r }, critDmg: 2 * r }),         desc: r => `+${r} INT and +${2 * r}% critical damage` },
  husk:      { name: 'Hollow Bones',  stats: r => ({ attr: { str: r }, critDmg: r }),             desc: r => `+${r} STR and +${r}% critical damage` },
};
for(const s of SOULS.filter(s=>s.legendary))PASSIVE[s.id]={name:s.name+' · Remnant',stats:r=>({spell:3*r,def:r}),desc:r=>`+${3*r} spell power and +${r} DEF`};
export const PASSIVE_SLOTS_AT = [1, 8, 16];          // passive soul slots open at these levels

for(const s of SOULS.filter(s=>s.recipe))PASSIVE[s.id]={name:s.name+' Resonance',stats:r=>({spell:4*r,def:r}),desc:r=>`+${4*r} soul power and +${r} DEF`};
