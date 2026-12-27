# Decisions log — PlayVolt Endzone

Owner decisions and agent calls made under the owner's standing preferences, newest first. Each line points to where the decision is recorded in full; when the two differ, the full record wins. Add a line in the same commit as any new decision.

Legend: **Owner** = Maxo decided or approved it. **Agent** = the agent decided under the owner's standing "make reasonable calls, don't ask" preference; the owner can reverse it.

| Date | Who | Decision | Recorded in |
| --- | --- | --- | --- |
| 2026-12-27 | Agent | Step 109: the ZoneBowl season is a separate solo season (coach + 7 computer teams) instead of computer teams joining the coach-vs-coach league — that league is tied to franchises throughout (fixtures, standings, payroll rollover), so retrofitting it was riskier. Computer-vs-computer games are real engine matches started by the background runner (a play a second), not quick results; the coach is at home in his games; a game a computer team can't field is void (better seed through in the playoffs); top 4 make the playoffs. | AGENTS.md Step 109 |
| 2026-12-27 | Owner | Step 109: computer teams fill a league so the coach can play for the ZoneBowl, then trophy, rings and prizes ("start working on your suggestions"). | AGENTS.md Step 109 |
| 2026-12-27 | Owner | Step 108b: two computer teams per tier 1–8; only real coaches' teams can reach tiers 9 and 10. Agent call: tier = (starters' average rating − 52) / 3, and computer-team players stop growing at 78 so their teams stay at tier 8 or below. | AGENTS.md Step 108b |
| 2026-12-27 | Agent | Step 108: computer matches give the coach and franchise 60% of a coach match's XP, +1 reputation on a win, and stay out of the league standings and the morale/chemistry/sponsor/ticket systems, so playing the computer helps you grow but cannot be farmed for league position or income; the coach's roster is not locked during a computer match (a player changed meanwhile is skipped at settlement). | AGENTS.md Step 108 |
| 2026-12-27 | Owner | Step 108: computer-run teams to play while there are no other coaches ("Go for it"). | AGENTS.md Step 108 |
| 2026-12-27 | Agent | Step 101: coaching depth starts with defensive packages chosen by situation (base/nickel/dime from down, distance and field position) so Online and Career get them without a protocol change; coach control comes next. Nickel corner aligned 3 yd off the slot (closest to neutral of 5/4/3 yd). | AGENTS.md Step 101 |
| 2026-12-27 | Agent | Step 102: the coach's package is a field on the defensive call (not a separate command), so it locks with the call, is part of the request's identity and is secret until both calls are in. It applies to plays from scrimmage only; punts and field goals keep the situational unit, and timeouts/AI keep Auto. | Keeps one lock per side and the authoritative replay unchanged when no package is picked. |
| 2026-12-27 | Agent | Step 103: rotation = fatigue rule plus a 3:1 snap share at real-football rotation positions (fatigue alone rarely triggered once sideline recovery was added, because each unit rests during the other side's series). The recovery boost uses the existing Physical trainer level rather than a new staff role (a water-boy role would need a shared DB change). | Owner asked for equal playing time with recovery when not playing; strict equal time would make depth matter more than quality. |
| 2026-12-27 | Owner | Step 104: match XP is shared team XP (50, +50 win) for every available athlete plus a playing-time bonus (up to 100), max 200 — owner chose the shared + bonus model over strict equal playing time. | Backups develop without deciding matches by roster depth. |
| 2026-12-27 | Owner | Step 105: computer players level up with no stat ceiling below real players (99), but growth costs more XP (about 2x a real athlete in the middle of the range, much more above 80). Real athletes keep skills, traits, specializations, personality and their own point choices. | Owner: a team must be able to get stronger without real players; real players keep the advantage. |
| 2026-12-27 | Owner | Step 106: new computer players come from a private weekly scouting list per coach (not a shared market), so better coaches find better players without taking them from others; quality comes from the coach Scouting attribute, Talent Spotter, Scouting Department, coach level (legendary from 20), Youth Academy, Hidden Gem, Potential Reader, International Scout. Rarity sets the starting rating and growth speed, never a stat ceiling. | Owner: better players should appear as the coach gets better. |
| 2026-12-26 | Agent | Step 95: Phaser is the default field renderer on the preview right away (pixel-checked against the SVG field), SVG kept behind `?renderer=svg` until the owner has looked; athlete art moved behind an art-pack interface with today's vector art as the default pack. | AGENTS.md Step 95; docs/ART_PACKS.md |
| 2026-12-26 | Owner | Field rendering on Phaser so the art can be changed later ("I wanted it on phaser… as i can change the art in the future"). | AGENTS.md Step 95 |
| 2026-12-26 | Agent | Lint for correctness with ESLint; no Prettier/formatter — the codebase's dense one-line style would be rewritten almost entirely, burying history. `any` and hook dependency lists are warnings, capped at 60. | AGENTS.md Step 94; eslint.config.js |
| 2026-12-26 | Agent | Overtime follows the 2025 NFL regular-season rule (both teams get a possession, one shortened period, ties allowed) rather than playoff-style unlimited periods; career keeps its opt-in provisional rule. Owner said "Next" after overtime was offered. | AGENTS.md Step 91; docs/FOOTBALL_RULES.md |
| 2026-12-25 | Owner | "Next" after Step 87 → inside run vs man → Step 88. | AGENTS.md Step 88 |
| 2026-12-25 | Agent | Step 87: accepted short pass vs blitz at 46.5% incomplete (over the 45% band) in exchange for fewer sacks (10.7% → 7.8%) and play-action back in band; total realism 3.07 → 2.79. | AGENTS.md Step 87 |
| 2026-12-25 | Owner | "Next" after the redeploy → short pass vs blitz → Step 86. | AGENTS.md Step 86 |
| 2026-12-25 | Owner | Approved the online Worker redeploy of Steps 79–85 ("Do the worker redeploy"). Live as version a6b43df2; rollback target fb906086. | AGENTS.md "OWNER APPROVAL 2026-12-25"; HANDOFF.md |
| 2026-12-25 | Owner | "Next" after Step 84 → the top gap, play-action vs run-contain → Step 85. | AGENTS.md Step 85 |
| 2026-12-25 | Owner | "Next" after Step 83 → the top gap, read-option vs deep coverage → Step 84. | AGENTS.md Step 84 |
| 2026-12-25 | Owner | Back to realism after the checklist audit (overtime offered, not chosen) → Step 83. | AGENTS.md Step 83 |
| 2026-12-24 | Owner | Picked end-around vs blitz as the next realism item → Step 82 (blitz safety spins with orbit motion). | AGENTS.md Step 82 |
| 2026-12-24 | Owner | Approved the online Worker redeploy of Steps 77+78 ("I approve the next worker redeploy"). Live as version fb906086; rollback target 80b1a466. | AGENTS.md P03 "OWNER APPROVAL 2026-12-24"; HANDOFF.md |
| 2026-12-24 | Owner | Picked realistic interceptions as the next realism item ("Lets work on 1") → Step 78. | AGENTS.md Step 78 |
| 2026-12-24 | Owner | Receivers drop too many open passes → fix (Step 79); the realism score must not go up as a result (retuned to 7.87). | AGENTS.md Step 79 |
| 2026-12-24 | Agent | End-around vs blitz: engine-wide pursuit/tackle fixes rejected (six reverted); fixed instead by a defensive rule for this look (Step 82). | HANDOFF.md "Tried and reverted, no engine change"; AGENTS.md Step 82 |
| 2026-12-23 | Owner | Plays use smart autoplay online and offline; a coach following the game can still pick his own play (Step 75). | AGENTS.md "OWNER REQUEST 2026-12-23" |
| 2026-12-23 | Owner | Approved the online Worker redeploy of the Step 75 bundle ("Yes"). Career stays disabled. | AGENTS.md "OWNER APPROVAL 2026-12-23" |
| 2026-12-23 | Owner | Huddle players face the middle of the circle and don't overlap (Steps 76, 76b). | AGENTS.md "OWNER PLAYTEST 2026-12-23" |
| 2026-12-21 | Owner | Both teams huddle after every down and every change of possession, and line up only after the call; kickoffs line up directly. | AGENTS.md Steps 59b, 59c, 59h |
| 2026-12-21 | Owner | Pre-snap motion, hard counts and touchbacks as live-game features; motion fits the call. | AGENTS.md Steps 59d–59f |
| 2026-12-21 | Owner | Punt and field goal offered on every down (fakes 4th down only). | AGENTS.md Step 60b |
| 2026-12-21 | Owner | Overhead athlete art: modular vector art in the style of the approved nadir reference sheets. | AGENTS.md "owner-requested overhead animation upgrade" |
| 2026-12-19 | Owner | Intelligent football simulation with continuous on-field action (no frozen pile, no teleports). | AGENTS.md "OWNER REQUEST 2026-12-19" (Steps 54–59) |
| 2026-12-19 | Agent | Scouting department effect: option (c), AI free agents ask up to 9% less. Options (a) rating ranges and (b) revealing traits/potential remain available. | AGENTS.md P13 Step 43 |
| 2026-12-18 | Owner | Arcade-style app theme matching the logo; do not change the overhead field or sprites without separate approval. | AGENTS.md P18 "OWNER REQUEST 2026-12-18" |
| 2026-12-18 | Owner | To decide later: faster pacing for unattended league games (open, see TASKS.md). | AGENTS.md P16 "OWNER TO-DO 2026-12-18" |
| 2026-12-17 | Owner | Athlete economy: contract money buys credits and lifestyle items; credits buy equipment and skill points; kept separate from franchise funds and from real money. | AGENTS.md / HANDOFF.md "owner economy redesign" |
| 2026-12-16 | Owner | Injury system is mandatory for user and AI athletes. | AGENTS.md P12 |
| 2026-12-16 | Owner | Every Endzone-owned database table starts with `endzone_`, in every environment. | AGENTS.md §4 |
| 2026-12-16 | Owner | One permanent preview URL: https://playvolt-endzone-preview.pages.dev. | AGENTS.md §1 |
| 2026-12-16 | Owner | Name PlayVolt Endzone, approved logo, coach/athlete career split, one franchise OR up to three athletes per account, no pay-to-win. | AGENTS.md §2 |
| Dec 2026 | Owner | PlayVolt-wide: fix failed builds/deploys without asking; multiplayer-first; account-optional play; shared login; screen organization rules. | ../AGENTS.md §0–§11 |
