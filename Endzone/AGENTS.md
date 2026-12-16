# AGENTS.md — PlayVolt Endzone

Last updated: 2026-12-16 | Revision: 1.3 | Owner: Maxo / PlayVolt
Status: Concept and brand approved; implementation not started. This is the durable project specification and agent handoff, not an assertion that features exist.

## 1. Mandatory agent workflow
- Read this file and any linked design, schema, changelog, issue and test records before doing work. Inspect the current repository and actual branch/commit first; never assume old conversation state matches code.
- Treat the owner-approved product direction below as the baseline. Do not silently remove or alter approved behavior. Numerical balancing proposals are configurable and may be tuned with evidence; log meaningful changes and owner decisions.
- When Maxo says “next,” identify the earliest unblocked incomplete task, implement a coherent slice, test it, update this checklist and handoff, and report the actual branch, commit, test results and preview URL if available.
- Make surgical changes, preserve unrelated working features, and keep a clear diff. Use separate preview/staging resources from production; share a working preview before merging/deploying main unless owner explicitly requests production. Never invent a preview URL, commit, deployment or test result.
- **Permanent preview URL (mandatory):** Establish one stable, dedicated Endzone preview/staging URL during P02 (use a persistent preview branch alias or dedicated staging deployment). Record its exact verified URL in this file under the handoff. Redeploy every test build to that same URL; always give Maxo that URL for testing, never rotating per-commit or per-deployment links. Keep preview resources separate from production. Verify the stable URL serves the intended build and report its commit; do not publish to production without the owner's approval unless explicitly instructed. If the stable URL is unavailable, repair it or report the blocker; never silently replace it. Any permanent URL change requires Maxo's approval. Preview URL: https://playvolt-endzone-preview.pages.dev.
- No completion claim without evidence. Use [ ] pending, [x] completed only after verification; record in-progress/blocked items in the handoff. Report failures and steps to reproduce. Never lose a blocker or previously reported bug when moving to a new feature.
- Keep this file current in every meaningful change. Record decision, task ID, changed paths, test commands/results, remaining risks, commit/branch and next steps. Keep detailed specs in docs/ when this file becomes unwieldy, but retain index and tracking here. No secrets in code, commits, logs or documentation.
- Mobile-first: core actions must fit viewport without unnecessary scrolling; support safe areas, touch, keyboard, responsive landscape/portrait layouts and accessible text. EN/FR strings externalized from day one. No destructive production operation or account/data reset without explicit authorization.

## 2. Product identity and non-negotiable gameplay
- Name: **PlayVolt Endzone**. Tagline proposal: Build Your Legacy. Approved logo: helmeted athlete, football, shield, tactical X/O routes, electric cyan lightning, metallic silver, deep navy and red. Preserve original transparent artwork; create derived app icon, favicon and splash assets without changing identity. Master branding assets uploaded by owner and verified on main: assets/branding/logo.webp (WebP) and assets/branding/icon.png (PNG). Derive responsive variants, PWA icons (192/512), favicon and splash from these masters during application setup.
- American football, 11 vs 11, not soccer or Canadian 12-player football. Original fictional players/teams and artwork; no unlicensed league branding.
- TRUE 90-degree overhead camera. Top of helmets, shoulders, arms and hands visible; no isometric or front-facing on-field characters. Modular helmet, shoulder, hand, uniform, glove and body-size layers. Readable silhouettes by position, ball visibility, home/away contrast, numbers/labels, zoom, action follow, whole-field and replay views.
- Coaches select formations, plays, adjustments, personnel, substitutions, clock decisions and special teams. Athletes execute independently via simulation; NO direct movement, throw, catch, tackle or joystick control by users in either career mode.
- Real positional simulation and AI decisions drive results, not canned animation of a randomly predetermined score. Controlled seeded randomness is appropriate for outcomes under uncertainty. Animations must correspond to actual events.
- Persistent online world and shared PlayVolt authentication. An account chooses exactly one career type: one coach/franchise OR up to three user-created professional athletes, never both. Athletes may be on different teams. Enforce limits atomically on server, including concurrent requests. Career switching/deletion/cooldown policy remains to be designed; no loopholes to reset economy or farm rewards.
- Athlete owners control careers, progression, equipment and contracts, never manual on-field gameplay. Athletes play even if owner is offline. Coaches do not control attribute spending of user-owned athletes; AI athlete progression can be managed by coach/system.
- All amounts are virtual currency, no cash-out or paid competitive advantage. No pay-to-win. Cosmetic monetization only if later implemented.

