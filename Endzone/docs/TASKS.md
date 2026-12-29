# Task tracker — PlayVolt Endzone

The short list of what is open right now. AGENTS.md §5 stays the full checklist and HANDOFF.md the detailed history; this file says what to do next and what is waiting on whom. Update it in the same commit as the work that changes it.

Last updated: 2026-12-26 (after Step 99 Online layout; online Worker runs Steps 79–85).

## Waiting on the owner (Maxo)

| Item | What is needed | Notes |
| --- | --- | --- |
| Release to main | "push to main" | endzone-preview is 108 commits ahead (2026-12-27) of main (last merge b13e87e, Steps 30–60, 2026-12-21). Production Pages tracks main. |
| Career live test | Sign in on the preview, create a Career, play one game | Activated 2026-12-27 (85 migrations run by the owner, bridge + room Worker deployed, health career=true). Not yet exercised end to end with a real account: creation, progression, settlement, league advance. Also measure the Career game screen fit then. |
| Unattended league game pacing | Confirm Step 75 settles it | AGENTS.md P16 "OWNER TO-DO 2026-12-18". League games the background runner starts go through the same registered match object (`server/leagueRunner.ts` → its `run` action), so since Step 75 each play after the first waits 4 s while no coach follows, 45 s when one does; only the first play still waits the full 45 s (`registeredMatchController.ts`, match creation). Results and rewards don't change, only timing. Not exercised end to end: career is not active. |
| Punters and the 5-play rule | Approve a database change | Since Step 121 a punter rarely has 5 plays in a match, so he misses the morale, behavior, talk, chemistry and sponsor gains for playing. The rule is in the database (morale, evolving traits, talks, chemistry, sponsor objectives) and in `shared/` (`plays<5`, `plays>=5`). XP is not affected. |
| Phaser field look | A look at the preview (and a real phone) | Step 95: Phaser draws the field by default; `?renderer=svg` shows the old one. Then: remove the SVG field or keep it as a fallback. |
| Arcade theme review | A look at the preview | AGENTS.md P18, staged 2026-12-18, "awaiting owner review". |
| Scouting effect (optional) | Keep option (c) or switch to (a)/(b) | Agent call, docs/DECISIONS.md 2026-12-19. |
| Home-screen install | A try on a real phone | Icons/manifest/splash shipped 2026-12-24; not tested on a physical device. |

## Open engine gaps (realism 2.47, lower is better)

Measured with `realismReport(120)`; each row's score is how far it sits outside real-football bands.

| Row | Score | State |
| --- | --- | --- |
| End-around vs blitz | 0.37 | 7.1 yd avg, 12% penalties (band ≤ 12%), 11% losses. |
| Counter run vs deep coverage | 0.35 | No explosive runs (0%): the cut meets an unblocked interior lineman. Lane reads, single pullers (Step 89) and a full gap scheme (Step 90) all failed; start with the defense's reaction to pullers. |
| Short pass vs blitz | 0.32 | 46.5% incomplete (band ≤ 45%) — missed hot reads now end in throwaways (Step 87). |
| Short pass vs deep coverage | — | 11.1 yd a play (band ≤ 9) at 300 plays: deep coverage gives up too much underneath. Blocks the reverse audible (pass → run against a light box, Step 117). |
| Short pass vs zone picks | — | ~3.5% of throws (NFL ~2.5%); within its test limit (4.5%). |

## Next unblocked work, in checklist order

1. **Gaps found by the 2026-12-24 checklist audit** (AGENTS.md §5, each item now says what is done and missing): lint done (Step 94, no formatter by decision; 58 warnings to review case by case); Phaser adopted (Step 95); (overtime done in Step 91; tied games used to end as `overtime-pending`); in-play route overlay done (Step 97); animation states done (Step 96, celebration added). Owner-gated: production Worker/release, DB activation, real signed-in end-to-end match, real-device stress tests.
2. **P02 PWA foundation:** offline support (service worker) — the install icons and manifest are done.
3. **P04 rules gaps:** overtime (Step 91) and the written rule set with formation/eligibility checks (Step 92) are done; what remains is listed under "Not implemented" in docs/FOOTBALL_RULES.md — intentional grounding was done in Step 93.
4. **Owner's pick (2026-12-27): the larger features, coaching depth first.** Steps 101–102 done (defensive packages by situation; coach picks the package). Step 103 done (owner's pick: Career rotation and sideline recovery); Step 104 done (shared XP + playing-time bonus, live DB). Step 105 done (computer players level up, live DB); next in that track: weekly market of new computer players (per-stat ratings, rarity, potential), season draft, computer-player trades. Next: offensive formations and personnel (shotgun, under center, 12/21), 3-4 front, audibles, depth chart; then P14 custom playbook, P16 ranked play.
4. Larger phases as the owner prioritises them: P05 advanced moves (juke, spin, stiff-arm, hurdle), P06 formations/fronts and audibles, P14 custom playbook, P16 ranked play.

## Known defects

- Fixed in Step 100: Career game screen fit measured on a local registered match (`tests/career-layout-browser.mjs`); Routes/Full field row pinned when the panel scrolls; discipline buttons no longer break words.
- Fixed in Step 98: Practice play picker and Run play below the fold (landscape at every size, portrait phones) and the 7 px horizontal scroll on 360 px phones.
- Fixed in Step 99: Online game screen taller than the screen, Select below the fold on phones.

## Known risks

- Private (coach-vs-coach) league seasons never roll over automatically: `endzone_rollover_league_season` is only called by tests. After a league season ends, its teams can't start another league (PREVIOUS_ROLLOVER_REQUIRED) and can't sign scouted or drafted players (SEASON_IN_PROGRESS). No live league exists yet (2026-12-28). Needs a decision on insolvency (rollover fails if a team can't pay) before wiring it into the league runner. ZoneBowl seasons are not affected.

- The engine is sensitive: small pursuit or tackle changes swing whole play/defense pairs (see the reverted attempts in AGENTS.md Steps 57–81). Always run the full realism report and the golden fingerprints before committing engine changes.
- Preview Worker deploys are automatic after green checks (CI job `deploy-preview-workers`, standing owner approval 2026-12-27) (`CLOUDFLARE_API_TOKEN` repository secret added 2026-12-27; token set to expire, renew it in Cloudflare and GitHub when it does). The dashboard upload is blocked by Cloudflare's firewall.
