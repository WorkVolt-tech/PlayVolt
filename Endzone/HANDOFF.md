# Endzone continuation
Repository: WorkVolt-tech/PlayVolt / Endzone/ / endzone-preview
Permanent preview: https://playvolt-endzone-preview.pages.dev
Shared PlayVolt database project: eybzbtyfafmqbkulyvog (shared auth.users; no credential copies).
Read AGENTS.md and repository AGENTS.md before proceeding. Owner wants concise updates and implementation, preview first.
## Current state
- Existing React/Vite shell, EN/FR, shared login, career UI and SQL migration.
- Read-only database inspection on 2026-12-16 confirmed all four endzone_ career tables exist with RLS, role/slot constraints and shared auth FK; career RPC excludes anon. No database writes this milestone; actual multi-account/concurrent UI/RPC behavior still untested.
- Added shared match selection state machine: private intent, seat checks, round/version, retry protection, deadlines, fallback and safe projections. No live match server or simulated football yet.
- Added unit regression test definitions and CI workflow. CI/build and real account/device checks must be verified before marking complete.
## Next
1. Verify CI/build and stable preview; check account creation and concurrent career limits with dedicated test accounts, no shared auth changes.
2. Bind room state to an isolated authoritative runtime with authenticated seat/guest tokens, serialized durable storage, deadlines/alarms, reconnect and safe projections; verify two clients. No client-defined identity/clock/results.
3. Implement shared football rules and deterministic 11v11 simulation; integrate real play settlement before advancing rounds or awarding anything.
4. Guest exhibition without persistent rewards, mobile/EN/FR, PWA and remaining P02 tasks; see master checklist.
Production not approved; no main merge.
New chat: Continue Endzone from WorkVolt-tech/PlayVolt, branch endzone-preview. Read Endzone/AGENTS.md and HANDOFF.md; verify current branch/database and continue next incomplete task. Keep the permanent preview and shared login. Less conversation, more doing.

## 2026-12-16 — runtime adapter milestone
- Previous commit 8ebe6b4 passed GitHub Endzone checks (run 49893019586) and Cloudflare Pages deploy 01268b3f-e84c-458b-a99a-e7da747ba8f5 on permanent preview.
- Added isolated SQLite Durable Object adapter, bounded commands, temporary guest seat tokens (hashed at rest), serialized storage, deadline alarms, room closure/expiry, reconnect snapshot and tests. One exhibition play only; no database writes, XP, settlement or live client yet. The worker is NOT deployed and public routes default disabled. Do not expose publicly before cross-room membership, abuse limits, account integration, host departure policy and UI tests are implemented.
- Next: verify CI for this commit; implement shared football rules and real server settlement, integrate guest/account client and exercise two actual clients using an isolated deployment. Preserve same Pages URL. Production untouched.

## 2026-12-16 — football rules slice
- Previous server adapter CI passed (run 49896481323).
- Added pure football settlement engine and tests in shared/football.ts and football.test.ts. See docs/FOOTBALL_RULES.md for exact preview assumptions and incomplete rules. Server still one-play and disabled; no DB writes or reward changes.
- Next: implement fixed-tick, 22-athlete position/ball simulation with real movement, blocks, routes, pursuit, tackles and event-derived terminal result; wire trusted settlement into server. Then add preview client and two-client tests. Confirm new CI and Pages deployment. Full clock, penalty, overtime and special-teams behavior still pending.

## 2026-12-16 — initial 11v11 simulation
- Prior football rules CI run 49903504538 passed. Added shared simulation.ts, simulation.test.ts and docs/SIMULATION.md. Fixed-step AI movement produces actual ball/contact events and replay frames; inside run and short pass vs zone/man only. Tests for determinism, 22 athletes, direction, bounds, terminal result and ratings added; current CI pending.
- Next: connect locked room choices to server-generated seed and one-play settlement, persist result/replay atomically; add overhead field visualization and two-client preview. Public worker remains disabled until security/lifecycle tests. No changes to DB or production.

## 2026-12-16 — server settlement integration
- CI 49903969758: 28 tests passed, build failed on TS7022 in simulation.ts. Explicit annotations added; new CI must confirm fix.
- Server now resolves one scrimmage from the home 25 when both choices lock or timer expires, uses server-only random seed, persists play/settlement/replay together and exposes seated-only replay. Added assertions for duplicate commands, alarms, two seats and restored state. No database writes or rewards. This is a single-play exhibition, not a completed match; public worker still disabled and undeployed.
- Next: confirm CI and Pages deployment, add overhead field renderer with real replay animation and client integration, then isolated two-client tests and multi-play progression. Pending guest lifecycle and security controls remain tracked.