## 3. Baseline configuration (approved direction; numerical values subject to playtesting)
- Athlete level cap 100; coach level cap 100; franchise progression cap 100. Distinct XP, progression and reputation for each. Facilities levels 1–20. Athlete/coach specializations at levels 15, 35, 60. Coach example: 5 attribute points + 2 skill points per level gained. Athlete points/XP curves to be balanced; example UI used 5 attribute points, 2 skill points.
- Starting franchise balance $100M; initial salary cap $25M; starting roster 32 AI/mixed athletes; max 53. Starting planning allocation example: $50M salary reserve (not permitted annual payroll), $20M recruitment reserve, $10M training, $10M staff, $10M emergency. Coach can allocate subject to actual cap and obligations.
- Suggested cap ladder (coach level: annual cap in $M / max roster): 1:25/32; 10:40/36; 20:60/40; 30:85/44; 40:110/48; 50:140/53; 60:175/53; 70:210/53; 80:250/53; 90:300/53; 100:350/53. Interpolate caps between milestones if appropriate; roster unlocks at milestones. Salary Architect: up to 10 ranks, +2% per rank, capped at +20% before league limits. Effective cap = min(adjusted franchise cap, league cap when applicable). Available cash, committed payroll, guaranteed obligations and league cap are different values. Server validates all of them. Do not treat higher coach levels as permission to dominate low divisions.
- Match target 10–20 real minutes, configurable clock/quarter settings. Ranked games use standardized rules. Proposed divisions ascending: Development, Bronze, Silver, Gold, Platinum, Diamond, Elite, Legend. Higher divisions increase prestige, revenue and competition. Promotion/relegation, seasons and matching policies to be tested.
- Suggested rookie AI talent distribution: Common 40%, Uncommon 30%, Rare 18%, Epic 8%, Legendary 3.5%, Generational 0.5%. Potential affects growth/traits rather than guaranteed victory. User-created athletes start at level 1 with equal initial attribute budgets; fair physical tradeoffs, no paid rarity advantage.

## 4. Architecture and online invariants
- **Mandatory database naming (owner confirmed 2026-12-16):** Every Endzone-owned database table must start with `endzone_`, in every environment and schema, including join tables, audit tables and future migrations. A dedicated schema does not replace the prefix. Examples: `endzone_accounts`, `endzone_coaches`, `endzone_franchises`, `endzone_athletes`, `endzone_contracts`, `endzone_matches`, `endzone_injuries`. Validate new table names in migration review and tests. Existing shared PlayVolt authentication tables are external dependencies; do not rename or modify them to satisfy this rule.
- Proposed stack: React + Vite + TypeScript for UI; Phaser for rendering only; shared pure TypeScript rules/simulation package; Cloudflare Workers/static assets and Durable Objects for authoritative match rooms; WebSockets for live events; Supabase Auth/Postgres for shared identity and durable game data; GitHub for versioning/CI. Verify current APIs, actual account/project access and resource limits before implementing. Use existing PlayVolt auth safely; do not alter other games. Confirm environment and database target before any writes.
- Separate UI, rendering, deterministic simulation, rules, backend protocol, persistence and balance configuration. Server alone decides results, clock, play legality, XP, finances, contracts and rewards. Never trust client-submitted scores or positions. One authoritative match state per room; versioned protocol, monotonic event sequence, seeded server-only randomness, validated commands with idempotency keys, snapshot/replay checkpoints. No opponent play leaks before reveal. Support identical state on PC/mobile/TV; client interpolation and animation, not client authority.
- Suggested play loop: simultaneous private play choices -> lock/deadline -> validate personnel/rules -> server simulates fixed ticks with AI -> stream authoritative events/frames -> settle down, score, clock and stats -> persist -> next play. Client may replay buffered events smoothly; server retains authoritative timing. AI coach fallback on timeout/disconnect; reconnect resumes same match and phase without duplicate plays, XP, rewards or salaries. Reconcile snapshots on refresh; spectator read-only permissions; match room lifecycle and host-independent simulation.
- Supabase RLS and least privilege for every exposed table. No service credentials in browsers. Auth identity verified server-side. Keep money as integer minor units; immutable financial ledger, transactional contracts/roster changes, unique active contract per athlete, account limits, offer expiry, cap reservation/validation, payroll idempotency and transaction audit. Match XP/grants processed once using unique IDs. Add rate limits, abuse detection, anti-collusion, moderation, safe profile/chat visibility, backups and monitoring. Isolate staging from production.
- Proposed data entities (names to finalize, use mandatory endzone_ table prefix even within a dedicated schema): accounts/career profiles, coaches, franchises, athletes, positions, attributes, skills, skill unlocks, training, equipment, injuries, treatment/recovery events, medical availability, rosters/depth charts, contracts/offers/clauses, trades/releases, salary cap records, wallets/ledger/payroll, sponsors/facilities/staff, playbooks/plays/formations, leagues/seasons/schedules/standings/drafts, matches/participants/events/snapshots/replays/stats/reward ledger, reputation, achievements, notifications/chat/moderation. Define indexes, ownership and migration/rollback strategy. Do not create schema in other PlayVolt games without authorization.

## 5. Master development checklist (20 phases)

### P01 — Concept, branding and specification
- [x] Name PlayVolt Endzone confirmed by owner.
- [x] Logo concept created and approved by owner.
- [x] Approve top-down simulated football, coach/athlete career split, contracts and dual RPG progression.
- [x] Consolidate approved discussion in AGENTS.md (this document).
- [x] Import master logo and app icon into repository (both file signatures verified).
- [ ] Generate responsive brand variants, favicon, splash and PWA icons during P02 application setup.
- [x] Establish repository project folder and commit this specification.
- [ ] Set up docs/ decisions, changelog and task tracker during P02 scaffold.

