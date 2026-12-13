# Soul Harvest — agent instructions and outstanding-work register

Scope: soul-harvest/ only. Inherit all root AGENTS.md requirements. This is the current continuation checklist as of Batch 87 (2026-12-13). Read HANDOFF.md for the detailed commit/migration history, then verify latest source and live database before acting. Do not assume documentation is implementation.

## Continuation prompt
Continue Soul Harvest in WorkVolt-tech/PlayVolt, root soul-harvest/, branch soul-harvest/crimson-keep-phaser. Read root AGENTS.md, soul-harvest/AGENTS.md and soul-harvest/HANDOFF.md. Reconcile the outstanding register against the actual source and schema. When I say Next or Go, implement the next unfinished task, not a plan or repeated explanation. Make actual commits, verify changes, update the register and handoff. Keep changes on the preview branch; no main merge, production release or permanent shared DB migration without my approval. I will test when the online features are integrated; do not ask me to test every increment.

- Preview: https://soul-harvest-crimson-keep-ph.playvolt-soul-harvest.pages.dev/
- Cloudflare Pages project: playvolt-soul-harvest; React/Vite + Phaser.
- Shared Supabase Game DB: eybzbtyfafmqbkulyvog. Use existing auth.users and profiles, game-prefixed objects and private schema. No separate permanent project or credentials in docs.

## Mandatory workflow
- **Owner communication rule:** Fix and implement first. Minimize explanations, planning narration, repeated summaries, and unnecessary questions. When the owner says Next or Go, execute the next unfinished task immediately. Keep routine responses to a few lines: what changed, actual verification, any genuine blocker, and preview link when useful. Explain in depth only when explicitly requested. Spend the conversation and token budget on actual implementation, tests, commits, and updating this agent register and HANDOFF.md. Record technical details in the repository rather than repeating them in chat. Never sacrifice accurate blocker reporting or required verification to achieve brevity.

- Fetch current affected files and inspect live schema/RPCs before editing. Surgical changes only; never overwrite current duel_tick with an older cumulative script.
- Track each task as missing, partial, coded/staged, deployed/untested, validated, deferred, blocked, or audit required. A successful commit, SQL rollback test or static check is not a live gameplay test. Do not invent progress percentages, completion or test results.
- Maintain individual named blockers, including rejected writes, missing dependencies, permissions, deployment gates, and untested flows. Keep historical resolved failures separate from active blockers. Do not circumvent a tool restriction.
- Reuse the exact original Soul Harvest Controller.jsx and controls.js, visual layout and behavior in all modes. Up aims upward, Down crouches/drops/plunges, Jump is independent; preserve equipped defense, staff summon/recall, skill slots/swapping, HP/MP potions, multitouch and saved bindings. No redesigned substitute or cosmetic nonfunctional controls.
- Account optional for play; secure guest seat credentials, same gameplay rules, no persistent guest account rewards. Verify registered and guest interoperability, authoritative membership, rewards and room recovery.
- Preserve all completed work. Review preview build status and actual user flows; clearly disclose if real device or multiplayer tests cannot be performed.
- Update this register and HANDOFF.md after each meaningful milestone, preserving a copyable continuation prompt. When owner asks for all blockers, name each individually rather than burying it under generic combat polish.

## Competitive PvP — equal power, skill-based (owner decision)
- Mandatory for 1v1, 2v2, FFA and ranked or casual competitive PvP. Equal competitive character progression, equal skill/soul and weapon mastery levels, standardized equipment power, armor, upgrades and resource/attribute budget. No story level, rare/legendary item, gem, enhancement, refinement rank, farming, payment or account age advantage.
- Players freely select from the same approved competitive build catalogue: weapons, classes, active/passive souls, defense and other supported build choices. Builds retain distinct playstyles and tradeoffs; equal power does not mean identical move sets. Do not require PvE ownership/unlocks for a competitive option. Cosmetic appearance is separate from power.
- Server must construct and freeze competitive loadouts from trusted versioned match presets, not client-submitted stats or story save equipment. Normalize before match start, enforce same rules for guests and accounts, and use the original shared engine with explicit PvP balance configuration. Keep PvE/co-op progression unchanged. No separate copied combat mechanics.
- Exact common rank, loadout budget and competitive balance values remain to be established and tested; do not invent live balance numbers. Verify equal choices and results for fresh and fully progressed accounts with identical builds, forged client stats rejected/ignored, no story buffs or gear carried into a match, and different builds balanced by timing, positioning, combos and counterplay. Ranked rewards remain gated by authoritative results.
- [ ] Wire server-owned normalized build selection and equal-power presets into new shared authoritative runtime and lobby/arena UI. Existing SQL duel advertises normalized stats but does not prove these complete rules or free build choice. Do not claim the policy is live until verified with two independent clients.

