// Skill icon atlas: 41 soul skills + 18 class skills. IDs are existing gameplay IDs.
// Original SVG silhouettes, no fonts, dependencies, network requests or external assets.
// shape/detail/action document each icon's intended meaning. Class IDs use c_.
export const SKILL_ICON_SPECS = {
  "bat": {
    "base": "#a58aff",
    "light": "#e3d3ff",
    "shape": "Three bats",
    "detail": "Spread wings",
    "action": "Flying swarm",
    "solid": "M2 8Q7 5 11 11L14 7 16 11 18 7 21 11Q25 5 30 8L27 15 23 13 20 20 16 17 12 20 9 13 5 15ZM4 23 8 25 11 22 14 25 12 29 8 27 4 29Z",
    "line": "M15 13h.1M17 13h.1"
  },
  "bone": {
    "base": "#dec49c",
    "light": "#fff3d9",
    "shape": "Three pointed bones",
    "detail": "Rounded joints and streaks",
    "action": "Forward bone projectiles",
    "solid": "M4 8Q1 5 4 3Q7 1 9 5L28 6 10 11Q7 15 4 12ZM3 17Q1 14 5 13L26 16 6 20Q3 22 3 17ZM5 25Q2 22 6 21L27 25 7 28Q3 30 5 25Z",
    "line": ""
  },
  "ghost": {
    "base": "#9ccfff",
    "light": "#e8f8ff",
    "shape": "Translucent ghost",
    "detail": "Hollow eyes and flowing tail",
    "action": "Intangible wraith form",
    "solid": "M16 3Q26 3 26 15L27 28 21 24 16 29 11 24 5 28 6 15Q6 3 16 3Z",
    "line": "M12 13v2M20 13v2M13 20q3 3 6 0"
  },
  "blood": {
    "base": "#ed405a",
    "light": "#ffadb9",
    "shape": "Blood drop",
    "detail": "Radial outward bolts",
    "action": "Blood nova",
    "solid": "M16 5Q9 14 10 18Q10 24 16 24Q22 24 22 18Q23 14 16 5ZM15 1h2v3h-2ZM15 27h2v4h-2ZM1 15h5v2H1ZM26 15h5v2h-5Z",
    "line": "M5 5l4 4M23 23l4 4M27 5l-4 4M5 27l4-4"
  },
  "shadow": {
    "base": "#8fa8d8",
    "light": "#dfdcff",
    "shape": "Slashing shadow silhouette",
    "detail": "Speed streaks",
    "action": "Teleport strike",
    "solid": "M21 4 26 8 22 13 18 13 16 19 26 24 24 28 13 23 9 28 5 26 10 16 15 11 11 8 16 4ZM19 16 30 12 26 20Z",
    "line": "M3 9h7M2 13h5M2 19h4"
  },
  "lightning": {
    "base": "#ffcf47",
    "light": "#fff9bc",
    "shape": "Forked lightning",
    "detail": "Linked impact nodes",
    "action": "Chained electrical strikes",
    "solid": "M17 2 7 17h9l-4 13 14-18H16l5-10Z",
    "line": "M3 6l4 3M25 20l5 2M3 24l5-4"
  },
  "ice": {
    "base": "#8cddff",
    "light": "#e9fcff",
    "shape": "Snow crystal",
    "detail": "Expanding frost ring",
    "action": "Area freeze",
    "solid": "M15 2h2v28h-2ZM3 8l1-2 25 16-1 2ZM3 24l-1-2L28 6l1 2Z",
    "line": "M10 5l6 6 6-6M10 27l6-6 6 6M4 14l8 1-2-7M28 18l-8-1 2 7M5 18l7-1-2 7M27 14l-7 1 2-7"
  },
  "skull": {
    "base": "#d6d3cb",
    "light": "#ffffff",
    "shape": "Three skulls",
    "detail": "Motion lines",
    "action": "Skull projectile barrage",
    "solid": "M16 3Q23 3 23 10L21 15H11L9 10Q9 3 16 3ZM6 17Q11 17 11 22L10 27H2L1 22Q1 17 6 17ZM26 17Q31 17 31 22L30 27H22L21 22Q21 17 26 17Z",
    "line": "M13 9h.1M19 9h.1M13 13h6M4 22h.1M8 22h.1M24 22h.1M28 22h.1"
  },
  "drain": {
    "base": "#d66ccb",
    "light": "#ffd2ee",
    "shape": "Heart and incoming streams",
    "detail": "Small life spark",
    "action": "Life-stealing tendrils",
    "solid": "M16 29 7 19Q1 11 8 8Q13 6 16 12Q19 6 24 8Q31 11 25 19Z",
    "line": "M2 2q8 0 9 7M30 2q-8 0-9 7M16 15v8M12 19h8"
  },
  "fire": {
    "base": "#ff853b",
    "light": "#ffed9b",
    "shape": "Three firebolts",
    "detail": "Flame tails",
    "action": "Forward fire burst",
    "solid": "M2 6 13 3 20 7 13 11ZM5 16 19 10Q30 10 30 16Q30 22 19 22ZM2 26 13 21 20 26 13 30Z",
    "line": "M14 16h11M9 6h6M9 26h6"
  },
  "venom": {
    "base": "#9ad74c",
    "light": "#e5ff9d",
    "shape": "Three poison globules",
    "detail": "Pooling liquid",
    "action": "Poison spit",
    "solid": "M8 3Q2 11 4 14Q8 18 12 14Q14 11 8 3ZM22 7Q16 15 18 18Q22 22 26 18Q28 15 22 7ZM2 26Q16 21 30 26L27 29H5Z",
    "line": "M6 12l1-2M20 16l1-2M10 25h6"
  },
  "thorn": {
    "base": "#8bbd54",
    "light": "#d8f5a2",
    "shape": "Ground thorn spikes",
    "detail": "Branching hooks",
    "action": "Rooting briar eruption",
    "solid": "M2 28 6 13 10 21 12 4 17 18 21 8 23 22 30 15 27 28Z",
    "line": "M3 29h26M12 8l-3 5M21 13l4-2"
  },
  "gear": {
    "base": "#d5a254",
    "light": "#ffe6a0",
    "shape": "Toothed cog",
    "detail": "Trailing smaller cog",
    "action": "Spinning bouncing gears",
    "solid": "M12 2h8l1 4 4 2 4-1 3 6-3 3v4l2 3-5 5-4-2-4 2-1 4h-7l-1-4-4-2-4 1-3-6 3-3v-4L1 9l5-5 4 2Z M16 10a6 6 0 1 0 0 12a6 6 0 1 0 0-12Z",
    "line": "M2 4l4-2M26 30l4-2"
  },
  "holy": {
    "base": "#f2cc68",
    "light": "#fffbea",
    "shape": "Long radiant lance",
    "detail": "Starburst tip",
    "action": "Piercing beam",
    "solid": "M3 27 22 8 21 4 30 2 28 11 24 10 5 29ZM3 20 9 26 7 28 1 22Z",
    "line": "M11 10l2 4M19 19l4 2M27 15v5M24 17h6"
  },
  "void": {
    "base": "#a47aff",
    "light": "#ebcaff",
    "shape": "Jagged vertical rift",
    "detail": "Inward curved streaks",
    "action": "Pull and burst",
    "solid": "M16 2 23 8 20 13 27 18 21 26 16 30 10 25 11 19 5 13 11 7Z M16 8 13 14 17 18 14 24 20 18 17 12Z",
    "line": "M2 5q-3 10 5 12M30 27q3-10-5-12"
  },
  "bramble": {
    "base": "#80b94f",
    "light": "#daefad",
    "shape": "Thorn-wrapped shield",
    "detail": "Hooked branches",
    "action": "Protective briar aura",
    "solid": "M16 5 26 9v9Q24 25 16 29Q8 25 6 18V9Z",
    "line": "M4 25Q0 15 9 7L7 3M9 7l-6 1M28 25Q32 15 23 7l2-4M23 7l6 1M10 19l4 4 8-10"
  },
  "wisp": {
    "base": "#a0e891",
    "light": "#efffe0",
    "shape": "Three drifting flame wisps",
    "detail": "Curled tails",
    "action": "Seeking nature spirits",
    "solid": "M9 2Q0 13 5 17Q13 21 15 12Q16 8 9 2ZM23 8Q16 14 18 21Q24 28 29 20Q31 15 23 8ZM12 19Q5 24 8 28Q14 32 17 26Z",
    "line": "M9 9l-2 5M23 15l-2 5"
  },
  "briar": {
    "base": "#83cd66",
    "light": "#d7ffb8",
    "shape": "Spiked bat",
    "detail": "Thorn tips",
    "action": "Bats bursting into briars",
    "solid": "M1 6 8 9 12 6 16 12 20 6 24 9 31 6 27 18 23 15 20 25 16 20 12 25 9 15 5 18Z",
    "line": "M4 6l-2-4M12 7l-1-4M20 7l1-4M28 7l2-4M15 15h2"
  },
  "ghoul": {
    "base": "#c3d6a0",
    "light": "#f3ffd3",
    "shape": "Triple claw rake",
    "detail": "Jagged slash tips",
    "action": "Raking melee attack",
    "solid": "M5 3 10 2 6 15 13 25 8 29 2 16ZM15 2 20 3 15 15 22 26 17 29 10 16ZM25 3 30 5 24 15 30 24 26 29 20 16Z",
    "line": ""
  },
  "rot": {
    "base": "#a6cb44",
    "light": "#e4f58c",
    "shape": "Bursting rotten bomb",
    "detail": "Cloud lobes",
    "action": "Poison cloud explosion",
    "solid": "M16 7Q25 7 25 17Q28 20 25 24Q21 29 16 26Q11 30 7 24Q1 22 6 17Q4 8 16 7ZM16 2h3l3 5-3 1Z",
    "line": "M2 7l4 3M26 5l-4 4M12 14h.1M20 16h.1M13 22h6"
  },
  "plague": {
    "base": "#b3d757",
    "light": "#f0ffb0",
    "shape": "Three winged flies",
    "detail": "Paired wings",
    "action": "Following plague swarm",
    "solid": "M9 3Q2 1 3 8L8 11Q3 15 7 18L12 14Q17 17 18 12L13 9Q17 2 9 3ZM23 14Q17 11 17 18L21 20Q16 24 21 28L25 24Q30 28 31 22L27 19Q31 13 23 14Z",
    "line": "M10 6l2 7M24 17l2 6M3 25h.1M8 29h.1"
  },
  "hex": {
    "base": "#8fcd58",
    "light": "#e6ffb4",
    "shape": "Curse sigil",
    "detail": "Crossed arcane strokes",
    "action": "Mark and weaken",
    "solid": "M16 3 29 12 24 28H8L3 12Z M16 9 10 15 16 24 22 15Z",
    "line": "M16 2v7M16 24v6M3 12l7 3M29 12l-7 3M8 28l8-4 8 4"
  },
  "miasma": {
    "base": "#a1dc73",
    "light": "#edffd7",
    "shape": "Overlapping bubbles",
    "detail": "Highlights and droplets",
    "action": "Drifting poison bubbles",
    "solid": "M11 3a8 8 0 1 0 0 16a8 8 0 1 0 0-16ZM23 13a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM8 22a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z",
    "line": "M6 9q0-3 3-3M19 19q0-3 3-3"
  },
  "brass": {
    "base": "#d8ad60",
    "light": "#fff1b3",
    "shape": "Cog-edged shield",
    "detail": "Three rivets",
    "action": "Three-hit mechanical protection",
    "solid": "M13 2h6l1 4 5 2 4-1 2 5-3 3-1 8-4 4-7 4-7-4-4-4-1-8-3-3 2-5 4 1 5-2Z M16 9 23 12v7l-7 7-7-7v-7Z",
    "line": "M11 15h.1M16 15h.1M21 15h.1"
  },
  "tesla": {
    "base": "#70c9ff",
    "light": "#e5faff",
    "shape": "Electrical coil tower",
    "detail": "Forked arcs",
    "action": "Stationary lightning turret",
    "solid": "M8 27h16v3H8ZM13 12h6v15h-6ZM8 10Q8 5 16 5Q24 5 24 10Q24 15 16 15Q8 15 8 10Z",
    "line": "M7 18h18M7 22h18M7 26h18M9 3l-4 4 4 2-6 5M24 3l4 4-3 3 5 4"
  },
  "spark": {
    "base": "#f5d75f",
    "light": "#fffde0",
    "shape": "Four sparks around ring",
    "detail": "Electrical orbit",
    "action": "Orbiting shocks",
    "solid": "M16 1l3 5-3 5-3-5ZM31 16l-5 3-5-3 5-3ZM16 31l-3-5 3-5 3 5ZM1 16l5-3 5 3-5 3Z",
    "line": "M7 7q9-8 18 0M25 25q-9 8-18 0M16 12l-3 5h4l-1 4 4-6h-4"
  },
  "tinker": {
    "base": "#c6a36c",
    "light": "#fff0ca",
    "shape": "Spring-loaded jaw trap",
    "detail": "Coil and teeth",
    "action": "Triggering mechanical trap",
    "solid": "M2 23h28v5H2ZM3 7 12 13 7 15 15 19 3 19ZM29 7 20 13 25 15 17 19 29 19Z",
    "line": "M12 23l5-3-5-3 5-3-5-3M2 22h28"
  },
  "gyro": {
    "base": "#dbb366",
    "light": "#fff0b0",
    "shape": "Clockwork bat",
    "detail": "Gear hub",
    "action": "Ricocheting mechanical bat",
    "solid": "M2 6 12 10 14 5 18 5 20 10 30 6 26 19 21 16 16 24 11 16 6 19Z",
    "line": "M16 11v10M11 16h10M13 13l6 6M19 13l-6 6M7 10l3 5M25 10l-3 5"
  },
  "rimespear": {
    "base": "#87dfff",
    "light": "#f0fcff",
    "shape": "Three long pointed ice spears",
    "detail": "Faceted spearheads and speed streaks",
    "action": "Piercing frost projectiles",
    "solid": "M3 6 18 6 22 3 30 7 22 11 18 8H3ZM3 15h15l4-3 8 4-8 4-4-3H3ZM3 24h15l4-3 8 4-8 4-4-3H3Z",
    "line": "M19 7h8M19 16h8M19 25h8"
  },
  "frostwing": {
    "base": "#8ed8ff",
    "light": "#effbff",
    "shape": "Diving ice bat",
    "detail": "Icicle wing tips",
    "action": "Chilling aerial strike",
    "solid": "M2 3 12 7 16 3 20 7 30 3 26 14 22 11 20 19 16 16 12 19 10 11 6 14Z",
    "line": "M16 21v9M11 25l5 5 5-5M7 6l3 4M25 6l-3 4"
  },
  "rimeshroud": {
    "base": "#b0deff",
    "light": "#f2fdff",
    "shape": "Frost wraith",
    "detail": "Snow crystal on chest",
    "action": "Intangible freezing passage",
    "solid": "M16 2Q25 4 25 14L28 28 20 24 16 30 12 24 4 28 7 14Q7 4 16 2Z",
    "line": "M12 11v2M20 11v2M16 16v7M13 18l6 3M13 21l6-3"
  },
  "glacier": {
    "base": "#9bd9f3",
    "light": "#eafbff",
    "shape": "Pointed ice shield",
    "detail": "Forward motion streaks",
    "action": "Freezing shield charge",
    "solid": "M18 3 29 9v10L18 30 9 20V9Z M18 9 23 14 18 23 13 14Z",
    "line": "M1 10h6M1 17h5M3 24h5M18 9v14"
  },
  "avalanche": {
    "base": "#a7d4ef",
    "light": "#f4fdff",
    "shape": "Falling ice mass",
    "detail": "Impact shards",
    "action": "Leap and icy ground crash",
    "solid": "M10 3 17 1 23 7 19 14 10 13 6 8ZM1 28 6 20 10 25 16 18 20 25 26 20 31 28Z",
    "line": "M16 14v5M11 15l5 5 5-5M2 30h28"
  },
  "aegis": {
    "base": "#efd78a",
    "light": "#fffce8",
    "shape": "Radiant shield",
    "detail": "Healing cross and rays",
    "action": "Healing retaliatory ward",
    "solid": "M16 5 27 9v10Q24 27 16 30Q8 27 5 19V9Z",
    "line": "M16 11v12M10 17h12M16 1v3M1 8l3 2M31 8l-3 2"
  },
  "seraph": {
    "base": "#e6cf9a",
    "light": "#fffdf0",
    "shape": "Three feather lances",
    "detail": "Feather veins",
    "action": "Seeking holy feathers",
    "solid": "M2 25Q0 11 15 2Q19 15 5 26ZM13 29Q11 16 25 6Q29 19 16 30ZM22 29Q20 21 31 14Q33 23 25 30Z",
    "line": "M3 29 13 6M14 31 24 10M23 31 30 17"
  },
  "statue": {
    "base": "#b7bec6",
    "light": "#f3eadb",
    "shape": "Stone bust on plinth",
    "detail": "Cracks and halo",
    "action": "Petrification and quake",
    "solid": "M11 5Q16 1 21 5L22 12 19 16 20 19 27 23v4H5v-4l7-4 1-3-3-4ZM3 28h26v3H3Z",
    "line": "M9 3q7-5 14 0M15 7l-2 5 5 2-2 5M4 25l-3 2M28 25l3 2"
  },
  "voidphase": {
    "base": "#b594ff",
    "light": "#efd7ff",
    "shape": "Two vertical portals",
    "detail": "Arrow between",
    "action": "Dimensional blink",
    "solid": "M7 3Q14 3 14 16Q14 29 7 29Q1 29 1 16Q1 3 7 3ZM25 3Q31 3 31 16Q31 29 25 29Q18 29 18 16Q18 3 25 3Z",
    "line": "M10 16h12M18 12l4 4-4 4M7 7q-5 9 0 18M25 7q5 9 0 18"
  },
  "abyssal": {
    "base": "#a77bff",
    "light": "#edd2ff",
    "shape": "Huge curved crescent",
    "detail": "Trailing energy",
    "action": "Rolling void cleave",
    "solid": "M6 2Q31 5 30 16Q31 27 6 30Q20 21 20 16Q20 11 6 2Z",
    "line": "M2 9h8M1 16h12M2 23h8M18 7q12 9 0 18"
  },
  "voidbat": {
    "base": "#a778ff",
    "light": "#f1d5ff",
    "shape": "Bat over dark rift",
    "detail": "Spiral under wings",
    "action": "Rift-opening bat swarm",
    "solid": "M1 3 10 6 13 2 16 7 19 2 22 6 31 3 27 14 22 12 16 18 10 12 5 14ZM16 18Q27 18 27 25Q27 31 16 31Q5 31 5 25Q5 18 16 18Z",
    "line": "M8 25q8-10 16 0-8 10-13 0 4-4 7 0"
  },
  "caller": {
    "base": "#b48cff",
    "light": "#f8dbff",
    "shape": "Floating eye",
    "detail": "Pupil and outgoing bolt",
    "action": "Void eye turret",
    "solid": "M1 12Q16-2 31 12Q16 26 1 12Z M16 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10ZM17 21 11 29 19 27 24 31 26 21Z",
    "line": "M16 8v8M4 25h6"
  },
  "husk": {
    "base": "#9775d4",
    "light": "#e3c7ff",
    "shape": "Five dark crystal spikes",
    "detail": "Facets and pull lines",
    "action": "Ground eruption and pull",
    "solid": "M1 29 5 17 10 25 13 4 18 22 23 10 26 25 30 17 31 29Z",
    "line": "M13 4v25M23 10v19M2 13l6 5M30 13l-6 5"
  },
  "c_slam": {
    "base": "#f09b65",
    "light": "#fff1b9",
    "shape": "Descending hammer",
    "detail": "Ground fracture",
    "action": "Sundering impact",
    "solid": "M6 3h17v8H6ZM12 11h5v12h-5ZM1 28 8 21 13 25 17 22 23 27 31 23 29 30H1Z",
    "line": "M3 17l5-3M24 14l5 3M16 24v6"
  },
  "c_bastion": {
    "base": "#d7b472",
    "light": "#fff1c8",
    "shape": "Iron shield",
    "detail": "Reinforced cross",
    "action": "Damage absorption",
    "solid": "M16 2 29 8v12Q24 28 16 31Q8 28 3 20V8Z",
    "line": "M16 6v21M7 14h18M8 8l8-3 8 3"
  },
  "c_rend": {
    "base": "#f05265",
    "light": "#ffd2c9",
    "shape": "Blood-stained slash",
    "detail": "Falling droplets",
    "action": "Rending life-steal attack",
    "solid": "M2 24Q21 18 26 2Q32 17 11 27ZM8 15Q4 20 7 22Q11 23 11 19ZM22 23Q17 29 22 31Q27 30 22 23Z",
    "line": "M4 23 24 7"
  },
  "c_deadeye": {
    "base": "#e8cb69",
    "light": "#fff8d5",
    "shape": "Crosshair over eye",
    "detail": "Target ticks",
    "action": "Guaranteed critical hits",
    "solid": "M3 16Q16 4 29 16Q16 28 3 16Z M16 10a6 6 0 1 0 0 12a6 6 0 1 0 0-12Z",
    "line": "M16 1v7M16 24v7M1 16h7M24 16h7"
  },
  "c_fan": {
    "base": "#9edc6b",
    "light": "#f0ffd1",
    "shape": "Five fanned blades",
    "detail": "Poison tips",
    "action": "Weapon-delivered poison fan",
    "solid": "M4 28 3 19 6 7 9 19 8 28ZM10 28 11 13 12 3 16 13 14 28ZM16 28 18 12 21 2 22 14 20 28ZM21 28 25 12 29 6 28 19 24 28ZM25 29 29 20 31 17 30 26 28 30Z",
    "line": "M3 29h25"
  },
  "c_shade": {
    "base": "#9f9aed",
    "light": "#e8e0ff",
    "shape": "Dashing shadow blade",
    "detail": "Three afterimage streaks",
    "action": "Rapid blink through foes",
    "solid": "M20 3 26 6 24 12 18 13 15 19 26 23 24 27 12 23 7 30 3 28 9 17 14 11 14 5ZM20 14 31 8 27 19Z",
    "line": "M1 8h9M1 13h6M1 19h4"
  },
  "c_comet": {
    "base": "#ff9d48",
    "light": "#fff1a6",
    "shape": "Falling fiery comet",
    "detail": "Impact star",
    "action": "Fire strike with splash",
    "solid": "M4 2 25 17Q31 23 24 29Q17 34 11 27L2 7 14 16 8 2 20 13Z",
    "line": "M18 20l4 4M26 4l2 5M28 13h3"
  },
  "c_prison": {
    "base": "#a7dfff",
    "light": "#f4fdff",
    "shape": "Ice bars around figure",
    "detail": "Crystalline facets",
    "action": "Area imprisonment and freeze",
    "solid": "M2 9 6 1 10 9v20H2ZM13 9 16 2 19 9v20h-6ZM22 9 26 1 30 9v20h-8Z",
    "line": "M2 13h28M2 26h28M6 5v21M26 5v21"
  },
  "c_spirits": {
    "base": "#9ccaff",
    "light": "#e9f8ff",
    "shape": "Three orbiting ghosts",
    "detail": "Wispy tails",
    "action": "Persistent spirit companions",
    "solid": "M16 2Q22 2 22 10l1 6-7-3-7 3 1-6Q10 2 16 2ZM7 17Q13 17 13 24l1 6-7-3-6 3 1-6Q2 17 7 17ZM25 17Q31 17 31 24v6l-6-3-7 3 1-6Q19 17 25 17Z",
    "line": "M14 7h.1M18 7h.1M5 22h.1M9 22h.1M23 22h.1M27 22h.1"
  },
  "c_reap": {
    "base": "#cbb0ff",
    "light": "#fbecff",
    "shape": "Spectral scythe",
    "detail": "Soul spark",
    "action": "Sweeping soul harvest",
    "solid": "M3 6Q17-2 30 7L27 12Q18 3 8 9L24 29 20 31Z",
    "line": "M5 22l2 4 4 1-4 2-2 3-2-3-3-2 3-1Z"
  },
  "c_eternal": {
    "base": "#d6c5ff",
    "light": "#f9f1ff",
    "shape": "Winged ward shield",
    "detail": "Burning halo",
    "action": "Invulnerable aura",
    "solid": "M16 6 25 10v11l-9 9-9-9V10ZM1 8l7 5v8L1 17ZM31 8l-7 5v8l7-4Z",
    "line": "M10 4q6-5 12 0M16 12v11M12 17h8"
  },
  "c_storm": {
    "base": "#c4b0ff",
    "light": "#fff0ff",
    "shape": "Five descending soul bolts",
    "detail": "Impact stars",
    "action": "Soul projectile rain",
    "solid": "M3 1 6 1 10 15 6 19ZM13 2 16 2 18 21 14 24ZM24 1h3l-2 15-4 3ZM2 27l6-4 4 4-4 4ZM18 28l6-5 5 5-5 3Z",
    "line": "M2 16l4 4M20 13l1 6"
  },
  "c_crimson": {
    "base": "#e64559",
    "light": "#ffbfbd",
    "shape": "Cresting blood wave",
    "detail": "Droplets at crest",
    "action": "Forward healing blood tide",
    "solid": "M1 28Q5 10 17 8Q28 3 31 15Q19 10 18 20Q24 19 30 23L30 30H1Z",
    "line": "M6 25Q12 13 21 13M25 4l2 2M2 11l2 4"
  },
  "c_transfuse": {
    "base": "#ee526a",
    "light": "#ffd2d2",
    "shape": "Blood drop with cross",
    "detail": "Pulse arrows",
    "action": "Healing and damage surge",
    "solid": "M16 2Q4 16 5 22Q6 31 16 31Q26 31 27 22Q28 16 16 2Z",
    "line": "M16 14v12M10 20h12M2 7l4-4 4 4M26 7l4-4 2 4"
  },
  "c_thralls": {
    "base": "#ed5368",
    "light": "#ffd4d4",
    "shape": "Three blood bats",
    "detail": "Blood drop beneath",
    "action": "Blood bat companions",
    "solid": "M1 4 10 8 13 3 16 8 19 3 22 8 31 4 26 15 21 13 16 19 11 13 6 15ZM6 23 10 25 13 22 16 25 13 29 10 27 6 29ZM25 20Q20 26 23 29Q27 31 28 26Z",
    "line": "M14 10h.1M18 10h.1"
  },
  "c_singularity": {
    "base": "#ad82ff",
    "light": "#f4d6ff",
    "shape": "Black-hole disk",
    "detail": "Accretion ring and inward arrows",
    "action": "Gravity pull and collapse",
    "solid": "M16 5a11 11 0 1 0 0 22a11 11 0 1 0 0-22ZM16 10a6 6 0 1 0 0 12a6 6 0 1 0 0-12Z",
    "line": "M1 10Q16-3 31 10M1 22q15 13 30 0M2 16h6M24 16h6"
  },
  "c_timestop": {
    "base": "#b49aff",
    "light": "#f3eaff",
    "shape": "Clock face",
    "detail": "Frozen hands and pause bars",
    "action": "Time freeze",
    "solid": "M16 2a14 14 0 1 0 0 28a14 14 0 1 0 0-28ZM16 5a11 11 0 1 0 0 22a11 11 0 1 0 0-22Z",
    "line": "M16 7v9l7 4M9 19v5M12 19v5"
  },
  "c_beam": {
    "base": "#b48aff",
    "light": "#f6e0ff",
    "shape": "Wide void beam",
    "detail": "Bright central ray",
    "action": "Sustained annihilation beam",
    "solid": "M2 10 9 5 15 10 30 5v22l-15-5-6 5-7-5Z",
    "line": "M4 16h26M10 11l20-3M10 21l20 3"
  }
};
SKILL_ICON_SPECS['legendary_soul_ash']={base:'#ef9b61',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_blood']={base:'#e75b79',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_thorn']={base:'#9eda72',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_grave']={base:'#b5b2df',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_rot']={base:'#b4db56',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_storm']={base:'#6edbff',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_rime']={base:'#b6e9ff',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_sun']={base:'#ffe0a0',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
SKILL_ICON_SPECS['legendary_soul_void']={base:'#c0a0ff',light:'#ffffff',solid:'M16 1 21 10 31 16 21 22 16 31 11 22 1 16 11 10Z',line:'M16 6v20M6 16h20'};
const cache = new Map();
export function skillIconUrl(id) {
  const s=Object.prototype.hasOwnProperty.call(SKILL_ICON_SPECS,id)?SKILL_ICON_SPECS[id]:null;
  if(!s)return null;
  if(!cache.has(id)){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect x=".7" y=".7" width="34.6" height="34.6" rx="6" fill="#15101f" stroke="'+s.base+'" stroke-opacity=".5"/><g transform="translate(3 3) scale(.9375)"><path d="'+s.solid+'" fill="'+s.base+'" fill-rule="evenodd" stroke="#24162e" stroke-width=".65" stroke-linejoin="round"/>'+(s.line?'<path d="'+s.line+'" fill="none" stroke="'+s.light+'" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>':'')+'</g></svg>';
    cache.set(id,'data:image/svg+xml,'+encodeURIComponent(svg).replace(/'/g,'%27'));
  }
  return cache.get(id);
}
// HUD uses trusted, static icon markup. Unknown IDs retain a plain placeholder.
export function skillIconMarkup(id) {
  const src=skillIconUrl(id);
  return src?'<img class="ability-icon" src="'+src+'" alt="" draggable="false">':'—';
}