### P02 — Project foundation and online infrastructure
- [ ] Initialize React/Vite/TypeScript, Phaser, shared simulation package, lint/format/typecheck, test runner and CI.
- [ ] Configure Cloudflare preview and production environments, server API and authoritative room lifecycle; verify permissions, cost/limits and isolation.
- [ ] Establish Supabase shared auth, migrations, data namespace, RLS, server token verification, observability and backup strategy.
- [ ] Implement EN/FR, mobile-first shell, accessibility, keyboard/touch, PWA foundation.
- [ ] Implement account role selection and atomic one-franchise OR three-athlete maximum; test concurrency and unauthorized actions.

### P03 — Field, sprites and presentation
- [ ] Build regulation American football field (100-yard play area, two 10-yard end zones, yard lines, hashes, sidelines, goalposts), field coordinates and direction changes.
- [ ] Create overhead modular character sprites for QB, backs, receivers, tight ends, linemen, linebackers, secondary and kicking roles; distinguish body types, numbers, hands, helmets and team colors.
- [ ] Implement idle, stance, run, acceleration, turn, block, pass, catch, interception, tackle, dive, juke, stiff arm, fumble, recovery, kick, punt and celebration animation states; ball rendering and attachment.
- [ ] Camera zoom, follow ball, full field, play route overlay, labels, readable formations, spectator view; validate on mobile, tablet and PC. Ensure correct facing and no visual mismatch.

### P04 — Football rules and match state machine
- [ ] Teams/possession, kickoff, downs, distance, field position, line of scrimmage, first-down marker, scoring, PAT/two-point, safety, turnovers, punts, field goals, touchbacks, out-of-bounds, clock/quarter/half, timeouts, overtime and end-game settlement.
- [ ] Legal formations, substitutions, eligible receivers, offside/false start, holding, interference, delay of game and other selected penalties. Define rule set and edge cases explicitly.
- [ ] Server state machine with pre-snap, play lock, snap, live action, dead ball, penalty review/settlement and next-down transitions. Unit test all scoring, clock, turnover and possession transitions.

### P05 — Core player AI and physics simulation
- [ ] Fixed-tick movement, acceleration, agility, pursuit angles, spacing, collision/contact, fatigue-aware speed and controlled seeded randomness.
- [ ] Route following, offensive line assignments, blocking/pocket interactions, handoffs, run gap choices, quarterback progression/reads, pass trajectory, catch windows and contested catches.
- [ ] Man/zone coverage, defensive reaction, pursuit, tackles, broken tackles, sacks, interceptions, fumbles and recoveries. Special teams ball flight, returns and kicks.
- [ ] Player decisions use actual attributes, assignments, vision, reaction and positioning; allow broken plays and adaptation. No scripted outcomes disguised as simulation. Test deterministic replays, legal events, plausibility and performance with 22 athletes.

### P06 — Coaching controls and standard playbooks
- [ ] Offensive run/pass/play-action/screen, formations (shotgun, under center, etc.), defensive fronts (4–3, 3–4, nickel, dime), man/zone/blitz and special teams templates.
- [ ] Pre-snap audibles, assignments, primary/secondary reads, personnel/depth chart, substitutions, situational coaching, timeout/clock management and fourth-down decisions.
- [ ] Play selection UX with routes, down/distance, score, clock and play timer. AI coaching strategies and configurable fallback plans.
- [ ] Validate legal personnel and private simultaneous choices. No manual athlete input during live plays.

### P07 — Live multiplayer and recovery
- [ ] Authenticated match creation/join, matchmaking, room roles, invitation flow, WebSocket state/events, play deadlines and opponent choice secrecy.
- [ ] Authoritative match sessions, reconnect/refresh restore, disconnect AI fallback, idempotent commands, event replay and duplicate prevention.
- [ ] Live spectator mode and athlete watch mode, read-only permissions, synchronized clock/results/ball/actions across devices. Stress-test network latency, packet loss, mobile backgrounding, long sessions and room cleanup.

### P08 — Coach and franchise career
- [ ] Create one franchise, team name/logo/uniforms/stadium, coach profile, starting balance, valid AI roster and depth chart.
- [ ] Coach XP, max level 100, attribute points, skill points, specialization at 15/35/60, cap/roster milestone progression and coach dashboard.
- [ ] Coach attributes: offensive/defensive intelligence, negotiation, leadership, finance, development, scouting, adaptability. Six skill trees: offense, defense, finance, recruitment, development, leadership.
- [ ] Coach specialization paths: Tactician -> Master Strategist -> Football Genius; Mentor -> Talent Architect -> Legend Maker; Executive -> Franchise Builder -> Empire Builder. Balance meaningful tradeoffs, no automatic wins.
- [ ] Franchise XP/level (separate from coach), reputation, records, owner finances and dashboard. Define franchise XP curve and rewards.

