# Character and progression overhaul

Asked for by the owner on 31 December 2026. Eight phases, one at a time, each with a playable preview and the owner's approval before the next. **Phase 1 is built and approved, look and progression plan. Phase 2 is built, and so is the hero redesign that the owner asked for before phase 3; both wait for approval to go live. Phases 3 to 8 are not built.**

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

- `easel.ts` draws smooth meshes with soft edges, shading, contact shadow and a coloured outline. `motion.ts` turns the existing key poses into a tall body with elbows and knees, adds its own walk and run, and draws the moments between key poses. `body.ts`, `hair.ts`, `wear.ts` (heroes have since been redrawn, see the last section): man and woman, three builds, faces, eight hairstyles, three outfits.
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

## Hero redesign (asked for after phase 2): built, 0.21.0

Heroes only. The prototype was approved on 31 December 2026 and is now what the game draws. Villagers, world, combat rules, classes, statistics and the save format are untouched. Not deployed.

- `src/client/art/heroic/` draws every hero: `hero` (`drawHero`, stances, weight in attacks), `forge` (dyes, light, capes, plates), `head` (face, eight hairstyles), `outfits` (the four outfits to set out in: Fernstride, Oathward, Lorewoven, Duskrunner), `gear` (five makes, five places, six rarities), `arms` (21 weapons in six grades), `still` (the same weapons as pictures for the menus and for loot on the ground).
- An outfit comes apart by place: a found piece replaces just that part. Rarity shows in the trim first, then in crests, stones and lit parts. Headgear leaves the hair to be seen, except Stalker's hood. Under a cloak nothing else hangs behind.
- Outfits keep their numbers: 0 to 2 were Jerkin, Tunic and Long coat, and Duskrunner was added at the end. No new save version or protocol was needed.
- The old hero drawing (`figure/figure.ts`, most of `figure/gear.ts` and `weapon.ts`) is gone. `figure/` still holds what villagers and heroes share: bodies, motion, the easel. 624 villager pictures are identical before and after.
- Tests: `tests/figure.test.ts` (cell edges with plain and with the finest gear, right hand), `tests/fit.test.ts` with `tests/clip.ts`. Clipping is now told from an intended opening by depth: what pokes through stands out in front of its cover.
- Known remains: specks of a few pixels where a cloak swings hard in a charge or a third strike.
- Speed: 2 px 8.2 ms bare and 10.8 geared, 3 px 12.6 and 16.9 (before the redesign 7.9, 9.8, 12.1 and 15.1). The easel was made faster without changing a pixel. Not measured on phones.
- Look at it: `node scripts/sheet-figure.ts <outfits|make0..make4|mixed|arms0..arms2|grips|hair|hoods|run|walk|swings|acts|folk>` and `scripts/shots-looks.ts`.
- Known limit found on the way: the client keeps eight villagers' pictures at once. More than eight close together would not be drawn. That does not happen today.

## Phase 3, no classes: built, 0.22.0

On the branch only, not deployed. The one unified tree and reset prices came with phase 4 (below), which replaces what this section says about the six parts of the tree.

**What a hero is now.** Everyone starts as an adventurer with the same attributes: 7 each, +0.75 a level. The tree and gear make the difference. Creation asks for a look and which of three plain weapons comes to hand first: sword, staff or bow.

**The six classes are fighting styles.** `src/sim/styles.ts` keeps their names, order and numbers. A style is a defensive move, a combo and a gift. Nothing of the six was dropped.

- `Build.k` is the style in use, `Build.o` a style known without a point: Waykeeper for new adventurers, the old class for heroes from before. Waykeeper (plain roll, Weaving) is always known.
- The other five are learned by taking the middle node of their part of the tree, for one point. All six parts are open to everybody.
- One style is used at a time. It changes on the You page or in the tree, not in a fight and not in the middle of a move (command `style`). Giving the point back falls back to Waykeeper.
- No more than two keystones. "Better move" and "better combo" nodes count only while their own style is in use. The Ringwrought set counts for whichever style is in use.
- A step on an attribute path gives 7 instead of 5, to make up for what classes gave. With a tree grown for one weapon, damage and health are within about 5% of 0.21.0 at levels 10, 25 and 50.

**Weapons.** All 21 for everyone, any three at once, in any place. An empty hand goes back to a plain sword, staff or bow. Three in four weapons found are of a kind the hero carries, the rest are any other. The forge makes all of them. Stalls show the same weapons to everybody and come round to all 21 in time. A magic weapon carries its own element until a spell is cast.

**Quests.** Each style's quest is offered to whoever knows that style, and its steps count only that style's move. Nothing in the main story needs one. The hidden hollows need a glide or a slide, one point for anyone.

**Heroes from before (save 11 to 12, protocol 14 to 15).** The class becomes a style known without a point. Level, tree nodes, magic, mastery, gear, companions, mounts, quests and discoveries stay. The plain weapons of a class become real common items, so they are not lost when put away. Verdant magic is awake for everyone. The last save of the old version stays aside: `wildreach-solo-v11` (with `-1` to `-5` for further heroes) on the device, `hero-v11` in the co-op server's storage. An old page gets the reload notice in co-op.

