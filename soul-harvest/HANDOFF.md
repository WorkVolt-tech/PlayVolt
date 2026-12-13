# Soul Harvest continuation handoff

## Copy into a new chat
Continue Soul Harvest development in WorkVolt-tech/PlayVolt, game root soul-harvest/, branch soul-harvest/crimson-keep-phaser. Read root AGENTS.md and soul-harvest/HANDOFF.md from the latest branch first. Verify the actual branch, Supabase schema and current implementation before editing. Continue the next unfinished milestone below, make real commits, verify changes, and refresh this handoff each milestone. Do not merge main or release production without my approval. I will test after all online features are integrated; do not ask me to test each increment.

## Environment
- Preview: https://soul-harvest-crimson-keep-ph.playvolt-soul-harvest.pages.dev/
- Cloudflare Pages: playvolt-soul-harvest; React/Vite + Phaser.
- Shared Game DB: eybzbtyfafmqbkulyvog; shared auth.users and profiles; Soul Harvest private schema and prefixed public RPCs.
- Latest prior gameplay commit: a4f284d (base active soul skills).
- Current working branch only; production release not approved.

## Integrated, not fully validated
- Co-op rooms, movement, shared HP/attacks/XP/loot/story/respawn generations, reconnect, friend invites. Shared combat remains opt-in via sharedCombat=1. Special encounters, durable claims after room deletion, reconnect and guest flows need review.
- Friendly duel lobby, match timer/history/rematches, existing hero renderer, normalized weapon profiles for 17 types, melee combos, jumping, dash, projectiles/ammo/reload, 56 active soul profiles (simplified effects; full unique behavior remains unfinished).
- Relevant files: src/DuelArena.jsx, DuelFighters.jsx, DuelLobby.jsx, game/combat/souls.js, game/partySync.js, game/sharedCombat.js. Database: private duel_tick, duel_soul_profile, duel_soul_loadout, duel_matches; public soul_harvest_duel_tick.

## Remaining order
1. All 56 catalogued active souls now have server-side PvP profiles (15 base + 41 additional creature, Echo, legendary and fusion). Migration soul_harvest_duel_extended_soul_catalogue applied; query confirmed all 41 added profiles resolve. Status-effect batch implemented in migration soul_harvest_duel_soul_status_effects: freeze 850ms (+40% damage taken), root 1400ms (blocks movement/jump/dash), poison 4s (2 HP/sec, no stacking), hex 5s (+25% damage taken). Applied on unguarded direct and projectile hits from matching souls. Multi-projectile batch applied via soul_harvest_duel_soul_volleys: Bone 3, Skull 5, Hellfire 8, Venom 3, Cog 4, Rime 3, Seraph 7, Wisp 3, Miasma 5, Memory 5. Server-generated staggered launch times, vertical spread, swept height collision and integer damage distribution. Visual shapes added. Homing batch migration soul_harvest_duel_homing_projectiles adds bounded angular steering and distance-limited trajectories to Skull, Wisp, Seraph, Memory, Gyro and Caller. Renderer follows server heading. Knockback/pulling batch migration soul_harvest_duel_knockback_stagger: melee finishers, bazooka, selected blood/ice/void/Echo/fusion attacks apply signed velocity; guard reduces force to 25%, stagger resistance reduces force to 35% during 1.1s resolve window, stagger interrupts combo and blocks new actions, arena edges clamp and stop velocity. Void pulls toward caster/shot origin (not yet a persistent rift). Next implement persistent auras, traps, summons and defensive effects. Bouncing and gravity arcs not yet reproduced; Gyro ricochet and Caller persistent summon are still incomplete; damage modifiers/minimum damage may change effective volley total. Status mechanics require live two-client validation. Existing profiles use generic strike/projectile/blink/drain/ward/heal behavior and are NOT full implementations.
2. Passive souls, elemental effects, loadout validation and balance.
3. Ranked 1v1, 2v2, FFA, leaderboards; secure authoritative results and reward eligibility.
4. Stabilize co-op and PvP room lifecycle, input timing, mobile layout, guest access per AGENTS.md, and specialized co-op encounters. Review performance of SQL polling and client-trusted saves; do not present ranked as cheat-proof.
5. Verify preview build, regression tests, two-account/guest tests, network recovery, every weapon/soul, all devices, and security. Obtain owner approval before main/production release.

## Verification and limitations
Previous migrations and preview branch pushes succeeded; actual frontend builds, live multiplayer and device tests remain unverified. Current PvP is an isolated arena prototype, not the full original combat engine. Numerical PvP profiles are provisional. Account-only online implementation conflicts with repository guest rule; resolve before release. No secrets in this document.