### P09 — Athlete career, attributes and skill system
- [ ] Create up to three level-1 athletes with equal initial points: name, appearance, height, weight, jersey number, position, playing style and body type tradeoffs.
- [ ] Position-specific attributes: QB throwing power/accuracy, intelligence, awareness; RB speed/agility/acceleration/ball security; FB strength/blocking/power; WR catching/speed/routes/jumping; TE catching/strength/blocking; OL strength/pass/run blocking; DL strength/rush/block shedding; LB tackling/intelligence/reaction/pursuit; CB speed/coverage/agility/interception; S awareness/coverage/tackling/reaction; K kick power/accuracy/composure; P power/placement/consistency. Universal stamina, discipline, durability, confidence, intelligence, strength/speed where relevant. Fatigue is dynamic, stamina is trainable.
- [ ] Athlete XP and level cap 100, attribute/skill points, position caps, skills with conditions/counters, specialization stages, growth and career history. Owner controls build choices for user athletes.
- [ ] Athlete specializations: QB Field General/Gunslinger/Scrambler; RB Powerhouse/Speedster/Elusive Runner; WR Deep Threat/Route Master/Possession Receiver; TE Juggernaut/Receiving Threat/Protector; OL Iron Wall/Bulldozer/Technician; DL Run Stopper/Sack Hunter/Power Rusher; LB Enforcer/Field Commander/Coverage Specialist; CB Shutdown Corner/Ball Hawk/Press Specialist; S Guardian/Hitman/Interceptor; K Long Range/Precision/Clutch Kicker. Define FB/P and advanced branches for every position. Example QB evolutions Field General->Play Reader->Mastermind; Gunslinger->Cannon Arm->Deadeye; Scrambler->Escape Artist->Dual Threat.
- [ ] Skill examples: Breakaway, Iron Grip, Eagle Eye, Bulldozer, Sticky Hands, Pocket Escape, Lockdown, Second Wind, Clutch Factor, Field Commander. Balance conditional activation and counters.
- [ ] Player traits (late bloomer, natural leader, injury prone, quick learner, workhorse, clutch performer, raw talent), potential, AI athlete rarity distribution, unsigned training and tryouts. Age/prime/decline/retirement gradual; career records and fairness policy.
- [ ] Offline match participation, athlete-specific match reports, salary/XP notifications, follow-character camera, highlights and training. Ensure owners need not be online to field a full team.

### P10 — Recruitment, contracts, free agency and trading
- [ ] Free agent marketplace, filters, scouting view, team vacancies, athlete applications, coach offers, player asking price, accept/reject/counter/withdraw/expire flow; manual consent for real athletes, automated AI negotiation.
- [ ] Salary, season duration, signing bonus, starter/rotation/backup role, performance/championship bonuses, minimum playing time, no-trade/release clauses, extensions. Validate affordability/cap and both parties' acceptance atomically. Track guarantees and contract history.
- [ ] Trades (athlete swaps, virtual money, draft picks), trade request, loans, release/fire, retirement. No-trade clause requires consent; apply severance and guaranteed obligations. Prevent self-dealing, multi-account exploitation, duplicate active contracts and race conditions.
- [ ] AI free agents and draft pool fill gaps; real users replace AI roster naturally. Notifications, inbox, private messaging and negotiation history.

### P11 — Economy, salary cap and coach finance
- [ ] Virtual wallets, immutable ledger, cash/reservations, salaries, bonuses, payroll schedules, contract obligations, budgets, expenses, financial reports, audit trail, transactional updates.
- [ ] Revenue: tickets, merchandise, sponsorships, participation, league/championship rewards. Costs: salaries, staff, facilities, scouting, medical, transfers. Coach level increases payroll cap; Salary Architect and league limit applied. No illegal overspending, duplicate salary payments or debt exploits; define recovery for distressed franchises and contract remedies for unpaid salary.
- [ ] Athlete salary use: personal trainers, camps, recovery/nutrition, equipment/cosmetics, skill resets, sponsorships. Cap progression advantages; no pay-to-win, no real-world cash.
- [ ] Economy simulation across seasons and different levels; stress-test inflation, contract defaults, cap violations and farming/collusion.

### P12 — Training, fatigue, injuries, morale and chemistry
- [ ] Position training, training schedules, play familiarity, stamina/fatigue, rotation, injury/durability/recovery, confidence, morale, discipline, leadership, chemistry, small bounded momentum effects.
- [ ] **Mandatory injury system (owner explicitly reconfirmed 2026-12-16):** applies to all user-owned and AI athletes in matches and training. Server resolves bounded injury probability from contact intensity, fatigue, durability, injury history, workload and position; seeded randomness and configurable balance. No scripted targeting or injury immunity for high-level athletes.
- [ ] Injury types and severity: minor bruises/sprains, moderate strains or joint injuries, serious fractures/ligament injuries and concussion (illustrative categories; tune frequency and recovery). Track injury type, affected attributes, severity, occurrence event, recovery schedule, medical clearance and recurrence risk. Minor injuries may allow reduced-performance participation when eligible; serious injuries force removal and prohibit play until clearance. Concussion requires removal and clearance, with no coach override.
- [ ] Proposed recovery windows in game time: minor 0–1 matches, moderate 1–3 matches, serious 4–8+ matches or season-ending in rare cases. Final timing depends on season cadence and balancing. No permanent injury or forced retirement from injury at launch unless separately approved.
- [ ] On-field injury stoppage, notification, automatic legal substitution if required, depth chart fallback and roster/availability checks before snap; visible injury indicator and match report. Coach can rest eligible athletes, assign medical rehabilitation and manage reserves; athlete owner can view prognosis and choose permitted rehabilitation options. No manual control of simulation by athlete owners.
- [ ] Medical center, medical director, Recovery Expert and durability affect prevention/recovery within caps; fatigue and repeated play through eligible minor injuries increase reinjury risk. Rehabilitation can earn bounded training XP without rewarding deliberate injury. Injured athletes retain level, earned XP and agreed contractual protections; salary and guaranteed obligations continue according to contract terms. Add injured-reserve and temporary replacement rules with league salary-cap safeguards; exact terms remain to be balanced.
- [ ] Persist injuries, recovery and clearance on server across offline sessions, match types, reconnects and transfers; ensure same injury state for all clients. Test injury occurrence, legal substitutions, no duplicate injury/recovery events, recovery progression, medical clearance, contract/payroll continuity, roster limits, offline athletes, recurrence and fair frequency across positions. Prevent injury farming, abusive coaching and pay-to-win instant healing.
- [ ] Fair XP by position and contribution, match participation and practice, caps/anti-farming. Test that linemen/special teams can progress comparably to skill positions; avoid dominant repetitive plays.
- [ ] Coach training/leadership/scouting effects and athlete personal development; online timers and offline progression based on server time, never client time.