**Tests.** `tests/characters.test.ts` (equal attributes, styles, keystones, every weapon in every hand, version 11 heroes of all six classes at four levels), `tests/migrate.test.ts` (the save set aside, hollows for anyone), browser parts `skills`, `looks`, `trip`, `admin`.

## Phase 4, one skill tree: built, 0.23.0

On the branch only, not deployed. Moving the parry, glide, slide, back step and brace to the branches of the proposal is phase 6; until then each style is learned as one piece.

**One web instead of six parts.** 250 nodes instead of 486: 42 steps on the paths (attributes), 102 small nodes, 87 notables, 13 keystones and 6 fighting styles. Everyone starts in the middle. `src/sim/tree.ts` holds it as data (`PLANS`, `BRIDGES`) and lays it out; `REGIONS` names the parts.

- Six branches: Magic, Might, Agility, Finesse, Survival, Defense. In this order around the middle, so that natural partners are neighbours.
- Six mixed regions between them: Spellblade, Berserker, Assassin, Beast Hunter, Druid, Paladin. Each is reached from both branches beside it.
- Each of the 21 weapons has a corner of its own: a drill, a tempo node and two notables. Axe, pistol and rifle had none before.
- What was in several trees is there once. The 18 links between pairs of weapons became 6 between ways of fighting (strike, magic, shot), so they work with any weapons.
- New: Red Weather (more damage below half health), Same Prey (more to what your companion hit), First of the Pack (keystone: a much stronger companion), and nodes for companions, taming, riding and finds.
- Every style is 2 points from the middle, every keystone 9. No node is further than 9.

**Points.** 49 from levels, and 6 from the story: the end of chapters 1 to 5 and of the Ringworks. `Build.p` holds the six and is always counted again from the journal. 55 points are 22% of the tree. Two keystones at most.

**Taking points back.** At a waystone. All at once: free below level 10, free once after that (`Build.r`), then 5 scraps a level. One node: free below level 10, then a fifth of the level in scraps. Free in practice and with the editor's "no limits".

**Balance.** Against 0.22.0, with trees grown for one weapon and gear of the same level: damage 103%, 97% and 104% on average at levels 10, 25 and 50, health 98%, 102% and 114%. The spread between weapons is narrower. Axe, pistol and rifle gain most. Gambler's Edge had become the only sensible choice for everything that shoots, so it was made weaker. The Ringworks boss: 52 of 54 bot fights won (51 before). The final balance is phase 8.

**Heroes from before (save 12 to 13, protocol 15 to 16).** All tree points come back, the free fresh start is kept for later, and chapters already finished give their points at once. An old class stays known without a point. A style learned with a point in 0.22.0 is learned again. Everything else stays. The last old save stays aside: `wildreach-solo-v12` on the device, `hero-v12` on the co-op server.

**The page.** The whole web in one view: drag, pinch, wheel, arrow keys, gamepad. Arrows step from region to region, one tap on the name shows everything, a tap from there goes closer. Search and "show what helps this weapon" cover the whole tree.

**Tests.** `tests/characters.test.ts` (one web, no crossing lines, no node twice, every weapon and style, hybrids in reach, points from the story, prices, heroes from versions 11 and 12), `tests/moves.test.ts` (links), browser parts `hero`, `skills`, `admin`.

## Phase 5, weapon freedom and mastery: built, 0.24.0

On the branch only, not deployed. Every weapon was already open to everybody since phase 3; this phase makes changing to another one worthwhile and shows what a weapon's strength is made of. Weapons, combos, charged attacks, techniques, ultimates, guards and save format are unchanged.

**What was there before.** Damage already followed attributes, mastery, tree and gear. With a tree grown for one weapon at level 50, the tree gives about half, mastery about a fifth. An ordinary weapon adds about 9% and the best one 24%. These numbers were left alone.

**Weight.** `weightOf` in `src/sim/weapons.ts`: light, even or heavy. Attacks still never cost stamina and never wait for it.

| | Weapons | A dodge costs | Stamina back while attacking | A blocked blow costs (striking weapons) |
|---|---|---|---|---|
| Light | knives, gauntlets, whip, pistol, wand, cards | 15% less | as before | 10% more |
| Even | sword, spear, bow, scythe, revolver, rifle, staff, lantern | as before | as before | as before |
| Heavy | hammer, greatsword, axe, crossbow, repeater, cannon, bell | 5% more | a quarter slower | 20% less |

A harder version (12% and 60% slower) was tried and dropped: with careless trees and no gear, heavy weapons won 21 of 48 bot fights with the first elder instead of 43. As built they win 102 of 120, and 106 without weight.

**Learning a new weapon.** `practice` in `src/sim/progress.ts`. A weapon that lags behind the best one is learned up to three times as fast (ten ranks behind), and up to four times if the hero is good with another of its family. It fades as the weapon catches up, and the best weapon is learned at the same speed as before.

**The three hands** stay as they are: three weapons, any mix, changed outside a fight, one button to go through them. A found weapon without a place of its own used to push out the first hand when none fought the same way. Now a plain weapon makes room first, then the least mastered.

