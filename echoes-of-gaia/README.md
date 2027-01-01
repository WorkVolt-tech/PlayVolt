# Echoes of Gaia

Open-world action RPG for PlayVolt. three.js + TypeScript, React for menus. Its earlier working title was Wildreach: storage keys, the `WildRoom` class and `VITE_WILDREACH_*` settings keep that name so old saves still open.

```
npm install
npm run dev          # play at the printed address
npm test             # rules, world, netcode and screen logic
scripts/verify.sh    # everything, including real browsers and the real Workers runtime
```

| Folder | What it holds | May import |
|---|---|---|
| `src/sim` | World, movement, combat, saves. No browser or network code. | nothing outside `sim` |
| `src/net` | Room (authoritative), prediction, hosts for solo and co-op | `sim` |
| `src/server` | Cloudflare Worker (`worker.ts`, the public door), `WildRoom` (one room) and `WildHero` (one saved co-op hero) | `net`, `sim` |
| `src/client` | three.js rendering, input, browser storage, game loop | `sim`, `net` |
| `src/ui` | React screens, wording (`copy.ts`), display decisions (`logic.ts`) | everything |

Rules that keep this healthy:

- Solo and co-op run the same `Room`. A mechanic is added once, in `sim`, and tested there.
- Clients send input only. The room decides everything else.
- `stepPlayer` must stay pure apart from the player it is given, or prediction breaks.
- Raise `PROTOCOL` in `src/net/protocol.ts` when a message, or a rule both sides run, changes. Older pages are then asked to reload.
- A co-op hero belongs to one room at a time. Only that room may store it (`src/server/hero.ts`). The hero's key is a secret: never log it, show it or send it to other players.
- Landmark order in `src/sim/atlas.ts` is part of the save format: only append.
- All art is original and drawn in code in `src/client/art/`. `sculpt.ts` turns small 3D figures into pixel art; `hero.ts` holds poses for eight directions, `figure/` the people, their clothes and gear, `weapon.ts` every weapon, `creatures.ts` one creature per region, `props.ts` plants and stones, `textures.ts` ground and buildings.
- Pixels saved with alpha 200 are light sources. Everything is 24 pixels to a tile.
- Creature numbers and behaviour are in `src/sim/creatures.ts`. Attacks add harm zones per tick, and `Sim` decides who is hit, using what each player saw. `tests/bots.ts` checks balance.
- Weapons are in `src/sim/weapons.ts`, spells and skills in `src/sim/skills.ts`, defensive moves, combos, attributes and starter weapons in `src/sim/styles.ts`, the passive tree in `src/sim/tree.ts`, levels, mastery and the player's build in `src/sim/progress.ts`. The order of weapons, skills, styles and tree nodes is part of the save format: only append. `tests/progress.test.ts` and `tests/characters.test.ts` hold the pacing and balance targets, `tests/moves.test.ts` the moves and combos of each style and what creatures resist.
- Gear, finds and crafting are in `src/sim/items.ts`. The order of `BASES`, `BONUSES`, `POWERS`, `GEMS` and `STUFF` is part of the save format: only append. Taming, charms and companions are in `src/sim/kin.ts`, how a companion moves and fights in `src/sim/beasts.ts`. Animals to ride are in `src/sim/mounts.ts` (append only), wild herds in `src/sim/herds.ts`, riding itself in `stepPlayer`.
- A new `SAVE_VERSION` needs heroes of the version before it in `tests/fixtures/old-heroes.json` (`node scripts/old-heroes.ts <folder of the older build>`). `tests/migrate.test.ts` and `tests/upgrade.integration.ts` move them over. Never delete any.
- Quests are data in `src/sim/quests.ts` with their words in `src/tale/quests.ts`, in the same order. Append only, and `tests/quests.test.ts` checks that both agree.
- The dungeon under the town is one plan in `src/sim/ringworks.ts` (halls, gates, levers, chests, fires) and one set of happenings in `src/sim/works.ts`. Bits in `BIT` and the order of `COFFERS` are fixed: only append. `node scripts/shots-works.ts` and `shots-mother.ts` take its pictures.
- Villagers and trade are in `src/sim/folk.ts` (append only), what a hero has lived through in `src/sim/story.ts`. Everything anyone says is in `src/tale/`, apart from the rules, and must agree with them.
- What a creature is made of follows from the world seed, its id and its level (`natureOf` in `src/sim/creatures.ts`), so it is never sent.
- Weather is a pure function of the shared clock (`src/sim/weather.ts`), so it needs no network traffic.
- Balance: `node scripts/balance.ts builds <level>`, `elders <0-3>` or `best <level> [plain]`. Cost of a frame, start and memory of a test build: `node scripts/perf.ts <folder> [slow-down]`.
- `node scripts/shots.ts [places|weather|fight|warn|party|tricky]` takes pictures for looking at by eye. `node scripts/shots-skills.ts [spells|charged|ults|moves|secret|menus]` does the same for every spell, charged attack, ultimate and class move, and for a secret hollow, `node scripts/shots-coop.ts [s m l d]` for the co-op screens, `node scripts/shots-hero.ts [width]` for creation, tree and hero pages, `node scripts/shots-gear.ts [width...]` for the gear pages, `node scripts/shots-beasts.ts [width...]` for kindred and companions, `node scripts/shots-mounts.ts [width...]` for wild animals and riding, and `node scripts/shots-facing.ts [weapon]` for the eight facings.

`VITE_WILDREACH_TRIAL=1` adds a visit to the dungeon with a ready-made adventurer. For previews only.


`VITE_WILDREACH_OPEN_EDITOR=1` opens the Admin page without a login and `VITE_WILDREACH_NO_LOGIN=1` says the login cannot be reached. Both are for the owner's private single-file preview only, never for a build that testers or players get.

Co-op needs a server address at build time: `VITE_WILDREACH_SERVER=https://... npm run build`. Without it the co-op tabs say that this build has none. `LIVE=1 node tests/browser.integration.ts net|coop|trip|revive` runs those checks against the live room server (it makes real rooms, at most 8 a minute).