## Architecture correction — mandatory multiplayer-first rule (owner decision)

- [x] First extraction: original 17 weapon-family move catalogues, directional/normal combo selection, whip timing, attack clock and scheduled shot releases are browser-independent and consumed by story mode (Batch 93; static inspection passed; Node regression suite committed, not yet executed).
- [x] Second extraction: original per-fighter attack entry, buffered/queued combos, expiry, burst recovery, autofire and plunge entry/frame/exit rules now shared and used by story (Batch 94; eight static wiring checks passed, expanded Node suite committed but not run). This is not yet an online combat cutover.
- [x] Third extraction: original acceleration, ground/air/wall jump, gravity/glide, terrain collision, one-way platform drop, pit and landing rules now shared and invoked by story (Batch 95; eleven static integration checks passed; Node tests committed, not executed). Remaining ledge/climb/wall detection, dash and defense state extraction still required.
- [x] Fourth extraction: original wall and ledge detection, hanging/climbing, dash/slide/sidestep/blink and directional guard/parry timing now shared and invoked by story (Batch 96; eight static integration checks passed; five Node regression cases committed, not run). Enemy-specific parry response remains in the story adapter; dodge-hit resolution and defense timers require further extraction.
- [x] Fifth extraction: original per-fighter ammo, magazine capacity, reload/top-up interruption, free rounds, autofire and ranged mana spending now shared and invoked by story (Batch 97; nine static integration checks and local Node fixture assertions passed against byte-identical committed module; regression suite committed). Machinegun momentum already has a pure module; mastery integration and other weapon effects still need consolidation.
- [x] Sixth extraction: original attribute/weapon damage, armor, penetration, critical rolls, dodge/knockback/i-frames, player elemental status, Wraith and mana regeneration rules now shared and consumed by story (Batch 98; nine static checks and sixteen isolated JavaScript assertions against fetched committed modules passed; full Node suite not run). Class/gear/mastery/soul hooks still require per-fighter implementation; this is not yet an online cutover.
- [ ] Existing guard chip-damage discrepancy: the original ordinary frontal block sets i-frames before the invulnerability check, so damage may be fully negated rather than reduced by 80%. Preserved during extraction; verify and correct deliberately in both modes rather than introduce divergent balance.
- [x] Seventh extraction: original blade angle/thrust, main/offhand swept hitbox construction, whip sweep refresh and projectile flight/contact rules now shared (Batch 99; fourteen isolated JavaScript assertions and six static wiring checks passed; Node tests committed, not run). Exact whip pose/geometry still supplied by story renderer adapter; projectile strike and burst effects still need per-fighter migration.
- [x] Eighth extraction: original 17-weapon mastery catalogue, level/bonus calculations, per-fighter charge/cooldowns, machinegun momentum, special hit/kill hooks and ranged shot counters now shared and invoked by story (Batch 100; 29 isolated JavaScript assertions passed against fetched committed modules; Node test suite committed, not executed). Technique/ultimate effect bodies still use original story callbacks and must migrate before server parity. Equal PvP mastery level comes from trusted competitive configuration, not story XP.
- [x] Ninth extraction: original equipment damage/crit/speed modifiers, lifesteal, elemental hit effects, special gear effects, marble-soul procs/fusion parent scaling, dodge/kill/guard hooks and timers are now per-fighter shared rules (Batch 101; 27 isolated JS assertions and 10 static wiring checks passed; Node tests committed, not executed). Target DOT tick separated from attacker timers to prevent duplicate advancement in multiplayer. Target adapters, class/form effect bodies, active/passive soul skill catalogue and authoritative integration still required. PvP uses normalized trusted equipment, not original story gear advantages.
- [x] Tenth extraction: six original class catalogues (90 tree nodes), class rank/passive bonuses, damage/cast payment, defensive ward/death prevention, class combat hooks/timers and spirit upkeep, per-target bleed, and per-fighter Heavy/Swift/Spectral/Reaver form selection/cast/after-effect/payload rules now shared and consumed by story (Batch 102; 36 isolated JS assertions and two adapter wiring checks passed; Node tests committed, not executed). Actual class and ascended active effect bodies, form missile transformation/effect geometry and equipped soul skill mechanics remain pending. Equal PvP build ranks must come from trusted presets.
- [ ] **Refinement preservation gate (owner request, Batch 103 audit):** Before extracting soul active/passive mechanics, reconcile latest story source (skills.js, creatureSkills.js, souls.js and weapon infusion payloads) with previous PvP refinements and tests. Do not simply copy older story dispatch: current legendary story dispatch is generic baseSkill ×1.45 and fusion dispatch invokes two recipes ×0.8, while prior duel SQL has unique refinements. Preserve Cog Storm rebounds, Rot Bomb arc/cloud, Gyro repeated contacts, Void Swarm rifts, Spark Ring orbit, Ghoul Rake strikes, Glacier Charge, Avalanche waves and Abyssal Cleave gravity wave; compare actual source and port each intended mechanic into the one shared engine. Preserve unique Grave drain pulses, Rot expanding cloud, Storm lightning columns, Rime freeze/shatter, Sun dual beams and Void pull/collapse (SQL files confirmed on branch; earlier application recorded, not freshly live-verified). Ash volley staged only, Blood/Thorn specialized behavior unfinished, three fusion active refinements still open per register. All 56 existing active/passive profiles and their PvP-specific balance adjustments must be audited, not recreated or silently reverted. Retain PvP normalization via trusted mode config; mechanics and effects should share implementation. Record per-skill parity checks and distinguish verified mechanics from prototypes. No overwriting duel RPCs, no deployment or new balance numbers in this audit.
- [x] Refined Grave / Pallbearer's Requiem shared-rule port (Batch 104): original duel timing 200 ms windup, 300 ms separation, 1300 ms expiry, three pulses (8/8/10 at 26 base), range 250 / height 45, actual-HP-loss healing and interruption. Story now invokes the refined shared module using its existing rank/form/spell scaling and original total enhanced-drain damage per target; intentionally changes instant screen-wide drain to timed nearby pulses and floor-half actual healing. Existing story MP/CD and class after-effects retained. 31 isolated JS assertions passed; Node regression file committed, not executed. Online shared target/defense adapter and runtime cutover pending; no SQL/live changes. Next individual refinement: Rot.
- [x] Refined Rot / Tyrant's Blight shared-rule port (Batch 105): 450 ms warning, radius 35→95 over 2 s, five pulses separated by at least 500 ms (6/6/6/6/5 at base 29), 2800 ms active expiry, target reach 300, ground height tolerance 45, poison only after unguarded positive damage, 4 s non-stacking refresh. Story invokes shared module and renders expanding cloud/pulse rings; retains original MP/CD and rank/form/spell coefficients, but replaces three glob/pool attacks with one cloud, using the three old direct-hit damage amounts as a provisional aggregate budget and old max venom pool tick rate as one refreshed dose. Actual balance not verified. PvP profile and poison duration confirmed read-only against live DB; shared server cutover still pending. 41 isolated JS assertions passed; Node suite committed not run. Next: Storm.
- [x] Refined Storm / Thunderlock Surge shared-rule port (Batch 106): three fixed vertical lightning columns at center/−48/+48, 350/610/870 ms windups, 220 ms windows, radius 28, reach 300, independent single resolutions and no added stun. Story uses shared rules and column warnings/bolts with existing first-target enhanced chain damage as provisional total column budget, retains rank/form scaling and story MP/CD. Old five-target chain targeting is intentionally replaced; balance and visuals unverified. Read-only live PvP profile and private duel_tick refinement marker confirmed. 38 isolated JS assertions passed; Node regression committed, not run. Online cutover pending. Next: Rime.
- [x] Refined Rime / Winter's Collapse shared-rule port (Batch 107): 300 ms frost burst (radius 48, height 65), 850 ms shatter (radius 65, height 85), independent 250 ms windows, range 200, base split 12/18 at normalized total 30. Positive unguarded frost damage freezes for 850 ms; shatter uses existing frozen damage multiplier and removes freeze only on positive unguarded damage. Story now uses fixed terrain-targeted fields and ice visuals, retains existing MP/CD and rank/form/spell coefficients with provisional total raw damage split across phases. Former screen-wide frost nova and longer story freeze replaced; balance/visual parity not verified. Live PvP profile, freeze duration and refinement marker verified read-only; no server cutover. 38 isolated JS assertions passed, Node regression committed not run. Next: Sun.
- [x] Refined Sun / Fallen Judgment shared-rule port (Batch 108): two fixed directional beams at 250/750 ms, independent 250 ms windows, height tolerances 24/45, range 350, normalized 11/20 damage split at total 31. Story uses shared geometry, original facing/upward aim and undead bonus, existing MP/CD and rank/form/spell coefficients with provisional total damage allocation. Former instantaneous lance replaced by two delayed beams. 37 isolated JS assertions passed; Node regression committed not executed. Live DB not queried in this batch, gameplay/build/visual and server cutover pending. Next: Void.
- [ ] Preserve offline-capable solo execution using exactly the same shared rules as authoritative multiplayer. Internet required for online features, not for the shared rules themselves. Actual offline launch, cached assets and local save behavior still need verification.
- [ ] Audit and incrementally extract the original story combat rules into one server-executable shared engine. Stop adding duplicate weapon/soul simulations to PvP SQL; do not discard existing work before equivalent functionality is verified.
- [ ] Evaluate an appropriate authoritative runtime for real-time movement, combat and collision; prove local/server parity with two independent clients before further multiplayer content expansion.
- [ ] Preserve story content, saves, original controls, existing room/guest/account infrastructure, and all weapon/soul mechanics. Keep SQL persistence and reward/security logic where suitable. Do not claim this architecture migration is already implemented.
- Story progression work remains tracked below; when resuming multiplayer development, shared-engine architecture takes priority over the old duplicated combat roadmap. All outstanding blockers remain open.

