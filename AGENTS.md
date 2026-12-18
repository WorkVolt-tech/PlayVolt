# PlayVolt game development rules

**Scope:** This document applies to the entire `PlayVolt` repository, including existing games and new games. Read it before designing, changing, or debugging a game. It captures project decisions so future developers and AI coding assistants do not repeat avoidable mistakes.

## 0. Multiplayer-first architecture — mandatory for every game

The owner's goal is multiplayer-ready games across PlayVolt, including all future projects. Design multiplayer capability from the first architecture decision, not as a later conversion of a finished solo game.

- **One authoritative gameplay rules engine:** implement movement, combat, physics/collision, turns, scoring, abilities, cooldowns, items, effects and victory rules once in reusable modules appropriate to the game. Solo, co-op, PvP, team and other supported modes must use those same mechanics; use explicit mode configuration for balance and eligibility, not copies of the rules. Never silently replace the original mechanics with simplified multiplayer approximations.
- Separate simulation/rules from React, Phaser rendering, DOM, input devices, audio, persistence and transport. Use explicit match state, action/input messages, an injectable clock/randomness where needed, and event/snapshot outputs. Reuse the original controller and visual assets. Local execution is acceptable for offline/solo only when the same rules are server-executable.
- **Authoritative online execution from the beginning:** clients submit intent, not trusted HP, damage, inventory ownership, score or results. Choose an appropriate server runtime for the game: real-time games require a suitable authoritative simulation/tick and low-latency transport (evaluate Cloudflare Workers/Durable Objects or another approved runtime); turn-based games may use transactional server RPCs. Keep the shared Supabase Game DB for identity, persistence and authoritative rewards as appropriate. Do not force real-time combat into a duplicate SQL simulation merely because Supabase is already used. Verify runtime suitability, costs and operational constraints before committing to architecture.
- Before building a substantial game, prove the shared rules run locally and on the chosen server with at least two independent clients, consistent outcomes, guest/account identities, join/leave/reconnect and an authoritative result. Establish interfaces, tests and a multiplayer vertical slice before expanding the content catalogue. Do not claim multiplayer readiness from a lobby, a database schema or a local demo alone.
- For each new weapon, skill, game rule or mechanic, implement it in the shared engine and test applicable solo and multiplayer modes together. Mode-specific rules must be configuration or narrowly scoped adapters. Test deterministic/replay behavior where appropriate, synchronization, simultaneous actions, latency, duplicate/out-of-order inputs, disconnects and device controls.
- Existing games: audit duplication and extract shared rules incrementally; preserve working features, saves, guest flow, rooms and deployments. Do not rewrite the entire game or abandon existing work without a verified migration plan. Stop expanding parallel implementations when duplication is discovered; fix the shared architecture first. Preserve preview-first and owner approval requirements.
- This applies to every new and existing PlayVolt game, regardless of genre. Multiplayer-ready does not require inventing unsupported modes; it means the intended modes share gameplay rules and can be synchronized and validated without reimplementing content.

## 1. Accounts are optional for playing

**Never require someone to sign up or sign in merely to play a PlayVolt game.**

- A guest must be able to **create/host a room, join with a room code, and play multiplayer** with the same gameplay rules as a registered player.
- Let guests enter a display nickname. No email, password, or permanent PlayVolt account is required to start a game.
- Account sign-in/sign-up is an optional, clearly labeled way to save progress and compete for rewards, not a blocker or mandatory onboarding step.
- A guest's in-match scores, wins, turns, and power-ups work normally during the game.
- A guest **does not earn persistent leaderboard scores/rankings, trophies, achievements, unlockables, or other account-based rewards**. Signed-in participants in the same match remain eligible for their own rewards according to normal game rules.
- Enforce reward eligibility on the **server/database** as well as in the UI. Do not rely on hiding a leaderboard button.
- Avoid calling a temporary guest profile a registered account, or presenting optional login as required.

**Existing patterns to inspect before writing new guest code:**
- **Dekabess:** `dominoes/src/pages/Lobby.jsx` — supports guest seats without requiring an authenticated account; registered players can link their seats to their account.
- **Pin & Spin:** `pin-and-spin/src/hooks/useAccount.js` and `pin-and-spin/src/screens/EntryScreen.jsx` — guest play is available even while signed out; account state is optional.
- Reuse the **behavior and shared conventions**, but verify current source and schema before adapting a particular implementation.