## 2026-12-16 — overhead practice field
- Prior integration CI run 49904255281 passed. Added overhead SVG renderer with modular helmet/shoulder/arm glyphs, field lines, end zones, ball/markers and playback interpolation; bilingual Practice entry available without login. Select run/pass and zone/man, run real local shared simulation, pause/replay and full/follow camera. Explicitly local single-play practice without rewards; server replay can reuse Field and sampleFrame. No direct athlete controls.
- New CI and Pages deploy must be verified; mobile/desktop screenshots and real visual tests not yet done. Prototype glyphs not final sprites. Next: secure cross-room guest lifecycle/rate limits and authoritative client replay, deploy isolated worker only once validated. Multi-play progression, full rules and actual account testing remain pending. No DB/main changes.

## 2026-12-16 — multi-play scrimmage
- Prior overhead practice CI 49904830728 passed. Local practice and server carry actual match state into subsequent scrimmage plays; after turnover, home/away identity remains stable while offense/defense swaps. Two seated acknowledgments advance the server round exactly once; stale commands rejected. Local practice stops and offers reset at special teams/period boundary requiring unsupported phase. No fabricated kicks, results, rewards or database changes.
- New CI/deploy and visual QA pending. Worker still disabled and not deployed; online guest membership/rate limits, authoritative UI, real two-client tests, full match and special teams remain outstanding. Next: secure online preview client and complete kick/try/punt transitions. Production untouched.

## 2026-12-16 — special teams
- Previous CI 49905565032 had 34 passing tests and one failed continuation test assuming a random play always remained scrimmage. Now allow legal phase-specific choices for kickoff/free kick, extra/two-point try, fourth-down punt/field goal; regression test selects actual phase options. Shared simulation generates flight/goal crossing and basic return pursuit, settles through existing rules, and local practice/server carry result onward. Existing exhibition still begins on own 25; regulation ends at finished or overtime-pending.
- Prototype kick physics/formation, clean fielding only, no blocked kicks/muffs/onside or complete return blocking; defensive choice remains zone/man, not special-team-specific. Fourth-down-only punt/FG is a temporary gameplay restriction. New CI and deployment pending. No online worker deployment, no rewards or DB changes. Next: verify CI and secure online room transport/client; refine special teams and overtime.

## 2026-12-16 — online client
- Special teams CI 49906110702 passed. Added EN/FR online exhibition screen and typed API client: room creation/join, temporary seat token in sessionStorage and Authorization, polling/reconnect, private server options and deadlines, replay animation from authoritative frames, next-play acknowledgment, departure. No manual player control, no persistent rewards. Client requires configured HTTPS VITE_ENDZONE_ROOM_API and enabled health check; currently unavailable because worker is disabled and not deployed. Room IDs are temporary 64-character invite codes, not final short codes.
- Next: verify current CI, implement rate-limited short room code registry and cross-room membership, decide host departure lifecycle, deploy isolated Worker and configure Pages preview variable; verify two actual clients and mobile. No production/DB changes.

## 2026-12-16 — short invite codes and admission
- Online client CI 49906555174 passed. New separate Durable Object registry allocates six-digit codes, serializes admission, checks existing membership per unpredictable guest credential, reserves membership before forwarding, recovers lost successful replies, cleans up on leave/expiry, bounds room count and admission attempts per hashed platform IP. Browser uses persistent random credential and six-digit invite code; full opaque room ID stays internal to transport. Either seat leaving closes guest exhibition. CORS health fixed. Four-hour maximum lifetime. Added SQLite DO migration and tests; current CI pending.
- This is per-credential enforcement, not proof of physical device identity; clearing browser data creates a new guest. Rate limits currently cover admission only, not all public requests. Worker remains disabled/undeployed; actual Cloudflare DO storage/runtime, recovery, edge abuse protection and two-device integration tests pending. No database or production changes. Next: verify CI, add transport rate limit, deploy isolated preview worker and Pages config, test two clients.

## 2026-12-16 — public traffic protection
- Short-code CI 49907612185 passed. Stable Pages deploy ffc47f9 verified successful; dedicated Worker did not yet exist. Added native Cloudflare rate limiter (240 requests/60 seconds per credential and IP key, approximate per edge location), fail-closed checks, early unauthorized rejection, method guards and registry leave membership checks. Strict admission limiter remains separate. CI now creates and exports a checked ESM Worker bundle from public code only. New CI pending.
- Deploy only dedicated playvolt-endzone-room-preview after CI success; configure dedicated preview Pages VITE_ENDZONE_ROOM_API, verify health/CORS and two clients, never touch production or shared auth. Source config remains disabled by default. No live runtime verification yet; native limiter is not a strict globally synchronized quota. Pending registered identity/rewards and real browser QA.