## A. Named blockers and gates (open)
- [ ] Legendary Ash / Cinder Rupture: earlier combined write rejected; individual SQL committed (7ede5b9), tests committed (42e7fa9), eight rollback assertions passed. Approval and permanent migration pending; generic rendering and live two-client testing outstanding. Do not rerun an old combined patch.
- [ ] Legendary Blood / Sable Flurry: previous combined GitHub write rejected; specialized active mechanics not integrated. Basic profile and passive exist.
- [ ] Legendary Thorn / Ancient Rootburst: previous combined GitHub write rejected; specialized active mechanics not integrated. Basic profile and passive exist.
- [ ] Legendary Arsenal: earlier conversation reports rejected upload/uncommitted implementation. Verify actual files and any newer work before attempting legitimate implementation. Exact missing assets/mechanics require audit; do not assert it shipped or circumvent prior tool restrictions.
- [ ] 2v2 migrations committed, rollback-tested, not permanently applied; public match gateway absent, combat incomplete and lobby feature flag off. Do not expose as playable before all dependencies are ready.
- [ ] Client-writable saves: ownership-in-save checks are not proof of earned items or souls. Block ranked rewards until verified provenance and authoritative results exist.
- [ ] 1v1/co-op account-only participation conflicts with optional-account rule. Team guest flow is staged only.
- [ ] Original controller restored visually in 1v1 but functional parity incomplete.
- [ ] Live multi-client, registered-account, mobile/device, concurrency, latency/load and security checks pending; latest integrated build and rendering not fully verified.
- [ ] Owner approval required before permanent migrations and main/production release.