### P13 — Facilities, staff and franchise growth
- [ ] Stadium, training center, medical center, scouting department, locker room, youth academy (levels 1–20) with bounded functional and cosmetic improvements.
- [ ] Hire/fire staff with virtual salaries, levels and skills: offensive, defensive and special teams coordinators, strength/position coaches, medical director, head scout, general manager, sports psychologist, performance analyst.
- [ ] Scout prospects, reveal traits/potential with uncertainty, draft/academy/college-development systems; franchise reputation based on performance, finances, satisfaction, contract reliability, development and fans.

### P14 — Custom playbook and tactical depth
- [ ] Draw/save legal routes, motions, formations, blocking, quarterback reads, defense zones, assignments and blitz packages. Version plays and validate server-side; limit custom path complexity and reject illegal formations/exploits.
- [ ] Advanced scouting reports, opponent tendencies, adaptive AI, play familiarity and coach skill-gated advanced adjustments; preserve beginner-friendly base tactics.
- [ ] Weather/field conditions, pressure and situational strategy, deterministic tests and balance.

### P15 — AI career and asynchronous modes
- [ ] Franchise career vs AI leagues, difficulty tiers, tutorial, practice, free agent tryouts, development/university league and football combine.
- [ ] Asynchronous matches: saved game plans, AI execution for absent coaches, fair rewards, replay and results notifications. Distinguish ranked from unranked/friendly matches.

### P16 — Competitive leagues and seasons
- [ ] Ranked PvP, rating/matchmaking by competitive level, salary restrictions, division promotion/relegation and rewards.
- [ ] Public/private leagues, friends invites, schedule, standings/tiebreakers, playoffs/championships, draft and pick trades, season rollover, archived records, roster deadlines and offline/forfeit policies.
- [ ] Anti-collusion, opponent repeats, ranking integrity and season economy; test end-to-end with simulated population and human coaches.

### P17 — Social, co-op coaching, spectators and TV
- [ ] Team chat, recruitment messages, notification center, moderation/report/block/mute and privacy controls.
- [ ] Co-op coaching with delegated offense/defense roles; one franchise owner remains authoritative manager. Role permissions and disconnect fallback.
- [ ] Spectator live rooms, athlete-follow camera, TV display with phone/tablet controller play selection, consistent PlayVolt short-code pairing, read-only public TV state and optional Fire TV/PWA packaging. Never claim an APK or Downloader code exists before real build and verification.

### P18 — Customization, reputation and career history
- [ ] Helmets, gloves, pads, cleats, visors, wristbands, uniform colors/logos, jersey numbers, stadium/endzone themes, celebrations, cosmetic inventory. Limited balanced equipment effects in career mode; competitive fairness.
- [ ] Athlete and coach reputations, franchise reputation, team satisfaction, contract promises, fan loyalty and career achievements. Historical records, rivalries, sports news feed, power rankings, Pro Bowl, MVP, Rookie of the Year, championships and Hall of Fame.
- [ ] Original artwork and moderation of user-generated names/logos, safe social design.

### P19 — QA, security, accessibility and balance
- [ ] Unit/integration/e2e tests: simulation seed replay, all football rules, every position/skill, every coach skill, contracts and guarantees, trades/releases/loans, cap growth, salary ledger, role caps, RLS/authorization, no duplicate XP/payroll, league transitions.
- [ ] Two real clients and spectator testing across browsers and mobile/tablet/PC; long sessions, reconnection, offline athletes, refresh recovery, mid-play disconnect, state mismatch, concurrent offers, network failures, server restart, load/CPU, bandwidth and room cleanup.
- [ ] UX: all core actions visible, touch targets, keyboard, orientation, safe area, readable athletes/ball/routes, EN/FR. Security review, moderation, observability, backups and restore drills.
- [ ] Balance tests: XP by position, AI vs humans, salary cap vs wealth, common vs rare, beginner protection, coach specialty viability, economic inflation and realistic football outcomes. Document tuning decisions and test evidence.

