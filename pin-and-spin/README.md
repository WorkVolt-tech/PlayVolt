# Pin & Spin — PlayVolt

An independent **React + Vite** mobile-first multiplayer color-combination game, hosted on **Cloudflare Pages**, backed by the existing **Game DB Supabase** project.

## GitHub / Cloudflare workflow (no local terminal required)

Changes go into `WorkVolt-tech/PlayVolt` on branch `main`, inside the `pin-and-spin/` folder. Upload/edit files in GitHub's web UI or through a connected editor. The dedicated Cloudflare Pages project deploys automatically when these files change.

| Cloudflare Pages setting | Value |
| --- | --- |
| Project name | `playvolt-pin-and-spin` |
| GitHub repository | `WorkVolt-tech/PlayVolt` |
| Production branch | `main` |
| Root directory | `pin-and-spin` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Live site | https://playvolt-pin-and-spin.pages.dev/ |

There is **no need to build locally or upload a `dist` directory**. Cloudflare installs the project's dependencies and builds the Vite app after each GitHub push.

## Database

Game DB Supabase project: `eybzbtyfafmqbkulyvog`.

All Pin & Spin tables begin with `pin_and_spin_`:

- `pin_and_spin_rooms` — rooms, modes, hidden combinations and match status.
- `pin_and_spin_players` — guests, seats, readiness.
- `pin_and_spin_guesses` — player attempts and Pin/Spin scores.
- `pin_and_spin_cosmetics` — signed-in players' Pin & Spin avatar and board choices (separate from shared `profiles`).

The **`pin-and-spin` Supabase Edge Function** is the public game API gateway. Its service credential stays on the server; it is never included in the Vite client. PostgreSQL functions perform protected game actions and scoring.

## Announcements and vibration

A short banner announces the start of a game, each new Reveal round ("Round 2") and
"Your turn!" in Classic; phones that support vibration (most Android phones; not iPhone)
buzz for those, for a scored guess, a solve and the end of the match. The logic is a
pure function (`matchEvents` in `src/game/selectors.js`) with unit tests.

The Supabase library loads on demand (for signed-in players and for live updates in a
room), keeping the first download small.

## Sound effects

22 short sounds from the SoundWeaver library (MIT, `public/sounds/LICENSE-SoundWeaver.txt`),
converted to small MP3s (47 KB in total) with each sound's volume baked in, since iPhones
ignore a page's volume settings. `src/sound/sfx.js` plays them with one Web Audio engine. Each file is downloaded once and
kept on the device (Cache Storage `pin-and-spin-sounds`, which the service worker keeps
across updates; a fresh copy is fetched in the background). Phones switch the engine on only
during a tap: the first tap switches it on, and the next tap after the app was in the
background switches it back on. Sounds triggered while it is off are dropped, never saved up.
(Dozens of `<audio>` players unlocked per tap either sometimes played every sound at once or
stopped working in the iPhone Home Screen app.) Like other iPhone game sound, it follows the
Silent switch. A 🔊/🔇 button in the header turns sound off and is remembered on the device;
sound is on unless the player turns it off. Game moments are mapped in
`src/sound/useGameSounds.js` (start, rounds, your turn, scoring, win/lose, lobby joins).

## Update banner

Each build gets a unique version (set in `vite.config.js`), baked into the app and
published as `/version.json` (never cached, see `public/_headers`). Like Dekabess, open
pages check it every minute and when the tab regains focus; when a newer version is
deployed, an "Update required" banner offers **Update Now** (a reload — the room and
unsubmitted colors are restored afterwards).

## Accounts (optional)

Players can play as guests, or sign in / create a **PlayVolt account** — the same Supabase
Auth accounts and `profiles` table as Dekabess (sign-up creates the profile through the
existing `handle_new_user` trigger). Signed-in players use their profile nickname; the
client sends their access token and the Edge Function verifies it with Supabase Auth.
The browser uses only the public anon key.

Account emails (only sent if email confirmation is ever turned on; it is off today) go to
the Supabase project's Site URL, the same as for Dekabess — ideally the PlayVolt hub.