**A mark of mastery.** At mastery 30, finishing blows and charged attacks leave an edge of gold. Friends in co-op see it too (one more bit in the player row). Looks only.

**The Weapons page** groups what is carried, what is in the bag and the rest, the strongest first. For each weapon it shows weight, pace, reach and family, and how much attributes, mastery, tree and gear add. On phones, choosing a weapon goes to its details.

**Protocol 16 to 17**, because dodging and stamina are predicted on the player's own device. No new save version: heroes from 0.23.0 load as they are.

**Tests.** `tests/weapons.test.ts`; pictures with `scripts/shots-weapons.ts`, which also counts the golden strikes at mastery 29 (none) and 30.

## Phase 6, class moves become abilities: built, 0.25.0

On the branch only, not deployed. A fighting style used to be a move, a combo and a gift in one. Now each is learned and used on its own, in any mix. A hero uses one defensive move and one combo at a time, and changes them on the You page outside a fight.

| Branch | Defensive move | Combo | Gift (always works once taken) |
|---|---|---|---|
| Everyone | Turnabout (roll) | Weaving | weapons are learned a quarter faster |
| Magic | | Rising Verse | Deep Cup |
| Might | Ice Wall (brace) | Stoking | Heavy Hand |
| Agility | Windborne (glide), Underneath (slide) | Rise and Fall | Light Feet |
| Finesse | False Note (back step) | Patter | Long Eye |
| Survival | Wide Berth (long roll), **new** | improves Weaving | |
| Defense | Iron Answer (parry) | Held Breath | Bulwark |

Moves are two points from the middle, combos three. Each has a node behind it that makes it better. Rise and Fall counts trips between ground and air, so it only builds with Windborne, and the page says so. Wide Berth goes about half as far again as the plain roll and is out of reach for longer, for the same stamina.

**The second way: lessons.** The six quests that were each for one class are now lessons for everybody, from level 5: Sister Quill (Wide Berth), Oda (Iron Answer, Ice Wall), Brannoc (Windborne), Hettie (False Note), Juno (Underneath). The move is lent and put in use when the lesson begins, and stays for good without a tree point. Which moves were taught is counted from the journal every time (`taught` in `src/sim/story.ts`), never trusted from a save.

**Nothing in the story needs a build.** No main quest asks for a move (tested). Hidden places outside combat need a glide or a slide, and the Ringworks' six secret rooms each need one move; every one of these can be learned from a person. The steam lets through any roll or dodge.

**Code.** `MOVES`, `COMBOS` and `STYLES` (now only the names of six old schools) in `src/sim/styles.ts`; `Build.k` move, `Build.c` combo, `Build.o` old class, `Build.j` moves taught; `openNodes` in `src/sim/tree.ts` lists every node a hero has without a point. The tree has more nodes near the middle, and picks the clearer side for each name by itself (`namesOver` in `src/ui/logic.ts`).

**Heroes from before (save 13 to 14, protocol 17 to 18).** The style in use keeps its move, combo and gift without a point, all tree points come back, and the free fresh start is kept. A second style learned with points is learned again. The last old save stays aside.

**Bots.** Ringworks boss: 51 of 54 won (52 in 0.24.0). Four elders: 500 of 576 (481 in 0.24.0). A plain adventurer with each of the seven moves does about as well, except that the bots glide straight into the first elder and lose (3 of 32; 12 of 32 with the whole Thornstrider style in 0.24.0). Look at this in phase 8 with people, not bots.

**Tests.** `tests/moves.test.ts` (Wide Berth, every move with every combo), `tests/characters.test.ts` (learned one by one, gifts, taught moves, old heroes), `tests/story.test.ts` (lessons), `tests/ringworks.test.ts` (all moves in the steam), `tests/logic.test.ts` (names on the tree), browser parts `hero` and `admin`.

## Phase 7, moving heroes over and keeping co-op in step: built, 0.26.0

Testers play 0.19.0: save version 10, protocol 13. This branch: save version 14, protocol 19.

**What an old hero keeps.** Level, experience, weapon mastery, magic skills and their slots, echoes, carried weapons, worn gear, bag, chest, materials, companions, animals, quests, places, chests opened. Their class's move, combo and gift stay without a point. All tree points come back, and the look can be changed once for free. `tests/fixtures/old-heroes.json` holds 30 heroes that the last build of each save version (2 to 13) made and read back with its own code, all six classes for version 10 (`scripts/old-heroes.ts` makes them). `tests/migrate.test.ts` compares every field. Add one for each new save version and never delete any. Version 1 has none: the repository has no build with it in this folder.

**What the player sees.** Once, a "Welcome back" notice with what was kept and how many points there are (`src/ui/Back.tsx`). `Save.past` is the version a hero came over from, until the notice is closed (command `read`).

**Nothing is written over.**
- The last save of the older version stays beside the new one: `wildreach-solo-v10` on the device, `hero-v10` in the hero's record on the server, also when the hero is handed from room to room. Erasing a hero erases these too.
- A hero saved by a *newer* build is left alone. A device says so on the title. A server answers `newer` and does not begin a new hero in its place, which is what every server before 0.26.0 does.