**Important distinction:** A guest in these existing games does **not** require Supabase `signInAnonymously()`. Do **not** assume Anonymous Sign-Ins must be enabled, tell someone to configure it, or build a dependency on it without checking the existing architecture and getting approval. Supabase anonymous identities and a game's account-optional guest seats are different designs.

## 2. Secure guest identities and rooms

- Inspect the existing game's current room, player, move, and result tables and RPCs **before** implementing guest access. Some older games have `NOT NULL` account IDs/FKs and cannot support guests through a frontend-only change.
- For a new account-free multiplayer flow, use guest-capable seat/session records and a **server-verified, unpredictable guest session or seat token** where needed for moves, reconnection, and ownership checks. A nickname or room code alone is **not proof of identity or permission to move**.
- Validate room membership, host actions, seat ownership, turn order, limits, and all moves server-side. Never trust a client-supplied user ID, seat number, score, or reward eligibility.
- Keep browser reconnection possible for a guest on the same device. Explain that guest progress is temporary.
- Do not alter other games' authentication triggers or account structures to accommodate one game's guest system.

## 3. One shared Game DB; game-specific database names

- PlayVolt games use the **existing shared Supabase Game DB**. Do not create another permanent Supabase project or paid database branch unless expressly requested.
- **One login for every PlayVolt game — mandatory:** All games must use the **same existing Supabase authentication user table, `auth.users`**, as the single source of truth for login credentials and user identity. The existing shared `public.profiles` table supplies the cross-game player profile/nickname. **Never create a separate login, account, password, or authentication-user table for an individual game.**
- A player registers **once** and uses the **same email/password, account identity, and login session** across Dekabess, Pin & Spin, Drop & Block, and every future game in this shared Game DB. Signing up in one game must not require signing up again in another.
- Each game may have its own **prefixed, game-specific progress, settings, achievements, leaderboard and player-seat tables**, but registered account references must link back to the **same shared `auth.users.id`** (and `public.profiles.id` where appropriate), never to a second game-specific account system. Never store duplicate passwords or credentials in game tables.
- **Guest access remains optional-account play:** Do not force a login to play. Guest seat/session records are distinct from registered account identities, and guest matches do not produce permanent competitive rewards.
- Prefix **every game-owned database table, RPC/function, trigger, and other game-specific object** to identify its game. Preserve each game's existing naming:
  - Drop & Block: `drop_block_`
  - Pin & Spin: `pin_and_spin_`
  - Dekabess: `domino_` (inspect live objects for older naming conventions)
  - New game: choose one unambiguous prefix and use it consistently.
- **Shared room messaging (owner decision):** Use the single shared `playvolt_private.playvolt_messages` table and `public.playvolt_chat` RPC for every game that adds chat. Namespace messages by `game_key` and immutable `room_id`; each game must implement a trusted seat/room authorization and phase-policy adapter. Do not create a new game-prefixed messages table. Guests may chat as verified room members, with no account required. Never expose raw messages across rooms, games, or unauthorized spectators/TVs. Messages must be physically deleted when their game ends or room closes, with server-side cleanup for abandoned rooms; future adapters must implement that lifecycle and respect the shared 24-hour maximum lifetime. See `shared/chat/README.md`.
- Do not modify shared authentication or another game's tables to fix a single game unless the cross-game impact has been reviewed and authorized.
- Check real constraints, foreign keys, RLS, permissions, triggers, and existing function definitions before drafting or applying SQL. Keep changes backwards-compatible and use rollback-safe validation before a live migration.
- Never put secret/service-role credentials in frontend code or this repository.

## 4. Check existing implementations before inventing a new one

Before proposing a new feature, setting, table, or service:

1. **Fetch the current live source** of the affected game and inspect related games in this repository for the same feature.
2. **Verify the actual database schema and current behavior**, not just documentation, old snippets, or prior assistant claims.
3. Reuse established conventions and avoid creating duplicate systems.
4. If there is a mismatch (such as a table requiring `user_id` while guest play must be account-free), identify it explicitly and plan the full frontend + backend adjustment.
5. Only ask the owner to enable or change a platform setting after checking whether existing games already satisfy the requirement without it.