## B. Legendary, fusion and other active soul work (1v1)
Six of nine unique legendary refinements are integrated but not live-gameplay validated: Grave, Rot, Storm, Rime, Sun, Void. Ash staged, Blood/Thorn unfinished (A). All 56 active profiles and all 56 passives exist server-side for 1v1; profiles alone are not full mechanics. All nine legendary passives and all three fusion passives are integrated; do not rebuild or duplicate.
- [ ] Ash migration and distinct visuals / live validation.
- [ ] Blood unique active.
- [ ] Thorn unique active.
- [ ] Eclipse Nova active refinement.
- [ ] Frostfire Tempest active refinement.
- [ ] Storm Bloom active refinement.
- [ ] Cog Storm: accurate bounce/arc collision, range and multiple bounces per tick.
- [ ] Rot Bomb: landing/range/ballistic collision and pool placement.
- [ ] Gyro: continuous ricochet animation rather than discrete relaunch.
- [ ] Spark Ring: swept fast-crossing collision.
- [ ] Ghoul Rake: continuous lunge animation rather than instantaneous displacement.
- [ ] Glacier Charge: wall, interruption and ward interaction tests.
- [ ] Avalanche: actual leap-and-crash animation; travel/grounded collision tests.
- [ ] Abyssal Cleave: pulling and collision precision; shield behavior review.
- [ ] Void Swarm: overlapping rifts and pull/shield interactions.
- [ ] Tesla Coil: original lightning arc behavior rather than traveling bolts.
- [ ] Radiant Aegis: sampled retaliation and healing validation.
- [ ] Validate other generic strike/projectile/blink/drain/ward/heal profiles against PvE, including auras, summons, traps, hazard overlaps, targeting, damage budget rounding, burn/poison tick cadence, reflection and status/defense ordering; prior Batch 1 status-order fix is integrated, not missing.
- [ ] Review normalized passive interactions, poise, blood-specific active damage, elemental/armor rules, DoT/reflection, caps, and rank/balance; do not count intentional PvP normalization as a missing implementation without verifying design.

