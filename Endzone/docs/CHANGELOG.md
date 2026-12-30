# Changelog

## 0.1.0 — P02 initial scaffold
- React/Vite/TypeScript shell, bilingual career selection preview and shared career-limit rules with unit test definitions.
- No live authentication, persistence, server enforcement or deployment yet. Tests not executed.

## 0.1.1 — P02 match-room foundation
- Verified existing career schema and RLS through read-only catalog queries.
- Added server-only play-selection reducer, deadline fallback, private views and regression tests; runtime transport and actual football simulation pending.
- Added Endzone CI and continuation handoff; build/test status pending.

## 0.1.2 — P02 isolated server adapter
- Durable Object room adapter with temporary guest token verification, serialization, alarm fallback, reconnect snapshots and expiry. Public endpoint disabled pending abuse controls and end-to-end tests.
- Prior CI and Pages deployment verified; this milestone's tests pending.

## 0.1.3 — P04 football settlement
- Added pure field/possession/down/scoring/quarter rules and edge-case tests. Tied regulation is explicitly unresolved until overtime rules are added. Actual positional simulation and live server integration pending.
- Previous runtime adapter CI passed; current checks pending.

## 0.1.4 — P05 positional simulation
- Initial fixed-step 11v11 AI, blocking, routes, handoffs, passing, pursuit and tackles; deterministic replay with ball-derived terminal events. More rules, tuning and transport integration required.
- P04 CI passed; new simulation tests pending.

## 0.1.5 — Server settlement
- Corrected TS7022 type annotations identified by previous CI (28 tests passed, build failed).
- Locked choices now generate and persist one authoritative simulation and settlement; seated replay access and retry/reconnect assertions. Public worker remains disabled; new CI pending.

## 0.1.6 — Overhead practice field
- Bilingual guest-accessible local practice, 22 top-down player glyphs, field markings and replay playback with pause, camera follow and full field. Uses shared simulation and settlement without account rewards.
- Previous integration CI passed; current build and visual QA pending. Online worker still disabled.

## 0.1.7 — Multi-play scrimmage
- Local practice and server carry down/distance, clock, field position and possession forward. Server advances on two seat acknowledgments; offense and defense swap with possession. Stops before unsupported special teams rather than fabricating results.
- Prior CI passed; current checks pending. Online endpoint remains disabled.

## 0.1.8 — Special teams
- Shared kickoff/punt flight and return simulation, field goals, extra/two-point attempts and phase-aware play options. Practice and room adapter continue through these phases; overtime pending. Prior random continuation failure addressed; new CI pending.

## 0.1.9 — Online exhibition client
- Guest room UI, reconnect polling, private server play choices, authoritative replay and next-round readiness. API configuration required; public worker remains disabled. Prior special teams CI passed; current checks pending.

## 0.1.10 — Short invite codes
- Six-digit room codes, serialized guest admission and membership recovery, bounded admission requests and expiry cleanup. Health CORS fixed; browser now uses a persistent guest credential. Worker still disabled; new CI pending.

## 0.1.11 — Gateway protection
- Native edge rate limits, authenticated route and method guards, registry leave checks, gateway tests and CI Worker bundle export. Previous short-code CI and Pages deployment passed; isolated runtime deployment pending.

## 0.1.12 — Isolated Worker deployment
- 47 tests and build passed for gateway protection. Dedicated preview Worker deployed and Pages API endpoint configured. Live two-client smoke added; results and rebuilt Pages deployment pending.

## 0.1.13 — Athlete progression foundation
- Live HTTP multiplayer and preview deployment verified. Added independent mobile/desktop Chromium test and pure position-specific athlete XP/attribute progression with level 100 cap and specialization milestones. Persistence, rewards, dashboard and new tests pending.

## 0.1.14 — Disconnect recovery
- 52 automated tests, HTTP smoke and independent mobile/desktop Chromium integration passed for prior build. Added 30-second server-owned next-play fallback after one coach acknowledges; absent coach uses existing legal play fallback. New CI and runtime deployment pending.

## 0.1.15 — Spectator mode
- Host opt-in read-only spectator access by invitation code; bounded seats, protected selections, replay and non-destructive spectator departure. Fixed missing timeout constant import in prior recovery test. New CI/deploy pending.

## 0.1.16 — Spectator player camera
- Follow an on-field formation slot with target highlight and safe ball fallback; live spectator permission and replay checks added. Persistent athlete-linked tracking and new CI pending.

## 0.1.17 — Registered exhibition foundation
- Shared Auth server verification, optional registered entry, stable account membership and private server-derived credentials. Prior 58 tests/build passed; live spectator 404 remains under investigation, regression added. Registered mode remains disabled pending configured preview runtime and verification.

## 0.1.18 — Gateway forwarding repair
- Bounded JSON forwarding across gateway/registry/room; registered seat identity guard and wrong-account polling pause. Prior 60 tests passed, two failed; new checks and live verification pending.

## 0.1.19 — Registered preview activation
- 63 unit tests/build and live guest/spectator HTTP verification passed. Fixed ambiguous browser test selector, added spectator browser coverage and invalid account token check. Checked Worker deployed with preview-only account authentication bindings; positive signed-in match test pending.

## 0.1.20 — Unranked quick matchmaking
- Find opponent flow with serialized matching, time-limited queue, existing membership recovery, manual room invitation fallback and cancel by leaving. Camera selector corrected. Previous 63 tests and HTTP guest/spectator/invalid-auth checks passed; updated CI and deployment pending.

## 0.1.21 — WebSocket notification foundation
- 66 tests/build and three-context browser integration passed for previous build; checked matchmaking Worker deployed. Added hibernating read-only change notifications, short-lived single-use tickets and HTTP reconciliation fallback. New socket CI and live deployment pending.

## 0.1.22 — Matchmaking verified; WebSocket preview deployment
- 67 automated tests/build and live matchmaking/guest/spectator HTTP passed. Checked socket Worker deployed. Added bounded multi-play stress, actual notification/reconnect browser assertions, and preview startup diagnostics. New live verification pending.

## 0.1.23 — Coach and franchise progression foundation
- P07 live eight-play stress, matchmaking, and actual socket notification/reconnect passed on three browser contexts; 67 tests/build passed. P08 adds independent provisional progression rules, eight coach attributes, 36 skill definitions, specialization gates, exact salary/roster milestones and read-only roadmap. Persistence, skill effects, roster and new tests pending.