**Lesson learned (November 2026):** Drop & Block's guest-play draft originally used `signInAnonymously()` and suggested enabling a Supabase setting. That was the wrong assumption: Dekabess and Pin & Spin already permit signed-out guests through their game logic. Future Drop & Block guest support should follow the account-optional behavior, not require a new authentication dependency.

## 5. Change management and verification

- **Latest-file rule:** Fetch the live file from its actual branch before editing. Make only requested, surgical changes. Preserve earlier fixes; do not overwrite with old copies or modify unrelated files.
- Prepare gameplay and UI changes on a **separate GitHub branch/PR**. Provide a preview for review and **do not merge into `main` without owner approval**.
- Never claim a new feature works simply because it was coded or Cloudflare built it. Verify the build and test the user flow. Be explicit when a two-device or real-account test has not been completed.
- Review database changes separately. Do not apply live changes without authorization; test with transactions/rollback when possible. Document migrations in the repo.
- Before considering a multiplayer guest feature complete, test:
  - Guest creates room; another guest joins by code; guest reconnects.
  - Guest and registered player can play together without unequal gameplay.
  - One registered PlayVolt login works across all games without a second signup or game-specific credential table; shared player ID remains consistent.
  - Guest gets no leaderboard/trophy/unlockable credit; registered player still gets eligible rewards.
  - Host controls, move authorization, power-ups, rematches, and room codes still work.
  - Mobile portrait/landscape, responsive controls, and iPhone/safe-area insets.
- When documentation and the current running code differ, verify the code and **update these rules** as needed.

## 6. Dedicated Cloudflare Pages project for every game

- **Every PlayVolt game must have its own dedicated Cloudflare Pages project**, whether it is a new game or an existing game being upgraded. Before creating one, inspect the actual Cloudflare account and verify whether a dedicated project already exists; reuse it if it does.
- Follow the existing naming convention `playvolt-<game-slug>` (for example, `playvolt-domino`, `playvolt-pin-and-spin`, `playvolt-drop-and-block`, `playvolt-bluff`). Preserve existing names and avoid duplicate projects.
- The `playvolt-hub` project is the central game directory, not the production hosting project for individual games. Do not publish a new or rebuilt game solely under a hub subdirectory as a substitute for its own Pages project.
- Connect each project to the existing `WorkVolt-tech/PlayVolt` GitHub repository and its own game root directory. For React/Vite games use the verified game build command (normally `npm run build`) and output directory (`dist`); for other stacks verify the actual configuration. Restrict build watch paths to the game's own files where supported so unrelated games do not rebuild unnecessarily.
- Use the game's dedicated Pages preview for development and testing. Production must track `main` once the owner approves release; do not publish an unapproved development build as a finished production game. Before a requested main merge, verify the dedicated project, source branch, build root, build command and output directory, and resolve any missing hosting setup.
- After owner-approved release, verify the dedicated production deployment succeeded, the public game URL works, and the PlayVolt hub links to that URL. Preserve existing working games and links until the replacement is ready. Report separately whether GitHub was merged, Cloudflare deployed, multiplayer/database integration is complete, and the actual gameplay was tested.
- **Lesson learned (December 2026):** Bluff was initially deployed as a subdirectory of the hub and merged before its own Pages project was ready. The merge was reverted. Do not repeat this architecture mistake.

### 6a. Failed builds and deploys: fix them, don't report them — owner decision

**Owner decision (December 2026):** Getting an approved change live is the agent's job. When a build, check or Cloudflare deploy fails, **repair it and make it work without asking the owner**. Do not stop to report a failure or ask whether to retry or redeploy. Report only the end result.

After every merge to `main` (and every preview push), watch the GitHub check runs (`Cloudflare Pages: playvolt-<game>`, `verify`, `build`, `deploy`) until each one finishes. Then:

