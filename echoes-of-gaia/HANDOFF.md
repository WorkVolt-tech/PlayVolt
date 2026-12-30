# Echoes of Gaia handoff

The owner chose this name on 30 December 2026. Earlier branches and the folder were called Wildreach. Read the root `AGENTS.md` first, then this file.

**New-chat prompt**

> Continue Echoes of Gaia in WorkVolt-tech/PlayVolt, folder `echoes-of-gaia/`, branch `echoes-of-gaia/step-5-skills`. Read `AGENTS.md`, `echoes-of-gaia/HANDOFF.md` and `echoes-of-gaia/README.md`, inspect the latest branch, run `npm install` and `scripts/verify.sh`, then continue with the first outstanding task. Preview first: no merge to `main`, database change or production deployment without the owner's approval.

| | |
|---|---|
| Repository, folder, branch | WorkVolt-tech/PlayVolt, `echoes-of-gaia/`, `echoes-of-gaia/step-5-skills` |
| Preview (solo only, private to the owner) | https://claude.ai/artifact/QGbqpw1CrSsHCj5VEXreRy |
| Cloudflare Pages project | none yet; planned `playvolt-echoes-of-gaia`, root `echoes-of-gaia`, build `npm run build`, output `dist` |
| Co-op server | not deployed; config in `wrangler.jsonc` |
| Shared Game DB | not used yet; planned prefix `echoes_of_gaia_`; look up the project identifier before step 10 |
| Production approval | **not requested, not given** |

## Roadmap

1. Engine evaluation: done. three.js + TypeScript, one shared rules engine, Cloudflare Durable Objects for co-op. Approved by the owner.
2. World exploration and movement: built and tested in emulation (branch `wildreach/step-2-world`, included here). The real-phone check is still open.
3. Graphics, sprites, animation: built and tested in emulation (branch `wildreach/step-3-graphics`, included here).
4. Real-time combat: built and tested in emulation (branch `wildreach/step-4-combat`, included here).
5. **Weapons, magic and skill progression: built and tested in emulation. Waiting for the owner's review.**
6. to 10. as in the owner's plan. Every mechanic ships in solo and co-op together; step 6 is hardening, not a first version.

## What step 2 contains

- One 1,024 by 1,024 tile island: four biomes, five named regions, 15 landmarks, 17 connecting roads, bridges, cliffs, sea on all sides.
- Walk, sprint (hold dodge), dodge, hop down cliffs, slide around obstacles. Waystones heal, set the respawn point and allow travel.
- Map that clears as you explore, with rumours of the next places along the roads. Day and night.
- Keyboard and mouse, touch (stick appears under the thumb), gamepad including menus.
- Solo saves on the device. Co-op for four guests by room code or invite link, with seats held five minutes, automatic reconnect, away status, arrows to party members and explicit leave.

## What step 3 adds

- Four heroes with five drawn directions plus mirrors, 76 frames each way: idle, walk, run, three-hit combo, charge, spin, block, roll, hop, hurt, fall. Legs follow distance walked, so feet do not skate.
- One creature for each region: Sproutcap, Cinderback, Rimehare, Bogglow. Step 4 gave each its own behaviour.
- Per-pixel lighting on characters and plants, glowing pixels, animated fire, shoreline waves, water glints, chimney smoke.
- Blended ground edges and region-only plants, stones and details.
- Weather by region: rain, leaf gales, blizzards, mist. Everyone in a room sees the same weather. It is visual only.
- Sword trails, sparks, dust and charge effects. Reduced-motion settings thin out weather and stop camera shake.

## What step 4 adds

- Creature behaviour in `src/sim/creatures.ts`, numbers in `SPEC`: Sproutcap headbutts, Cinderback rolls in a long line and dazes itself on walls, Rimehare leaps onto a spot, Bogglow spits orbs that can be cut or parried back.
- Ground warnings that match the exact area of each hit. Aim is fixed shortly before the attack.
- Packs of one to three, up to five for a full party. They notice together, circle, and at most two attack one player at once. They walk round obstacles, give up when they cannot reach, and go home and heal.
- Poise and daze: a parry, broken poise or a wall leaves a creature open to 1.5 times damage. Small hits do not stagger it again for a while, so mashing costs health.
- Guard break at zero stamina, mercy time after a hit, slow health return outside fights.
- Delay-aware hits: each client reports the world tick it is showing, and the server judges hits both ways by that moment (`Sim.judge`, `Sim.strike`). Limited to 24 ticks and changes slowly.
- Co-op help: hold use beside a fallen friend for about two seconds. Holding attack gives up and wakes at the waystone.
- Aim help in `src/client/assist.ts` changes only the direction sent with an attack.