**Fault found on the way, also live in 0.19.0.** The room stored a co-op hero only when level, gear worn, skills or places had changed. What was bought, taken apart, tamed or done for a quest after the last such change was lost on going to another room. Now everything that belongs to the hero counts (`gist` in `src/server/wild-room.ts`).

**Release order.** One push to the branch the website and the room server are built from starts both. They finish at different times:
- Old page, new server: "There is a newer version", Reload. The seat is held.
- New page, old server: "The co-op server is being updated", Try again. (Before, it asked to reload over and over.)
- Rooms that are open carry on: a room stored by the 0.19.0 server is taken up with everyone in their seat (`tests/upgrade.integration.ts`; with `OLD_WORKER=` it runs the real older server first).

**There is no way back to 0.19.0 on the server.** It would not read the new heroes and would begin new ones in their place. If something is wrong after the release, repair it and go forward. The older copies make it possible to move a hero over again.
**A tab left open on 0.19.0** can still write its old hero over the new one on that device, if it goes on being played there. The new one is then in `wildreach-solo-backup`. The live build cannot be taught otherwise. Tell testers to close other tabs.

**In step.** With 50 ms of delay each way, all seven moves are predicted without a correction, and a friend is shown the same act, moment and place at every shared tick (`tests/upgrade.integration.ts`).
**Also mended.** Solo play stands still under a menu and did not draw again when the window changed size, so turning a phone blanked the world behind it.

## Phase 8, balance and performance: built, 0.27.0

Measured with bots (`scripts/balance.ts`) and in software graphics (`scripts/perf.ts`). Neither replaces people or real phones.

**Twelve kinds of hero** (Spellblade, Berserker, Paladin, Druid, Assassin, Beast Hunter, Mage, Guardian, Sharpshooter, Duelist, Gatherer, and a Wanderer whose points are spent at random), each with its own tree, weapon and gear of its level:
- Packs of three: all twelve win 24 of 24 at levels 5, 10, 25 and 50. Seconds a fight: 4.6 to 10.3, 4.2 to 7.3, 3.0 to 4.7, 2.6 to 4.4. The Sharpshooter and the Duelist start slowest.
- The four elders, 8 fights each, and the Quenchmother, 3 fights each: ten win everything without falling to her. Mage 30 of 32 and 3 of 3, falling three times in two of the three. Wanderer 31 of 32 and 2 of 3.
- Against the live 0.19.0 with tuned trees, fights last as long and cost as much at every level. Late fights are easy for a skilled bot, then as now: 2% of health at level 50.

**Two keystones were traps.** Steady Hand did less than no keystone at all at level 50 (1.40 against 1.97), and Swarm of Cuts did nothing, because attacks were already as quick as the rules allow.
- Steady Hand: no critical hits, but every hit carries what they would have added, and 10% more.
- Swarm of Cuts: 18% quicker, 15% weaker, and it alone lifts the limit on speed (shortest time between attacks 0.60 of normal, others 0.68).
- Now each of the four damage keystones alone adds 4 to 11% at level 50, for all 21 weapons. Two of them together is the most a hero can have. Swarm of Cuts with Steady Hand or Glass Edge is the strongest pair for damage.

**Fault found, also live in 0.19.0.** Briar Line at rank 2 or higher could hold an elder or the Quenchmother *for ever*: the time was shortened for heavy creatures to a number that was not whole, so it never counted down to nothing. She stood still, and the fight could not end for a hero who kept away. Whole ticks now, and a test for every kind and rank.

**The bots that glided into the first elder** (phase 6) were mostly the bots: one that holds its course wins 19 of 32, one that rolls 24 of 32. Nothing changed.

**Performance**, same browser, phone layout, processor slowed four times, 0.19.0 against 0.27.0 (two runs each):
- Our own work in a frame, median: 24 to 26 ms before, 5 to 7 ms now. People are drawn by a worker, away from the game's thread. The slowest frames in a hundred are 30 to 45 ms before, 8 to 34 ms now.
- Script memory 183 to 189 MB before, 80 MB now. Download 508 KB before, 622 KB now. Title after 2.6 to 2.7 s in both. From Start to playing 0.7 s before, 0.9 to 1.0 s now.
- The slow-down does not reach the worker, so how soon a new pose is ready on a slow phone is measured apart, by making each picture 50 ms slower. The share of moments in which the hero shows a stand-in pose: 22 to 19% running to and fro, 69 to 55% running in circles, 18 to 14% fighting, 0.26.0 against 0.27.0. Whole frames are now drawn before the halves between them, the nearest pose stands in rather than an older one, likely moves are drawn while nothing else is wanted, and a device with six or more cores gets two workers (`src/client/art/figure/reel.ts`). On a slow phone quick turns can still look less fluid.
- Room server, four players fighting: 0.07 to 0.08 ms a tick (99 in 100 under 0.34 ms) and 13 KB/s to each player before packing, both the same as 0.19.0.