### P20 — Preview, launch and ongoing maintenance
- [ ] Deploy isolated working preview, verify links and end-to-end accounts/matches/contracts. Owner acceptance tests and release checklist.
- [ ] Publish production only after authorization/approved release workflow; migrate safely, seed content, smoke test and rollback readiness.
- [ ] Monitor errors, performance, economy and abuse; maintain bug queue, changelog, version history, release notes, feature flags and this AGENTS.md.

## 6. Coach skill catalog (initial approved design)
Offense: Play Architect (custom slots), Audible Master (adjustments), Route Genius (coordination), Clock Commander (clock tools), Offensive Vision (analysis), Unpredictable (scouting resistance).
Defense: Blitz Master (packages), Defensive Reader (tendencies), Coverage Architect (adjustments), Iron Defense (coordination), Counter Strategist (adaptation), Goal Line Guardian (preparation).
Finance: Budget Planner (costs), Salary Architect (cap), Business Mind (sponsors), Investment Expert (facility costs), Contract Specialist (flexibility), Financial Empire (revenue).
Recruitment: Talent Spotter (attributes), Potential Reader (growth), Negotiator (AI negotiations only), Hidden Gem (AI prospects), International Scout (pool), Draft Master (reports).
Development: Training Specialist (efficiency), Rookie Developer (development), Recovery Expert (recovery), Position Mentor (position training), Skill Instructor (skill training), Superstar Maker (specialized opportunities).
Leadership: Motivator (morale), Team Builder (chemistry), Discipline Master (penalties), Pressure Manager (composure), Locker Room Leader (conflicts), Championship Mentality (preparation).
All ranks, prerequisites, numerical effects and respec rules must be data-driven and tested. Coach negotiation cannot override a real user's consent.

## 7. Proposed XP reference (not final tuning)
Athlete: participation 100; completed pass 10; reception 20; TD 100; block 15; tackle 25; sack 75; interception 100; training 50; win 100; player of game 200. Normalize by position, opportunity and playing time; cap farming.
Coach: match 150; win 250; stronger opponent 400; legitimate signing 50; developing athlete by 10 levels 300; facility upgrade 100; profitable season 1000; playoffs 1500; division championship 3000; league championship 5000; world championship 15000. Prevent arranged matches and repeated transactions exploiting XP.

## 8. Open decisions and dependencies
- Repository confirmed: WorkVolt-tech/PlayVolt, project directory Endzone/, branch main. Actual deployment/database project, stable preview URL, shared account integration contract and derived branding assets remain pending.
- Exact injury rates, recovery timing, injured-reserve rules and medical progression modifiers; exact rules variants (penalties, OT), play clock/quarter timing, skill rank effects, XP curves, franchise XP, season cadence, aging and retirement pacing, career switch/deletion policy, league cap formula, contract term/guarantee and roster policies, staff/market pricing, matchmaking fairness, economy recovery, TV packaging. These are implementation/balance decisions, not permission to omit approved features.
- Start with a small real playable 11v11 slice after foundation; validate simulated movement, blocking, passing and tackles, plus two-client synchronization before expanding content. Keep all later phases on the checklist.

## 9. Handoff / current status
- Completed: approved concept, brand/logo, career model, financial and progression direction, master checklist created, master branding assets imported and verified.
- Pending: all coding, derived icon/branding variants, docs scaffold, database, deployment, stable preview URL and playtesting. No runtime tests have been performed.
- Repository setup completed: Endzone/AGENTS.md created on main in commit 6364481b06cab625eb7abf50aed152d467779a86 and verified. Stable preview URL: https://playvolt-endzone-preview.pages.dev (Cloudflare staging project, branch endzone-preview; initial deployment succeeded).
- Next task: P02 project foundation, including deferred branding derivatives and docs setup, then the permanent preview URL. Do not start by building a client-only football game that will require multiplayer retrofit.

### Update log template (append each session)
Date | task ID | status | decision/change | paths | branch/commit | tests and evidence | preview/deployment | blockers | next action
2026-12-16 | P01 | partial | initial approved master spec | AGENTS.md | not committed | checklist review only | none | repository unavailable | establish repo, import logo, initialize P02

2026-12-16 | P12 | planned | owner reconfirmed injuries; expanded mandatory injury, medical recovery, substitution, persistence and contract requirements | AGENTS.md | not committed | documentation review only | none | repository unavailable | implement alongside P12 and match/roster foundations

2026-12-16 | P01/P02 | planned | Owner requires one permanent preview URL for all testing; repository folder confirmed | Endzone/AGENTS.md | main | documentation update | stable URL pending first deployment | no deployment yet | establish and record stable preview URL during P02

2026-12-16 | P01 | core complete; derivatives deferred to P02 | Owner uploaded logo.webp and icon.png; both confirmed on main with matching file signatures | Endzone/assets/branding/, Endzone/AGENTS.md | main | GitHub fetch and signature verification; no runtime test | none | derived branding and docs scaffold pending | initialize P02 application foundation and stable preview

2026-12-16 | P02 | partial | Initial React/Vite/TS bilingual shell, Phaser dependency, shared career rule and test definitions, changelog | Endzone/src, shared, package.json, tsconfig.json, index.html, docs | endzone-preview | build and tests pending execution | none | staging deployment and shared auth not configured; career selection is a nonpersistent preview | verify build, add CI, configure isolated server/auth and stable preview