## Player styles

**Customize** on the home screen, lobby, or during a match previews and saves an avatar,
board style, board accent, guess-piece shape, and Pin/Spin marker shape. Guests keep their
choice on this device; signed-in players keep it in `pin_and_spin_cosmetics` across devices.
Migration `018_player_cosmetics.sql` also saves each room's current appearance in
`pin_and_spin_players`, so other phones and the read-only TV display see each player's
own board and shapes. A room uses ten distinct board accents; a taken accent cannot be
selected, and a saved accent that is taken is replaced with an available one upon joining.
Trophy styles are validated against `pin_and_spin_achievements` by the database. Shape
changes never alter the colors sent for guesses, scoring, or secret reveal rules.
Migration `019_cosmetic_unlocks.sql` makes the default board, round pieces and round
feedback free, with the Bunny and classic initials as starter avatars. Other choices
unlock through Pin & Spin trophies and completed story worlds. Each extra board accent
is earned for manual selection; rooms may still assign any unused accent automatically
so ten players always have distinct colors. Older preferences that predate these gates
fall back to unlocked choices when loaded.
Migration `020_avatar_variety.sql` adds a free Bear and trophy/story unlocks for Wolf,
Gear Bot and Dragon. Champion, Royal and Crystal now have lion, owl and golem artwork;
their saved avatar IDs and unlock conditions stay the same.

## Arcade look

`src/cabinet.css` (loaded last) gives every screen an arcade cabinet look: neon panel frames
with corner brackets, faint CRT scanlines, the Press Start 2P pixel font for short labels,
timers and room codes, press-down arcade buttons, a high-score style leaderboard and a neon
ring around each avatar in the player's own colour. It is paint only: no rules, data or
layout change, decorative layers never block taps (`tests/unit/cabinet-style.test.mjs`).
The font file and its SIL Open Font License are in `src/fonts/`.

## Modes

- Classic — **2 players only**; a random player starts each game/rematch, then turns alternate; 4 guesses per player.
  (With 3+ players the later players would learn from everyone's guesses before their turn, which is unfair.
  Migration `013_classic_two_players.sql`: a 3rd player can't join or be invited, and a Classic game won't start
  with more than 2. The lobby says so and points to Reveal/Rush for bigger groups.)
- Reveal — simultaneous guesses, 4 rounds
- Timed Reveal — 3 minutes per round, 4 rounds
- Rush — 3 minutes total, 8 guesses per player

Reveal, Timed Reveal and Rush take 2–10 players.

**More colors for 4+ players (migration 014):** a game that starts with 4 or more players uses
8 colors (orange and pink join the usual 6), since a shared code was too easy to crack with
that many guesses and clues. 2-3 players keep 6. The count is fixed at Start (rematches
re-count) and sent as `colors` in the snapshot; the palette shows that many. The host's app
asks for it with `start {maxColors: 8}`, so an app open from before this update keeps 6.

**TV mode:** in the lobby (or the 📺 button in a match) a player taps **Show on TV** and
opens the link on a laptop or smart-TV browser. The link is `/?tv=ROOM#<display token>`
(the token stays after `#`, so it never reaches the web server). The TV (`src/tv/`) uses
the read-only `display` action: lobby with a big room code and join QR code, then the live
board, announcements, countdown and winner banner. It never receives the secret before the
end or a guess before its reveal. One click on the TV turns on sound and full screen.
The TV live board (`src/tv/TvBoard.jsx`) always fits one screen with no scrolling: a slim
status bar, a one-line result strip at the end, and a grid of player lanes (max 2 rows for
up to 10 players, `src/tv/tvGrid.js`) whose ball size is measured from the space available.
Each lane shows one row per try, including empty ones.
When a new version is deployed, the TV (and the TV app) refreshes itself about 4 seconds
after the update banner appears (once per version), since nobody should need a remote to
press "Update Now". Phones still wait for the player to tap it.