**Tests.** `tests/characters.test.ts` (no damage keystone is a trap or the only choice), `tests/progress.test.ts` (nothing is held for ever).

### After the owner's try on an iPhone 13: 0.27.1

The owner found 0.27.0 good on a PC and **unbearable on an iPhone 13**. The performance figures above were taken in desktop Chromium with a slowed processor. They measured our own script time and missed what the change of pipeline cost the graphics side, so they must not be read as "runs well on phones".

Found in Safari's engine (WebKitGTK, software graphics, touch layout) and by counting graphics calls:
- **Uploads.** Each new pose went to the graphics card row by row, twice: about 330 uploads a frame while running, against about 107 in 0.19.0. Each pose now goes up in one piece (`art/picture.ts`, `Cells` in `art/sheets.ts`), at most six pictures a frame.
- **Programs built in mid-play.** Every sword arc and every warning on the ground built its graphics program anew (16 in one short fight, 19 in the next), because the last material using it had been thrown away. They are now built while the game loads and kept (`View.warm`, `View.keep`).
- **Automatic quality made it worse.** Going to low rebuilt the programs of everything in sight, and a phone held at 30 frames a second by Low Power Mode was pushed down for nothing. Phones now keep one route for every quality, and the game goes back up when going down did not help.
- **Full-screen copies.** Two passes became one, phones skip multisampling and draw shadows every second frame.
- **Lost graphics.** When the phone takes the graphics away from a page in the background, everyone is drawn again.

Time between frames in that engine, median / slowest in a hundred, 0.27.0 (one run) against 0.27.1 (two runs): standing 64/72 to 35-38/43-48 ms, running 73/88 to 43-47/63-71, fighting 65/90 to 41-50/59-79, among creatures 76/167 to 47-61/72-151. One program is still built on entering the Ringworks. Graphics were drawn by the processor here. **No real iPhone has been tried by us**, so these show the direction, not the frame rate to expect.

Detail in the art is not the limit: Safari's engine draws a hero in the same time as Chrome's (15 ms against 16), on a thread of its own. `tests/browser.integration.ts phone` keeps all of this from coming back.

## Light cartoon: built, 0.28.0

The owner tried a sample of two cartoon looks beside the old one and chose the light one for heroes and enemies. Villagers and the world stay as they were; villager pictures are byte for byte the same.

- **Drawing.** `Toon` in `art/figure/easel.ts` shades in five flat tones with a soft dark outline. Heroes use it through `HeroEasel`; their proportions are in `art/heroic/forge.ts` and the face in `art/heroic/head.ts`. Creatures, mounts and the Quenchmother are drawn with it and with the eyes, tubes, thorns and lathe of `art/toon.ts`. Creatures look calm at rest, cross when they chase or strike, and have crossed eyes when stunned.
- **Delivery.** Creatures used to be drawn on the game's own thread, one dot to a unit. They now come from the same workers as people, two or three dots to a unit, and only the frames in use are kept (`Herd` in `art/figure/reel.ts`). Kinds nobody has asked for in three seconds are forgotten first.
- **Look at it** with `node scripts/sheet-beasts.ts <name>` and `node scripts/sheet-figure.ts <name>`.
- **Time between frames** in WebKitGTK with software graphics, median / slowest in a hundred, one run, against 0.27.1 (two runs): standing 35/42 (35-38/43-48), running 40/61 (43-47/63-71), fighting 36/49 (41-50/59-79), among creatures 42/70 ms (47-61/72-151). The look itself is not meant to make the game faster.

## Magic in the tree, ranks, and nodes that strengthen nodes: built, 0.29.0

Asked for by the owner after the 0.28.2 release.

- **One pool.** A hero earns two points with every level (one at level 1), and six more from the story: 105 at level 50, as many as the old 50 for magic, 49 for the tree and 6 from the story together. There is no Magic page any more. The tree holds 281 nodes and takes 541 points to fill.
- **Magic.** Each element is a spoke from the middle: first spell, a lasting skill and one that deepens, second spell, and a last one that asks for nine points in the element first. The spokes lead on to Spellblade (Ember), Assassin (Gloam), Druid (Verdant) and Paladin (Rime). Sleeping elements still have to be woken, and no way to anything else leads through them.
- **Ranks.** Small nodes take three points, each further one worth 40% of the first. Spells and lasting skills take five, deepening ones three. Every point is one entry in `Build.n`; `Build.t` is always worked out from it by `spend`.
- **Strengthening.** `FEEDS` in `src/sim/tree.ts` says which node strengthens which, and by how much for each point: 233 of them, along branches and across the tree (`BONDS`). `strengthOf` only counts points taken, never other strengthening, so nothing can run away in a circle. The page shows it with dotted lines (whole once it counts) and two lists.
- **Keeping it in bounds.** What the tree adds to a weapon's damage counts half beyond +100% (`PLENTY`, `eased`). Creatures gained a little more health and bite with level (`seasoned`).
- **Older heroes (save version 15).** Every magic rank and tree node is kept and the points respent along real paths; if a path costs more than the hero had, the difference is given. The last older save is kept aside as before.
- **Balance** with bots: twelve builds at levels 10, 25 and 45 win every ordinary fight, as before. Elders: 382 of 384 won (381 before). Quenchmother: 36 of 36 (35 before), about a fifth quicker. Hex cards built for damage are the quickest of all, about a second a fight.