## 0.1.24 — Coach persistence staging migration
- 73 prior tests passed; specialization TypeScript build error corrected. Prepared transactional coach allocation migration with idempotent request ledger, permissions and isolated PostgreSQL CI. Shared database unchanged; deployment and persistent dashboard pending.

## 0.1.25 — Coach allocation dashboard and starting roster preview
- Previous 73 tests/build and isolated SQL checks passed. Added RPC-backed progression controls with safe unavailable state and same-intent retry; 32-player AI roster/depth chart planning and validation. Roster preview unsaved; database activation and new CI pending.

## 0.1.26 — Persistent AI roster staging
- Prior 76 unit tests passed; numeric reduce build error corrected. Added transactional roster seeding, owner RLS, version-checked depth changes and saved roster UI with explicit preview fallback. New isolated migration checks pending; not applied to shared DB.

## 0.1.27 — Franchise identity customization
- Roster migration checks and build passed. Added original crest presets, home/away uniform previews and stadium identity with revision-checked staged persistence. New tests pending; actual database activation and facility mechanics deferred.

## 0.1.28 — Franchise records and finances foundation
- Branding SQL tests passed. Added independent franchise XP/records/reputation, private replay-safe career result settlement, cap synchronization, opening financial ledger and owner-only dashboard. No live reward source or revenue/payroll settlement yet; database activation and new checks pending.

## 0.1.29 — Athlete attribute allocation staging
- 82 tests/build, isolated franchise SQL and live multiplayer checks passed. Added owner-scoped athlete progression snapshot, revision-checked attribute allocation and development UI; isolated SQL tests and activation checklist. Live database untouched, new verification pending.

## 0.1.30 — Athlete profile customization
- Previous athlete SQL tests/build passed. Added position-specific height/weight, jersey, body, hair/skin presets and playing styles with avatar preview and atomic staged creation. New tests pending; activation and simulation effects remain pending.

## 0.1.31 — Athlete skills and specialization paths
- 85 tests/build, isolated SQL and multiplayer checks passed. Added 36 three-stage paths, 18 conditional skill definitions and revision-checked staged allocation UI/RPC. New checks pending; actual match effects and database activation remain pending.

## 0.1.32 — Athlete talent and film study
- 88 prior unit tests/build, isolated SQL and live multiplayer checks passed. Added staged trait selection, equal user potential, AI rarity sampler and bounded non-contact film study with replay protection. New tests and DB activation pending; physical training and trait effects remain deferred.

## 0.1.33 — Career health and aging rules foundation
- Prior film-study migration/build/smoke passed. Added shared fatigue, injury risk, severity, clearance, recovery, legal replacement and aging rules with deterministic tests. Provisional balance; not yet enabled in matches or physical training. New tests pending.

## 0.1.34 — Career roster scrimmage adapter
- 97 prior tests/build, SQL and multiplayer checks passed. Fixed roster/formation mismatch without changing payroll or size; added stable identity lineup, eligible replacements, carried fatigue, deterministic contacts and exposure in isolated career adapter. New checks pending; live career and persistent injury tracking not activated.

## 0.1.35 — Persistent health staging
- Previous roster checks passed build/unit/SQL/HTTP smoke. Added revision-checked private injury/health event persistence for AI and user-owned athletes with owner read-only dashboards. New CI and live activation pending; match/medical authority not wired yet.

## 0.1.36 — Career session reducer and special teams
- Previous health SQL/build/unit/smoke passed. Added K/P-aware career special teams with health exposure and server-only deterministic sequential session reducer, retry receipt and serialized restore tests. New CI pending; durable career endpoints and match settlement persistence not activated.

## 0.1.37 — Special teams regression correction and session store
- Prior CI failed eight tests, SQL passed. Fixed missing options declaration and forwarding. Added transaction-based career session repository and atomic/retry/rollback tests. New CI pending, live durable binding and rewards/recovery still gated.

## 0.1.38 — Career match reward foundation
- 109 tests/build, isolated SQL and multiplayer checks passed. Added actual per-round participation tracking and completed-match reward planner, private atomic two-franchise settlement with duplicate/conflict protection. New CI pending. Athlete payout, verified health/recovery and runtime activation still pending.

## 0.1.39 — Recruitment marketplace and applications
- 111 prior unit tests/build, isolated SQL and multiplayer tests passed. Added staged opt-in free agent directory, asking salaries, team applications and scoped inbox/reject/withdraw with bounded requests. New checks pending; signing and live activation not yet enabled.

## 0.1.40 — Contract negotiation staging
- Prior recruitment checks passed SQL/unit/build/HTTP. Added private versioned offers/counters, bilateral agreement on terms, duration, bonus, role and indicative cap/cash validation. New CI pending; final signing, reservation and payroll not activated.

## 0.1.41 — Binding contracts staging
- 111 prior unit tests/build, isolated SQL and multiplayer tests passed. Added atomic agreed-contract signing, one-team roster binding, same-position replacement, cap and full cash commitment checks, owner contract/mixed roster snapshots. New CI pending; payroll, release/expiry and registered match runtime not active.

## 0.1.42 — Virtual athlete wallet and payroll staging
- 111 previous unit tests/build, isolated SQL and multiplayer passed. Added atomic signing bonus, per-athlete wallet, private sequential salary payment ledger, reserve decrement, owner transaction history and coach debit reporting. New tests pending. Season schedule, actual salary activation, expiry/release, spending and revenue remain open.

## 0.1.43 — Payroll migration fix and contract season receipt gate
- 111 tests/build/live multiplayer passed; previous payroll SQL failed generated constraint name. Corrected original staging name and added private sequential season payment receipt with closing match evidence, replay/rollback protection and fully paid status. New CI pending; calendar authority and contract release/renewal remain pending.

## 0.1.44 — Contract expiry and historical recruitment
- Corrected payroll and season SQL passed. Added private fully paid contract closure, historical contracts, active-only uniqueness, AI restoration, cash/cap protection and fresh recruitment. New CI pending; trusted calendar, mid-contract extensions and early release pending.

## 0.1.45 — Early release and severance staging
- Prior expiry SQL fixture failed syntax; corrected dollar delimiters. Added private early release with full guaranteed severance, separate ledger receipt, AI restoration and history UI. New CI pending; no public release, extensions or live activation yet.