## C. Weapon and controller parity
17 existing normalized families: sword, greatsword, scythe, dual daggers, spear, axe, gauntlets, whip, bow, crossbow, glock, revolver, machine gun, rifle, bazooka, staff, wand. No new families needed for existing catalogue. All need live validation; team profiles are only staged, basic geometric strikes.
- [ ] Original controls in every mode: Up/Down directional weapon and skill attacks; crouch, platform drop-through, plunge; independent jump; selected defense variants; potions; soul slot switching; staff summon/recall; remove temporary PvP guard/reload buttons once original actions work; multitouch/gamepad/keyboard parity.
- [ ] Sword combos, greatsword/axe heavy impact, scythe arcs and collision, daggers/gauntlets combos, spear direction, whip ready pose/animation validation and refinement.
- [ ] Ranged projectile physics and upward/downward aiming for team bow, crossbow, glock, revolver, machine gun, rifle, bazooka, staff and wand; ammo/reload and explosion mechanics where appropriate.
- [ ] Machine gun momentum; staff summon/recall; weapon-specific timing/animation, hit-stop, knockback, critical/elemental effects, weapon soul infusions, mastery and balance.
- [ ] Audit previously reported 697 weapon/soul visual combinations; actual appearance and gameplay validation not completed. Preserve both equipped elements, stronger visually dominant, moving lightning sparks rather than static white flames.
- [ ] Verify Legendary Arsenal separately (A).

## D. 2v2 — staged work and remaining integration
Already committed and rollback-tested: room schema, lobby service, team selection UI (gated), match bootstrap, basic server-clock flat-floor movement (Up separate from Jump, crouch, expiry), geometric melee/strike resolver, normalized loadout snapshot. See Batches 80–86. Team UI flag VITE_SOUL_HARVEST_TEAM_LOBBY=true defaults off. No permanent team migrations, public combat RPC, or playable team match.
- [ ] Server-clock projectile travel, swept opponent-only collision, directional aim and expiry.
- [ ] Weapon-specific melee chains, ranged ammo/reload, momentum, staff, explosions, elemental effects.
- [ ] All active soul effects (only strike profiles admitted currently; other slots empty); all 56 passive effects, rank/attribute/HP/MP/defense/critical/stat interactions.
- [ ] Dash/guard/parry/selected defenses, mana regen/potions, platforms/drop-through/plunge, original action semantics.
- [ ] Authoritative public match start/input/snapshot gateway with verified seat identity, no direct private access; connect lobby and combat; render four fighters, gear, team markers, HP/MP, attacks/skills/projectiles, interpolation; reuse original controller.
- [ ] Team elimination/victory, simultaneous KO/draw/timeout, results and actual damage/hit stats, rematch, disconnect/forfeit/reconnect, host recovery, room cleanup, idempotency and rate limits.
- [ ] Approval for ordered migrations, integration tests, activate gated UI only when playable, real guest/account four-client/device/load validation, balance.

## E. 1v1 and co-op
Friendly 1v1 prototype already has lobby, timer, history, rematch, hero renderer, normalized weapon families and basic weapon combat, 56 active/passive profiles. Do not rebuild. Remaining:
- [ ] Deploy approved Ash patch and finish B/C, damage/hit-count stats, original controller functional parity (current whitelist lacks Up/Down; horizontal ranged aim), input command combinations, guest seats, 90-second expiry/reconnect/host lifecycle, balance and two-client testing.
Co-op prototype includes rooms, movement, HP/attacks/XP/loot/story/respawn, reconnect and friend invites; shared combat opt-in sharedCombat=1.
- [ ] Verify enemy difficulty scaling by party size, boss/special encounter sync, shared XP/loot/quest/respawn correctness; durable claims after room deletion, deduplication, guest access, host departure/recovery, enable shared combat by default only after validation.
- [ ] Verify friends/invites, readiness, join/leave, focus/foreground, stale polling and mobile layouts across all modes.