## Twelve paths, part 1: even paths, and magic for everyone: built, 0.30.0

The owner asked for twelve paths instead of six and approved the plan, with two corrections to 0.29.0: **every path has to be as easy to reach as any other**, and **magic belongs to no path**. In 0.29.0 four paths could be reached through an element and two could not.

- **Magic in the middle.** The four elements lie in a circle around the start (`RIM` in `src/sim/tree.ts`), each in its own quarter, its first spell one step from the start. They lead nowhere else. No node of a path names an element or strengthens one alone; what helps spells helps all four alike. Keep it so for the paths still to come.
- **Even paths.** Each has 23 nodes and 45 points in the same shape, its first step one step from the middle (in 0.30.0 it also joined the branch on either side; 0.31.0 ended that, see below). A test compares them.
- **Signature powers.** Each path ends in one (`FEATS`, kind `feat`), which needs 30 points in that path. A hero holds two at most, beside two keystones. They are The Sentence Finished, Not Yet, Nobody There, One Hunt, Where You Stand It Grows, and Answer in Light. The rules engine runs them (`feat` in `src/sim/sim.ts`, numbers in `FEAT`), so co-op gets them too.
- **How far points go.** 105 at level 50: one path finished by about level 25, two at 50 with 15 left, never three.
- **Nodes are saved by their place in the list.** New ones go at the end. This version moved the old paths and elements; `src/sim/past.ts` holds where each went and must not be changed. Save version 16, `PROTOCOL` 22. A node that lies off a hero's old way is bought back with its way, and the difference is given.
- **Balance** with bots: twelve builds at levels 10, 25 and 45 win every ordinary fight. Elders 382 of 384, Quenchmother 36 of 36, both as in 0.29.0. Heroes who finish a path fight about as quickly as those who pick the strongest nodes from everywhere (2.1 to 5.4 seconds against 2.2 to 5.3 for three creatures). Glass Edge gives 35% damage instead of 30%, and 10% stronger critical hits, or it was no longer worth its points beside the new nodes.

**Parts 2 to 4** were built together in 0.32.0, see the end of this page.

## Classes with paths of their own: built, 0.31.0

The owner could not find the classes: in 0.30.0 they stood between the attributes, hung on them, and were named in small pale letters. Now:

- **A class touches nothing but the middle.** No attribute leads into it and it leads into none. Its first step is one step from the start, like every other. Classes fill the upper half of the tree, attributes the lower half, magic the circle in the middle.
- **It can be told at a glance**: its own colour, its own sign on its first node, its steps named after it (Berserker I to IV), and a text that speaks of the class and not of attributes.
- **Three buttons, Classes, Attributes and Magic**, above the tree. Each shows its part of the picture and a list to choose from; the tree opens on the classes. The arrows step through that part. The name between them goes back to the whole part, and from there to the whole tree.
- **Saves** are version 17, the protocol is 23. A hero who came into a class from an attribute gets the class's own way as a gift, and never pays for it with points that were still free. Most given in the fixtures: see `tests/migrate.test.ts`, which allows twelve.

## Twelve classes, each built apart: built, 0.32.0

The owner looked at 0.31.0 and said: the other classes are missing, and the six that are there still stand among the attributes. Both were true.

- **Pages.** The skill tree is no longer one picture. Classes opens twelve cards (sign, name, a line, points taken). A card opens a page with that class's 23 nodes and nothing else. Attributes has a page with the six attributes, Magic one with the elements. `pageOf`, `pageNodes` and `spotOf` in `src/ui/logic.ts` say what is where; tests check that no page shows what does not belong to it. A class runs from left to right, or from top to bottom on a tall screen. Arrows step through the twelve. Search shows a list with the page of each node. What strengthens a node on another page is a button, never an arrow.
- **Six new classes**, same shape and size as the others (23 nodes, 45 points, one step from the start):
  - **Necromancer**: what you defeat rises and fights for you. Power: *Everyone, Up*, three spirits out of the ground.
  - **Deadeye**: hits in a row, shots that fly on or explode. Power: *Nothing Personal*, every hit on one creature is critical.
  - **Wildskin**: a heavy beast that holds, a hunter that runs. Power: *Gone Up*, a great bird nothing on the ground can touch, which lands hard.
  - **Monk**: hits gather energy, ten let it out. Power: *And Again*, every hit lands twice.
  - **Artificer**: traps and turrets. Power: *The Little Helper*, a flying machine that follows and shoots.
  - **Chanter**: songs for everyone near. Power: *The Last Note*, which strikes, heals and lifts fallen friends.