2026-12-16 | P02 | requirement confirmed | All Endzone-owned database tables must use endzone_ prefix in every environment; shared auth tables unchanged | Endzone/AGENTS.md | endzone-preview | documentation only; database not modified | no database deployment | enforce in future migrations

2026-12-16 | P02 | partial | Reuse shared PlayVolt Supabase Auth project and nickname signup convention; bilingual sign-in/signup, session restoration, local logout, authenticated career preview. No separate auth tables or changes to shared profiles. | Endzone/src, package.json | endzone-preview | initial deployment succeeded; new auth build and real account tests pending | https://playvolt-endzone-preview.pages.dev | isolated game persistence and dependency lockfile pending; browser session is not server authorization | verify deployment, then implement server-validated career persistence

2026-12-16 | P02 | partial | Added staging career SQL with owner RLS, immutable client progression, exclusive role FK and bounded athlete slots; bilingual creation and dashboard UI | Endzone/database/career-staging.sql, src/Career.tsx | endzone-preview | migration application and integration tests pending; initial auth deployment succeeded | https://playvolt-endzone-preview.pages.dev | staging database target uses shared login; verify isolation and apply migration before functional testing | verify build and apply/test career migration; implement authoritative match infrastructure next

2026-12-16 | P02 | partial | Live career schema inspected read-only: four prefixed RLS tables, role/slot constraints and shared auth FK confirmed; anon RPC denied. Added server-only match selection reducer with private projections, deadline fallback, version/round and idempotent retries; added regression test definitions and CI. | Endzone/shared/matchRoom.ts, matchRoom.test.ts, HANDOFF.md, .github/workflows/endzone-checks.yml | endzone-preview | SQL catalog verification passed; CI, runtime tests and concurrent account tests pending | https://playvolt-endzone-preview.pages.dev | no live match transport or simulation yet; staging data isolation still requires verification | verify CI and bind reducer to authoritative runtime; do not advance rounds before settlement

2026-12-16 | P02 | partial | Previous CI success (49893019586) and Pages deployment success (01268b3f-e84c-458b-a99a-e7da747ba8f5) verified for 8ebe6b4. Added SQLite Durable Object runtime adapter, private guest seats, serialization, deadline alarms, reconnect and expiry; public worker disabled by default | Endzone/server/, wrangler.jsonc, tsconfig.json, HANDOFF.md | endzone-preview | previous CI passed; new tests/build pending | permanent Pages URL unchanged | worker not deployed; cross-room membership, rate limits, authenticated careers, multiplayer UI, leave policy and simulation pending | verify new CI and implement actual football rules and settlement before public deployment

2026-12-16 | P04 | partial | Added pure authoritative football settlement and regression tests: direction, downs, possession, kickoff/punt/FG, TD/try/safety, clock/quarters, halftime/timeouts, regulation finish and explicit overtime-pending. Prior server adapter CI run 49896481323 passed. | Endzone/shared/football.ts, football.test.ts, docs/FOOTBALL_RULES.md, HANDOFF.md | endzone-preview | previous CI success; current test definitions pending execution | permanent preview unchanged | actual 11v11 simulation, server wiring, full clock/penalty/OT rules, live client and server deployment pending | implement deterministic positional simulation and integrate trusted terminal events, no fake results or persistent rewards

2026-12-16 | P05 | partial | Added deterministic 22-athlete fixed-step scrimmage simulation with formation, ratings, movement, blocking, handoff, routes, QB reads, pass flight/catch/interception, pursuit, tackles and terminal replay; previous P04 CI 49903504538 passed. | Endzone/shared/simulation.ts, simulation.test.ts, docs/SIMULATION.md, HANDOFF.md | endzone-preview | previous CI passed; new tests pending | permanent preview unchanged | no live server wiring, renderer, fatigue, special teams, full contact/penalty/OT rules or balance | integrate one-play authoritative settlement/replay and then preview field/client; verify CI

2026-12-16 | P02/P05 | partial | Previous CI 49903969758: 28 tests passed, TypeScript TS7022 failed build. Added explicit flight/receiver type annotations. Wired locked room to server-generated seed, actual scrimmage simulation and shared settlement, saved choices/result/replay together; authenticated replay endpoint and retry/alarm/restart regression checks. | Endzone/server/exhibition.ts, worker.ts, worker.test.ts, shared/simulation.ts, HANDOFF.md | endzone-preview | new CI pending | permanent preview unchanged | still one scrimmage exhibition from own 25, not full match; worker disabled/not deployed, guest rate limits/cross-room identity, UI, special teams, clock and OT pending | verify build; add overhead field replay renderer and isolated end-to-end preview

2026-12-16 | P03/P05 | partial | Prior integrated server CI 49904255281 passed. Added actual overhead SVG field (120 yards, markings, goals), 22 layered helmet/shoulder/arm glyphs, ball and line markers, interpolated deterministic playback and bilingual no-login local practice with play choices, replay/pause and camera follow/full field. Shares scenario/simulation/settlement with server; no rewards or career writes. | Endzone/src/Field.tsx, Practice.tsx, playback.ts/test, practiceCopy.ts, main.tsx, style.css, shared/exhibitionScenario.ts, server/exhibition.ts, HANDOFF.md | endzone-preview | previous CI passed; new CI and visual device checks pending | permanent preview unchanged | local practice only; live multiplayer transport disabled, no advanced sprites/animations, full match progression, real device verification pending | confirm CI/Pages, visually validate portrait/landscape, add authoritative replay client and secure room lifecycle