## 0.1.46 — Bilateral contract extensions
- 111 prior tests/build, isolated SQL (expiry/release included), multiplayer passed. Added same-salary guaranteed term extensions with bilateral consent, reserve checks, history and UI. New tests pending; salary amendments, trades and live activation remain open.

## 0.1.47 — Trade proposal and consent staging
- 111 prior tests/build, isolated SQL and multiplayer passed. Added one-athlete transfer requests, three-party consent, indicative cap/finance checks and scoped trade inbox. New CI pending; actual transfers, cash movement and live activation not enabled.

## 0.1.48 — Atomic trade execution staging
- 111 previous tests/build, isolated SQL and live multiplayer passed. Added private consent-checked transfer transaction with two-team fee ledger, roster restoration, guarantees and historical payer/tenure records. New CI pending; trusted match authority and database activation required.

## 0.1.49 — Registered roster snapshot and match locks
- 111 previous tests/build, isolated trade execution SQL and live multiplayer passed. Added immutable mixed roster capture, exclusive franchise match locks, mutation guards and private real-athlete simulation adapter. New CI pending. Registered runtime and reward/health settlement remain pending.

## 0.1.50 — Registered match settlement staging
- 114 previous tests/build and live multiplayer passed; corrected match-close SQL syntax. Added private atomic athlete/franchise progression and all-roster health/recovery settlement, participation validation, exact receipt/replay and unlock gate. New tests pending; trusted durable registered match runtime not active.

## 0.1.51 — Registered match controller staging
- 114 previous tests/build, all isolated SQL and multiplayer passed. Added coach-authenticated choice/reconnect controller with durable transaction journal and idempotent settlement writer boundary. New tests pending; actual runtime binding and registered UI remain pending.

## 0.1.52 — Registered match runtime binding
- Corrected controller test imports after previous CI failure; isolated DB and 114 existing tests passed. Added separate Durable Object storage/config and gated authenticated career state/choice routes. New tests pending; remote binding migration, trusted match creation/settlement and UI not active.

## 0.1.53 — Coach match challenges
- Previous isolated SQL, unit/build and live HTTP passed; browser pending at inspection. Added scoped invitations, mutual acceptance, expiration, private accepted-match roster preparation and bilingual inbox. New CI pending; trusted runtime bridge, quick-match queue and actual gameplay not active.

## 0.1.54 — Accepted match runtime bridge
- 122 previous tests/build/live multiplayer passed; corrected invitation SQL fixture. Added fixed service-only prepare/ack/settle bridge, authenticated start and settlement reconciliation. New CI pending; actual deployment/binding/secret and live DB activation not performed.

## 0.1.55 — Career gameplay interface
- 126 prior tests/build, isolated SQL and guest multiplayer passed. Added registered match scoreboard, field/replay, play choices, reconnect polling, result/settlement status and acknowledgment guard. New tests pending; live career flag remains off.

## 0.1.56 — Career notifications and inbox (Step 29)
- Staged private transaction-bound career inbox for coaches and athletes: applications, offers, contracts, salary and release payments, match invitations and results, athlete match reports, renewals, trades, AI payroll/renewals/free agents, retirements, team gear offers and answers, sponsor signings/bonuses/expiries, lifestyle deals and season schedules. Dedup per event, owner-only paging, unread filter, mark one/all read. Bilingual inbox panel with unread count, 45-second visible polling and activation fallback. Fixed inbox splitting into columns above 360px wide. Shared DB not activated.

## 0.1.57 — League schedule and standings (Step 30)
- Staged read-only owner-scoped league overview: season list, schedule by round with official scores, no-contest/postponed/live states, standings from official results only, opaque team IDs. Bilingual one-column League panel for coaches and contracted athletes with Standings/Schedule tabs, next-game line, season selector and activation fallback. Shared DB not activated.

## 0.1.58 — League scheduler (Step 31)
- Staged coach-created private leagues: create with name, size and format, join by invite code, lobby with copy code and member list, organiser Start/Cancel, member Leave before kickoff. Server-generated round robin fitted into the open world year. League panel shows create/join or the lobby until the season starts, then standings and schedule. Owner request logged: arcade-style theme matching the logo, for the later visual pass.

## 0.1.59 — Playable league games (Step 32)
- Fixed a gap where league seasons could be scheduled but no league game could be started. Coaches now tap I'm ready on their next open league game; when both are ready within 15 minutes it becomes a normal accepted career match under the fixture's own ID, then Play/Resume opens the existing match screen. Earlier-game and round-open gates, lapsed-window reopen, opponent-ready hint and 10-second waiting refresh.