1. **Find the cause.** Read the check-run output. Reproduce locally from a fresh clone of the failing commit: `npm install` (the repos have no lockfile, so not `npm ci`), `npm run build`, `npm test`, and `sh build-hub.sh` for the hub.
2. **If the code is at fault** (build error, failing test, missing file, bad config in the repo), fix it on a branch, verify it the same way, and merge the fix. The owner has already approved the release, so a fix that only makes that approved change deploy does not need new approval.
3. **If the code builds cleanly** (a platform hiccup), trigger a new build by pushing an empty commit to the same branch, e.g. `git commit --allow-empty -m "Retry Cloudflare deploy"`. Retry up to 3 times, a few minutes apart.
4. **Confirm it is live:** all relevant Cloudflare checks show success on the newest commit of `main`.
5. **Escalate only when it cannot be fixed from the repository.** Examples: an expired Cloudflare or GitHub credential, a project setting only the owner can change in the dashboard, or a billing/quota limit. Then say exactly what is blocked and the one action needed from the owner. Never hand the owner a dashboard retry button that the agent could have triggered itself.

Also remember: Drop & Block previews only build for branches named `drop-and-block/...`. Use the game's branch prefix (check recent PRs) so a preview exists.


## 7. Standard TV pairing — Pin & Spin is mandatory reference

**Owner decision:** Every existing and future PlayVolt game that supports TV mode must follow Pin & Spin's TV pairing experience. Do not invent a different pairing workflow.

- Launching the installed Fire TV / Android TV app or opening the game's TV pairing page automatically displays a large **four-letter pairing code** generated by the server. The TV waits for the phone to connect; no typing with the TV remote.
- On the phone, create or join a room, tap **Show on TV**, and enter the four-letter code displayed on the television. The TV automatically switches to the correct live room and follows the game, lobby and rematches. Phones remain the controllers.
- Never require entering a room code and a separate long pairing secret on the TV, or generating a code on the phone to type on the television. Do not present redundant TV connection buttons or separate confusing connection flows.
- Name every public TV app and its downloadable APK using the platform-neutral game name + TV (for example, Drop & Block TV / DropAndBlock-TV.apk), never FireTV. Internal package IDs and legacy download aliases may remain for compatibility.
- Keep installation simple: visibly show the game's own verified numeric Downloader code and direct APK download link, with one short instruction to open Downloader, enter the code and install. Never reuse another game's Downloader code, fabricate a code, or confuse it with the four-letter TV pairing code. No lengthy installation manual.
- Inspect the latest Pin & Spin reference implementation before building or modifying TV mode: `pin-and-spin/src/tv/TvPair.jsx`, `pin-and-spin/src/tv/TvApp.jsx`, `pin-and-spin/src/tv/tvLink.js`, the phone's Show on TV flow, and its `005_tv_pairing.sql` migration / `tv_start`, `tv_check`, `tv_pair` server actions. Adapt to the target game's actual room schema and existing API; use game-specific database prefixes and avoid cross-game pairing collisions.
- Preserve the security model: unpredictable TV session token, expiring four-letter code, rate-limited attempts, verified room membership (including guests), and read-only TV capability delivered only to the TV that requested the code. Never grant TV viewers player privileges or expose hidden gameplay data.
- Test the complete installed-TV + phone flow, including code renewal, reconnecting and pairing another room, guest access, live board updates, and rematches. A successful APK installation or UI build alone is not proof that pairing works.
- **Lesson learned (December 2026):** Drop & Block originally asked users to type a six-character room code and ten-character pairing secret on the TV. This is not the approved standard. Correct the underlying pairing flow, not just the installation text. Apply the Pin & Spin pattern whenever TV mode is added or revised.

## 8. Multiplayer lifecycle and synchronization — mandatory

**Owner decision (December 2026): Multiplayer reliability is a baseline requirement, not a feature to add after launch.** Apply these requirements to all existing and future PlayVolt multiplayer games. Fix critical lifecycle and synchronization defects before adding new modes or cosmetic features.