## 2026-12-16 — isolated multiplayer activation
- CI 49908505070 passed 47 tests, production build and Worker bundle. Deployed commit 4c145f6 bundle via Cloudflare API to dedicated preview Worker playvolt-endzone-room-preview, deployment 035f064c4c614fef993070eabda5d01f; SQLite migration v2, ENDZONE_TRAFFIC binding, ENDZONE_PREVIEW_ENABLED true in live preview only. Source Wrangler config defaults disabled; do not accidentally overwrite live preview config or enable production. workers.dev endpoint https://playvolt-endzone-room-preview.ancmarx.workers.dev; rotating preview URLs disabled. Dedicated Pages project production_branch is endzone-preview (not actual production) and VITE_ENDZONE_ROOM_API configured. Same permanent Pages URL. New commit triggers rebuild.
- Added live two-client HTTP smoke in CI for independent credentials, six-digit join, private choices, same replay, reconnection, next round, idempotency, cleanup. Live checks and Pages rebuild pending; do not claim tested online until successful. No changes to database, shared login or actual production. Next: verify live and Pages, real browser/mobile QA, then registered identity and career progression.

## 2026-12-16 — live verification and athlete progression foundation
- CI 49908906745 passed all 47 tests/build and live isolated two-client HTTP smoke: independent credentials, join, private choices, same 22-player replay, reconnect, idempotency, next play, cleanup. Pages c394660 deployed successfully with API configured. Added real Chromium mobile/desktop contexts test against permanent preview; new CI pending, not yet verified on physical devices.
- Added pure shared athlete progression rules and unit tests: 12 positions, equal 11 × 50 base ratings plus 20 starting attribute points, progressive cumulative XP, 100 cap, 5 attribute and 2 skill points each level gained, 15/35/60 specialization milestones, 95 universal/100 positional caps and atomic allocation validation. Provisional balance, not yet persistent or exposed to career UI. No XP awarded by guest exhibitions; no database writes, shared login changes or production changes. Next: verify browser/CI, implement transactional Endzone-prefixed progression and reward ledger with shared identity authorization, then career dashboard and skill effects.

## 2026-12-16 — P07 recovery continuation
- CI 49909783480 passed 52 tests/build, actual live HTTP and independent mobile/desktop Chromium browser integration (join, replay, score sync, refresh, next play). New 30-second acknowledgment fallback starts when one coach is ready; server alarm or request refresh advances exactly once. Missing coach receives existing legal timeout picks on subsequent selection. If neither acknowledges, room still expires normally; no unattended reward farming. Countdown is server-derived; tests cover duplicate acknowledgments, alarm, reconnect and next play. New CI and Worker redeployment pending; existing live runtime still previous bundle. No database or main changes.
- Owner clarified to continue completing everything, not skip P07/P08. P07 remaining spectator/watch, registered identity, matchmaking, WebSockets and stress tests. P08 coach/franchise progression/roster remains incomplete; P09 pure foundation exists, not persistent. Next verify/redeploy recovery then spectator/read-only and registered identity.

## 2026-12-16 — spectator access
- Recovery CI 49910366229 failed one test because NEXT_WAIT_MS was not imported (52 others passed). Corrected import. Added explicit host spectator opt-in, code-based read-only spectator admission, 8 concurrent credential slots, separate state/replay/unwatch routes, no private play choices before reveal and no coaching or room-closing authority. Watch UI only appears when the server advertises support. Spectators use shared authoritative buffered replays and polling. New CI and Worker deployment pending; old runtime remains active. No database changes. Next: verify/redeploy Worker and live spectator/recovery integration; athlete-specific follow, registered identity, matchmaking, WebSockets and stress QA remain.

## 2026-12-16 — spectator camera
- Prior recovery/spectator run 49911021614 unit tests, build, checked bundle and existing live HTTP passed; browser step still pending at edit time. Added read-only spectator camera for any current formation slot, target ring, full-field view and safe ball fallback when that team/role/slot leaves field. Prototype slot IDs are not persistent athlete IDs; career-linked follow still needs actual roster identity. Added capability-gated live spectator access/privacy/replay/leave smoke checks. No DB or production changes. New CI and spectator Worker deployment pending. Next: activate checked bundle, verify live spectator checks, implement registered identity and matchmaking.
