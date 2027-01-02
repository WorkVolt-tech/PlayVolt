# Echoes of Gaia handoff

The owner chose this name on 30 December 2026. Earlier branches and the folder were called Wildreach. Read the root `AGENTS.md` first, then this file.

**New-chat prompt**

> Continue Echoes of Gaia in WorkVolt-tech/PlayVolt, folder `echoes-of-gaia/`, branch `echoes-of-gaia/character-overhaul` (the testers' version is `echoes-of-gaia/step-9-ringworks`). Read `AGENTS.md`, `echoes-of-gaia/HANDOFF.md` and `echoes-of-gaia/README.md`, inspect the latest branch, run `npm install` and `scripts/verify.sh`, then continue with the first outstanding task. Preview first: no merge to `main`, database change or production deployment without the owner's approval.

| | |
|---|---|
| Repository, folder, branch | WorkVolt-tech/PlayVolt, `echoes-of-gaia/`, `echoes-of-gaia/step-9-ringworks` |
| Preview (solo only, private to the owner) | https://claude.ai/artifact/QGbqpw1CrSsHCj5VEXreRy |
| Test website (solo and co-op, with the PlayVolt login) | https://playvolt-echoes-of-gaia.pages.dev, created 30 December 2026 with the owner's approval as a **test site**. Pages project `playvolt-echoes-of-gaia`, root `echoes-of-gaia`, build `npm run build`, output `dist`, variables `NODE_VERSION` and `VITE_WILDREACH_TRIAL=1`. Its production branch is this working branch: every push here that touches this folder goes to the testers. At release, set it to `main` and remove the trial variable |
| Co-op server | **Live for testers since 30 December 2026**, with the owner's approval: Worker `playvolt-echoes-of-gaia-rooms` at https://playvolt-echoes-of-gaia-rooms.ancmarx.workers.dev. Cloudflare rebuilds it from the working branch on every push to this folder, with a deploy key the owner made for it. The test website finds it through its `VITE_WILDREACH_SERVER` variable. At release, point both production branches at `main` |
| Shared Game DB | `eybzbtyfafmqbkulyvog`. Login, `profiles.nickname` and `am_i_admin()` are read; no table of our own yet, planned prefix `echoes_of_gaia_`. Nothing in the database was changed |
| Production approval | **0.33.7 approved for promotion to the existing live tester site and matching room worker on 2 January 2027 (all class active skills, including Necromancer and Assassin).** This is not approval of a final public launch or changing the production branch to `main`. Future class changes remain preview-first. |

## Roadmap

1. Engine evaluation: done. three.js + TypeScript, one shared rules engine, Cloudflare Durable Objects for co-op. Approved by the owner.
2. World exploration and movement: built and tested in emulation (branch `wildreach/step-2-world`, included here). The real-phone check is still open.
3. Graphics, sprites, animation: built and tested in emulation (branch `wildreach/step-3-graphics`, included here).
4. Real-time combat: built and tested in emulation (branch `wildreach/step-4-combat`, included here).
5. Weapons, magic and skill progression: built and tested in emulation (branch `echoes-of-gaia/step-5-skills`, included here).
6. **Multiplayer architecture and synchronization: built and tested on this machine with the real Workers runtime. Live since 30 December 2026 and checked there with up to four browsers on one machine. Not tried by people on separate networks.**
   - **Classes, all weapons and the skill tree**, asked for by the owner before the co-op test: built and tested on this machine (branch `echoes-of-gaia/classes`, included here).
   - **New class names, class moves and combos, three carried weapons, a tree for each class, creatures that resist**: built and tested on this machine (branch `echoes-of-gaia/signatures`, included here).
7. **Inventory, equipment and crafting**, widened by the owner with companions and mounts. Approved on 30 December 2026 in three parts, each with an updated preview: (1) visible gear, bag, forge: built and tested on this machine; (2) taming and companions: built and tested on this machine; (3) mounts: built and tested on this machine (branch `echoes-of-gaia/step-7-gear`, included here).
8. **Quests, NPCs and story.** Approved on 30 December 2026 in three parts, each with an updated preview: (1) villagers, conversations and merchants: built and tested on this machine; (2) quests, the journal and chapter 1: built and tested on this machine; (3) chapters 2 to 5, side quests, class quests and task boards: built and tested on this machine.
9. **More regions, dungeons and bosses.** Approved on 30 December 2026 in four parts, each with an updated preview: (1) the Ringworks: built and tested on this machine, **waiting for the owner's opinion before part 2**; (2) Wren's ship, Saltcathar (levels 18 to 27) and Maren's Wake; (3) Vhorrun Shelf (27 to 38) and the Glass Throat; (4) Umbrelune (38 to 50), the Listening House and the ending. The other three dungeons are to copy how the first one plays.
10. as in the owner's plan. Every mechanic ships in solo and co-op together.

## Next development priority — dual-specialization expansions

The owner approved Necromancer as the completed reference on 1 January 2027. Apply the same design standard to the other eleven classes, one class at a time on the development preview, before each release:

- [x] Necromancer — Undead Commander / Underworld Caster (three assignable abilities each).
- [ ] Spellblade
- [x] Berserker — Blood Reaver / Juggernaut (0.33.9 preview; production approval pending)
- [x] Assassin — Ninja / Hitman (three assignable abilities each).
- [ ] Beast Hunter
- [ ] Druid
- [ ] Paladin
- [ ] Deadeye
- [ ] Wildskin
- [ ] Monk
- [x] Artificer — Alchemist / Artillerist (0.33.8 preview; production approval pending)
- [ ] Chanter

0.33.7 adds three active skills to every existing class or specialization. The remaining ten single-path classes still need a second independently designed specialization; do not treat their active-skill upgrade as completion of the two-path roadmap. The team will call this procedure a **dual-specialization expansion**: when asked to apply it to a class, reuse the complete standard, not only new skill names. Each class should offer two meaningfully different playstyles, each with exactly 24 nodes and 46 spendable points (11 rank-three and 13 single-rank nodes). Both paths open independently from Adventurer, never via the other specialization. Each ends in a distinct signature power requiring 30 points in its own lane. Mixing is optional, not mandatory. Lay out the lanes separately, color-code and label them, verify rendered spacing and keyboard/touch navigation in both orientations. New nodes stack on the shared rules engine: actual combat mechanics, not just cosmetic names or generic passive bonuses. Preserve existing saved node IDs and equipment; test save migration/refunds, independent progression, capstone requirements, damage/effects, room snapshots and co-op compatibility. Review each class's proposed identities and powers with the owner as needed before publishing. Leave Necromancer unchanged unless a defect is identified or the owner asks.

### 0.33.6 — Assassin active arts (preview)
- The owner observed that class paths had passive nodes and automatic signature powers but no directly usable combat skills. Ninja gets Shadow Strike (collision-checked Gloam dash), Venom Shuriken (three Blight projectiles and poison), and Elemental Tempest (weapon element, Gale fallback). Hitman gets Quickdraw Burst, Piercing Round, and Execution Shot. Each has a distinct icon, weapon requirement, mana cost and cooldown and uses the same three quick slots as magic. No magic echoes or elemental tree investment are required.
- The six existing one-point nodes keep their IDs, ranks, positions, original bonuses and rules; no extra points or cross-lane prerequisites. Both lanes still have 24 nodes and 46 points. The skill IDs are appended after the 45 original magic skills; save version stays 23. Co-op protocol 30 avoids serving unknown arts to old clients. Preview testing is solo until a matching room worker is approved and deployed; production remains 0.33.5/protocol 29.
- Targeted rules tests passed for acquisition, old build preservation, all six attacks, costs/cooldowns, wrong-weapon refusal, dash collision, low-health hit, and two local authoritative room snapshots. Full headless run: 350/351 passed; the legacy fixture assertion expecting all future skill ranks to be zero conflicted with upgrading already purchased nodes. Updated it to require the exact rank from purchased node IDs (no newly granted points or unrelated ranks), then reran the migration and class suites: 30/30 passed. The local art suite requires unavailable three.js dependencies; the preview build verifies TypeScript and Vite. Real multi-device play and animation review outstanding. Other classes, including the approved Necromancer, are unchanged.

### 0.33.7 — Active skills for all classes
- Owner approved the six proposed Necromancer abilities and release to the current production tester site; the same principle applies to every class. Every existing class or specialization now has three assignable active skills (42 in total; 36 new since 0.33.6). Existing node IDs, ranks, connections, effects and point budgets remain; 639 nodes, 87 skills, save 23. Both dual-class paths still have 24 nodes / 46 points; the other classes remain single paths for now.
- Necromancer: Raise the Dead stores recent defeated enemies when assigned, then raises them manually; Raise Undead Warrior and Army of the Dead summon warriors without corpses. Hellfire Eruption, Abyssal Chains and Hellgate are actual manual spells with no summons. These six are automatic when learned but not slotted (as before), manual when slotted; the army and gate keep the 30-point signature prerequisites.
- All other classes gain thematic combat, support, control, transformation, companion or machine skills on established nodes; no elemental echo requirements. Skill descriptions, icons, search and quick-slot assignment work across the class pages. The existing three quick slots and mana/cooldown model are shared. Weapon requirements for Ninja, Hitman, Deadeye and Berserker; other paths remain flexible. The shared simulation and room snapshots use protocol 31.
- Headless test coverage includes every art's cast event, mana/cooldown, effect, unlock, migration, pruning, no cross-specialization requirement and two independent local room clients. Full regression run initially 352/354: corrected class-skill power scaling and a legacy synthetic fixture that used current-era class ranks. Final regression: 354/354 headless tests passed; both Pages and room Worker deployed to production. Real device/animation and separate-network co-op verification remain open; the browser environment could not initialize 3D on the previous preview.
- No database changes. Keep preview and production branches and deployment configuration as-is; the room worker must deploy the same protocol as the site.

### 0.33.8 — Artificer dual-specialization expansion (preview)
- Owner requested Alchemist and Artillerist as two independent paths. Old Artificer has become Artillerist: its 23 historic nodes, ranks, connections and three skill IDs remain untouched except names/layout and manual-trigger behavior. New Heavy Ordnance notable adds ranged damage/radius and strengthens turret/overload. Trap and turret cast from quick slots when assigned, otherwise retain automatic triggers; A Pair of Them now also halves the manual turret cooldown. The Little Helper remains its distinct 30-point automatic capstone.
- Alchemist adds three active arts: Corrosive Flask (thrown blight flask, area poison), Restorative Elixir (self/nearby living ally healing and stamina), Grand Transmutation (30-point signature, three timed blight/rime/ember eruptions, poison/chill/burn; manual only). Dedicated potion icons and a flask projectile are new. Passive nodes strengthen damage/control, support, mana and class arts.
- Each path has precisely 24 nodes / 46 points, starts independently from Adventurer, has three assignable arts, and keeps the 30-point signature requirement. Separate color-coded lanes in portrait and landscape. New nodes appended only (664 total); 45 class arts / 90 total skills. Save 24 protects new nodes from older clients. Protocol 32; preview tests solo, matching room Worker stays on protocol 31 until owner approves production. No database changes.
- Focused tests passed, including layout geometry/keyboard navigation, both exact point budgets, no cross-path requirements, original Artificer investments and slots, actual poison, chill/burn, healing/stamina, no machines from Alchemist, manual trap/turret, double turret cooldown and two local authoritative clients. Real-device presentation and live multiplayer remain untested.

### 0.33.9 — Berserker dual-specialization expansion (preview)
- Owner approved Blood Reaver (risk, melee fury and life steal) and Juggernaut (heavy impacts, charging and personal durability). Both begin independently at Adventurer and have 24 nodes / 46 points, eleven rank-three nodes, thirteen single-rank nodes, three assignable arts, and an independent 30-point signature. Red and bronze lanes; separate portrait/landscape coordinates.
- Legacy Blood Reaver keeps all 23 historic Berserker node IDs, ranks, connections and passive rules. Blood Rush is the extra notable and feeds Crimson Frenzy and Blood Reap. Blood Cleave retains its low-health double-power effect. Blood Reap heals 15% of damage. The existing internal skill ID `ragecrash` and slot index now mean Crimson Frenzy: 6-second base timed melee/gauntlet buff, 25% damage, 12% life steal and 20% shorter recovery (limited by the hit window); investing in Blood Rush extends its duration. Not Yet is renamed Undying Rage, preserving its fatal-hit survival rule.
- Juggernaut arts: Seismic Slam (area damage and stagger), Unstoppable Charge (collidable four-tile dash, one hit per foe along its path), Titan’s Fury (three shockwaves at the cast position). Unbreakable automatically triggers when struck below 60% health or by a heavy attack; 45% damage reduction and stagger resistance for 6 seconds, 24-second cooldown, still mortal. Support nodes improve impact, area, stamina, armour and recovery; signature is not a party ward. Six distinct art icons and a crimson aura. All skills use shared solo/co-op simulation, mana and cooldowns.
- Save 25, protocol 33, 689 nodes / 93 skills / 48 class arts. Appended IDs only; no database changes. Preview is solo until production room Worker is upgraded with owner approval. Headless tests exercise the new path budgets, legacy allocations, manual effects and two-client cast events. The regression run exposed an old save-import loophole: pre-class magic ranks must not grant modern class arts. Legacy magic import now excludes class arts; the two-signature test now fills each specific lane, not its whole class; real-device visual feel and live co-op still require verification.

## The PlayVolt login and the Admin page (0.15.0, asked for by the owner before part 2)

- `src/client/account.ts`, `src/ui/Account.tsx`: the shared PlayVolt login (`auth.users`, `profiles`), optional. The library loads only when someone signs in. The admin list is the shared `public.admins`, through `am_i_admin()`; it held one account on 30 December 2026.
- `src/sim/admin.ts`, `src/ui/Admin.tsx`: an admin can change class, level, extra skill and tree points, every skill and node, mastery, items, materials, companions, animals to ride, quests, places, time of day and being hurt, with undo. Edits run in the rules engine and are saved. `Build.x` holds the extra points and the "no limits" mark, so a load does not tidy them away.
- `Room.command` refuses an edit unless the seat was opened with `admin: true` by a trusted host. **In co-op nobody is an admin yet**: the room server would have to check the login itself first. In solo the check is made in the browser, which protects nothing beyond that player's own save.
- **Not done:** heroes are still kept per device, not per account (needs a table, so the owner's go-ahead); password reset; a successful sign-in with a real account (tests use a stand-in, `node tests/browser.integration.ts admin`; on the test website the real service was reached and refused a made-up account).
- Testers use the test website above. Never set `VITE_WILDREACH_OPEN_EDITOR` there.

## What step 2 contains

- One 1,024 by 1,024 tile island: four biomes, five named regions, 15 landmarks, 17 connecting roads, bridges, cliffs, sea on all sides.
- Walk, sprint (hold dodge), dodge, hop down cliffs, slide around obstacles. Waystones heal, set the respawn point and allow travel.
- Map that clears as you explore, with rumours of the next places along the roads. Day and night.
- Keyboard and mouse, touch (stick appears under the thumb), gamepad including menus.
- Solo saves on the device. Co-op for four guests by room code or invite link, with held seats, automatic reconnect, away status, arrows to party members and explicit leave.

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

## What step 6 adds

- **Rooms survive a server restart.** `WildRoom` writes a checkpoint every 15 seconds and whenever someone joins, drops or leaves. After a restart everyone returns to their own seat. Creatures are not stored: they grow back.
- **Empty rooms stand still.** With nobody connected the timer stops, so nothing is billed, and the room closes after 30 minutes. A room everyone has left closes at once. While others play on, an away player's seat is held five minutes.
- **A visit room** (`POST /new?visit=1`) is for looking at the Ringworks with friends. The server makes each level 16 hero itself (`src/sim/trial.ts`) from the class the player names, never opens or writes a `WildHero`, and refuses an own hero with `gone: visit`. `GET /look?code=` tells the menu to offer the hero picker when a friend types the code. The browser keeps the place under `wildreach-last-visit`, apart from its own heroes and rooms. Anyone may join a visit; only builds with `VITE_WILDREACH_TRIAL=1` offer to start one.
- **Co-op heroes are kept on the server** (`WildHero`) for 90 days after the last visit and can go into any room. The browser holds only a secret key, which is also the seat's credential. Solo journeys stay separate because a player could edit them.
- **One room per hero.** The game asks before switching rooms. The hero's record names the one room allowed to store it, and the old room hands over the newest state, so a hero is never in two places.
- **Go to a friend** from the Room page, refused while either is in a fight.
- **Connections:** the page notices silence, says so after about a second and reconnects after six. The server drops a silent connection after 10 seconds, so nobody stands about undefended. A hidden page waits until it is shown. Fifteen idle minutes free the place.
- **Protocol version:** an outdated page is asked to reload.
- **Limits:** new rooms and joins per address, messages per connection, unjoined connections per room. The room's load figures answer only when `STATS=1`.
- **Less traffic:** snapshots carry only the parts of your own character that changed. Others are shown slightly further in the past on an uneven connection, so they keep moving smoothly.

## What the characters-and-tree branch adds

- **Weapon hand fixed.** Heroes are drawn in eight real directions and never mirrored. The weapon stays in the right hand and passes behind the body on the far side. `tests/art.test.ts` guards this; `scripts/shots-facing.ts` shows it.
- **Eighteen weapons** in six families (`src/sim/weapons.ts`): sword, twin knives, spear, scythe, whip, hammer, greatsword, axe, gauntlets, bow, crossbow, pistol, revolver, repeater, rifle, cannon, staff, wand. The families follow Soul Harvest; names, art, moves and code are original. Two attributes help each one.
- **One shared tree** of 210 nodes (`src/sim/tree.ts`): every class starts at its own gate, beside its own three weapons. Weapon corners, element corners, 36 notables and 12 turning points that change a rule. Many tie weapons to magic. One tree point a level besides the skill point. Give back single nodes or all of them at a waystone, free.
- **Creation screen** on arrival for new heroes and practice. The class is fixed afterwards; headgear and colours change at a waystone.
- **Up to six heroes** each for solo and co-op on one device.
- Hero menu: Tree (drag, pinch, search, "Suits my weapons", whole way to a distant node, arrow keys and gamepad), Magic, Weapons, You.
- Sprite sheets draw the frame they need at once and the rest in the background, so a weapon change never shows the old weapon.

## What the classes branch adds (`echoes-of-gaia/classes`)

The owner found the six peoples ugly and asked for classes that look like classes, one balanced and one expert in each attribute, with three weapons each. This replaces the peoples and the rule that anyone can use any weapon.

| Class | Attribute | Weapons | Gift | Awake from the start |
|---|---|---|---|---|
| Adventurer | all five | sword, spear, whip | mastery 25% faster | Verdant |
| Warrior | Might | greatsword, axe, gauntlets | dazes 25% sooner | Ember |
| Ranger | Finesse | bow, crossbow, rifle | shots fly 20% further | Verdant |
| Mage | Mind | staff, wand, scythe | mana 25% faster | Ember |
| Rogue | Fortune | twin knives, pistol, revolver | dodging costs 25% less | Gloam |
| Guardian | Vigour | hammer, hand cannon, repeater | blocking costs 30% less, 5% less damage taken | Rime |

- Classes are in `src/sim/classes.ts`. The room refuses a weapon of another class, and a save holding one is corrected when read.
- New figures (`src/client/art/classes.ts`, `hero.ts`): everyone is human, with a smaller head, a clearer face, smooth cloth, and an outfit and outline for each class. Three kinds of headgear and four sets of skin, hair and cloth. Menus draw the same figure at twice the detail.
- Save version 4, protocol 3. Heroes from before keep level, magic and mastery, choose a class, and get their tree points back.

## What the signatures branch adds (`echoes-of-gaia/signatures`)

Approved by the owner on 30 December 2026. It replaces the class names, weapons and shared tree described above. Looks are unchanged.

| Class (before) | Strikes | Magic | Shoots | Move | Combo |
|---|---|---|---|---|---|
| Waykeeper (Adventurer) | sword | vine whip | crossbow | Turnabout: roll, then straight to the finishing blow | Weaving: changing weapons carries the combo on |
| Emberthane (Warrior) | greatsword | flame gauntlets | hand cannon | Iron Answer: a longer parry that staggers everything close | Stoking: four hits, then a burst of flame |
| Thornstrider (Ranger) | spear | spirit lantern | bow | Windborne: leap and glide, also over water | Rise and Fall: ground and air in turn |
| Runesinger (Mage) | scythe | staff | wand | False Note: back step that leaves a decoy | Rising Verse: hits charge the next spell |
| Gloamdancer (Rogue) | twin knives | hex cards | revolver | Underneath: slide under logs and through creatures | Patter: fast chains, stronger from behind |
| Rimewarden (Guardian) | hammer | frost bell | repeater | Ice Wall: brace, then bash | Held Breath: blocked hits power the next swing |

- Everyone carries all three weapons and goes round them with the swap button. Axe, rifle and pistol belong to nobody until step 7; their place in the lists stays because it is part of the save format.
- **Tree:** 486 nodes, 81 for each class: class nodes in the middle, a branch for each weapon, and links between branches that lift one weapon after using another. Heroes see only their own.
- **Creatures** from level 3 or 4 up can be *pure* (immune to their own element, always weak to another; coloured and glowing) or have a *thick hide* (iron bands; strikes and shots do half, magic does not). None is immune to weapons. Hits say Weak, Resisted or Immune.
- **Magic weapons** use the element of the last spell cast.
- **Five hollows**, secrets off the roads. A Gloamdancer slides under the log, a Thornstrider glides over it. They restore health and mana and give experience. Nothing needed is inside, and the map gives no hint.
- Save version 5, protocol 4. Older heroes keep class, level, magic and mastery, and get their tree points back.

## What the gear branch adds (`echoes-of-gaia/step-7-gear`)

Approved by the owner on 30 December 2026.

### Part 1: gear, bag and forge

- **Eight places:** head, chest, cloak, hands, feet and the three weapons. Four makes of armour (Moonthread, Stalker, Bastion, Wildgrown). The class decides the outline, the make the material, the rarity the trim, so nobody loses their class's look. Drawn in all eight directions, in menus and for friends. Headgear can be hidden.
- **Finds:** six rarities with random bonuses, and powers on legendary and mythic pieces. Everyone in a party finds their own. Axes, rifles and pistols return as rare finds that any class can use.
- **Bag of 40, chest of 100 in town.** Forge, improve, renew, reroll, drill and set gems at the anvil in Hearthhome. Salvaging something epic or better asks again, and pieces can be kept safe.
- Creatures are a little stronger with level, because heroes now wear something. Rules in `src/sim/items.ts`, drawing in `src/client/art/gear.ts`, pages in `src/ui/Gear.tsx`.
- Save version 6, protocol 5. Older heroes keep everything and start with an empty bag.

### Part 2: taming and companions

- **Kindred:** about 1 creature in 15 shows a glowing heart before the fight. Beaten, it kneels for ten seconds. Everything else falls as always, with no prompt. Which ones are kindred changes from room to room and over time.
- **Charms** (simple to level 15, fine to 32, grand to 50) are made at the forge. The plainest that works is used, the prompt shows the chance, and a failed charm is spent while the creature runs away. Every hero starts with one simple charm.
- **Companions** are 60% of wild size, wear a red collar with a bell, and come in three colours no wild creature has (Rose, Ivory, Midnight). One walks at your side and helps only in your own fights. It earns experience there, up to your level, and learns four talents.
- **Falling:** 60 seconds to hold use beside it, by its owner or a friend, then it is gone forever. The clock stands still while its owner is down or disconnected.
- **Stable** in Hearthhome for five more. Beasts page: swap, rename, set free (asks twice).
- Rules in `src/sim/kin.ts` and `src/sim/beasts.ts`, page in `src/ui/Beasts.tsx`. Save version 7, protocol 6.

### Part 3: mounts

| Animal | Against sprinting | Trick | Charm, chance |
|---|---|---|---|
| Horse | 1.4 times | all-rounder | Fine, 65% |
| Giant Hare | 1.3 | leaps up ledges | Simple, 75% |
| Tusked Boar | 1.2 | knocks small creatures aside | Simple, 75% |
| Marsh Toad | 1.1 | swims | Fine, 65% |
| Great Stag | 1.6 | rare and shy | Grand, 35% |

- Herds graze by region and flee from sprinting and fighting nearby. A failed charm is spent and that animal is gone for ten minutes. Up to six animals, separate from companions.
- One saddle, made once at the forge, fits all. R, left stick click, or the animal's picture on a touch screen gets on and off. Holding dodge gallops without stamina.
- Attacking, blocking, casting or a heavy hit gets the rider off, so fights stay on foot. The companion keeps up, also in water, and creatures ignore it meanwhile. Nobody can get off in the water; a save made there puts the hero back on the shore.
- Rules in `src/sim/mounts.ts`, `src/sim/herds.ts` and `stepPlayer`; drawing in `src/client/art/mounts.ts`; page in `src/ui/Beasts.tsx`. Save version 8, protocol 7.

## What the story branch adds (`echoes-of-gaia/step-8-story`)

Approved by the owner on 30 December 2026.

### Part 1: villagers, conversations and merchants

- **Thirteen villagers** at Hearthhome, Old Mill Ford, Amberfall, Snowmelt Shrine, Lanternmoss and Gullrest, each with their own figure, voice and daily round. Where someone is follows from the shared clock alone (`folkAt` in `src/sim/folk.ts`), so it costs no traffic.
- **Conversations** with a portrait, always skippable, by keyboard, touch and controller. The world waits in solo and never in a room. Six of them have a remark for each class.
- **Five merchants** trade in scraps, amber and starmetal. There is no money. Their pieces suit whoever asks and change every island day (12 minutes). Swapping materials round in a circle always loses.
- Rules in `src/sim/folk.ts`, `story.ts` and `time.ts`; words in `src/tale/folk.ts`; drawing in `src/client/art/figure/people.ts`; panels in `src/ui/Talk.tsx`. Save version 9, protocol 8.

### Part 2: quests, the journal and chapter 1

- **Quests are data** in `src/sim/quests.ts` (steps: talk, bring, go, look, beat, do, foe) with their words in `src/tale/quests.ts`, in the same order. Both are saved by place: only append. What a hero has done is in `src/sim/story.ts`, and the server decides every step (`errand`, `advance`, `slain` and `quests` in `src/sim/sim.ts`).
- **Everyone has their own story.** Fights and places count for all players within 20 paces who are at that step. Conversations, echoes and choices are personal. A friend who is past an elder and helps gets a small reward.
- **Chapter 1, The Quiet Morning**: five quests, about 25 minutes' worth of experience besides the fights, ending with the elder Thornmantle and the first of four verses.
- **Elders** are the creatures of a region grown old: twice the size, 9 times the health and 65% more for each further player, a stamp for whoever stays close, helpers at two thirds and one third. They come only for someone who is looking for them.
- **On screen**: the next step under the health bar, an arrow at the edge, a pin on the map, a gold mark over people with something to say, rings of light for echoes, a health bar for elders, and the journal (N, or the menu). The solo tab "Journey" is now called "Save".
- Save version stays 9, since older stories are read tolerantly. Protocol 9.

### Part 3: chapters 2 to 5, side quests, class quests and notice boards

- **Chapters 2 to 5**: 16 more main quests (21 in all). Chapters 2, 3 and 4 open together after chapter 1 in any order; chapter 5 needs all three. Words in `src/tale/chapters.ts`.
- **Four more elders**: Soothorn, Hoarlope, Murkmaw, and the Hush, which changes into the next kind of creature each time it weakens (`shifts` in `FOES`). `TOUGH` and `HURTS` in `src/sim/creatures.ts` balance the kinds.
- **The last choice** (quest `LAST`): she sings, she rests, or everyone carries the song. It changes the lights around the hero, the journal and what all 13 villagers say, for that hero alone. `song` in `src/client/game.ts`, words in `src/tale/after.ts`.
- **15 side quests and one quest for each class**, words in `src/tale/errands.ts`.
- **Notice boards** at six places, three jobs each, new every day and the same for everyone. Jobs follow from day, board and place (`questOf` from `JOBS` up), pay at once, three at a time. The screen is `src/ui/Board.tsx`.
- Save version stays 9. Protocol 9.

## What step 9 part 1 adds (`echoes-of-gaia/step-9-ringworks`)

- **The Ringworks**, a level 16 dungeon under Hearthhome, entered by a hatch beside the forge once Oda gives the key in the quest "The Fourth Ring" (after the main story). Friends without a key can come along with someone who has one.
- It is part of the same world, far off the map at x 2000 (`src/sim/ringworks.ts`: plan, gates, levers, chests, fire timing; `src/sim/works.ts`: what happens there). `World.gates` is a bit set that rules and prediction both read, sent as `g` in each snapshot.
- Sixteen halls, six of them hidden, one for each class's way of moving. None is needed. Two lamps to wake by, and a short way back to the stair.
- Keepers: known creatures in iron coats that turn most of a blow until cold water cracks them.
- **The Quenchmother**: three phases. Lure her charge through a pool to crack her. Pools dry up for a while, she sets hard again, and later she pours and spits. Harder with more players. Everyone gets their own chest and find.
- **Ringwrought** gear: found only there, cannot be forged. Three pieces and five pieces each wake one rule from the class's own tree.
- Held seats keep the place open while a connection is lost. It closes up five seconds after the last hero has really left.
- The dungeon's own map, drawn as you walk. Falling or "Return to" underground leads to the last lamp.
- `VITE_WILDREACH_TRIAL=1` adds "New: look at the Ringworks" to the title: one ready-made level 16 adventurer, nothing saved. Use it for previews only, never for production.
- `VITE_WILDREACH_OPEN_EDITOR=1` opens the Admin page without a login and `VITE_WILDREACH_NO_LOGIN=1` says the login cannot be reached. Both are for the owner's private single-file preview only, never for a build that testers or players get.
- Save version 10, protocol 10. Saves from 0.13.0 load.

## No more holes (0.16.1, reported by the owner: "fell in a hole, cant get out")
- **Cause:** away from roads the land breaks into terraces that can be hopped down but not climbed. The survey found 484 closed places on the island, 142 of them open to a walker, the biggest 313 tiles. An older test only asked that such pockets stay under 3% of the land; it should have asked for none.
- **Fix:** `scripts/tracks.ts` finds every closed place and lays a worn track (steps, or planks over water) out of it, clears trees round tiny nooks and fills slits too narrow for steps. It writes `src/sim/tracks.ts`, which `World.makeTile` reads. Roads and landmarks are never changed. **Run it again after any change to terrain, landmarks or plants** (`--check` only looks).
- **Check:** `tests/survey.ts` maps every half tile a body can stand on, walking and hopping. `tests/world.test.ts` asks for zero closed places and walks a hero out of every big old hole. The hidden hollows are left as they are: only a slide or a glide gets in, and the same gets out.
- **Safety net:** four seconds of pushing without getting anywhere shows "Stuck? Return to ..." on the screen (`Lost` in `src/ui/logic.ts`). It shows at once in a secret place our class cannot leave (`sealed`), which "Go to" a friend can put us in. Not during a fight. With a gamepad it names the menu page instead.
- Saves are unchanged (version 10). Protocol 12, since the ground is part of the shared rules. Browser part: `hole`.

## Three ways to block, and finds that suit (0.17.0, approved by the owner on 31 December 2026)

- **Finds:** `find` gives a hero only their class's three weapons, or an axe, pistol or rifle if it suits them (`SUITS` in `src/sim/classes.ts`: axe Waykeeper and Emberthane, pistol Waykeeper and Gloamdancer, rifle Thornstrider and Rimewarden, none for Runesinger). Whoever already has one may keep using it (`canUse`). A hero without a class finds no weapons. Merchants, quests, chests and the boss all follow the same rule; `tests/gear.test.ts` checks every source, and drops for four classes fighting together.
- **Blocking follows the weapon in hand** (`Weapon.way`). `strike`: the old guard and parry, unchanged. `magic`: a force field on all sides; mana pays `FIELD.mana` times the share of full health a hit would cost, 15% still hurts, and without mana 60% does; mana does not return behind it. `shot`: `COUNTER`, three shots, front only, heavy hits take two and 5% health, one reloads every 2.5 seconds while not blocking.
- **Good timing** (the parry window, longer for the Emberthane): magic pays nothing and bursts back, a shot costs nothing, dazes, and doubles the next shot (`Player.primed`). A well-timed block sends an orb back with all three, so the gong in the Ringworks works with any weapon.
- Gear and tree nodes that make blocking cheaper lower stamina, mana and reload time alike. Held Breath, the bash, Iron Answer and the rules about blocking work with all three.
- A normal hit from an equal creature costs 11 to 14 mana behind a force field (Rimewarden 7 to 8), the hardest ordinary ones up to 23. These are first numbers: how it feels needs the owner.
- Protocol 13. Saves are unchanged (version 10); counter shots are full after loading. Browser part: `guard`; `net` checks that a friend sees the field.

## Own keys and buttons (0.18.0, asked for by the owner on 31 December 2026)

- **Where:** menu, Info, Controls, with tabs Keyboard, Controller and Touch (`src/ui/Controls.tsx`). Choose a key, press the new one. `+` adds another (up to four), the same key again removes it, Escape or the controller's menu button cancels, one button restores the originals.
- **Rules:** `src/client/binds.ts` holds every action, the original keys, names, trading and reading of saved choices. A key somebody has is traded; no fighting action can lose its last key. Escape and the controller's menu button always open the menu and cannot be chosen, nor can keys the browser needs. The shift button of a controller (right shoulder at first) can move too, and pairs move with it. Menus themselves keep fixed buttons.
- **Saved** in this browser with the other settings (`wildreach-options`), not with the hero or the account. Damaged choices fall back action by action.
- Keys are bound by place and shown by the player's own keyboard layout where the browser tells it (Chromium does; others show the American letters). Controllers that name themselves as PlayStation show Cross, Square and so on.
- `src/client/input.ts` reads only from the choices, and every key named on screen comes from `press`. No change to protocol (13) or saves (10). Browser part: `rebind`; rules: `tests/binds.test.ts`.

## The skin colour stays (0.18.1, reported by the owner on 31 December 2026)

- Tapping any class portrait on the first screen, the same one included, silently put the first colours back. Now the skin picked by hand stays: `toneLike` finds the closest of the new class's four colour sets, exact on the way back. Opening the choice again starts from the hero's own look. Saving, reloading, the You page and co-op were checked and kept the colour before this change too.
- Skin, hair and clothes still come together as four sets per class.

## Update notice and version number (0.19.0, approved by the owner on 31 December 2026)

- `src/client/update.ts` asks the website for its page every five minutes and when the player returns to the tab. Built files carry their content in their names, so a page naming other files means a newer version; a push that changes no game file offers nothing. A single-file preview never asks.
- **Offered** on the title screen, in play (Later, Update) and on the Info page. It never reloads by itself. `updateHold` in `src/ui/logic.ts` says when it waits: in a fight or fallen, in the Ringworks, in practice and visits, and when the browser keeps no saves. Update saves first and does not reload if saving fails. With a controller, the notice points to Info.
- **Version** from `package.json`, on the title screen and the Info page. Raise it with every change players can see.
- Tabs opened before 0.19.0 cannot show the notice; they need one reload by hand. Browser part: `update`.

## Character and progression overhaul (`echoes-of-gaia/character-overhaul`, asked for by the owner on 31 December 2026)

Read `docs/character-overhaul.md` first: analysis, what is built, and the approved progression plan. **Each phase needs the owner's approval before the next. Do not push this branch's work to `echoes-of-gaia/step-9-ringworks`: that would show it to the testers.**

- Phase 1 (new man and woman, art pipeline): approved, with the progression plan.
- Phase 2 (0.20.0: looks apart from class, gear on both bodies, shared looks, villagers): done. Not deployed.
- Hero redesign (0.21.0; owner asked for it instead of phase 3 and approved the prototype): approved and built. Not deployed. Private pages: playable preview https://claude.ai/artifact/QGbqpw1CrSsHCj5VEXreRy, prototypes https://claude.ai/artifact/A9tXZSUaUtPgPNpnMWQBDa.
- When this is released, the room server and the website must go out together: protocol 20, save version 14. See "Release order" in `docs/character-overhaul.md`: after it, never put the 0.19.0 server back.
- Phase 3 (0.22.0, no classes: fighting styles, every weapon for everyone, equal attributes, old heroes moved over): approved and built. Not deployed.
- Phase 4 (0.23.0, one skill tree of 250 nodes with six branches and six mixed regions, points from the story, a price for taking points back): approved and built. Not deployed.
- Phase 5 (0.24.0, weapon weight, faster learning of weapons that lag behind, the mark of a master, a new Weapons page): approved and built. Not deployed.
- Phase 6 (0.25.0, moves, combos and gifts learned one by one, the new long roll, six lessons): approved and built. Not deployed.
- Phase 7 (0.26.0, heroes of every older version moved over and told so, co-op in step, nothing newer written over): approved and built. Not deployed.
- Phase 8 (0.27.0, two useless keystones mended, heavy creatures no longer held for ever, people drawn sooner): approved as 0.27.1 on 1 January 2027. It is the last phase.
- **Released to the testers as 0.27.1 on 1 January 2027 (UTC), with the owner's approval:** the website and the room server were both built from `ef713da` on `echoes-of-gaia/step-9-ringworks`. Checked on the live site: guest solo play, the sign-in form refusing a wrong password, a hero kept after reloading, and two browsers in one room at 20 updates a second. Before it, heroes played on the real 0.19.0 server moved over intact here. Not checked live: signing in with a real account, a real tester's old hero. `main` is untouched. "Not deployed" in the phase notes around this line describes the time of writing. Never put the 0.19.0 server back.
- **The owner tried 0.27.0: good on a PC, unbearable on an iPhone 13. Phase 8 was not approved then.** 0.27.1 repairs what was found in Safari's engine (uploads, programs built in mid-play, automatic quality; see `docs/character-overhaul.md`). The owner then tried 0.27.1 on the iPhone 13: "looks better" and "moves way better" (no frame rate figures given). The owner then approved phase 8 and the release. The owner also asked whether a cartoon look for people and creatures would help; it would not cure this, and nothing was restyled.
- **Cartoon-style sample, asked for by the owner, 1 January 2027: a prototype only.** One hero and the Sproutcap in today's look, a light cartoon and a full cartoon, on a private page. Source in `prototypes/cartoon/`; the game does not use it and has not changed. The owner chose the light cartoon on 1 January 2027.
- **Light cartoon built into the game and released to the testers as 0.28.0 on 1 January 2027 (UTC), with the owner's approval** (website and room server both built from `150283c` on `echoes-of-gaia/step-9-ringworks`). `main` is untouched. Heroes (same body, larger head, bigger eyes, flat clean colours), all four creatures with every coat, elders, the Quenchmother and the five mounts are redrawn. Villagers, buildings and the world are unchanged, as agreed. Nothing in the rules, saves (version 14) or protocol (20) changed. New enemies should be drawn with `Toon` and the helpers in `src/client/art/toon.ts`. See "Light cartoon" in `docs/character-overhaul.md`.
- **0.28.2 is live for testers** (`a583875`), page and co-op server, approved by the owner: the visit to the Ringworks is one level 16 adventurer (`src/sim/trial.ts`) with every weapon in the bag and every tree and magic point free, in solo and in co-op. The owner refused a choice of heroes named after weapons: one hero, any weapon, the build comes from the tree. Never offer a list of ready-made heroes again. `src/sim/ready.ts` is for balance checks only.
- **0.28.1** (`ff14232`, live for a short while): the six old class names are gone from all text. Villagers remark on how a hero moves (`moves` in `src/tale/folk.ts`). A test in `tests/folk.test.ts` keeps the names out of `src`. That version had the refused list of six heroes named after weapons.
- Checked here for 0.28.0: all unit tests and a full `scripts/verify.sh` run, in which only `hole` failed, beside another part; it then passed three times of three alone. Every outfit, weapon, grip, act, creature, coat, mount and boss pose looked at on sheets and staged in the game. Time between frames in Safari's engine is no worse than 0.27.1.
- **Not tested for 0.28.0:** a real iPhone or any other real phone, Firefox, people playing together.
- **A second live fault in 0.19.0**, mended here only: Briar Line at rank 2 or higher can hold an elder or the Quenchmother for ever.
- Checked here for 0.27.0: 303 unit tests and one full `scripts/verify.sh` run, in which `net` (a friend's force field) and `fight` (the parry) failed on timing beside other parts. Each then passed three times of three alone. Balance and performance figures are in `docs/character-overhaul.md`.
- **Not tested for 0.27.0:** real phones and graphics hardware (frames a second, heat, battery), Safari, Firefox, difficulty with people, two drawing workers (this machine has four cores, so it uses one).
- Checked here for 0.27.1: 303 unit tests and a full `scripts/verify.sh` run with the new `phone` part. `hole` failed once beside other parts, then passed three times of three alone.
- **Not tested for 0.27.1:** a real iPhone or any other real phone. The measurements come from WebKitGTK with software graphics, which is Safari's engine but not Safari.
- **Live fault in 0.19.0**, mended here only: a co-op hero can lose what was bought, taken apart, tamed or done for a quest since the last level, skill, gear or place change when going to another room.
- **0.33.5 (owner-approved for production)**: Crag and Blight replace Stone and Poison across magic, skill labels, equipment affixes and stats. Same element, spell, node and affix IDs; save 23/protocol 29 unchanged from 0.33.4. Gambler's Edge critical damage increased from 20% to 22% to preserve the existing keystone balance benchmark for a level-50 rifle build. Owner approved Assassin and promotion together to the tester site and room worker.
- **0.33.4 (historical development preview)**: Poison is the ninth shared element with Venom Bolt, Miasma, Toxic Affinity, Virulence and Contagion, three study nodes, Venomous equipment and a non-stacking six-second damage-over-time condition. Assassin now has independent 24-node / 46-point Ninja and Hitman lanes; Ninja retains its existing nodes plus Smoke Step, Hitman has its own marks, close-range ranged damage, execution, stamina and signature Final Contract. Both capstones require 30 points in their own lane. Old IDs preserved, save 23/protocol 29. Test preview on desktop and phone; live site and room worker stay at 0.33.3 pending approval.
- **0.33.3 (owner-approved for the live tester site on 1 January 2027)**: Undead Commander and Underworld Caster each have exactly 24 nodes / 46 spendable ranks, separate Adventurer entrances, matching 30-point capstone requirements within their own lane, and no cross-lane edges. Ten caster passives appended; previous IDs and internal connections retained. Existing saved capstones lacking 30 points in their own lane are refunded automatically. Save 22/protocol 28. Owner considers Necromancer complete for now and approved promotion of the successfully built preview at `d74bbd01` to the existing tester branch. Automated class, tree, combat and save checks passed; real-device layout and live co-op gameplay checks remain outstanding.
- **0.33.2 (development preview only)**: all six 40-node attribute branches now have separated, color-coded rendered sectors. Necromancer has an Undead Commander route (Raise the Dead, Raise Undead Warrior, Army of the Dead) and independent Underworld Caster route (Hellfire Eruption, Soul Reaping, Abyssal Chains, Hellgate). Existing node IDs retained, 15 new nodes appended, save 21/protocol 27. See the end of `docs/character-overhaul.md`. Preview branch: `echoes-of-gaia/character-overhaul`, URL https://echoes-of-gaia-character-ove.playvolt-echoes-of-gaia.pages.dev/. No production or database changes. Verify real-device layout, sword-warrior visuals, both combat builds, and updated co-op server before production approval.
- **0.32.0, twelve classes, each built apart** (asked for by the owner; development branch and private preview only, not for testers yet): Necromancer, Deadeye, Wildskin, Monk, Artificer and Chanter join the six; every class has a page with its own tree only, attributes and magic have pages of their own. Save version 18, protocol 24. Details at the end of `docs/character-overhaul.md`. Waiting for the owner's answer: eight elements, two passive slots, wand as magic.
- Checked here for 0.32.0: every part of `scripts/verify.sh` (`magictouch` found one overlap on a phone held sideways in the full run, and passes since it was repaired). Eighteen builds win every ordinary fight at levels 10, 25 and 45, elders 574 of 576, Quenchmother 54 of 54. Not tested: real phones, Safari, Firefox, real people together.
- **0.31.0, classes with paths of their own** (asked for by the owner; development branch and private preview only, not for testers yet): classes no longer hang on the attributes, have the upper half of the tree, a colour, a sign and a list of their own, and the buttons Classes, Attributes and Magic stand above the tree. Save version 17, protocol 23. Details at the end of `docs/character-overhaul.md`. Waiting for the owner's answer: eight elements, two passive slots, the wand as magic.
- Checked here for 0.31.0: every part of `scripts/verify.sh`. `rooms` failed once in the full run (the friend's slide seen 0.4 tiles off; sliding was not touched) and passed twice alone. Twelve builds win every ordinary fight at levels 10, 25 and 45, elders 382 of 384, Quenchmother 36 of 36. Not tested: real phones, Safari, Firefox.
- **0.30.0, twelve paths, part 1** (plan approved by the owner on 1 January 2027, details at the end of `docs/character-overhaul.md`): magic in the middle and tied to no path, six paths of equal size and reach, each ending in a signature power. `PROTOCOL` 22, save version 16. **On this branch only, waiting for the owner's yes before the testers get it.** Next: part 2, Necromancer and Deadeye.
- Checked here for 0.30.0: 324 unit tests and every part of `scripts/verify.sh`. In the full run `unit` (Glass Edge too weak, raised) and `hero` (looked for the old map labels) failed and were corrected; `revive`, `rooms` and `hole` failed while balance fights ran beside them and passed alone (`hole` now waits for its button instead of a fixed time). Eight heroes saved by 0.29.0 come over with every node; one of them opened in a real browser. The tree at 360x640, 390x844, 844x390 and 1280x720, and four powers looked at in play. Bot fights as listed in `docs/character-overhaul.md`. **Not tested for 0.30.0:** real phones, Safari and Firefox, real people in co-op, and how the powers feel in play.
- **0.29.0, magic in the one tree** (asked for by the owner, details at the end of `docs/character-overhaul.md`): spells are nodes, nodes have ranks, nodes strengthen other nodes, one pool of points. `PROTOCOL` 21, save version 15. **On this branch only, waiting for the owner's yes before the testers get it.** The commands `learn` and `respec` are gone; `grow` and `uproot` do it all.
- Checked here for 0.29.0: 311 unit tests and every part of `scripts/verify.sh`. In the full run `lifetime` and `admin` failed on steps written for the old Magic page, corrected and passed after; `hole` failed beside other parts and passed alone, as in earlier versions. A level 34 hero of 0.28.2 opened in a real browser with every rank, slot and node kept. The tree at 360x640, 390x844, 844x390 and 1280x720. Bot fights as listed in `docs/character-overhaul.md`. **Not tested for 0.29.0:** real phones, Safari and Firefox, real people in co-op, and how the new strength feels in play.
- Checked here for 0.26.0: 301 unit tests and every part of one full `scripts/verify.sh` run passed. After that run only the preview's button for an old hero was added (`src/ui/older.ts`, left out of other builds); types, unit tests and the browser parts `upgrade`, `hero` and `update` were run again. The day of the update in a real browser: a hero in the real 0.19.0 page and room server, then the new website, then the new server. The welcome notice at 360x640, 390x844, 844x390 and 1280x720. A friend's long roll, glide, step, slide and parry looked at in co-op (the friend was a script, not a person).
- **Not tested for 0.26.0:** the release itself on Cloudflare, the real testers' heroes (only heroes made here with the older builds), version 1 heroes.
- Checked here for 0.25.0: 298 unit tests, server test, every browser part in one full `scripts/verify.sh` run except `net`, which failed once on the timing of a friend's force field beside other work and passed twice alone; `quests` and `folk` again after the last text change; a hero saved in 0.24.0 opened in 0.25.0 in a real browser; the You page and the tree at 360x640, 390x844, 844x390 and 1280x720; one lesson (Juno) taken in a browser; bot fights with the Ringworks boss (51 of 54 won) and the four elders (500 of 576).
- Checked here for 0.24.0: 292 unit tests, server test, every browser part in one full `scripts/verify.sh` run, a hero saved in 0.23.0 opened in 0.24.0 in a real browser, the Weapons page at 360x640, 390x844, 844x390 and 1280x720, 54 bot fights with the Ringworks boss (52 won, as before) and 336 with the four elders (heavy weapons at most 3 of 84 wins behind on any elder). The golden edge was seen on one's own hero; for friends only the data sent to them is tested, nobody has looked at it in co-op.
- Checked here for 0.23.0 (284 unit tests, server test, every browser part; in the full run `admin` failed on two outdated expected numbers, corrected and passed after, and `hole` failed beside other parts at 15 frames a second and passed alone): a hero saved in 0.22.0 opened in 0.23.0 in a real browser (points back, old save aside, prices charged), screens at 360x640, 390x844, 844x390 and 1280x720, 54 bot fights with the Ringworks boss (52 won). `node scripts/shots-looks.ts <width>` takes the tree pages (`tree` to `tree4`).
- Checked here for 0.22.0: 279 unit tests, server test, every browser part (practice with every style, a style changed in co-op and seen by the friend, admin, old heroes), screens at 360x640, 390x844, 844x390 and 1280x720. Bots with the heaviest weapons lose the Ringworks boss a little more often than before (51 of 54 won, 53 before): for phase 8.
- Checked here for 0.21.0: 274 unit tests, server test, every browser part including `looks` (two browsers seeing each other's looks), screens at 360x640, 390x844, 844x390 and 1280x720, the crowded village by eye. Frame rate was not measured again; drawing times are in `docs/character-overhaul.md`.
- **Not tested:** real phones and graphics hardware, Safari, Firefox, real people in co-op with the new look, screen readers. `mounts` and `hole` failed once each beside other parts and passed alone; they are sensitive to load.
- Look at drawings with `scripts/sheet-figure.ts`, `scripts/shots-looks.ts` and `scripts/shots-folk.ts`.

## Evidence (`scripts/verify.sh`, 30 December 2026)

- Rules, world, netcode, screen logic and art: 225 tests pass, including every weapon, technique, trait, ultimate, spell and crown, forged skill requests, prediction with every weapon under delay, walking all 17 roads by stick input and checking the hero frames for clipping and footing.
- Real Workers runtime, run locally, four WebSocket clients at 60 to 90 ms and at 150 to 210 ms each way: all views agree, 60 ticks a second, seat takeover, away, leave, full room, unknown code and bad messages handled. 16 to 20 KB/s down for each player (24 to 26 before step 6).
- `tests/lifetime.integration.ts`, same runtime: restart in mid-play, moving a hero between rooms, joining two rooms at once, forged keys, old clients, silence, idling, empty rooms, foreign sites, rate limits and message floods.
- Two real Chromium browsers: going to a friend, a stalled connection, a hidden page, the switch question, a second tab, an outdated page, and a fall in a real fight with the friend helping them up.
- Balance bots, 12 fights each, solo creature and pack of three, at 7 and 15 ticks of delay: skilled play wins every fight, standing still always loses, mashing costs several times more health than skill. Bots are not people: real difficulty needs the owner's feel.
- Pacing table for all 50 levels: 4 to 7 hits to defeat an equal creature, 6 to 9 hits to fall, 24.3 hours to the cap. Weapon balance: every one of the 18 carried weapons won 16 of 16 bot fights. At level 1 a fight takes 3.7 to 7.2 seconds. At 40 a tuned build takes 1.7 to 4.1 and a wandering one 2.1 to 5.3.
- `tests/moves.test.ts`: every class move and combo, three weapons from the air, the decoy, immunity, resistance and weakness, hollows open only to slide and glide, and exact prediction.
- Real Chromium (`gear` part): picking a find up, wearing it and seeing it, hiding headgear, forging, improving, joining gems, chest, salvaging, saving, and every gear page at five sizes.
- `tests/kin.test.ts` and the Chromium `beasts` part: odds, taming, refusal, failing, following, fighting, falling, help by owner and friend, loss, disconnecting, stable limits, forged requests, saving, and the page at five sizes. A bot that stands still while its companion fights takes heavy damage.
- `tests/mounts.test.ts` and the Chromium `mounts` part: herds, shyness, charms, saddle, speeds, ledges, water, shoving, being thrown, exact prediction while riding under delay, friends seeing the animal, saving, forged requests, keyboard, touch, simulated gamepad (`pad` part) and the page at five sizes.
- `tests/folk.test.ts` and the Chromium `folk` part: free paths and reachable places at every hour, stalls, prices, forged and late requests, saving, talking by keyboard and touch, and every panel at four sizes.
- `tests/quests.test.ts` and the Chromium `quests` part: every quest has its words, echoes and elders have room, chapter 1 from first to last word, forged and repeated steps, sharing with friends, broken saves, and the whole loop with real keys. A skilled bot at level 5 without gear beats Thornmantle in 6 to 66 seconds and 30 to 170 hits, except with the spirit lantern, which won 1 of 4.
- `tests/story.test.ts`: the whole story from first to last word in three chapter orders with all three endings, every side and class quest, boards (reach, limits, forged and late requests, broken saves), and changed greetings. Skilled bots without gear, one level above the elder, 72 fights each: Soothorn 61 won, Hoarlope 54, Murkmaw 68, the Hush 70. Standing still always loses. The board, a job, giving it up and the last choice also ran with real keys in Chromium.
- Bot fights with ordinary gear win 16 of 16 with every weapon at levels 1, 25 and 50. The best gear adds 11 to 28% health and 27 to 48% damage.
- Real Chromium (`hero` part): creation at five sizes, refresh before and after choosing, several heroes, erasing one, and the tree by finger, pinch, keyboard and simulated gamepad.
- One hero frame takes about 1 ms to draw on this machine. A full sheet is 672 frames and about 19 MB, and at most seven or so are kept.
- Real Chromium: learning, equipping, casting, saving and practice by keyboard; spells and swaps by touch and simulated gamepad; learning, swapping and casting through the local server with the other player seeing it.
- Real Chromium: a fight with real key presses (aim help, defeat, warning before the hit, parry, daze, fall and wake), keyboard journey between two landmarks and refresh, touch, simulated gamepad, waystone travel, layouts at 360x640, 390x844, 844x390, 820x1180 and 1280x720, two guests in one room.
- Crossing 3,000 tiles: memory levels off near 65 MB (45 MB before weapon art). Building a chunk takes under 5 ms for 99 in 100.
- Phone layout with the processor slowed four times: 4.2 s from Start to playing, 120 draw calls. This uses software graphics, so it says nothing about frame rate.

- `tests/ringworks.test.ts` and the Chromium `works` part: every gate in order without a class move, each hidden room by its class only, fire timing, the boss for all 18 class and weapon pairs with water and never by standing still, a whole run alone and with delay, two players sharing gates, lost connections, forged requests, chests, set bonuses, the map at four sizes, and that the ready-made visit leaves the player's own save untouched.
- Drawing the dungeon with the processor slowed four times costs the same as the town: 22 to 28 ms of work a frame against 25, in software graphics.

## Not tested

- The Ringworks with several real browsers in one room, and with real people: its length (a bot walks it in about five minutes without searching; 15 to 20 for a person is a guess) and how hard the boss feels.

- Any real phone, tablet, physical controller or Safari. **Frame rate on real graphics hardware is unknown.**
- Live co-op with people on separate networks. On the live server these passed: `LIVE=1 node tests/browser.integration.ts net`, `coop` and `revive`; the public page making and joining a room; four players at 60 rules ticks a second; a fifth refused. A bare request took about 45 ms from the test machine.
- A whole run of the Ringworks to its boss by several real people online. Bots finish it in the rules engine with added delay; browsers have gone down together and walked its first halls.
- Rate limits on Cloudflare itself. Locally they are simulated.
- Screen readers.
- 0.16.1: every part passes in one run, `hole` included.
- 0.19.0: every part passes in one run, `update` included (264 tests in the rules, world, netcode and screen logic).
- 0.18.1: 262 tests pass. In the full run `net`, `mounts`, `quests` and `hole` failed and then passed alone. `revive` failed twice (once alone) because nobody fell within its minute, then its fight ended as expected 12 times out of 12; it depends on a chance fight and deserves a certain one.
- 0.18.0: 261 tests and every browser part pass, `rebind` included, but not in one go: `quests` and `revive` failed in the full run and passed alone (`quests` three times). Run three at a time, `quests` fails in the same places on 0.17.0, so it is sensitive to load; `revive` waits for a chance fight and steers past the input layer. Not tried: a physical controller, other keyboard layouts, Safari and Firefox.
- 0.17.0: every part passes in one run, `guard` included (251 tests in the rules, world, netcode and screen logic). Not tried: three ways to block in a real fight with people, on a real phone, or with a gamepad in hand.
- Every part passes for 0.16.0, though not in one go: a full run found two faults (an unreadable button, a harmless browser error for a wrong code), and every part not yet run or affected was run again after the fix. `revive` failed once under load because the test looked too soon; it now waits for the message. `keys` and `fight` have flaked under load before.
- Quests and boards with two real browsers in one room. Sharing is tested in the rules engine only.

## Outstanding, in order

1. Try the preview on a real mid-range phone. Menu, Info, Show frame rate.
2. The owner's and testers' opinion of the Ringworks, alone or in a co-op visit. **Step 9 part 2 waits for it.**
3. Owner's feel for step 5: weapon balance (the bow above all), spell strength, levelling speed.
4. Owner's feel for the six moves and combos, the three new weapons (spirit lantern, hex cards, frost bell), each class's tree, and how often creatures resist.
5. Owner's feel for taming: how often hearts appear, how often charms fail, how much a companion helps.
6. Owner's feel for mounts: speeds, how often animals are met, how shy the stag is.
7. Owner's feel for the villagers: looks, voices, prices.
8. Owner's feel for the story: tone, length of conversations, how hard the five elders are, and whether the endings are visible enough.
9. Owner's opinion on the Ringworks: length, darkness, how clear the water trick is, how hard the boss is, the look of the Ringwrought set. Then step 9 part 2.

## Known limits and risks

- A server crash can lose up to 15 seconds of walking and fighting. A clean reconnect loses nothing.
- Clearing browser data loses the key to a co-op hero. Accounts (step 10) fix that.
- Leaving a room stores levels, skills and discoveries, but not the exact spot: a hero enters a new room at their last waystone.
- Cloudflare's rate limits are approximate and count per location.
- No sound.
- Co-op uses its own hero. A solo save is not brought along.
- Playwright is not a listed dependency; browser tests expect it to be installed on the machine.