- Maintain a single server-authoritative room, membership, readiness, host, match phase, board, turn/round, timer and result state. Phones and TVs must converge on that state; never use a local screen change as a substitute for a server-side action.
- Allow one active room membership per player per game (including guests). Creating or joining a different room must safely resolve the previous membership through an explicit leave/switch flow; never silently abandon a running match. Handle legacy duplicate memberships with a deterministic recovery choice, prioritizing a valid active match; offer a clear recovery/switch option when ambiguous. Do not interfere with rooms belonging to other PlayVolt games.
- Navigating to another page, refreshing, locking a phone, switching apps, or temporarily losing Wi-Fi is **not leaving the room**. Preserve the seat, progress and host role. Recover the correct room from verified server membership even when the URL has lost its room code. Resume on load, focus, visibility change, network recovery and reconnect; handle expired rooms and guest sessions with a clear recoverable path, without granting an old seat to an unverified identity.
- Explicit Leave Room must reach the server, remove a lobby member and release their seat, update all clients and TV promptly, and prevent stale responses or background polling from reviving that membership. Do not show success when the server rejected the action. In an active match, follow the mode's defined forfeit/departure policy; preserve historical pieces and results as needed, identify departed players, and exclude them from future turn/round obligations. Define what happens when too few players remain, including teams and simultaneous modes, without inventing wins or rewards.
- Distinguish present, temporarily away, explicitly departed and eliminated players. Readiness and presence must be checked on the server at Start; an old ready flag must not allow an absent player to block the match. Provide a safe way to remove stale lobby seats or recover a disconnected participant; do not evict someone solely for a short interruption.
- Never transfer host ownership on a short disconnect or backgrounding. On intentional host departure, transfer to a remaining eligible player deterministically, or close the room if empty. Define a deliberate recovery policy for sustained host abandonment. Empty abandoned matches must end or close cleanly without unearned rewards; TVs must not display a live match forever after everyone leaves.
- **Drop & Block temporary rooms:** When the final remaining player explicitly leaves, delete the room row and its temporary roster/game state/TV pairing from the live database, not merely mark it closed. Preserve only completed result summaries, leaderboard scores, earned trophies and unlockables independently of the live room. Delete every move, board snapshot and replay when the last player leaves; do not archive replay data or historical player seats. TV replay is available only while the room exists. Never delete occupied rooms solely because a player temporarily disconnects; preserve existing anti-abuse limits. Remove previously empty room rows safely when migrating.
- Server validates every move and phase transition against current membership, seat, match/round/turn version, rules and deadline. Serialize competing actions; prevent double taps, repeated requests, stale moves, duplicated room creation, duplicated results and duplicated reward grants through appropriate server-side idempotency and transaction/locking protections as well as client-side pending controls.
- Use server timestamps and a consistent clock offset/monotonic countdown for phones and TVs. Resolve expired turns/rounds reliably even when clients disconnect; avoid long repeated waits for intentionally departed players. Simultaneous modes must handle delayed/missing submissions without deadlocks. Realtime notifications should invalidate authoritative snapshots; provide bounded retry/fallback refresh, foreground recovery, stale-response rejection and visible connection status without cluttering play.
- Rematch must retain eligible members and the appropriate TV pairing, remove departed seats safely, reset mode-specific state, recalculate board or round configuration from actual participants and prevent prior-match actions from leaking into the new match. Preserve completed history and reward eligibility exactly once.
- TV pairing must survive ordinary refresh/relaunch when authorized, follow room lifecycle and rematches, show clear stale/closed/expired states, and permit reconnect/change-room without confusing the player. TV remains read-only. Do not leave an obsolete board or roster labeled live.

## 9. Gameplay-first responsive interface — mandatory

- Main menu: clear Create and Join tabs, mode choice, optional account controls. Do not require an unnecessary player-count selection; for games with variable player counts, rooms accept the supported capacity automatically and match configuration adapts to actual eligible starters. Keep game-specific minimums, maximums and team balance intact. In Drop & Block, new online rooms accept up to eight players, with board dimensions based on actual starters and the approved Connect 3/Connect 4 rules.
- Lobby: prioritize room code, invite, player names/readiness, Start/Ready and Show on TV. Keep explanatory paragraphs, installation details and secondary controls behind concise menus/info where appropriate.
- Active match: automatically enter a dedicated playable view when the host starts, including for other connected players. Reset scroll/focus appropriately; never require players to scroll through the lobby, rules, scoreboard, setup or room settings to discover that a match began.
- The default active-game screen contains the complete playable board or primary game surface, current turn/phase, timer and required actions/abilities. Show only essential live scores or resources needed for the mode. Put lengthy instructions, detailed statistics, customization, trophies, history, TV setup and host administration in clearly labeled Info/Room/Menu controls. Keep Leave and Back to game discoverable; navigating to secondary pages must not leave the room.
- Finished match: prioritize winner/result, Play again and Leave. Details can be opened separately.
- Phone/tablet: fit the game and critical actions within the available viewport wherever practical, including small screens, portrait/landscape, browser bars, notches/cameras and safe-area insets. Do not clip buttons, require horizontal page scrolling, or force the board below optional content. Keep touch targets usable and test actual large boards and modes with extra controls. Allow deliberate scrolling for secondary information; do not merely hide overflow to conceal unreachable controls.
- TV: full spectator board, players, timer and results must fit together on a single screen without remote scrolling. Use responsive viewport-aware sizing, TV-safe margins, readable type and distinct compact lobby/game/replay views. Do not reuse the full phone layout or shrink essential content until unreadable. Use the official game logo and the platform-neutral TV app name per section 7.
- Keep terminology, navigation, account behavior and TV flow consistent across PlayVolt games. Preserve established rules and game identity; reuse verified patterns rather than duplicating or inventing incompatible workflows.

