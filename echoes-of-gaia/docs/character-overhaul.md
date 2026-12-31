# Character and progression overhaul

Asked for by the owner on 31 December 2026. Eight phases, one at a time, each with a playable preview and the owner's approval before the next. **Phase 1 is built and approved, look and progression plan. Phase 2 is built and waits for approval. Phases 3 to 8 are not built.**

## Phase 1: how characters are drawn, and the new figures

### What there was

- One software sculptor (`src/client/art/sculpt.ts`) draws balls and rods into small pictures: about 2.5 heads tall and 38 pixels high. The big head, tube limbs and hard pixels are what looks like Roblox.
- About 660 pictures (animation x frame x eight directions) for every look and weapon, all drawn in advance into one sheet of about 19 MB.
- Six class looks share one skeleton, but clothes are written for each class, so gear could not be freed from class.
- The rules never see any of this. Looks can change without touching combat, co-op or saves.

### Ways to do it better

| Way | Verdict |
|---|---|
| Hand-made or generated sprite sheets | No. 660 pictures for every body, hairstyle, garment and weapon is more than can be made or kept consistent, and mixing them freely is the point. |
| Real 3D models in the world | No. It loses the pixel-art look of the world, and needs outside models, rigs and animations. |
| **Better procedural figures, drawn as pixel art** | **Chosen.** Smooth meshes on a real skeleton, turned into pixel art in the browser. Every combination works, all artwork is original, and engine, camera, lighting and weapons stay. |

### What is built (`src/client/art/figure/`)

- `easel.ts` draws smooth meshes with soft edges, shading, contact shadow and a coloured outline. `motion.ts` turns the existing key poses into a tall body with elbows and knees, adds its own walk and run, and draws the moments between key poses. `body.ts`, `hair.ts`, `wear.ts`, `figure.ts`: man and woman, three builds, faces, eight hairstyles, three outfits.
- Garments are the body's own shape made larger, so every outfit fits every body and build.
- `reel.ts` keeps the 64 pictures used most lately and lets a worker draw the next ones, instead of drawing everything in advance. Pages that forbid workers draw a few milliseconds a frame.

## Phase 2: customization and equipment (built, 0.20.0)

- **Looks are apart from classes.** `src/sim/looks.ts` holds eleven independent choices: man or woman, build, skin, hairstyle, hair colour, eyes, face marking, beard, clothes, colours, something small. None touches a hero's numbers (tested). Lists and `KEYS` are append only: a look is saved by place.
- **Creation in two steps:** looks, then class. Classes stay until phase 3. The mirror on the You page tries a look before it is kept.
- **Gear on both bodies:** `figure/gear.ts` draws all 25 pieces over the body's own shape, so they fit man and woman and all three builds. Rarity shows in the trim of every piece. `tests/clip.ts` finds what comes through something worn; in a spread of 1,520 poses, 11 had a spot of 2 pixels or more, the largest about 14, some of them the open front of a coat. `tests/fit.test.ts` guards it.
- **Friends see each other's own looks and gear.** One short text per hero in the snapshot (under 26 letters). Protocol 14.
- **Saves:** version 11. A look from before becomes the closest new one, and the hero may use the mirror once anywhere (`Build.y`). Everything else is kept.
- **Villagers** are drawn on the same bodies (`figure/people.ts`).
- The old class figures, the Studio and the `VITE_WILDREACH_FIGURES` flag are gone.

## Phases 3 to 7: proposed progression (for approval, not built)

### Today

Level 50. 20 active skills with one point a level. Six separate class trees of 81 nodes each (486), 49 points to spend, so a hero fills 60% of its own tree. The 486 nodes have only 209 different effects. Three carried weapons are fixed by class.

### Proposal

1. **No classes.** Everyone starts as an adventurer with even attributes and picks one of three starter weapons. Attributes come from levels (a little of each) and the tree (most of it).
2. **One tree of about 240 nodes.** Six branches of about 32 (Might, Finesse, Magic, Defense, Agility, Survival), and about 48 bridge nodes between them for hybrids. Repeated numbers are merged; the 90 notable nodes and 12 keystones are kept wherever they still make sense.
3. **Level 50 stays, with 49 points plus about 6 from story and dungeons.** That fills under a quarter of the tree: one branch deeply and part of a second, or a hybrid of three. At most two keystones at once.
4. **Every weapon for everyone.** Damage follows attributes, mastery by use, tree and gear. The three-weapon loadout stays, with free choice of what goes in it.
5. **The six class moves and combos become abilities** at the branches: parry (Defense), glide (Agility), slide (Agility), back step (Finesse), brace (Might), long roll (Survival). The plain roll is for everyone. One defensive ability is equipped at a time.
6. **Exploration abilities** come from the story as well as the tree, so no quest or dungeon ever needs a certain build. The Ringworks can already be finished without any class move.
7. **Resets** cost coins that grow with level, and the first is free.

### Moving existing heroes

- A new save version. Older saves are read, converted once, and the old one is kept aside on the device before it is replaced.
- Level, mastery, gear, materials, companions, mounts, quests and discoveries stay as they are. Skill points in the 20 active skills stay where they are.
- All tree points come back to spend again, plus one free reset.
- Heroes keep their class's special move already unlocked, and their three weapons.
- Looks are translated: skin, hair colour and outfit colours as close as possible, and one free visit to the mirror.
- Co-op gets a new protocol number, so an old page is asked to update instead of playing with different rules.

## Hero redesign (asked for after phase 2): PROTOTYPE, waiting for approval

Heroes only. Villagers, world, rules and saves are untouched, and **no game file loads any of this**.

- `src/client/art/heroic/`: `forge` (dyes, light, capes, plates), `head` (face, eight hairstyles), `outfits` (starters Oathward, Fernstride, Lorewoven, Duskrunner; example sets Tidewall, Cinderlord, Nightglass), `arms` (eight weapons, three grades), `hero` (`drawHero`, stances, weight in attacks). `drawHero` takes what `drawFigure` takes, plus the dress.
- Look at it: `node scripts/sheet-heroic.ts <starters|sets|hair|arms|run|walk|swings|acts>`; in the running game with `vite.heroes.config.ts` (swaps the drawing at build time) and `scripts/shots-heroes.ts`; preview page from `scripts/hero-trial/build.ts`.
- Checked: 624 villager pictures identical before and after; 2436 poses searched for clipping; 758 had something to look at, and the twelve large cases opened by eye were intended openings (coat skirts, open crowns, cuffs). The rest were not opened one by one, and there is no regression test for these outfits yet; village crowd, phone, tablet and computer pictures; preview page and try-out in Chromium.
- Drawing takes about a third longer than today (2 px: 7.9 to 10.4 ms bare, 9.8 to 12.2 ms geared; 3 px: 12.1 to 16.5 and 15.1 to 19.1 ms). Not measured on phones.
- After approval: put `drawHero` in the place of `drawFigure`; append the four outfits to the choices without disturbing saved places; draw all five makes piece by piece with six rarities; redraw the other 13 weapons; clipping tests; co-op and browser tests; speed.
- Known limit found on the way: the client keeps eight villagers' pictures at once. More than eight close together would not be drawn. That does not happen today.