## What step 5 adds

- Five weapons: sword, spear, hammer, twin knives, bow. Carry two and swap at any time outside a dodge. Each has a three-step combo and a charged attack, and grows by use: a technique at mastery 15, a trait at 20, an ultimate at 30 (hold attack for about a second and a half).
- Four elements with eight spells and 20 skills. Verdant is awake from the start; the others wake after three defeats in their region. Each element is strong against one creature and weak against its own region's.
- Levels 1 to 50, about 24 hours to the cap on paper, one skill point a level. Resetting skills is free at a waystone. Creatures get stronger with distance from Hearthhome.
- Hero page in the menu (Magic, Weapons), spell slots on screen, keys 1 to 3, Q and T, right shoulder plus face buttons on a gamepad, touch buttons.
- Practice mode from the title: level 40, everything open, nothing saved or earned.
- Save version 2. Version 1 saves open, with their old mastery on the sword.
- Fixed: a quick key tap could be lost when it fell between two game ticks or right after a menu closed.

## Evidence (`scripts/verify.sh`, 30 December 2026)

- Rules, world, netcode, screen logic and art: 78 tests pass, including every weapon, technique, trait, ultimate, spell and crown, forged skill requests, prediction with every weapon under delay, walking all 17 roads by stick input and checking the hero frames for clipping and footing.
- Real Workers runtime, run locally, four WebSocket clients at 60 to 90 ms each way: all views agree, 60 ticks a second, seat takeover, away, leave, full room, unknown code and bad messages handled.
- Balance bots, 12 fights each, solo creature and pack of three, at 7 and 15 ticks of delay: skilled play wins every fight, standing still always loses, mashing costs several times more health than skill. Bots are not people: real difficulty needs the owner's feel.
- Pacing table for all 50 levels: 4 to 7 hits to defeat an equal creature, 6 to 9 hits to fall, 24.3 hours to the cap. Weapon balance: 32 of 32 bot fights won with each weapon at levels 1 and 25; the bow takes about twice as long as the sword and lost more health in bot hands.
- Real Chromium: learning, equipping, casting, saving and practice by keyboard; spells and swaps by touch and simulated gamepad; learning, swapping and casting through the local server with the other player seeing it.
- Real Chromium: a fight with real key presses (aim help, defeat, warning before the hit, parry, daze, fall and wake), keyboard journey between two landmarks and refresh, touch, simulated gamepad, waystone travel, layouts at 360x640, 390x844, 844x390, 820x1180 and 1280x720, two guests in one room.
- Crossing 3,000 tiles: memory levels off near 65 MB (45 MB before weapon art). Building a chunk takes under 5 ms for 99 in 100.
- Phone layout with the processor slowed four times: 4.2 s from Start to playing, 120 draw calls. This uses software graphics, so it says nothing about frame rate.

## Not tested

- Any real phone, tablet, physical controller or Safari. **Frame rate on real graphics hardware is unknown.**
- A deployed co-op server or the real internet.
- Helping a fallen friend between two real browsers: tested through the shared room with two delayed clients only.
- Screen readers.

## Outstanding, in order

1. Try the preview on a real mid-range phone. Menu, Info, Show frame rate.
2. With the owner's approval: create the Pages project and deploy the rooms Worker for a co-op preview.
3. Owner's feel for step 5: weapon balance (the bow above all), spell strength, levelling speed.
4. Step 6, multiplayer architecture and synchronization: room checkpoints, rate limits, keeping progress across rooms.

## Known limits and risks

- Rooms live in memory: a server restart ends them, and co-op progress is not saved. Checkpoints belong to step 6, accounts and cloud saves to step 10.
- Room creation has no rate limit. Add one before any public deployment.
- `ALLOWED_ORIGINS` in `wrangler.jsonc` names one address; Pages branch previews need theirs added.
- No sound.
- About 0.5% of land can be hopped into but not walked out of. The menu's return button is the way out.
- A player who joins a room starts a new journey there; a solo save is not brought along.
- Playwright is not a listed dependency; browser tests expect it to be installed on the machine.