### 9a. Screen organization rules — every game, every new feature

**Owner decision (December 2026):** Clutter returns one feature at a time. Before adding anything visible to a screen, apply these rules. Drop & Block's room screens (`drop-and-block/src/App.jsx` room workspace, `MatchInfo.jsx`, `modeCopy.js`, `playView.js`) are the reference implementation.

- **One phase, one screen.** Home, lobby, active match and result are separate views with their own layouts. Do not build one long page and show or hide its sections with CSS (`display:none`, `order:`) per phase. Do not render content you then hide.
- **Fixed room navigation.** Inside a room use the same tabs: **Game / Info / Show on TV / Room** (omit Show on TV only if the game has no TV mode). Game is the playable or phase view. Info holds rules, players, live mode status, latest events, optional guides, detailed stats and settings. Show on TV holds pairing. Room holds code/invite, host administration and leave controls. New secondary content goes into one of these tabs, never onto the Game tab.
- **Active-match budget.** The Game tab may contain only: one turn/phase bar (whose turn + timer in a single row), a compact player key, the board or primary surface, and controls required to act right now (for example, power-up buttons). One line of mode status is allowed only if the player needs it to choose a move. Event messages, last-move text, rivalry callouts, scoreboards, momentum/statistics, rule reminders and how-to text belong in Info.
- **Result budget.** Winner/result first, then **Play again** and **Leave room** side by side, then the final board. Statistics live in Info or History. For Drop & Block, TV replay lives in Show on TV only while the room exists; saved Match History lists results, not replays.
- **Lobby budget.** Room code with Copy/Invite, player list with ready/away state, and the Start/Ready button. When Start is disabled, show one short line saying why (who is not ready, who is away, how many players are missing). Rules go in Info.
- **Home budget.** Create/Join tabs, mode choice, one Create button that names the selected mode, an optional collapsed rules summary, and optional account controls. Install guides, TV app setup, customization, history and trophies go in the Menu.
- **Say each rule once.** Keep every mode's name, one-line summary and full rule text in one module (Drop & Block: `modeCopy.js`) and read from it everywhere. Never retype a rule in a banner, footer, status line or tooltip. If two places on the same screen state the same fact, delete one.
- **Long help collapses.** Guides longer than two lines (power-ups, special pieces, scoring formulas) go inside a collapsed `<details>` in Info.
- **Keep display logic testable.** Put conditions that decide what a screen shows in plain functions (Drop & Block: `playView.js`) with unit tests. JSX conditions must evaluate to booleans: `{count && <X/>}` renders a literal `0` when `count` is 0. Use `Boolean(...)` or a helper.
- **Verify by looking.** Before opening a UI PR, take screenshots of every changed phase at 360×640, 390×844, landscape phone and desktop, for every mode with extra controls. Check that there is no horizontal scroll, no stray text and that the board plus required actions fit without scrolling. Attach or describe the results in the PR.

## 10. Mandatory multiplayer release validation

Before release, inspect the latest source and live schema, anticipate edge cases, and run a documented validation matrix appropriate to the affected game. Automated builds and unit tests alone are insufficient. Add regression tests for every reproduced defect, and retain them for future changes.