2026-12-16 | P04/P05 | partial | Previous overhead practice CI 49904830728 passed. Added multi-play scrimmage continuation in local practice and authoritative room adapter, carrying down, distance, clock, field position and possession; team roles swap after turnovers. Both seats acknowledge the settled round; stale/duplicate commands cannot advance twice. Non-scrimmage phases explicitly end this preview series. | Endzone/shared/scrimmageSeries.ts/test, server/exhibition.ts, worker.ts/test, src/Practice.tsx, practiceCopy.ts, HANDOFF.md | endzone-preview | previous CI passed; current checks pending | permanent preview unchanged | online worker still disabled; special teams, full match progression, guest membership and rate limits, online UI and real device tests pending | verify CI and deploy; build secure online room client and special teams

2026-12-16 | P04/P05 | partial | Prior CI 49905565032: 34 passed, one random-outcome continuation test failed because special teams were unavailable. Added shared phase-specific play options, kick flight and goal-plane calculation, punt/kickoff return pursuit, extra/two-point try, continuation through special teams; test now chooses legal next phase play. | Endzone/shared/specialTeams.ts/test, simulation.ts, matchRoom.ts, scrimmageSeries.ts/test, server/exhibition.ts, worker.ts/test, src/Practice.tsx, practiceCopy.ts, HANDOFF.md | endzone-preview | new CI pending | stable preview unchanged | simplified kick/return formations and physics, fourth-down-only kick options, no blocked kicks/muffs/onside or OT, worker disabled and online client pending | verify checks then secure online client and test actual multiplayer

2026-12-16 | P02/P06 | partial | Previous special teams CI 49906110702 passed. Added bilingual online guest room client with create/join, seat token in authorization, session restoration, serialized polling/mutations, server play options, timer, shared replay playback, acknowledgments and leave. Endpoint opt-in via VITE_ENDZONE_ROOM_API; no fake online mode. | Endzone/src/Online.tsx, roomApi.ts/test, onlineCopy.ts, main.tsx, style.css, HANDOFF.md | endzone-preview | prior CI passed; new tests/build pending | permanent preview unchanged | worker remains disabled and undeployed; room IDs are full 64 hex characters, not short codes; abuse limits, cross-room membership, actual account/guest tests, live two-device validation pending | verify CI, implement secure room registry and short codes/rate controls then isolated deploy and integration tests

2026-12-16 | P02/P06 | partial | Prior online client CI 49906555174 passed. Added six-digit invite code registry, serialized admission and cross-room membership per guest credential, recovery of lost admission responses, bounded admission rate per hashed IP, four-hour maximum room lifetime, cleanup on departure and expiry, CORS health/error fix, updated browser flow and tests. | Endzone/server/registry.ts/test, worker.ts, wrangler.jsonc, src/roomApi.ts/test, Online.tsx, HANDOFF.md | endzone-preview | prior CI passed; new tests/build pending | stable preview unchanged | admission registry limits only create/join, not all request traffic; per-credential not device-proof identity, real Cloudflare runtime tests and deployment pending; worker remains disabled | verify CI, add public transport rate protection and deploy isolated worker, configure preview and test two clients

2026-12-16 | P06 | partial | Short-code CI 49907612185 passed and Pages deployment ffc47f9 verified successful. Added fail-closed native Cloudflare rate limiting for all enabled room API requests, IP/credential keys, early unauthorized rejection, registry leave membership checks, method validation and gateway tests. CI bundles checked public Worker source for isolated deployment. | Endzone/server/worker.ts, registry.ts, gateway.test.ts, wrangler.jsonc, .github/workflows/endzone-checks.yml, HANDOFF.md | endzone-preview | prior CI and Pages passed; new CI pending | stable preview unchanged | native limiter approximate per edge location; not a strict global quota. Worker deployment/real two-client QA pending; no registered reward integration. | verify bundle, deploy only isolated preview, configure Pages and run live tests

2026-12-16 | P06 | partial | Gateway CI 49908505070 passed all 47 tests and build. Deployed checked 4c145f6 Worker bundle to isolated playvolt-endzone-room-preview, migration v2, native limiter and enabled runtime; configured dedicated Pages project VITE_ENDZONE_ROOM_API to https://playvolt-endzone-room-preview.ancmarx.workers.dev and enabled only that Worker workers.dev route. Added live two-client smoke script for private selections, replay, reconnect, idempotency, second play and cleanup. | Endzone/tests/live-preview.mjs, .github/workflows/endzone-checks.yml, HANDOFF.md | endzone-preview | 47 tests/build passed; live check and new Pages deployment pending | stable preview unchanged | real browser/mobile and registered identity/rewards still pending; source wrangler defaults disabled deliberately, runtime enabled via isolated API upload | verify live smoke and Pages, browser integration, address runtime failures before expansion