- **How it works.** Spirits and machines are bolts that stay (`servant` in `src/sim/sim.ts`, numbers in `SERVE`), so friends see them without anything new on the wire but a kind. A shape is a field of the player (`SHAPES` in `src/sim/player.ts`), moves the same on both sides, and travels in the flags of the snapshot. Songs are heard, not handed out: whoever is near enough has the effect. Every new rule has a test in `tests/classes.test.ts`.
- **Balance** with bots: eighteen builds at levels 10, 25 and 45 win every ordinary fight, the new classes among the old in time and damage taken. More to choose from makes the best possible mix for one weapon about 6% stronger than in 0.31.0.
- **Saves** are version 18, the protocol is 24. The new nodes stand at the end of the list and no link changed, so heroes keep every node.

## Balanced attributes and elemental paths: 0.33.0 (preview)

Each attribute now holds four weapon specializations, two on each side of its path. Magic (Staff, Wand, Spirit lantern, Hex cards), Might (Greatsword, Axe, Hammer, Hand cannon), Agility (Twin knives, Pistol, Gauntlet, Whip), Finesse (Bow, Crossbow, Rifle, Revolver), Survival (Spear, Scythe, Trident, Quarterstaff), Defense (Sword, Battle bell, Repeater, War shield). Survival and Defense both draw on Vigor. Every weapon has a full mastery progression; new IDs are appended to preserve saved gear and weapon mastery.

Whip is a tapered leather weapon with windup, lash, crack and recovery, and a flexible world-space cord rather than a rigid thrust. Gauntlet and Battle bell no longer imply a fixed element. Magic weapons inherit the last spell, or the strongest elemental affix on their equipped weapon before any spell is cast. Physical finishers can use an equipped elemental affix if their tree does not specify an element.

Eight elements: existing Verdant, Ember, Rime and Gloam joined by Gale, Stone, Tide and Radiance. Each has two spells, three lasting skills, and three study nodes. Two affinities awaken through fighting in each region. All paths use the same skill point pool, three active spell slots are unchanged. New nodes and affixes append without changing old IDs; version 19 saves and protocol 25.

Preview-only change; live service and production branch remain on the previous release.

### 0.33.1 — Even attribute branches

Every attribute branch now has exactly 40 nodes: 8 central nodes, 16 on the left and 16 on the right. Each still has four weapon specializations (two per side) and the same 72 purchasable ranks. Twenty-nine branch-appropriate stat upgrades were appended; all 552 existing node IDs and links are preserved. Existing central utility nodes are aligned to the spine. Save version 20 and protocol 26 keep newer investments safe when an older client is used.

### 0.33.2 — Attribute layout and Necromancer specializations

The Attributes page used to translate each branch 330 units toward its center, causing distinct sectors to look crowded together even when the raw tree did not overlap. Display coordinates now expand by 25% and move outward by 120 units per branch; the viewport, branch focus, keyboard search and labels use the same layout. Each attribute keeps its 40 nodes and 72 ranks, and has a distinct tint.

Necromancer retains its existing summoning nodes and their saved IDs, with clearer names. Raise the Dead still reanimates defeated creatures (not living, kneeling kindred). Raise Undead Warrior raises a visible spectral sword fighter from the ground; Army of the Dead raises three of them. Undead AI follows the owner, strikes nearby engaged enemies, and expires; duration and shared limits use the existing Legion rule. Allies receive the warrior kind in the existing servant snapshot. The new Underworld Caster lane branches off Necromancer II and requires no summoning nodes: Hellfire Eruption (finisher), Soul Reaping (defeat), Abyssal Chains (defensive move), and Hellgate (signature, three damage pulses). Both lanes can be mixed voluntarily. All new node IDs append; save version 21 and protocol 27. No database changes.

For preview: test the enlarged Attributes map on desktop and phone and the two Necromancer builds in live combat. Automated checks cover actual rendered coordinates, label crowding, legal unlocks, damage, roots, cooldowns, expiry, and room snapshots. A real-device graphics and live co-op test is still outstanding; no production worker changes.


### 0.33.3 — Equal, independent Necromancer specializations

Each lane has 24 nodes: 11 three-rank nodes and 13 single-rank nodes (46 points including its signature). The Underworld Attunement entry connects directly to Adventurer, not Necromancer II. Both lanes have their own root labels and distinct colors; the two layouts leave a corridor between them in both orientations. Army of the Dead and Hellgate each require 30 points in their own lane before the capstone purchase; the hero can still mix the paths voluntarily. The ten appended caster passives improve spell damage, area, poise damage, defenses and mana economy. All previously purchased non-capstone nodes remain valid; the normal save reader refunds a capstone if it depended on points from the other lane. No new database fields. Save 22/protocol 28; development preview only, production and live room worker untouched.


### 0.33.4 — Poison and Assassin specializations

Poison is the ninth class-independent element; two spells (Venom Bolt and Miasma), three lasting skills (Toxic Affinity, Virulence, Contagion), and three study nodes. Three Hearthmeadow creature defeats awaken it, Sproutcaps are weak to it, and Venomous equipment grants the element to eligible attacks. Poison deals damage every half second for six seconds, refreshing without stacking; Contagion spreads remaining poison to nearby enemies. The magic wheel has nine equally spaced sectors and extra rendering room for labels.