## 0.1.60 — League game deadlines (Step 33)
- Each league game now has a deadline (provisional: 24 hours after its round opens, or earlier when either team's next game opens). After it, a coach who shows up can play straight away and the opponent's team plays with the AI calling plays. Panel shows the deadline while waiting and a "Play now (opponent coached by AI)" button after it.

## 0.1.61 — League playoffs (Step 34)
- After every regular-season game has an official result, the top 2, 4 or 8 teams enter a seeded single-elimination bracket (1v8, 4v5, 3v6, 2v7; better seed at home). Playoff games are normal league games with the same Ready/deadline flow. Schedule shows Quarterfinals/Semifinals/Final, standings stay regular-season only, and the panel shows the champion. Scheduler now reserves league-year time for playoff rounds.

## 0.1.62 — Medical no-contest replays (Step 35)
- A league game that ends in a medical no-contest is replayed as a makeup game after both teams' other games (same home side, same playoff round), up to twice. After that, or when the world year has no time left, the game is voided and counts for nobody. Playoff series are decided by the replay; only a voided playoff game goes to the better seed. Seasons with replayed or voided no-contests can roll over. Schedule shows "Replay" tags and whether a no-contest was replayed or voided.

## 0.1.63 — League inbox notices (Step 36)
- Coaches now get inbox notices when a league game is replayed or voided, when they clinch a playoff berth (with seed and first opponent) or miss the cut, when they are eliminated (round and by whom), and when the league crowns a champion. English and French.

## 0.1.64 — Arcade theme (P18 owner request)
- New look taken from the logo: deep navy with stadium-light glow, electric cyan accents, metallic silver titles in a bundled arcade display font (Russo One, OFL) and crimson accents. Restyled buttons, primary actions, tabs, mode cards, dashboard panels, form fields, standings headers and the match scoreboard. Disabled buttons are now clearly inactive (greyed, dashed, no glow, not-allowed cursor). The football field and players are unchanged.

## 0.1.65 — Background league runner (Step 37)
- League games that neither coach started are kicked off automatically after the deadline, with both teams coached by the AI (either coach can still jump in and take over). Playoff brackets now seed, move to the next round and crown the champion on their own, without anyone opening the League panel. Runs every 5 minutes once the career runtime is switched on.

## 0.1.66 — Athlete league notices (Step 38)
- Athletes signed to a league team now get their team's league notices too (replay scheduled, game voided, playoff berth, missed playoffs, eliminated, champion), labelled with the athlete and team name, in English and French.

## 0.1.67 — Staff fix and franchise facilities (Step 39)
- Coaches can upgrade four facilities (medical centre, gym, training grounds, scouting department) from level 1 to 20, one level at a time, with a confirm step and the cost paid from the franchise budget. Each shows its planned effect (recovery, injury risk, stamina, training XP, scouting precision); effects take hold in a later update.
- Staff contracts were never tested before; fixed a database rule that would have blocked trade and sponsorship entries, and staff and facility payments now show with their own names in the finance history.

## 0.1.68 — Medical centre, gym and staff count in matches (Step 40)
- Career matches now use each team's medical staff, physical trainer, medical centre and gym, frozen when the match starts. A better medical centre means fewer injuries and shorter ones (always at least one match out); a better gym means more stamina. Hired staff did nothing in real matches before because their levels never reached the match; fixed. Training grounds and scouting effects come later.

## 0.1.69 — Training grounds and staff experience (Step 41)
- Athletes under contract earn more XP from film study and workouts when their team has better training grounds (up to 59 instead of 50 at level 20). Medical staff gain experience from every career match their team plays, and physical trainers from every training session of the team's athletes, so staff level up over time.

## 0.1.70 — Stadium, locker room and youth academy (Step 42)
- Three new facilities. The stadium earns ticket money for every home league game ($150k, up to about $560k at level 20). The locker room makes your players more disciplined in matches (up to +4, fewer penalties). The youth academy makes the rookies who replace retiring AI players better (up to +7 rating). Ticket income shows in the finance history.

## 0.1.71 — Scouting department (Step 43)
- A better scouting department makes AI free agents ask your team for less (up to 9% off at level 20). Only your own scouting counts for your offers. All seven facilities now have an effect.

## 0.3.5 — Fewer gift interceptions (Step 78)
- Quarterbacks check the throwing lane to where the ball will be caught, not just where the receiver is, and defenders who get to the ball with the receiver mostly knock it away instead of picking it off. Interceptions now happen about as often as in the NFL.

## 0.3.4 — Deep zones stay deep (Step 77)
- Deep zone defenders now drop with receivers running long routes in their area, so play-action deep shots no longer run free behind them; quarterbacks check down when a defender sits over the top.

## 0.3.3 — Huddles face in (Step 76)
- Players in a huddle now face the middle of their circle instead of all looking the same way.
- Huddles are a little wider, so players stand shoulder to shoulder instead of on top of each other.

## 0.3.2 — Smart autoplay (Step 75)
- Practice: the coach AI calls the plays for both sides and the game plays itself; pick a play at any time to make the call yourself. Turn autoplay off to call every play under the real play clock.
- Career matches (after the next server update): when no coach is following the game, the AI calls each play after a few seconds instead of waiting the full play clock; a coach who opens the game gets the full window to call his own.

## 0.3.1 — Delay of game (Step 74)
- In Practice, letting the play clock hit zero now draws a 5-yard delay-of-game penalty and the down is replayed, instead of the ball being snapped automatically.
- False starts and offside no longer run time off the clock or ask whether to decline them.

## 0.3.0 — A real blitz (Step 73)
- When the defense sends six against a pass, every receiver now has a defender on him with one safety deep, instead of two receivers running free. Quarterbacks read the blitz and get the ball out quickly to the hot receiver.

## 0.2.9 — Surer hands (Step 72)
- Receivers catch more of the open, catchable balls thrown to them, and the outside receivers on the quick short pass run 7-yard routes instead of 9.

## 0.2.8 — A real read-option (Step 71)
- The defensive end on the keep side is left unblocked and either crashes on the running back or stays home. The quarterback reads him: he hands off when the end stays home and keeps it around the edge when the end crashes.

## 0.2.7 — Tackles that connect (Step 70)
- A diving tackler now slides all the way into the ball carrier instead of stopping yards short when the play is whistled dead.
- A runner with only defenders chasing him runs straight for the end zone instead of drifting diagonally.

## 0.2.6 — Tackled at the catch (Step 69)
- A defender who breaks on a pass now wraps up the receiver as he secures the ball instead of diving at him, so quick throws against zone gain a few yards after the catch rather than turning into long runs.

## 0.2.5 — Sure tackles in the open field (Step 68)
- Safeties meeting a receiver head-on square up and wrap him instead of diving from three yards away, so short passes no longer turn into long runs as often. Diving shoestring tackles are kept for defenders chasing from behind.

## 0.2.4 — Smarter deep reads (Step 67)
- Quarterbacks respect how fast deep zone defenders close on a long ball and stop forcing deep shots, so play-action into zone coverage is intercepted half as often.

## 0.2.3 — A real end-around (Step 66)
- The end-around receiver is now already looping behind the quarterback when the ball is snapped, takes the handoff on the run and races flat to the far side — far fewer end-arounds get stuffed behind the line.

## 0.2.2 — Diving tackles from behind (Step 65)
- Defenders chasing a breakaway can lunge a little farther for the ankles, so end-arounds and reverses break long runs less often.

## 0.2.1 — Real jet sweeps (Step 64)
- The jet sweep now starts with full-speed jet motion: the receiver is already sprinting across when the ball is snapped and takes the handoff on the run.
- He runs flat to the edge before turning upfield, so blitzes no longer swallow the play in the backfield.

## 0.2.0 — Run blocking with a plan (Step 63)
- On designed runs the offensive line now blocks as a unit: linemen take the man across from them, and an uncovered lineman helps with a double team before climbing to a linebacker.
- Inside runs gain about four yards like real football, and counters and read-options lose yards far less often.

## 0.1.99 — Runners fight for yards (Step 62)
- Defenders chasing a breakaway can now lunge for a shoestring tackle instead of trailing all the way to the end zone.
- Ball carriers squeeze through gaps between blocks instead of stopping dead in a pile at the line — inside runs gain real yards now.

## 0.1.98 — Passes that get there (Step 61)
- A defender's failed swipe no longer kills a pass in mid-air — the ball carries on to the receiver.
- Receivers adjust to the ball properly, and receivers and defenders fight for the same spot at the catch.
- Quarterbacks account for defenders closing on long throws, so they check the ball down more against deep coverage.

## 0.1.97 — Low snap (Step 60c)
- The snap now travels low and flat from the center to the quarterback instead of looking like a high lob.

## 0.1.96 — Fixes from playtesting (Step 60b)
- Field goals and punts can be called on any down (look under Special teams); fakes stay a fourth-down call.
- After an interception everyone walks to their own team's side — no more uniforms switching.
- The ball now starts with the center and is snapped to the quarterback.
- Quarterbacks face downfield as they drop back instead of spinning around.

## 0.1.95 — Sacks are back (Step 60)
- Quarterbacks who miss their quick read under pressure now hold on looking for a real opening — and sometimes get sacked, most often against the blitz.

## 0.1.94 — Huddles after turnovers (Step 59h)
- After a turnover, a turnover on downs, a punt or kick return, a missed field goal or a touchback, both teams now huddle before lining up — just like after any other down.

## 0.1.93 — Lines that follow the ball (Step 59g)
- The line of scrimmage and the first-down line now move to the new spot as soon as the play ends.
- A running back who motions out wide now runs his route down that side instead of cutting back across the field, and motion is drawn smoothly.

## 0.1.92 — Motion with a purpose (Step 59f)
- Motion now fits the play: on runs a receiver or tight end zips in tight as an extra blocker; on passes he crosses in front of the quarterback, loops behind the back, or the back motions out wide.
- Defenses react by coverage: man defenders may follow, zone safeties rotate, run and blitz defenses hold their spots.
- When the motion gives the coverage away, the quarterback gets the ball out sooner.

## 0.1.91 — Pre-snap motion (Step 59e)
- Before the snap a receiver, tight end or running back may go in motion across the formation — in front of the quarterback or looping behind the back — and gets a running start at the snap.
- In man coverage his defender may follow him across (giving the coverage away); zone defenders just shift over a little.

## 0.1.90 — Cadence and hard counts (Step 59d)
- After a touchdown both teams huddle for the conversion and line up once it is called.
- The offense now sets at the line for the quarterback's cadence before the snap.
- Quarterbacks use a hard count — mostly on short yardage — to try to draw the defense offside; jumpy linemen visibly flinch before the whistle.
- On a touchback the returner takes a knee in the end zone.

## 0.1.89 — Real huddles (Step 59c)
- After each down both teams jog into their huddles — offense behind the ball, defense beyond it — and wait there while you pick a play.
- Once the play is picked, both teams break the huddle and line up, then the ball is snapped.

## 0.1.88 — Set before the call (Step 59b)
- After each play the players walk straight into their spots for the next snap, so the ball is snapped as soon as you pick a play. Only special formations (kicks, wildcat, trick-play motion) still shift after the call.

## 0.1.87 — Every snap is different (Step 59)
- Defenses shade and disguise their alignment a little differently each play, and receivers vary their splits — players adjust before the snap.
- Edge defenders now keep contain, so sweeps have to earn the corner.
- Receivers blocking downfield can be shed more easily, and the deep safety stays over the top of the deepest receiver.

## 0.1.86 — Tougher runners (Step 58)
- Ball carriers fall forward when tackled, fighting for the extra yard.
- Fumbles are much rarer, closer to real football.
- The end-around now races to the far side of the field instead of cutting back into traffic.

## 0.1.85 — Sharper defense and timing (Step 57)
- Defenders take real cut-off angles on the ball carrier instead of chasing from behind.
- Receivers time their run to the ball, and quarterbacks avoid throwing into a defender sitting in the passing lane.
- Defenders need a moment to react to a throw, zone defenders stay in their area, and short routes stay short.
- Blitzes get sacks again when the quarterback misses his quick read.

## 0.1.84 — A real passing game (Step 56)
- Receivers now adjust to the thrown ball, defenders in man coverage stick to their receiver and those in zone coverage break on whoever enters their area.
- Catching the ball costs the receiver a step, so tacklers get a chance: short completions are no longer automatic long touchdowns.
- Quarterbacks read the field: they throw quickly under pressure, wait for a receiver to get open, then take the best option.

## 0.1.83 — Smarter players on the field (Step 55)
- Defenders take pursuit angles toward where the runner is going, not where he was; smarter defenders read it better.
- Runners read the holes and slip past their own blockers instead of stalling behind them.
- Blockers seal defenders away from the runner and drive them back, and a defender the runner passes right by can break free to make the tackle.
- Inside runs now produce realistic gains (mostly short with the occasional breakaway) instead of the same one-yard result every time. More tuning of sweeps, play-action and passing is coming.

## 0.1.82 — Continuous on-field action (Step 54)
- No more freeze-and-teleport between plays. After the whistle, players get up, the offense huddles behind the line and breaks to its formation, the defense sets, and the ball is spotted.
- When a special play is called (punt, field goal, Wildcat, trick plays), the unit visibly shifts into that alignment before the snap.
- Works in practice, online and career matches. Results and timing of the game itself are unchanged. Reduced-motion settings skip straight to the formation.

## 0.1.81 — Selfish play (Step 53)
- Glory-seeking quarterbacks, whose ambition far outweighs their respect, sometimes ignore the open receiver and force the ball deep. It's shown as a "Forced throw" in the play log.
- Doing it repeatedly earns the Selfish trait, which drags down team chemistry until the habit fades.
- Disciplined, respectful quarterbacks never do this, and every existing replay plays out exactly as before.

## 0.1.80 — Team practice (Step 52)
- Coaches can schedule two-hour team or discipline practices up to a week ahead (at most three per week).
- Athletes reply, check in on time, or excuse themselves. You are never punished for not replying. Only saying you'll come and then not showing up costs trust, and you have 12 hours afterwards to send an excuse.
- Showing up lifts morale and trust, good turnout builds team chemistry, and discipline practices calm hotheads. AI players attend according to their professionalism.

## 0.1.79 — Post-match talks (Step 51)
- After a match, coaches can take players aside: praise clean play, address fouls or an ejection, discuss playing time, or pick them up after a defeat.
- How it lands depends on the player's personality, mood and any hothead streak, and on the coach's people skills. It moves morale, can cool a hothead down, and shapes the coach's reputation.
- Ambitious AI players who sit out two matches in a row now complain about playing time in the coach's inbox.

## 0.1.78 — Team chemistry (Step 50)
- Teams now build chemistry by keeping the same core playing together. Natural leaders help, hotheads and troublemakers hurt, and wins give a small lift.
- Chemistry gives the whole team a small execution edge in matches, or a small penalty when it is low.
- Coaches get a chemistry card with advice on how to raise it.

## 0.1.77 — Coach reputation (Step 49)
- Coaches now earn a reputation from how they handle players and how they do: Inspirational, Supportive, Strict, Respected, Balanced or Toxic.
- It matters: AI players ask a toxic coach 10% more and give inspirational, respected and supportive coaches a discount. Athletes see each coach's reputation when picking a team.
- Coaches get a reputation card with advice on what is shaping it.

## 0.1.76 — People management for coaches (Step 48)
- New coach skill tree: Authority, Anger Management, Mediator, Mental Preparation, Mentor and Culture Architect.
- They change real outcomes: warnings land better, calming works faster, benching causes less friction, your team starts matches more composed, hotheads settle down sooner and losses hurt morale less.
- Skill trees now have proper names in English and French, and the new skills explain what each rank does.

## 0.1.75 — Traits earned on the field (Step 47)
- Players now earn traits from how they actually play: Professional after a long run of clean games, Resilient for keeping it clean through losses, Hothead for repeated personal fouls, and Troublemaker for getting ejected.
- Traits can be lost again: a hothead who cools down sheds the label, and one dirty game ends a Professional streak.
- Earned traits show with a ★ on the coach's Personalities panel and on your athlete's morale card.

## 0.1.74 — Player personalities (Step 46)
- Every AI player now has their own personality: some are disciplined and calm, others are hotheads who draw more flags and react badly to a reprimand.
- Coaches get a Personalities panel showing their hotheads, natural leaders and other standout traits.
- Your own athlete starts neutral and is shaped by how they play.

## 0.1.73 — Squad morale for coaches (Step 45)
- Coaches can see their squad's morale: the average, how many players are low, and who to keep an eye on.
- A newly signed or replacement AI player now starts with fresh morale instead of inheriting the previous player's mood.

## 0.1.72 — Morale that lasts between matches (Step 44)
- Every athlete (yours and AI) now has a morale score that carries from match to match: wins and playing time raise it, losses and sitting out lower it, and it slowly settles back toward normal. Players start each match with that morale; high morale keeps them calmer under pressure (fewer penalties), low morale the opposite. Athletes can see their morale on their dashboard.

- 2026-12-24 — Online preview Worker redeployed with Steps 77+78 (zone depth, realistic interceptions); version fb906086, rollback 80b1a466. Live CI smoke passed. Career still disabled.
- 2026-12-24 — Step 79: open receivers stop dropping easy passes (about 9 in 10 reachable open balls caught, was 6 in 10). Missed passes now mostly come from off-target throws — longer throws and throws under pressure miss more. Receivers are wrapped up sooner after the catch and fight for balls thrown just past them.
- 2026-12-24 — Step 80: running plays aren't automatic anymore — defensive linemen sometimes beat their block at the snap and stop the runner behind the line, as in real football.
- 2026-12-24 — Step 81: counter runs work again against the blitz — linebackers now get fooled by the running back's first step the other way, so the counter gains yards instead of being met in the backfield.
- 2026-12-24 — Proper app icons: a small favicon (instead of a 2.2 MB image), home-screen and install icons from the Endzone logo, an app manifest so it can be added to a phone's home screen, and a logo splash screen while the game loads.
- 2026-12-24 — Project docs: a decisions log (docs/DECISIONS.md) and a short task tracker (docs/TASKS.md) listing what waits on the owner, the open realism gaps and the next work.
- 2026-12-24 — Step 82: the end-around against the blitz no longer breaks for long touchdowns so often — the blitzing defense now spins its deep safety toward motion that loops behind the quarterback, as real Cover-1 defenses do.
- 2026-12-24 — Checklist audit: every early-phase item now says what is done and what is still missing; two items verified and ticked; the project status sections brought up to date.
- 2026-12-25 — Step 83: runs against deep coverage can break long again — the deep defenders play the pass first and react to a run a moment late, as real two-deep shells do.
- 2026-12-25 — Step 84: against deep coverage the linebackers now read the read-option instead of dropping straight back, so the QB keep can be stopped behind the line.
- 2026-12-25 — Step 85: run-stopping defenses no longer leave the deep field empty — their deep defenders follow receivers who run deep, so play-action stops turning into easy long touchdowns.
- 2026-12-25 — Online preview Worker redeployed with Steps 79–85 (catching, snap wins, counter reads, safety rotation, deep-coverage run reads, option mesh reads, deep route carry); version a6b43df2, rollback fb906086. Career still disabled.
- 2026-12-25 — Step 86: when the defense blitzes, receivers cut their short routes into quick hitches, so the quarterback's hot throw has somewhere to go.
- 2026-12-25 — Step 87: under pressure with nobody open, the quarterback throws the ball away out of bounds instead of always taking the sack.
- 2026-12-25 — Step 88: linebackers no longer know an inside run is coming at the snap — most read the handoff first, and some run-blitz, so runs against man and zone gain realistic yardage.
- 2026-12-26 — Step 91: tied games go to overtime (NFL regular-season rules: both teams get the ball, then sudden death; it can still end in a tie). The scoreboard shows OT and the final line shows the result.
- 2026-12-26 — Step 92: written rule set (docs/FOOTBALL_RULES.md) with automatic checks that every formation is legal and only eligible players catch passes; the extra point is now kicked from the NFL distance (snapped from the 15).
- 2026-12-26 — Step 93: intentional grounding. A quarterback throwing it away from the pocket now has to throw it near a receiver; otherwise it is a 10-yard penalty and loss of down. Throwaways are now shown as "Thrown away".
- 2026-12-26 — Step 94: code checking (lint) added to the automatic checks; unused code removed. No gameplay change.
- 2026-12-26 — Step 95: the field is now drawn with Phaser and athlete art comes from swappable art packs, ready for drawn sprites later. Looks the same as before; add `?renderer=svg` to the address to get the previous field.
- 2026-12-26 — Step 95b: no more field flicker while scrolling on phones; the field keeps one size while the address bar slides.
- 2026-12-26 — Step 96: touchdown celebration (the scorer hops with arms up for a moment before the try); every animation state on the P03 list checked.
- 2026-12-26 — Step 97: Routes button shows the paths the offense actually ran and the ball's flights during a play (Practice, Online, Career).
- 2026-12-26 — Step 98: the Practice screen fits any phone, tablet or laptop screen, upright or sideways; Run play is always visible and only the play list scrolls.
- 2026-12-26 — Step 99: the Online game screen fits any phone, tablet or laptop screen; the Select button is always visible and only the play list scrolls.
- 2026-12-27 — Step 100: the Career game screen fits any phone, tablet or laptop screen; Routes and Full field stay visible even with Manage players open.
- 2026-12-27 — Step 101: the defense substitutes by situation — base 4-3, nickel on passing downs, dime on 3rd & long — shown beside down and distance; substitutes swap in during the walk to the huddle.
- 2026-12-27 — Step 102: the defensive coach can pick the personnel package (Auto, Base 4-3, Nickel, Dime) in Practice, Online and Career. Online and Career check it on the server and keep it hidden from the offense until the snap; in Career the extra defensive back comes off your roster.
- 2026-12-27 — Step 103: Career players rotate. Tired players come out and recover on the sideline (a better Physical trainer speeds it up), backups at running back, receiver, tight end, linebacker, corner and defensive line get about a quarter of the snaps, and Manage players shows each player's fatigue and snaps. Every position rotates and shares snaps when you have a second or third player there, quarterback and kickers included.
- 2026-12-27 — Step 104: every available player on the match roster now earns team XP (50, plus 50 for a win), plus up to 100 more for playing time. A full game is still worth 200 in a win and now 150 in a loss; a backup who didn't get on the field earns 50–100 instead of nothing.
- 2026-12-27 — Step 105: computer players on your roster now level up from match XP, all the way to 99 — but it takes them about twice as long as real players, and much longer above 80. The Roster shows each one's progress to his next point.
- 2026-12-27 — Step 106: a weekly Scouting report brings each coach new players with their own stats and a rarity; better scouting, skills and facilities bring better and more players.
- 2026-12-27 — Step 107: you can release a real player from your team: you pay the rest of his guaranteed salary, his spot goes back to a computer player, and he's free to sign elsewhere.
- 2026-12-27 — Step 108: eight computer-run teams, from beginner to elite, that you can play any time from "Play a computer team" in Career. Your players earn XP and grow, and so do theirs.
- 2026-12-27 — Step 108b: 8 more computer teams (two at every tier from 1 to 8). Your own team now shows its tier out of 10; computer teams top out at tier 8, so tiers 9 and 10 are for real teams only.
- 2026-12-27 — Step 108c: 8 more computer teams — three at every tier from 1 to 8.
- 2026-12-27 — Step 108d: fixed computer matches not starting.
- 2026-12-27 — Step 109: ZoneBowl season. Start a season in Career against 7 computer teams near your tier: 7 weeks, then the top 4 play the semi-finals and the ZoneBowl final. The other teams' games are really played by the match engine (about 3 minutes each).
- 2026-12-27 — Step 110: win the ZoneBowl and you get the trophy, a ring for you and every player on your roster, $2,000,000 and a big XP boost. Runners-up and semi-finalists get prize money and XP too.
- 2026-12-27 — Step 111: six ZoneBowl leagues from Development (tier 1) to Elite (tier 8 only). Pick one when you start a season; the bigger the league, the bigger the rewards (×0.5 up to ×3). 16 more computer teams (40 in all).
- 2026-12-27 — Step 112: Ask to part ways. A coach can offer a real player a buyout to end his contract early, with a short note. The player accepts, declines or asks for more; the coach takes the counter or withdraws. A request lasts 3 days. If they agree, the player gets the agreed amount and his spot goes back to a computer player.
- 2026-12-27 — Step 113: league champions win a trophy, and the coach, his real players and his computer players each get a ring. New Trophy room in Career lists every ZoneBowl and league title with the final score.
- 2026-12-27 — Step 114: after a Career match the screen shows the result and the XP your coach, franchise and each player earned. The computer teams panel lists your recent games.
- 2026-12-27 — Step 115: the offensive coach picks a formation: Shotgun, Under center, Heavy (2 tight ends) or Spread (4 receivers). Each has its own strengths — heavy for the run, spread for the pass, under center for play-action. Auto picks one by situation, and a defense on Auto answers with the right personnel.
- 2026-12-27 — Step 116: Base 3-4 joins the defense's Personnel menu: three linemen and four linebackers, tougher against passes and sweeps, softer up the middle.
- 2026-12-27 — Step 117: audibles. When the defense stacks the box, your quarterback may change a called run into a short pass at the line — the better he is, the more often he spots it. Turn it off with the Audibles box next to Formation.
- 2026-12-28 — Step 118: the draft. After every ZoneBowl season the 8 teams draft young players — worst team first, the champion last, two rounds. Elite drafts bring the best classes. Draft room on the Roster page; your picks stay yours until you sign them (rookie salary, 60% of market) or release them.
- 2026-12-28 — Step 119: coaching makes players better. Your Development attribute and the Training Specialist, Rookie Developer and Superstar Maker skills make your computer players improve faster — rookies and stars most of all (up to twice as fast). The Roster page shows each player's bonus.

## Step 120 — clock between plays (Practice and Online)
- The game clock keeps running after in-bounds plays; hurry-up and bench timeouts late in a half; a trailing coach throws near the end. Games drop from about 233 plays to 66. Career unchanged.

## Step 121 — clock between plays in Career
- New Career matches average about 66 plays instead of 218. Fatigue per play is 18% higher so tiredness stays the same; XP is unchanged; injuries per match drop by about 70%. No database change.

## Step 122 — any play counts as playing
- Punters and kickers get credit for playing (morale, behavior, traits, talks, chemistry, sponsor objectives) from their first play; the minimum was 5. Coach-vs-coach matches only. Migration `database/playing-minimum-staging.sql`.

## Step 123 — healed players return
- An injured player is available again once his injury has run its course; before, a moderate or serious injury kept him out for good. Coach, computer and ZoneBowl matches. Migration `database/injury-clearance-staging.sql`.

## Step 124 — the game year
- A game year lasts 14 real days for everyone. When it ends every player is a year older, computer teams included; the Career page shows the days left and the inbox names who starts to decline or wants to retire.
- Coach-vs-coach leagues close by themselves: salaries paid, contracts counted down. A team short of cash pays real athletes first and shares the rest equally among its computer players.
- Leagues need at least 8 hours per round before the year ends. Scouted players aged 24 or more can be signed.
- Career matches and the background runner can reach the database again. Migration `database/game-year-staging.sql`.

## Step 125 — Career match screen
- Fixed: plays no longer jump back and replay over and over in Career matches.
- New: Auto coach switch in Career. On, the coach AI calls your plays 8 seconds after each play ends; off, you call them.

## Step 126 — team uniforms
- Fixed: both teams could wear the same jersey colour during a play and change back in the huddle. Home is always blue, away always red, helmets included. Players keep their own gloves, cleats, visor, pads and skin tone between plays.

## Step 127 — tackles that reach
- A ball carrier stays on his feet until the tackler actually gets to him, on normal plays and on kick returns. Before, he could drop with the nearest defender up to 3 yards away. Tackle chances are unchanged.

## Step 128 — your colours, clearer players
- New: your team plays in the colours and uniform style from Team identity: primary at home, away colour on the road, secondary as trim. Computer teams wear their own colour, and switch if it is too close to yours.
- New: Close-up button in Career, Practice and Online.
- Changed: redrawn players with bolder shapes and helmets; position labels no longer cover each other.

## Step 130 — kickers kick, players keep their distance
- New: kickers step back and run up on kickoffs, run up on field goals and extra points, and punters walk into the kick.
- Fixed: players no longer stand on each other in the huddle or walk over each other on the way to the line; a receiver in motion runs around his teammates. Their legs move while they line up.
- Fixed: the last button beside the field was cut off on desktop.

## Step 131 — no flash after quick calls
- Fixed: calling the next play while the players were still walking back could make everybody flash to the huddle and back for a moment.

## Step 132 — real huddles, touchdown celebrations
- Players lean in and face the play caller; after a touchdown everybody celebrates, some more than others.

## Step 133 — match report
- A finished Career match opens a report: victory or defeat, headline, player of the match, stats, leaders and scoring.

## Step 134 — clearer club pages
- Roster by position with starters, games and progress bars; practice explains who comes and when; free colours and emblems, paid names (database migration `endzone_team_identity`).

## Step 135 — who came, player training and badges
- Team practice lists who came and who did not, by name, from the moment it starts; computer players who come earn 40 XP.
- Every computer player has a card with speed, acceleration, strength and skill, character, football totals and a training focus with a recommendation.
- Badges on the career menu and panels, and a "Going on now" list, show running seasons, matches and everything waiting for an answer.

## Step 136 — attitude coaching

- Pick what each computer player works on: professionalism, discipline or composure. It grows with practices he comes to and clean matches, up to +20 each.
- Talk to the men who missed the last practice, supportive or strict. How it lands depends on their character.
- Professional, respected teammates at the same position speed it up.
- Player cards show these three traits, what coaching added and how often he comes to practice.

## Step 137 — holder, no phantom stops, a quarterback who runs
- Field goals and extra points are snapped to a holder kneeling beside the spot; the kicker starts three steps back and runs up. Kick distances and chances are unchanged.
- Returns were whistled dead after 12.5 s and plays from scrimmage after 15 s with the runner alone near the goal line. A live runner now always finishes.
- A defender who dives and misses from more than 1.3 yd away no longer makes the runner stumble (he still breaks stride).
- Quarterbacks leave the pocket under pressure or when nobody is open, if there is a lane: they run, throw on the move or throw it away, and dive for the first down. Mostly by awareness, then experience (age, matches) and Pocket Escape; speed counts a little. Escapes: raw 1%, average 6%, veteran 11%, veteran with Pocket Escape 3 26% of passes.

## Step 138 — match pay, and computer-team wins that count for sponsors
- Every finished match against a computer team, ZoneBowl games included, pays the team: a gate that grows with the stadium ($90,000 at level 1) and $50,000 to $200,000 more for a win, by the opponent's tier. Matches already played are paid once.
- Those wins count for sponsors: for the offers that ask for wins and for the contract's goal.
- The post-match screen shows the money; the sponsor page shows where the wins come from and what each offer still needs.

## Step 139 — a fallen player has to get up
- A defender who dives and misses, or is run over, stays on the ground for about two seconds. He used to be running again a tenth of a second later. Until he is up he cannot run, tackle, block, catch or pick up a ball, and the others step around him.
- The same goes for a receiver after a diving catch (he is down when touched) and for both men when a hit knocks the ball loose.
- Defenders' dives hit a little more often and a missed dive costs the runner more speed, so gains, sacks and fumbles stay about the same.

## Step 140 — better chases, and picks that say what they do
- Players chasing the ball carrier turn and run. Many were drawn running backwards.
- Defenders cut the runner off instead of running at the spot he just left, on kick returns too. How well depends on the player: Pursuit for linebackers, Awareness for safeties, overall skill for the others.
- Every attribute, skill, evolution path, trait and coach pick now says what it does. Those that do nothing yet are marked in yellow.
- A permanent choice, or points on something without effect yet, is read back to you before it is made.

## Step 141 — what each sponsor specializes in
- Every sponsor offer and contract has one line on the kind of gear it makes and which players it suits best.
- The team page says that you can lend a sponsor's gear to your computer players.

## Step 142 — how training works
- The Training box on the Squad page explains when a training choice takes effect.
- Each computer player shows about how many wins away his next point is and what it will improve.
- When computer players gain a rating point, the Squad page lists them until you press Got it.