## F. Missing modes and infrastructure
- [ ] FFA lobby, independent opponents, spawns, authoritative combat, elimination/placement, results, rematches, balancing.
- [ ] Ranked 1v1/2v2/FFA, matchmaking, ratings, leaderboards, match history/season stats, competitive rewards. Depend on verified inventory, secure identities and authoritative results; no guest persistent rewards.
- [ ] Server-authoritative item/soul acquisition, progression, rewards, anti-exploit and idempotency; rate limit; guest tokens, reconnect and one active room per identity; scheduled abandoned-room cleanup; concurrency, DB polling/load and network latency optimization.

## G. Story, progression and installation — audit required
Earlier conversations report gaps; inspect current source before marking missing or completed. Do not infer these solely from old chat.
- [ ] Echoing Frontier expansion: unique environment art, regions, quests, enemies/bosses and actual gameplay.
- [ ] Tower of Ascension: leaderboard, exclusive equipment/rewards, gameplay and progression.
- [ ] Legendary Arsenal blocked upload (A), story/map/progression expansion, class/evolution and balance audit as relevant.
- [ ] Armory active/passive skill organization, inventory, equipment visibility, weapon animation polish and mastery, character progression/balance.
- [ ] PWA manifest/home-screen icon, iPhone installation; Android APK build/install/icon verification. Check actual existing assets/config first.

## H. Verification and release
- [ ] Latest Cloudflare preview build, startup black-screen regression (hook-order fix committed), browser rendering.
- [ ] All 17 weapon families, 56 active and 56 passive souls, 9 legendary and 3 fusion variants, visual combinations and actual combat effects.
- [ ] Two- and four-client online tests; guest/account interplay, room lifecycle/reconnect, simultaneous inputs, host transfer, results, reward eligibility and duplicate prevention.
- [ ] iPhone/Android portrait and landscape, desktop, gamepad/keyboard, safe areas and no core-action scrolling; network loss, background/foreground and delayed/reordered requests.
- [ ] Security/regression/load tests, migration approval and compatibility, owner-approved production merge/release; verify production URL/build/installation.

## Previously resolved failures (keep regression tests)
- Earlier legendary combined SQL CASE syntax corrected in rollback, but rejected write was not deployed. Ash-only patch now staged; Blood and Thorn remain open.
- 2v2 host-transfer same-transaction join ordering corrected with clock timestamp; regression passed.
- Startup black screen traced to conditional React hook order, fix committed; device verification pending.
- Rejected custom controller layout replaced by original component; missing backend actions still open.

## Story progression — owner priority override (Batch 89)
- [x] Correct ten-chapter journal, Chapter 8 continuation into Echoing Frontier and final campaign presentation after Chapter 10 (code committed; pure logic checks passed; browser/co-op playthrough unverified).
- [x] Expanded world map connected to live catalogue, ten chapter markers, Echoing Frontier/Tower, optional areas, objective navigation and directional/daily gate display (code committed; logic/static checks passed; actual-catalogue Node tests committed but not executed, preview/browser verification pending).
- [x] Fix route guidance to respect actual portal prerequisites, skip barred shortcuts and daily chambers, show first blocking gate, guide Chapter 1 road trial, recognize regional enemy variants, validate tracked quests and recover earned trial requirements at load (Batch 91; ten logic and seven static integration checks passed; Node tests committed, not run).
- [ ] Remaining chapter/quest/boss progression: real playthrough, map/terrain gate audit, shared-combat receipts and existing-save recovery validation.
- [ ] Expand Echoing Frontier content and unique environments; audit Tower rewards/leaderboard separately. Preserve existing maps, boss flags, saved progress and NG+ entitlement.
- Current next task: expand Echoing Frontier story content; retain outstanding chapter/quest/boss playthrough and shared-combat validation. Prior multiplayer and legendary blockers remain open.

## Suggested continuation order
Owner may override. Clear named blocked/deferred legendary work (Ash deployment with approval, Blood, Thorn, Legendary Arsenal audit) and three fusion refinements, then resume 2v2 projectile milestone and combat/controller parity. Finish results/lifecycle, co-op, FFA, verified inventory and secure ranked infrastructure, integrated testing, then general gameplay audit. Do not treat any suggestion as approval to deploy. If owner asks for Next, execute next feasible unfinished task; report genuine blockers and actual changes. Update these checkboxes only with evidence.