Assassin has independently accessible Ninja and Hitman lanes, exactly 24 nodes (11 three-rank and 13 single-rank) and 46 points each, with separately counted 30-point signature unlocks. Existing Assassin nodes remain Ninja nodes and retain their IDs; Smoke Step briefly hides the hero after a defensive move in combat. Hitman is a ranged contract build: Marked Contract, Close Quarters, Execution Window, Clean Exit, and Final Contract (a delayed strike on the same surviving target). Both builds are optional paths of the same hero, not character creation classes. Layout checks cover both orientations; combat mechanics use the shared simulation, and poison condition is sent in room snapshots. Save 23/protocol 29; preview only and no database change.


### 0.33.5 — Crag and Blight

The owner approved **Crag** and **Blight** as the elemental names, replacing Stone (index 5) and Poison (index 8). All element headings, affinities, damage and equipment stat labels use the shared element definitions. Crag Spike, Crag Fortitude, Cragbound, Cragforged and Blighted make the affected skill and equipment labels consistent. Venom Bolt, Miasma, Virulence and Contagion retain their descriptive names; poison remains the status effect and actual stone remains a world material. Element, skill, node and affix indices are unchanged, so previous heroes and equipment retain their investments. Save 23 and protocol 29 carry over. Owner approved promoting Assassin and these names to the existing live tester website and room worker, not the final public launch.

The previous preview's full headless run found the level-50 rifle's Gambler's Edge benefit slightly below the existing 2% minimum. The keystone's critical-damage bonus is 22% instead of 20%; the benchmark tolerance is unchanged.

### 0.33.6 — Active Assassin arts

Each Assassin lane retains 24 nodes and 46 points, with three existing single-rank nodes upgraded in place to active skill nodes (all previous IDs and passives preserved). Ninja: Shadow Strike, Venom Shuriken, Elemental Tempest. Hitman: Quickdraw Burst, Piercing Round, Execution Shot. Learn in Classes → Assassin, select the skill and assign a quick slot. Sword or twin knives for Ninja; Firearms for Hitman. The moves cost mana and have their own cooldowns; shared authoritative simulation handles damage, collision, elemental effects and projectiles. They are not elemental spells and therefore do not require awakening an element or consume/trip spell echo counters. Preview only; protocol 30, save 23, no database changes. The rest of the classes are unchanged pending their own review.

### 0.33.7 — Class arts for every existing path

Three manually assignable skills per path, 42 in total. Necromancer has corpse-based Raise the Dead, Raise Undead Warrior and Army of the Dead; Underworld Caster has Hellfire Eruption, Abyssal Chains and Hellgate, none of which summons. These six retain the old automatic trigger when not assigned; when assigned, their slot controls the ability. Every other existing class gets three thematic active skills: Spellblade, Berserker, Beast Hunter, Druid, Paladin, Deadeye, Wildskin, Monk, Artificer and Chanter. They share authoritative solo/room simulation, mana, cooldowns, three slots and the existing class page layout; new spell IDs appended, no saved IDs or point budgets moved. Existing signatures remain feats (30 points); no additional class specializations introduced. Save 23, protocol 31. Owner approved release to the current tester production site and corresponding room Worker. Real-device feel and full two-path design for remaining classes are still open.


### 0.33.8 — Artificer dual-specialization expansion

Standard term: dual-specialization expansion. Each lane independently starts from the adventurer, 24 nodes / 46 points, three active skills, 30-point signature, meaningful path-specific passives, separate geometry, old node and skill indices preserved, shared solo/co-op rules. Artillerist keeps Deploy Trap, Deploy Turret, Machine Overload and The Little Helper signature, with Heavy Ordnance and an upgraded manual turret cooldown. Alchemist gets Corrosive Flask (poison area projectile), Restorative Elixir (heal/stamina), Grand Transmutation (three mixed elemental eruptions). No machines for a pure Alchemist. 664 nodes, 45 class arts, 90 total skills, save 24, protocol 32. Preview first; live room Worker and production remain unchanged until release approval.

### 0.33.9 — Berserker dual-specialization expansion

Blood Reaver and Juggernaut are independent paths, each 24 nodes / 46 points, three active quick-slot skills, and a 30-point automatic signature. The 23 old Berserker nodes remain Blood Reaver; Blood Rush is appended. Blood Cleave and Blood Reap retain their skill IDs, and Rage Crash's internal ID and assignment now activate Crimson Frenzy (25% melee damage, 12% life steal, quicker recovery for six seconds before strength bonuses). Undying Rage is the former Not Yet signature with unchanged rules. Juggernaut's Seismic Slam, Unstoppable Charge and Titan’s Fury each use actual combat effects; the charge stops at terrain and the three shockwaves strike from the cast position. Unbreakable grants six seconds of 45% incoming damage reduction and stagger resistance when struck below 60% HP or by a heavy attack, once per 24 seconds. The two paths have separate colored lanes, and supporting nodes feed their active arts. 689 nodes, 93 total skills (48 class arts), save 25, protocol 33. Private preview first; production Pages and Worker unchanged until separately approved. No database changes.