- **Room lifecycle:** Create/join with guests and accounts, valid/invalid/full/expired room codes, repeated requests, one active membership, recovery without URL, leave, ready/away handling, start, host departure, everyone leaving, rematch and stale-room recovery.
- **Multiplayer rules:** Exercise every supported mode and player-count boundary (for Drop & Block, 2–8 and valid Team Battle counts), including simultaneous actions, turn expiration, power-ups, departures mid-match and changes in player count between matches. Verify server and all clients agree on board, phase, roster, scores and winner.
- **Network and timing:** Test refresh, app switching, screen lock, offline/Wi-Fi loss, slow or reordered responses, duplicate taps, websocket fallback, reconnect and expired guest sessions; verify no lost seat, spurious host change, stale action, duplicate result or stuck match.
- **Device/UI:** Test small iPhone and Android portrait/landscape, tablet and desktop, safe areas, full board and all playable actions, automatic match start, secondary menus and return-to-game behavior. TV tests at representative 720p, 1080p and 4K/overscan sizes, installed APK, correct artwork/name, pairing, reconnect, synchronized board/roster/timer, rematch and replay. Verify no clipping or scrolling during TV play.
- **Security and rewards:** Verify guest/account identity, room authorization, host/seat permissions, RLS/RPC controls, unauthorized TV access, reward eligibility, history, trophies and leaderboard accuracy, including retries and aborted matches.
- **Deployment:** Verify integrated changes together on the latest main-based preview, not merely each isolated PR; resolve overlaps without dropping earlier fixes. Test migrations with rollback-safe fixtures before authorized application; check compatibility between old and new clients during deployment. Verify approved main merge, successful dedicated Cloudflare production deployment and published APK when applicable. Confirm the existing Downloader code still works; do not confuse successful build with successful live installation.
- Use automated integration and browser/multi-client tests wherever feasible (including assertions for viewport overflow, accessible buttons, remote match starts, presence and stale snapshots). When a real phone/TV, network condition or account test cannot be performed, explicitly mark it **not tested** and give a concise outstanding test list. Do not claim full validation, production success or completion without evidence. Do not make the owner rediscover predictable defects through repeated live testing.

**Lessons learned (December 2026):** Drop & Block previously cleared only local UI on departure, depended on the URL for room recovery, showed departed lobby members on TV, buried the board under instructions, clipped mobile buttons, required TV scrolling and retained an already-rejected player-count selector. Follow sections 8–10 proactively. Confirmed later audit failures included multiple memberships, starting with an away-but-ready player, and an active match remaining live after everyone left. These are regression cases to test, not assumptions that a documented rule has already fixed the implementation.

> These are repository instructions, not automatic database restrictions or a GitHub-enforced policy. The app must implement and test the requirements. Future coding assistants should read this file at the start of work.


## 11. Continuation handoff — mandatory (owner decision, December 2026)

- For substantial ongoing work, maintain a game-local `HANDOFF.md` on the working branch. Refresh it in the same commit as each meaningful milestone, even if the current chat still has room.
- Include a ready-to-copy new-chat prompt, exact repository/path/branch, dedicated preview URL, shared database project identifier (never credentials), current milestones, actual committed changes and migrations, outstanding tasks in priority order, known defects/risks, verification evidence, untested flows, and production approval status.
- When conversation capacity appears constrained, or the owner requests a handoff, provide the current prompt and link. Do not claim an exact remaining context limit. The persistent file is the source of truth; reconcile it against latest source and live schema before resuming.
- The receiving agent must read AGENTS.md and the handoff, inspect the actual latest branch and schema, continue the next unfinished step without repeating completed work, and preserve preview-first release rules.
- Never mark an untested feature as validated, omit known blockers, or record secrets, session tokens, or private account information. Explicitly track unfinished guest access, build checks, security reviews, and real-device validation.

### 11a. Soul Harvest continuation register

For work in `soul-harvest/`, read the game-local `soul-harvest/AGENTS.md` and `soul-harvest/HANDOFF.md` on the current working branch before editing. The local AGENTS file records the full named blocker register, staged/deployed distinctions, original controller requirements, and ordered unfinished work. Update both documents with evidence after meaningful milestones. Never omit blocked individual mechanics or conflate coded profiles, rollback checks, deployed changes and real gameplay validation. Keep preview-first and database approval rules intact.