**Turn order (Classic):** a number badge before each player (TV lanes, phone mini boards,
Everyone's Guesses) shows the turn order, 1 = plays first; lanes are sorted that way and the
TV marks PLAYING NOW and UP NEXT. The snapshot has no "starter", so `inTurnOrder()` in
`src/game/selectors.js` works it out from the guess counts (tested in `turnorder.test.mjs`).

**Leaderboard:** Home → Leaderboard ranks signed-in players by multiplayer wins (ties: fewer
games first), Last 7 days or All time, top 50 plus your own row. Migration `006_leaderboard.sql`
adds `pin_and_spin_results` (one row per signed-in participant when a match finishes: players
still in the room plus anyone who left after guessing; 2+ players; guests never stored), the
trigger `pin_and_spin_rooms_results` and `pin_and_spin_leaderboard()` (Edge Function action
`leaderboard`, no session needed; nicknames come from the shared `profiles` table, read only).

**Play Solo (signed-in players):** Home → Play Solo (`src/solo/`). Daily Puzzle (same code for
everyone on the player's local day, 6 colors, 6 tries, share result, streaks), Free Play (Easy:
4 colors no repeats 8 tries; Normal: 6 colors 8 tries; Hard: 6 colors 6 tries; unfinished games
resume) and Beat the Clock (3 minutes, crack as many codes as possible, 8 tries per code).
Migration `007_solo.sql`: `pin_and_spin_daily`, `pin_and_spin_solo_games` and
`pin_and_spin_solo()` (Edge Function actions `solo_home`, `solo_start`, `solo_guess`, `solo_get`;
account required). The code stays on the server until the game ends.

**Story Mode (signed-in players):** Home → Story Mode (`src/solo/StoryScreen.jsx`). 24 levels in
3 worlds (Carrot Patch, Clockwork Burrow, Moon Maze) on a winding map. Game levels twist the
rules (4-6 colors, no repeats, fewer tries, timers); logic levels show clue guesses with their
Pins/Spins that fit exactly one code (built by `pin_and_spin_story_clues()`) and give 1-3 tries.
Wins earn 1-3 stars (fewer tries = more) and unlock the next level. Migration `008_story.sql`:
`pin_and_spin_story_levels` (the level list), `pin_and_spin_story_progress`, story columns on
`pin_and_spin_solo_games`, `pin_and_spin_story()` (actions `story_home`, `story_start`; guesses
use `solo_guess`) and the star-award trigger.

**More leaderboards + achievements (migration 009):** the Leaderboard has four boards:
Multiplayer (wins), Daily (puzzles solved; ties: fewer average tries), Clock (best Beat the Clock
score) and Story (total stars). `pin_and_spin_leaderboard(p_period, p_account, p_board)` returns
two numbers per player (`a` ranked, `b` detail). Home → Achievements shows 20 badges
(`src/achievements.js` names them; `pin_and_spin_award()` decides them). Triggers on match
results, finished solo games and story progress award badges automatically; a toast announces
new ones after a game. `pin_and_spin_achievements` stores them (Edge Function action
`achievements`, account required).

**Story World 4 "Crystal Caves" (migration 010):** levels 25-32 use 5-ball codes and up to 8
colors (new balls 6 = orange, 7 = pink in `src/balls/`). Levels and solo games have `slots`
(4 or 5); `pin_and_spin_code_n()` and the logic-puzzle builder work for any size. Multiplayer
and the other solo modes still use 4 balls and 6 colors.

**Story World 5 "Hourglass Desert" (migration 016):** levels 33-42, every one against the clock
(90 s down to 60 s, up to 2½ min for the biggest vaults), including three timed logic puzzles
(read the clues and name the code before time runs out). Up to 5 balls and 8 colors. Uses the
existing level timer (`seconds`); running out loses the level. Finishing the world earns the
`world_5` badge (Sand Runner). The map marks the last level of each world as its boss.

**Longer codes for big groups (migration 017):** the secret has 4 balls with up to 6 players,
5 balls with 7-8 and 6 balls with 9-10 (colors as above: 8 from 4 players). Set at Start
(rematches re-count), sent as `slots`; guesses must have that many balls and every ball a Pin
wins (`pin_and_spin_advance` checks the room's size for reveals). Guess limits and timers are
unchanged. The host's app asks with `start {maxSlots: 6}`, so an app from before keeps 4. The
guess board, mini boards, Everyone's Guesses and TV size themselves to 4-6 balls (`codeSlots()`).

**Rounds won in this room (migration 015):** every player in a room, guests too, has a win
count (`players[].wins`) that a trigger raises by one each time a round ends with them among the
winners (a shared win counts for each; it lasts across rematches). The lobby, mini boards,
Everyone's Guesses, the end-of-round panel and both TV screens show each count, a 👑 on whoever
leads (ties share it; players who left drop out) and a "👑 … leads · N rounds won" line
(`src/components/WinsBadge.jsx`, `winLeaders()` in `src/game/selectors.js`).

**Coming back to the app:** game requests never wait more than 4 s for the sign-in library
(`accessToken()` in `src/game/auth.js`; after that the saved, still-valid token is used), since
on resume it refreshes the login over a connection the phone may have dropped, which froze the
game. A request that was under way when the app went to the background is dropped on return
(`callGame()` in `src/game/api.js`) and the game asks again.

**Ball pictures load instantly:** the ball SVGs in `src/balls/` are built into the stylesheet
(`assetsInlineLimit` in `vite.config.js`), so no color waits for its own download. The service
worker serves built files (`/assets/…`, renamed on every change) from its stored copy first;
the page itself stays network-first.

**Install as an app (like Dekabess):** Pin & Spin is an installable web app (PWA):
`public/manifest.json`, icons (`scripts/make_app_icons.py` builds `icon-*.png`,
`icon-maskable-*.png`, `apple-touch-icon.png`, `favicon-32.png` from the logo), the iPhone
home-screen tags in `index.html`, and `public/sw.js` (network first, cache only as an offline
fallback; `version.json` and the game server are never cached). `src/pwa.js` registers it
(not on the TV screen). The home screen shows an **Install** button on Android (the browser's
install prompt) and **Share → Add to Home Screen** steps on iPhone; nothing once installed.

**Friends (shared with Dekabess) + game invites (migration 011):** Home → Friends uses the
shared PlayVolt friends list through Dekabess's own database functions, called with the
player's sign-in exactly as Dekabess does (`src/social/friends.js`: my_friends, my_friend_code,
friend_request_by_code, friend_respond); Pin & Spin does not change them. Share-link
`/?friend=CODE` opens Friends with that code. In the lobby, signed-in players tap
**👥 Invite friends**; the friend gets a Join pop-up (`InviteBanner`, polled every 20 s plus a
content-free "invited" signal on `pin-and-spin-invites:<user id>`). Invites live in
`pin_and_spin_invites` (10 minutes, lobby only, friends only, blocked = silently dropped) via
`pin_and_spin_social()` (Edge Function actions `invite_friend`, `my_invites`, `invite_respond`).
Dekabess's own `friend_challenges` (tied to Dekabess rooms) is not used.
**Challenge** (Friends → 🎮 Challenge next to a friend → pick a mode) creates a room in that mode
and sends the friend an invite in one step. The lobby's Invite friends button always shows;
guests get an explanation (sign in first; installed iPhone apps keep their own sign-in).

**Admin view (PlayVolt admins only, like Dekabess):** tap the **Pin & Spin** title at the top 5
times within 2 seconds to turn it on, twice within 1 second to turn it off (`src/admin.js`). While
on, the secret of the game being played shows faintly in your empty guess slots (multiplayer,
and your own solo/daily/story games). Migration `012_admin_peek.sql`: `pin_and_spin_admin_peek()`
(Edge Function action `admin_peek`) checks the shared `public.admins` list itself (read only);
normal snapshots never contain the secret, so the switch gives non-admins nothing.

**How to play (ⓘ):** the ⓘ button in the top bar opens Rules, Game modes and Play on a TV
(`src/components/HowToPlay.jsx`). The TV setup steps (`TvSetupGuide.jsx`: Fire TV app via
Downloader code **7035674** + `<site>/app`, TV browsers via `<site>/tv`) appear immediately under Show on TV, without expanding a setup section. The numeric Downloader code installs the TV app; the separate four-letter pairing code connects the TV to a room.

**TV pairing (no long link to type):** on the TV, open `<site>/tv` (bookmark it). It
shows a 4-letter code (no look-alike letters, new code every 10 minutes). A player in
the room types it under **Show on TV** and the TV switches to that room's board. Backend:
migration `005_tv_pairing.sql` adds `pin_and_spin_tv_pairings`, a wrong-code counter
`pin_and_spin_tv_pair_misses` (10 wrong codes per 10 minutes per network address) and
the server-only function `pin_and_spin_tv()`, reached through the Edge Function actions
`tv_start` / `tv_check` (TV) and `tv_pair` (player). Only the TV that asked for a code
(it holds its own random TV token) can collect the room's display link, and a TV already
connected to one room cannot be taken over by another. `public/_redirects` serves `/tv`.

**TV app (Fire TV / Android TV):** `firetv/` is a small Android app that opens `/tv` full
screen (sound without a click, no "Start sound" button). GitHub builds it on every change to
that folder and publishes the install file; download links `/app` (live) and `/app-preview`
(preview branches) are in `public/_redirects`. See `firetv/README.md` for sideloading.

Win badges on the results and ready screens stay visible when names are shortened to fit.

**Compact layout:** the home menu fits one screen (Create/Join full width, the rest in a
two-column grid; on computers the logo sits left of the menu). While guessing, the color
picker and Clear/Submit stay below the guess rows and scroll with the board.
The general rules live under ⓘ.
With many players the mini boards slide sideways on phones (faded edge + "Swipe to see all N
players", and the row slides to whoever's turn it is); on computers the game screen is wider
and the mini boards wrap into rows, so all 10 show at once.

The phone board uses stacked horizontal guess rows (four, or eight in Rush), a
three-by-two palette, green Pin markers and white Spin markers. The selectable
colors are Blue, Red, Green, Yellow, Purple and White. Mini boards above the tabs show
everyone's public guess rows with Pin/Spin dots (plus turn, locked-in and winner marks);
tap one to open Everyone's Guesses focused on that player.
Unsubmitted selections survive a page refresh when browser storage is available.

**Everyone's Guesses** is a full-screen board (`src/shared/Scoreboard.jsx`) with one lane
per player, Pin/Spin dots, round and timer, sealed markers for players who have
locked in, the winner banner and the final secret. It scales up on laptop/TV-sized
screens and offers a full-screen button where the browser supports it.

The home screen separates Create Room, Join Room and How to Play. Mode selection
uses four stacked cards; the lobby offers Copy Code and Invite Friends. A midnight
navy and purple theme with patterned balls keeps colors distinguishable.

## Client structure

```
src/
  App.jsx                  shell: header, routing between entry / lobby / match
  game/                    no React — constants, guest session, API call, pure selectors
  hooks/usePinAndSpin.js   player-device state: session, polling, actions, draft recovery
  components/              Peg, Feedback, CodeBoard, Empty
  screens/                 phone controller: EntryScreen, Lobby, Match, GuessPanel, FinishPanel
  shared/                  EveryonesGuesses + GuessRow — the shared results board
```

`shared/` renders only public data (revealed guesses, players, the answer once
finished) and contains no player controls, so the future TV/display mode can reuse it
with a display-token snapshot. Player-only actions are passed in from `screens/`.

## Backend source and verification

- `backend/schema.sql` records the initial schema and transactional game functions
  already applied to Game DB. **Do not rerun it against the existing database.**
- `backend/migrations/` holds later changes, applied in order after `schema.sql`:
  `002_shared_domino_login.sql` (optional Dekabess account login, recorded from Game DB)
  `003_host_kick_presence.sql` (host can remove players, AWAY status, host handover)
  `034_host_handoff_ready.sql` (an inherited lobby host is automatically ready)
  and `004_realtime_room_signal.sql` (instant-update signal).
  Any database change must be added here too, so the tests keep matching production.
- `backend/index.ts` is the deployed `pin-and-spin` Edge Function source. It uses
  random guest-session tokens; no account or service key is required in the client.
- The tables intentionally have RLS enabled and no public policies or grants.
  Only the server can read them. Snapshots redact the secret and unrevealed opponents' guesses.
- `npm test` runs the automated tests offline (no Game DB access needed). It loads
  `backend/schema.sql` into an in-memory Postgres (PGlite) and tests the real server
  functions: scoring with repeated colors (all 1,296 guesses against several secrets),
  all four modes, hidden-guess secrecy, timers, limits, shared wins, leaving, reconnecting
  and rematches. `tests/unit/selectors.test.mjs` covers the phone's view rules.
  Keep `schema.sql` in sync with any database change so these tests stay meaningful.
- `tests/database.sql` checks scoring, authorization, turn order, ties, timeouts,
  limits and rematches inside a transaction that rolls all test data back.
- `test:live` is an optional automated ten-player concurrency test. It creates a
  disposable room and leaves all test seats afterward. It needs network access.

**Instant updates:** database triggers (migration 004) broadcast a content-free
"changed" signal on the public Supabase Realtime topic `pin-and-spin:<ROOM CODE>` whenever
a room really changes; phones then fetch the redacted state immediately. Heartbeat-only
updates do not signal. Phones also refresh exactly when a timer expires. If Realtime is
unavailable, the client falls back to polling every 1.8 seconds (6 seconds while live). Server time
determines deadlines; a room request advances an expired round before accepting
another guess. Closing a phone does not forfeit its seat: reopen the page to resume,
or use Leave Room before exiting. Rooms expire after 24 hours.

## Optional

To point the game header's PlayVolt link to a deployed hub (instead of the GitHub repository), add the Cloudflare build environment variable `VITE_PLAYVOLT_HUB_URL` with the verified hub URL.

Board customization shows a Selected badge on the current style and color. The same stronger board patterns and colored frames appear in the picker, live preview, and game boards.

Friends: add players by their shared PlayVolt username (profile nickname). The Friends screen shows your own username and accepts a friend’s username without a friend code. Existing shared friend links still work through a separate invitation button. Uses the existing `friend_request_by_nickname` RPC; no database changes.

Rush uses five minutes and five guesses. Row 1 reveals at minute 1, through row 5 at minute 5. Players see their own feedback immediately and can submit ahead. Other players and the TV see rows at their scheduled reveal. The first perfect guess wins immediately and reveals the final boards. If nobody solves the code, the timer ends the match with no winner.


## Code Rally (preview)
Migration 022 adds Code Rally using server-only `pin_and_spin_rally_codes`, `pin_and_spin_rally_runs`, and `pin_and_spin_rally_guesses`. The existing room, shared account, cosmetics, invites, TV pairing and results systems are reused. No Edge Function changes are required.

Everyone starts together and shares four stage codes (4, 4, 5, 6 balls). Each player advances independently with six fresh guesses and three minutes per stage. Stage 1 has distinct colors; stage 2 must contain a repeat; stages 3–4 allow repeats. These generation rules are intentionally absent from player-facing text. Six colors are available regardless of player count.

Feedback is immediate and private. Opponents and TV see only progress until the race ends. A timeout or six incorrect guesses ends that player's run. First to finish all four wins immediately. If all runs end first, active players rank by completed codes, fewer total guesses, then elapsed time to their last solve; exact ties share a win. Zero solved codes means no winner. Submitted stage and puzzle IDs prevent duplicate/stale requests crossing stages or rematches.

Preview testing: Create Room → Code Rally, join on a second device using the same preview URL, ready both players, and start. TV pairing is available from the room's TV button. Migration 022 is additive to the existing modes; do not re-run the base schema.

### Solo Classic and Code Rally
Play Solo includes Classic (4 balls, 6 colors, no timer, 8 guesses) and Code Rally
(4/4/5/6 balls, 8 guesses and 3 minutes per stage). Rally is last in both mode lists.
Solo Rally preserves the hidden stage repetition rules and ends on timeout or eight
incorrect guesses. Games resume through the existing shared account. Migration 023
extends the private solo game records; the Edge Function accepts six-ball solo guesses.
Multiplayer remains Classic 4 guesses and Code Rally 6 guesses.

### Speed Points
Timed Reveal with points (migrations 036 and 038, `src/speed/`). Everyone plays the same 4-ball
code (8 colors with 4+ players): one sealed guess at a time on a 3-minute clock, up to 4 guesses.
All guesses and clues reveal together when everyone has submitted or the clock runs out (a missed
clock uses that guess, as in Timed Reveal). Whoever cracks the code in a reveal scores by who sent
the winning guess first: 1st 10, 2nd 7, 3rd 5, 4th 3, anyone else 1 (`SPEED` in
`src/game/constants.js`). The code then ends (also after the 4th reveal, with no points); its
answer shows for 8 seconds and a new code starts. The first player to reach 60 points (checked
when a code ends) wins; if several pass 60 on the same code, most points wins, then the lower total
time to send winning guesses; an exact tie shares the win. After code 30 the leader wins (safety
stop). The server orders solvers by send time under the room lock. Rooms keep `round` = code
number; the snapshot's `round` is the guess step (so the Timed Reveal boards work) and `codeNo` the
code number. Tables: `pin_and_spin_speed_rounds`, `_guesses`, `_solves`. The TV shows a points
strip over the Timed Reveal board, then the answer and standings between codes. The admin view (🔑)
shows the code being played faintly on an admin's board (migration 037).

### Rally Relay
Create a Rally Relay room with 2–10 players and choose **Show on TV** to pair a display.
The host can assign players to Team Blue or Team Gold, or leave them on Auto.
Each team needs at least one player. Both teams race on the same code at the same time.
Each puzzle has six guesses per team and a shared three-minute timer. The four puzzles
are 4 balls (no doubles), 4 balls (at least one double), 5 balls (no doubles) and
5 balls (at least one double); Code Rally keeps 4, 4, 5 and 6 balls (migration 033). Teammates take turns submitting, with turn order
carrying across puzzles. In a one-person team, the same player submits every guess.

The first team to solve a puzzle earns one point. If both teams run out of guesses
or the timer expires, no point is awarded. The TV shows both teams' submitted guesses
and Pin/Spin feedback as they play. Phones show their own team's guesses and the other
team's guess count. When a puzzle ends, both boards and the answer are revealed. The next puzzle starts for both teams
after 10 seconds, and past results stay available on phones until the rematch.

The team with the most points after four puzzles wins. Equal positive scores tie,
and a zero-point match has no winner. Migration 031 adds synchronized rounds for
Relay matches started by the updated client. Migration 032 shows live guesses on the TV.
Migration 033 makes the last puzzle 5 balls instead of 6 (players found 6 too many); the
stage list on screen comes from `STAGES` in `src/game/constants.js`.
### Duel
From the home screen, open Duel and search for an existing PlayVolt friend by username.
They can accept later in their Duel inbox. Both players independently get eight guesses
at one shared four-ball code. Both boards become visible when both players finish.
A solver beats a player who runs out of guesses. Among solvers, fewest guesses wins;
equal solves tie. If nobody cracks the code, there is no winner.

Migration 024 adds private Duel records. The Pin & Spin Edge Function routes signed-in
Duel actions through the existing PlayVolt account verification.

### Duel and Rally trophies
Duel and Rally Relay each count signed-in wins toward first-win and five-win trophies.
Code Rally counts signed-in multiplayer wins and four-stage solo clears toward the same milestones.
Each first trophy unlocks a board and feedback pin. Each five-result trophy unlocks
an avatar and piece shape. Past qualifying results count. Browse the rewards in
Achievements or see the locked styles in Customize.
